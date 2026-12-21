import {api,seed,indexLedger,sql} from './ledger.mjs'
import {once} from 'node:events'
import {strict as assert} from 'node:assert'
import {cpus,platform,arch} from 'node:os'
import {createHash} from 'node:crypto'

const size=250000, runs=120, warmup=15
const db=seed(size), server=api(db)
server.listen(0,'127.0.0.1')
await once(server,'listening')
async function measure(){
  const plan=db.prepare('EXPLAIN QUERY PLAN '+sql).all(42,1,365,366,1,26).map(r=>r.detail)
  const times=[],responses=[]
  for(let i=-warmup;i<runs;i++){
    const account=1+((i+warmup)*73)%1000
    const url='http://127.0.0.1:'+server.address().port+'/v1/statement?account='+account+'&from='+(1+((i+warmup)%90))
    const start=performance.now()
    const response=await fetch(url)
    const body=await response.text()
    const elapsed=performance.now()-start
    assert.equal(response.status,200)
    if(i>=0){times.push(elapsed);responses.push(body)}
  }
  const sorted=times.toSorted((a,b)=>a-b)
  const percentile=p=>Number(sorted[Math.ceil(p*runs)-1].toFixed(3))
  return {plan,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),
    samplesMs:times.map(t=>Number(t.toFixed(4))),responses}
}
try {
  const {responses,...baseline}=await measure()
  const start=performance.now()
  indexLedger(db)
  const indexBuildMs=Number((performance.now()-start).toFixed(2))
  const {responses:after,...indexed}=await measure()
  assert.deepEqual(after,responses)
  const digest=createHash('sha256').update(JSON.stringify(responses)).digest('hex')
  console.log(JSON.stringify({size,runs,warmup,node:process.version,sqlite:process.versions.sqlite,
    platform:platform()+' '+arch(),cpu:cpus()[0].model,indexBuildMs,digest,baseline,indexed},null,2))
} finally {server.close();db.close()}
