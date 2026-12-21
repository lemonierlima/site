import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

export function seed(size=250000) {
  const db=new DatabaseSync(':memory:')
  db.exec(`CREATE TABLE ledger(
    id INTEGER PRIMARY KEY, account INTEGER NOT NULL,
    day INTEGER NOT NULL, cents INTEGER NOT NULL
  ) STRICT; BEGIN`)
  const insert=db.prepare('INSERT INTO ledger VALUES(?,?,?,?)')
  let state=42
  const random=n=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state/4294967296*n)
  }
  for(let id=1;id<=size;id++)
    insert.run(id,random(1000)+1,random(365)+1,random(200001)-100000)
  db.exec('COMMIT')
  return db
}

export function indexLedger(db) {
  db.exec('CREATE INDEX statement_idx ON ledger(account, day DESC, id DESC, cents)')
}

export const sql=`SELECT id,day,cents FROM ledger
 WHERE account=? AND day BETWEEN ? AND ?
 AND (day,id)<(?,?)
 ORDER BY day DESC,id DESC LIMIT ?`

function statement(db,params) {
  const allowed=['account','from','to','limit','cursor']
  for(const key of params.keys())
    if(!allowed.includes(key)||params.getAll(key).length!==1) return null
  function integer(key,fallback,max){
    const raw=params.get(key)??String(fallback)
    return /^[1-9]\d*$/.test(raw)&&Number(raw)<=max?Number(raw):0
  }
  const account=integer('account',0,1000), from=integer('from',1,365)
  const to=integer('to',365,365), limit=integer('limit',25,100)
  if(!account||!from||from>to||!limit)return null
  let day=366,id=1
  if(params.has('cursor')){
    const fields=params.get('cursor').split('.')
    if(fields.length!==2||fields.some(x=>!/^[1-9]\d*$/.test(x)))return null
    ;[day,id]=fields.map(Number)
    if(day<from||day>to||!Number.isSafeInteger(id))return null
  }
  const rows=db.prepare(sql).all(account,from,to,day,id,limit+1)
  const more=rows.length>limit
  if(more)rows.pop()
  const last=rows.at(-1)
  return {account,rows,pageNetCents:rows.reduce((n,r)=>n+r.cents,0),
    next:more?last.day+'.'+last.id:null}
}

export function api(db){
  return createServer((req,res)=>{
    function reply(status,body){
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(body))
    }
    try {
      const url=new URL(req.url,'http://localhost')
      if(req.method!=='GET')return reply(405,{error:'GET only'})
      if(url.pathname!=='/v1/statement')return reply(404,{error:'Unknown route'})
      const result=statement(db,url.searchParams)
      return result?reply(200,result):reply(400,{error:'Invalid statement parameters'})
    } catch {return reply(500,{error:'Request failed'})}
  })
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const db=seed()
  indexLedger(db)
  api(db).listen(3030,'127.0.0.1',()=>console.log('http://127.0.0.1:3030/v1/statement?account=42'))
}
