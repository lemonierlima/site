import 'reflect-metadata'
import {Controller, Get, Module, Query, BadRequestException, Injectable, ServiceUnavailableException} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {Pool} from 'pg'

export const sql = `SELECT id, day, cents FROM ledger
 WHERE account=$1 AND day BETWEEN $2 AND $3 AND (day,id)<($4,$5)
 ORDER BY day DESC,id DESC LIMIT $6`

@Injectable()
export class Store {
  pool = new Pool({connectionString:process.env.DATABASE_URL,max:8,
    connectionTimeoutMillis:5000,statement_timeout:5000})
  constructor(){
    this.pool.on('error',()=>console.error('Idle database connection lost'))
  }
  async onModuleDestroy(){await this.pool.end()}
  async query(query:string,args:number[]=[]){
    try{return (await this.pool.query(query,args)).rows}
    catch{throw new ServiceUnavailableException('Database unavailable')}
  }
}

@Controller()
class Ledger {
  constructor(private store:Store){}
  @Get('health')
  async health(){
    await this.store.query('SELECT id FROM ledger LIMIT 1')
    return {ready:true}
  }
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
@Module({controllers:[Ledger],providers:[Store]})
class App {}
export async function start(port=3030){
  if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL')
  const app=await NestFactory.create(App,{logger:false})
  app.enableShutdownHooks()
  await app.listen(port,process.env.HOST??'127.0.0.1')
  return app
}
if(require.main===module)void start()
