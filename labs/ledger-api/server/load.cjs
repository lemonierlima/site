const assert=require('node:assert/strict')
const fixture=require('./fixture.cjs')
const {sql}=require('./dist/main')
const {writeFileSync}=require('node:fs')
const runs=400, warmup=40
fixture(async(db,base,index)=>{
  const report={postgres:(await db.query('SHOW server_version')).rows[0].server_version,
    node:process.version,runs,warmup,rows:250000,pool:8,phases:[]}
  const reference=[]
  async function phase(indexed,clients){
    const times=[]
    async function batch(count,record){
      let cursor=0
      await Promise.all(Array.from({length:clients},async()=>{
        while(cursor<count){
          const i=cursor++
          const url=base+'/v1/statement?account='+(1+i*73%1000)+'&from='+(1+i%90)
          const start=performance.now()
          const response=await fetch(url,{signal:AbortSignal.timeout(10000)})
          const body=await response.text()
          const elapsed=performance.now()-start
          assert.equal(response.status,200)
          if(record){
            if(reference[i]===undefined)reference[i]=body
            assert.equal(body,reference[i])
            times.push(elapsed)
          }
        }
      }))
    }
    await batch(warmup,false)
    const start=performance.now()
    await batch(runs,true)
    const rps=Math.round(1000*runs/(performance.now()-start))
    times.sort((a,b)=>a-b)
    const p=n=>+times[Math.ceil(n*runs)-1].toFixed(3)
    const row={indexed,clients,rps,p50:p(.5),p95:p(.95),p99:p(.99)}
    console.log(row)
    report.phases.push(row)
  }
  async function plan(){
    return (await db.query('EXPLAIN (ANALYZE,BUFFERS) '+sql,[42,1,365,366,1,26])).rows.map(r=>r['QUERY PLAN'])
  }
  report.before=await plan()
  for(const c of [1,8,24])await phase(false,c)
  const start=performance.now()
  await index()
  report.buildMs=+(performance.now()-start).toFixed(2)
  report.indexBytes=+(await db.query("SELECT pg_relation_size('statement_idx') AS n")).rows[0].n
  report.after=await plan()
  for(const c of [1,8,24])await phase(true,c)
  writeFileSync('run.json',JSON.stringify(report,null,2)+'\n')
})
