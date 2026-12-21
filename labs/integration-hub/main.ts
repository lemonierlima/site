import 'reflect-metadata'
import {Controller,Module,Get,Post,Body,Param,BadRequestException,ConflictException,NotFoundException,HttpCode} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {Pool,PoolClient} from 'pg'
import {connect} from 'amqplib'
import {createClient} from 'redis'
import {readFileSync} from 'node:fs'
import {NodeTracerProvider,AlwaysOnSampler,BatchSpanProcessor} from '@opentelemetry/sdk-trace-node'
import {OTLPTraceExporter} from '@opentelemetry/exporter-trace-otlp-http'
import {SpanStatusCode} from '@opentelemetry/api'

const provider=new NodeTracerProvider({sampler:new AlwaysOnSampler(),spanProcessors:[
  new BatchSpanProcessor(new OTLPTraceExporter())
]})
const tracer=provider.getTracer('integration-hub')
const db=new Pool({connectionString:process.env.DATABASE_URL})
const cache=createClient({url:process.env.REDIS_URL,disableOfflineQueue:true})
cache.on('error',()=>console.warn('Cache offline'))
const queue='settlements.v1'
const dead=queue+'.dead'

async function transaction<T>(fn:(c:PoolClient)=>Promise<T>){
  const c=await db.connect()
  try{
    await c.query('BEGIN')
    const result=await fn(c)
    await c.query('COMMIT')
    return result
  }catch(e){await c.query('ROLLBACK');throw e}
  finally{c.release()}
}

@Controller()
class Hub {
  @Get('health')
  health(){return {ready:true}}
  @Post('settlements') @HttpCode(202)
  async submit(@Body() body:any){
    const {id,cents,scenario='normal'}=body??{}
    if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,60}$/.test(id)||
      !Number.isInteger(cents)||cents<1||cents>100000000||
      !['normal','transient','persistent'].includes(scenario))throw new BadRequestException()
    return transaction(async c=>{
      const created=await c.query('INSERT INTO settlements(id,cents,scenario) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,cents,scenario])
      if(created.rowCount)await c.query('INSERT INTO outbox(id,attempt) VALUES($1,1)',[id])
      else {
        const old=(await c.query('SELECT * FROM settlements WHERE id=$1',[id])).rows[0]
        if(old.cents!==cents||old.scenario!==scenario)throw new ConflictException()
      }
      return {id,duplicate:!created.rowCount}
    })
  }
  @Get('settlements/:id')
  async status(@Param('id') id:string){
    const key='hub:v1:'+id
    const hit=cache.isReady?await cache.get(key).catch(()=>null):null
    if(hit)return JSON.parse(hit)
    const result=(await db.query(`SELECT s.*,
      (SELECT count(*)::int FROM postings p WHERE p.id=s.id) AS postings,
      (SELECT json_agg(outcome ORDER BY attempt) FROM history h WHERE h.id=s.id) AS history
      FROM settlements s WHERE id=$1`,[id])).rows[0]
    if(!result)throw new NotFoundException()
    if(cache.isReady&&['posted','dead'].includes(result.state))
      await cache.set(key,JSON.stringify(result),{EX:30}).catch(()=>null)
    return result
  }
}
@Module({controllers:[Hub]})
class App {}

async function processEvent(id:string,attempt:number){
  return transaction(async c=>{
    const row=(await c.query('SELECT * FROM settlements WHERE id=$1 FOR UPDATE',[id])).rows[0]
    if(row?.state==='dead'&&row.attempt===attempt)return 'dead'
    if(!row||row.attempt+1!==attempt||!['pending','retry'].includes(row.state))return 'duplicate'
    const failed=row.scenario==='persistent'||(row.scenario==='transient'&&attempt===1)
    const state=!failed?'posted':attempt===3?'dead':'retry'
    if(state==='posted')await c.query('INSERT INTO postings VALUES($1,$2)',[id,row.cents])
    if(state==='retry')await c.query("INSERT INTO outbox VALUES($1,$2,now()+$3*interval '1 second')",[id,attempt+1,attempt])
    await c.query('UPDATE settlements SET state=$2,attempt=$3 WHERE id=$1',[id,state,attempt])
    await c.query('INSERT INTO history(id,attempt,outcome) VALUES($1,$2,$3)',[id,attempt,state])
    return state
  })
}
async function start(){
  await db.query(readFileSync('schema.sql','utf8'))
  void cache.connect().catch(()=>{})
  const connection=await connect(process.env.AMQP_URL!)
  connection.on('close',()=>process.exit(1))
  const ch=await connection.createConfirmChannel()
  ch.on('close',()=>process.exit(1))
  await ch.assertQueue(dead,{durable:true})
  await ch.assertQueue(queue,{durable:true,deadLetterExchange:'',deadLetterRoutingKey:dead})
  await ch.prefetch(8)
  await ch.consume(queue,async msg=>{
    if(!msg)return
    const span=tracer.startSpan('settlement.consume')
    try{
      const {id,attempt}=JSON.parse(msg.content.toString())
      const state=await processEvent(id,attempt)
      span.setAttributes({attempt,outcome:state})
      if(state==='dead')ch.nack(msg,false,false)
      else ch.ack(msg)
    }catch{
      span.setStatus({code:SpanStatusCode.ERROR})
      setTimeout(()=>ch.nack(msg,false,true),1000)
    }finally{span.end()}
  })
  async function relay(){
    try{
      await transaction(async c=>{
        const {rows}=await c.query('SELECT id,attempt FROM outbox WHERE due<=now() ORDER BY due LIMIT 20 FOR UPDATE SKIP LOCKED')
        for(const event of rows){
          ch.sendToQueue(queue,Buffer.from(JSON.stringify(event)),{persistent:true})
          await ch.waitForConfirms()
          await c.query('DELETE FROM outbox WHERE id=$1 AND attempt=$2',[event.id,event.attempt])
        }
      })
    }catch{console.warn('Outbox deferred')}
    setTimeout(relay,150)
  }
  void relay()
  const app=await NestFactory.create(App)
  await app.listen(3040,'0.0.0.0')
}
void start()
