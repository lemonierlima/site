const {Pool}=require('pg')
const pool=new Pool({connectionString:process.env.DATABASE_URL})
require('node:http').createServer(async(req,res)=>{
  if(req.method!=='POST')return res.writeHead(405).end()
  try{
    let raw=''
    for await(const part of req)raw+=part
    const {id,cents,scenario,attempt}=JSON.parse(raw)
    if(scenario==='persistent'||(scenario==='transient'&&attempt===1))
      return res.writeHead(422).end()
    const saved=await pool.query('INSERT INTO receipts VALUES($1,$2) ON CONFLICT DO NOTHING',[id,cents])
    if(scenario==='lost'&&saved.rowCount)return res.destroy()
    const receipt=await pool.query('SELECT cents FROM receipts WHERE id=$1',[id])
    res.writeHead(receipt.rows[0].cents===cents?200:409).end()
  }catch{res.writeHead(503).end()}
}).listen(3050)
