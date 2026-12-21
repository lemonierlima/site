const test=require('node:test')
const assert=require('node:assert/strict')
const fixture=require('./fixture.cjs')
test('PostgreSQL statement contract',()=>fixture(async(db,base,index)=>{
  await index()
  const get=q=>fetch(base+'/v1/statement?'+q)
  assert.equal((await fetch(base+'/health')).status,200)
  for(const q of ['','account=0','account=1&account=2','account=2&limit=101','account=1&from=2&to=1','account=1&cursor=1.2147483648','account=1&cursor=1.2.3','account=1&to=366','account=1&bad=1'])
    assert.equal((await get(q)).status,400,q)
  for(const account of [1,42,1000]){
    const expected=await db.query('SELECT id,day,cents FROM ledger WHERE account=$1 AND day BETWEEN 30 AND 300 ORDER BY day DESC,id DESC',[account])
    const all=[]
    let next=null
    do{
      const page=await (await get('account='+account+'&from=30&to=300&limit=13'+(next?'&cursor='+next:''))).json()
      assert.equal(page.pageNetCents,page.rows.reduce((n,r)=>n+r.cents,0))
      assert.ok(page.rows.length<=13)
      all.push(...page.rows)
      assert.ok(all.length<=expected.rowCount)
      next=page.next
    }while(next)
    assert.deepEqual(all,expected.rows)
  }
}))
