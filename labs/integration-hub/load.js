import http from 'k6/http'
import {check} from 'k6'
export const options={vus:8,iterations:1000,thresholds:{checks:['rate==1'],http_req_duration:['p(95)<1000']}}
export default function(){
  const id=__ENV.RUN+'-'+__VU+'-'+__ITER
  const r=http.post('http://hub:3040/settlements',JSON.stringify({id,cents:100}),{headers:{'Content-Type':'application/json'}})
  check(r,{'new settlement':x=>x.status===202&&!x.json('duplicate')})
}
