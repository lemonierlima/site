import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {seed,api,indexLedger} from './ledger.mjs'
const db=seed(0)
db.exec('INSERT INTO ledger VALUES(1,1,1,32),(2,1,1,-52),(3,1,365,10),(4,2,1,999)')
indexLedger(db)
const server=api(db).listen(0,'127.0.0.1')
await once(server,'listening')
after(()=>{server.close();db.close()})
const request=(q,method='GET')=>fetch('http://127.0.0.1:'+server.address().port+'/v1/statement?'+q,{method})
const read=async q=>(await request(q)).json()
test('stable pagination across tied dates, signed cents and account isolation',async()=>{
  const a=await read('account=1&limit=2')
  assert.deepEqual(a.rows.map(r=>r.id),[3,2])
  assert.equal(a.pageNetCents,-42)
  const b=await read('account=1&limit=2&cursor='+a.next)
  assert.deepEqual(b.rows.map(r=>r.id),[1])
  assert.equal(b.next,null)
})
test('inclusive date bounds',async()=>assert.equal((await read('account=1&from=1&to=1')).pageNetCents,-20))
test('empty account',async()=>assert.deepEqual((await read('account=3')).rows,[]))
test('GET only',async()=>assert.equal((await request('account=1','POST')).status,405))
for(const q of ['','account=0','account=2&account=1','account=1&limit=101','account=1&from=20&to=10','account=1&cursor=NaN','account=1&cursor=366.1','account=1&to=366','account=1&extra=x'])
  test('reject '+q,async()=>assert.equal((await request(q)).status,400))
