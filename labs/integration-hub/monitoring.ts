import {Pool} from 'pg'
import {interval,exhaustMap,map} from 'rxjs'

export async function snapshot(db:Pool){
  return (await db.query(`SELECT
    (SELECT count(*)::int FROM outbox) backlog,
    (SELECT count(*)::int FROM settlements WHERE state IN ('pending','retry')) inflight,
    count(*) FILTER(WHERE state='posted')::int posted,
    count(*) FILTER(WHERE state='dead')::int compensated,
    (count(*) FILTER(WHERE mismatch) + (SELECT count(*) FROM replayed_balances r JOIN wallet w ON r.account=w.name WHERE r.balance<>w.balance))::int mismatches,
    (SELECT balance FROM wallet WHERE name='source') balance
    FROM reconciliation`)).rows[0]
}
export function stream(db:Pool){
  return interval(2000).pipe(exhaustMap(()=>snapshot(db)),map(data=>({data})))
}
export async function metrics(db:Pool){
  return Object.entries(await snapshot(db)).map(([k,v])=>'hub_'+k+' '+v+'\n').join('')
}
