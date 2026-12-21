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

test('OpenAPI, metrics and OTLP trace linkage',async()=>{
  const http=require('node:http')
  const {once}=require('node:events')
  const batches=[]
  const receiver=http.createServer(async(req,res)=>{
    let data=''
    for await(const chunk of req)data+=chunk
    batches.push(JSON.parse(data))
    res.writeHead(200,{'Content-Type':'application/json'})
    res.end('{}')
  }).listen(0,'127.0.0.1')
  await once(receiver,'listening')
  process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT='http://127.0.0.1:'+receiver.address().port+'/v1/traces'
  let traceId
  try{
    await fixture(async(db,base,index)=>{
      await index()
      const spec=await (await fetch(base+'/docs-json')).json()
      const op=spec.paths['/v1/statement'].get
      assert.equal(op.parameters.length,5)
      assert.ok(op.responses['200'].content['application/json'].schema.properties.rows)
      assert.match(await (await fetch(base+'/docs')).text(),/swagger-ui/)
      const response=await fetch(base+'/v1/statement?account=42')
      traceId=response.headers.get('x-trace-id')
      assert.match(traceId,/^[a-f0-9]{32}$/)
      assert.equal(response.status,200)
      await fetch(base+'/v1/statement')
      await db.query('ALTER TABLE ledger RENAME TO offline')
      assert.equal((await fetch(base+'/v1/statement?account=42')).status,503)
      const metrics=await (await fetch(base+'/metrics')).text()
      for(const code of [200,400,503])
        assert.ok(metrics.includes('ledger_http_duration_seconds_count{status="'+code+'"} 1'),metrics)
      assert.doesNotMatch(metrics,/account=/)
    })
    const spans=batches.flatMap(b=>b.resourceSpans.flatMap(r=>r.scopeSpans.flatMap(s=>s.spans)))
    const root=spans.find(s=>s.traceId===traceId&&s.name==='GET /v1/statement')
    assert.ok(spans.some(s=>s.traceId===traceId&&s.parentSpanId===root.spanId&&s.name==='SELECT ledger'))
    assert.doesNotMatch(JSON.stringify(spans),/account=42/)
  }finally{
    delete process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
    receiver.close()
  }
})
