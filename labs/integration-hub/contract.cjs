const test=require('node:test')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {setTimeout:wait}=require('node:timers/promises')
const {connect}=require('amqplib')
const url='http://127.0.0.1:3040/settlements'
const send=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
test('invalid input',async()=>assert.equal((await send({id:'bad',cents:-1})).status,400))
for(const [scenario,history] of Object.entries({normal:['posted'],lost:['posted'],transient:['retry','posted'],persistent:['retry','retry','dead']})){
  test(scenario,async()=>{
    const id=randomUUID()
    const body={id,cents:12345,scenario}
    const requests=await Promise.all(Array.from({length:10},()=>send(body)))
    const results=await Promise.all(requests.map(r=>{assert.equal(r.status,202);return r.json()}))
    assert.equal(results.filter(r=>!r.duplicate).length,1)
    assert.equal((await send({...body,cents:1})).status,409)
    let item
    for(let i=0;i<80;i++){
      item=await (await fetch(url+'/'+id)).json()
      if(['dead','posted'].includes(item.state))break
      await wait(200)
    }
    const audit=await (await fetch('http://127.0.0.1:3040/audit/'+id)).json()
    assert.equal(audit.result?.mismatch,false)
    assert.equal(audit.entries.length,4)
    assert.equal(audit.entries.reduce((sum,e)=>sum+e.amount,0),0)
    assert.deepEqual(item.history,history)
    assert.equal(item.postings,scenario==='persistent'?0:1)
    assert.deepEqual(await (await fetch(url+'/'+id)).json(),item)
    if(scenario==='persistent'){
      const broker=await connect(process.env.AMQP_URL)
      try{
        const channel=await broker.createChannel()
        let found=false
        for(let i=0;i<50&&!found;i++){
          const msg=await channel.get('settlements.v1.dead',{noAck:false})
          if(msg)found=JSON.parse(msg.content.toString()).id===id
          else await wait(100)
        }
        assert.ok(found)
      }finally{await broker.close()}
    }
  })
}
test('operations read model and journal replay',async()=>{
  const base='http://127.0.0.1:3040'
  const read=async()=> (await fetch(base+'/summary')).json()
  const totals=await read()
  assert.equal(totals.mismatches,0)
  assert.match(await (await fetch(base+'/metrics')).text(),/hub_mismatches 0/)
  assert.match(await (await fetch(base+'/console')).text(),/EventSource/)
  const response=await fetch(base+'/events',{signal:AbortSignal.timeout(8000)})
  const reader=response.body.getReader()
  let frame=''
  while(!frame.includes('mismatches'))frame+=new TextDecoder().decode((await reader.read()).value)
  await reader.cancel()
})
