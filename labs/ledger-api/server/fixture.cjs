const {readFileSync}=require('node:fs')
const {randomUUID}=require('node:crypto')
const {Client}=require('pg')
const {start}=require('./dist/main')
const read=file=>readFileSync(__dirname+'/'+file,'utf8')
async function fixture(run){
  if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL for a disposable lab database')
  const name='lab_'+randomUUID().replaceAll('-','')
  const original=process.env.DATABASE_URL
  const url=new URL(process.env.DATABASE_URL)
  const client=new Client({connectionString:url.href})
  await client.connect()
  let app
  try{
    await client.query('CREATE SCHEMA '+name)
    await client.query('SET search_path TO '+name)
    await client.query(read('seed.sql'))
    await client.query('VACUUM ANALYZE ledger')
    url.searchParams.set('options','-c search_path='+name)
    process.env.DATABASE_URL=url.href
    app=await start(0)
    const base='http://127.0.0.1:'+app.getHttpServer().address().port
    await run(client,base,()=>client.query(read('index.sql')))
  }finally{
    process.env.DATABASE_URL=original
    if(app)await app.close()
    try{await client.query('DROP SCHEMA IF EXISTS '+name+' CASCADE')}
    finally{await client.end()}
  }
}
module.exports=fixture
