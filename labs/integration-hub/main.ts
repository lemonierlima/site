import 'reflect-metadata'
import {resourceFromAttributes} from '@opentelemetry/resources'
import {Sse,Header} from '@nestjs/common'
import {snapshot,stream,metrics} from './monitoring'
import {ROOT_CONTEXT,trace} from '@opentelemetry/api'
import {Controller,Module,Get,Post,Body,Param,BadRequestException,ConflictException,NotFoundException,HttpCode} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {Pool,PoolClient} from 'pg'
import {connect} from 'amqplib'
import {createClient} from 'redis'
import {readFileSync} from 'node:fs'
import {NodeTracerProvider,AlwaysOnSampler,BatchSpanProcessor} from '@opentelemetry/sdk-trace-node'
import {OTLPTraceExporter} from '@opentelemetry/exporter-trace-otlp-http'
import {SpanStatusCode} from '@opentelemetry/api'

const provider=new NodeTracerProvider({resource:resourceFromAttributes({'service.name':process.env.OTEL_SERVICE_NAME||'integration-hub'}),sampler:new AlwaysOnSampler(),spanProcessors:[
  new BatchSpanProcessor(new OTLPTraceExporter({url:process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT}))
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
  @Get('console') @Header('Content-Type','text/html')
  dashboard(){return readFileSync('console.html','utf8')}
  @Get('summary')
  summary(){return snapshot(db)}
  @Sse('events')
  events(){return stream(db)}
  @Get('metrics')
  @Header('Content-Type','text/plain; version=0.0.4')
  scrape(){return metrics(db)}
  @Get('audit/:id')
  async audit(@Param('id') id:string){
    const result=await db.query('SELECT * FROM reconciliation WHERE id=$1',[id])
    const entries=await db.query('SELECT stage,account,amount,recorded FROM journal WHERE id=$1 ORDER BY recorded,account',[id])
    return {result:result.rows[0],entries:entries.rows}
  }
  @Get('health')
  health(){return {ready:true}}
  @Post('settlements') @HttpCode(202)
  async submit(@Body() body:any){
    const {id,cents,scenario='normal'}=body??{}
    if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,60}$/.test(id)||
      !Number.isInteger(cents)||cents<1||cents>100000000||
      !['normal','transient','persistent','lost'].includes(scenario))throw new BadRequestException()
    return transaction(async c=>{
      const created=await c.query('INSERT INTO settlements(id,cents,scenario) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,cents,scenario])
      if(created.rowCount){
        const debit=await c.query("UPDATE wallet SET balance=balance-$1 WHERE name='source' AND balance>=$1",[cents])
        if(!debit.rowCount)throw new ConflictException('Insufficient balance')
        await c.query("SELECT move_funds($1,'reserve','source','clearing',$2)",[id,cents])
        await c.query('INSERT INTO outbox(id,attempt) VALUES($1,1)',[id])
      }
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

let failures=0, openUntil=0
async function deliver(row:any,attempt:number){
  if(Date.now()<openUntil)throw Error('Circuit open')
  try{
    const response=await fetch('http://destination:3050',{method:'POST',
      body:JSON.stringify({...row,attempt}),signal:AbortSignal.timeout(1500)})
    if(![200,422].includes(response.status))throw Error('Uncertain delivery')
    failures=0
    return response.status===422
  }catch(error){
    if(++failures>=3)openUntil=Date.now()+3000
    throw error
  }
}
async function processEvent(id:string,attempt:number){
  return transaction(async c=>{
    const row=(await c.query('SELECT * FROM settlements WHERE id=$1 FOR UPDATE',[id])).rows[0]
    if(row?.state==='dead'&&row.attempt===attempt)return 'dead'
    if(!row||row.attempt+1!==attempt||!['pending','retry'].includes(row.state))return 'duplicate'
    let failed
    try{failed=await deliver(row,attempt)}
    catch{
      // Keep the reservation. A timeout cannot establish rejection.
      await c.query("INSERT INTO outbox VALUES($1,$2,now()+interval '4 seconds') ON CONFLICT(id,attempt) DO UPDATE SET due=excluded.due",[id,attempt])
      return 'uncertain'
    }
    const state=!failed?'posted':attempt===3?'dead':'retry'
    if(state==='dead'){
      await c.query("SELECT move_funds($1,'refund','clearing','source',$2)",[id,row.cents])
      await c.query("UPDATE wallet SET balance=balance+$1 WHERE name='source'",[row.cents])
    }
    if(state==='posted')await c.query("SELECT move_funds($1,'credit','clearing','destination',$2)",[id,row.cents])
    if(state==='posted')await c.query('INSERT INTO postings VALUES($1,$2)',[id,row.cents])
    if(state==='retry')await c.query("INSERT INTO outbox VALUES($1,$2,now()+$3*interval '1 second')",[id,attempt+1,2**(attempt-1)+Math.random()*.3])
    await c.query('UPDATE settlements SET state=$2,attempt=$3 WHERE id=$1',[id,state,attempt])
    await c.query('INSERT INTO history(id,attempt,outcome) VALUES($1,$2,$3)',[id,attempt,state])
    return state
  })
}
async function start(){
  if(!process.env.WORKER)await db.query(readFileSync('schema.sql','utf8'))
  void cache.connect().catch(()=>{})
  const connection=await connect(process.env.AMQP_URL!)
  connection.on('close',()=>process.exit(1))
  const ch=await connection.createConfirmChannel()
  ch.on('close',()=>process.exit(1))
  await ch.assertQueue(dead,{durable:true,arguments:{'x-queue-type':'quorum'}})
  await ch.assertQueue(queue,{durable:true,arguments:{'x-queue-type':'quorum'},deadLetterExchange:'',deadLetterRoutingKey:dead})
  await ch.prefetch(8)
  if(process.env.WORKER)await ch.consume(queue,async msg=>{
    if(!msg)return
    const parent=msg.properties.headers?.parent
    const span=tracer.startSpan('settlement.consume',{},parent?trace.setSpanContext(ROOT_CONTEXT,JSON.parse(parent)):ROOT_CONTEXT)
    try{
      const {id,attempt}=JSON.parse(msg.content.toString())
      const state=await processEvent(id,attempt)
      span.setAttributes({attempt,outcome:state})
      console.log(JSON.stringify({attempt,state,trace:span.spanContext().traceId}))
      if(process.env.LOKI_URL)void fetch(process.env.LOKI_URL,{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(1500),body:JSON.stringify({streams:[{stream:{service:"hub"},values:[[Date.now()+"000000",JSON.stringify({attempt,state,trace:span.spanContext().traceId})]]}]})}).catch(()=>{})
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
          const span=tracer.startSpan('settlement.publish')
          try{
            ch.sendToQueue(queue,Buffer.from(JSON.stringify(event)),{persistent:true,headers:{parent:JSON.stringify(span.spanContext())}})
            await ch.waitForConfirms()
          }finally{span.end()}
          await c.query('DELETE FROM outbox WHERE id=$1 AND attempt=$2',[event.id,event.attempt])
        }
      })
    }catch{console.warn('Outbox deferred')}
    setTimeout(relay,150)
  }
  if(process.env.WORKER)return
  void relay()
  const app=await NestFactory.create(App)
  await app.listen(3040,'0.0.0.0')
}
void start()
