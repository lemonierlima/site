import 'reflect-metadata'
import {Controller, Get, Module, Query, BadRequestException, Injectable, ServiceUnavailableException} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {Telemetry} from './telemetry'
import {Header} from '@nestjs/common'
import {SwaggerModule,DocumentBuilder,ApiQuery,ApiResponse,ApiExcludeEndpoint} from '@nestjs/swagger'
import {Pool} from 'pg'

export const sql = `SELECT id, day, cents FROM ledger
 WHERE account=$1 AND day BETWEEN $2 AND $3 AND (day,id)<($4,$5)
 ORDER BY day DESC,id DESC LIMIT $6`

@Injectable()
export class Store {
  pool = new Pool({connectionString:process.env.DATABASE_URL,max:8,
    connectionTimeoutMillis:5000,statement_timeout:5000})
  constructor(private telemetry:Telemetry){
    this.pool.on('error',()=>console.error('Idle database connection lost'))
  }
  async onModuleDestroy(){await this.pool.end()}
  async query(query:string,args:number[]=[]){
    try{return (await this.telemetry.database(()=>this.pool.query(query,args))).rows}
    catch{throw new ServiceUnavailableException('Database unavailable')}
  }
}

@Controller()
class Ledger {
  constructor(private store:Store,private telemetry:Telemetry){}
  @ApiExcludeEndpoint()
  @Get('metrics')
  @Header('Content-Type','text/plain; version=0.0.4; charset=utf-8')
  metrics(){return this.telemetry.registry.metrics()}
  @Get('health')
  async health(){
    await this.store.query('SELECT id FROM ledger LIMIT 1')
    return {ready:true}
  }
  @ApiQuery({name:'account',schema:{type:'integer',minimum:1,maximum:1000,example:42}})
  @ApiQuery({name:'from',required:false,schema:{type:'integer',minimum:1,maximum:365,default:1}})
  @ApiQuery({name:'to',required:false,schema:{type:'integer',minimum:1,maximum:365,default:365}})
  @ApiQuery({name:'limit',required:false,schema:{type:'integer',minimum:1,maximum:100,default:25}})
  @ApiQuery({name:'cursor',required:false,type:String,description:'Use next from the preceding page with the same filters.'})
  @ApiResponse({status:400,description:'Invalid filters or cursor'})
  @ApiResponse({status:503,description:'Database unavailable'})
  @ApiResponse({status:200,description:'Statement page, newest first',schema:{
    type:'object',required:['account','pageNetCents','next','rows'],properties:{
      account:{type:'integer'},pageNetCents:{type:'integer'},next:{type:'string',nullable:true},
      rows:{type:'array',items:{type:'object',required:['id','day','cents'],properties:{
        id:{type:'integer'},day:{type:'integer'},cents:{type:'integer'}
      }}}
    }
  }})
  @Get('v1/statement')
  async statement(@Query() q:Record<string,unknown>){
    const invalid=():never=>{throw new BadRequestException('Invalid statement parameters')}
    for(const k of Object.keys(q))
      if(!['account','from','to','limit','cursor'].includes(k))invalid()
    function num(raw:unknown,max:number){
      if(typeof raw!=='string'||!/^[1-9]\d*$/.test(raw)||Number(raw)>max)return invalid()
      return Number(raw)
    }
    const account=num(q.account,1000), from=num(q.from??'1',365)
    const to=num(q.to??'365',365), limit=num(q.limit??'25',100)
    if(from>to)invalid()
    let day=366,id=1
    if(q.cursor!==undefined){
      if(typeof q.cursor!=='string')return invalid()
      const parts=q.cursor.split('.')
      if(parts.length!==2)invalid()
      day=num(parts[0],to)
      id=num(parts[1],2147483647)
      if(day<from)invalid()
    }
    const rows=await this.store.query(sql,[account,from,to,day,id,limit+1])
    const more=rows.length>limit
    if(more)rows.pop()
    const last=rows.at(-1)
    return {account,rows,pageNetCents:rows.reduce((n,r)=>n+r.cents,0),
      next:more?last.day+'.'+last.id:null}
  }
}
@Module({controllers:[Ledger],providers:[Store,Telemetry]})
class App {}
export async function start(port=3030){
  if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL')
  const app=await NestFactory.create(App,{logger:false})
  app.use(app.get(Telemetry).observe)
  const spec=SwaggerModule.createDocument(app,new DocumentBuilder()
    .setTitle('Ledger API').setDescription('Synthetic statements · signed integer cents · inclusive day of year')
    .setVersion('1.0').build())
  SwaggerModule.setup('docs',app,spec)
  app.enableShutdownHooks()
  await app.listen(port,process.env.HOST??'127.0.0.1')
  return app
}
if(require.main===module)void start()
