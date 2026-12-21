const assert=require('node:assert/strict')
const report=require('./run.json')
assert.equal(report.phases.length,6)
assert.equal(report.runs,400)
assert.equal(report.rows,250000)
assert.ok(report.after.some(line=>line.includes('Index Only Scan')))
for(const clients of [1,8,24]){
  const find=indexed=>report.phases.find(r=>r.clients===clients&&r.indexed===indexed)
  const before=find(false), after=find(true)
  assert.ok(after.p95>0 && after.p95<before.p95, 'p95 regression at '+clients)
  assert.ok(after.rps>before.rps,'throughput regression at '+clients)
}
