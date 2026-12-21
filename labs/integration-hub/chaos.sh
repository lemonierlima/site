#!/bin/bash
set -euo pipefail
base=http://127.0.0.1:3040
send(){
  curl -fsS "$base/settlements" -H 'Content-Type: application/json' -d "{\"id\":\"$1\",\"cents\":100}"
}
ready(){
  for i in {1..60}; do
    if curl -fsS "$base/audit/$1" | jq -e '.result.state=="posted" and .result.mismatch==false'; then return; fi
    sleep 1
  done
  exit 1
}
docker compose exec -T broker rabbitmqctl cluster_status | grep rabbit@broker3
docker compose stop broker3 cache
docker compose stop worker
send pending
docker start $(docker compose ps -aq worker)
ready pending
curl -fsS "$base/settlements/pending" | jq -e '.postings==1'
docker compose stop destination
for n in {1..6}; do send "paused-$n"; done
sleep 2
curl -fsS "$base/summary" | jq -e '.inflight==6'
docker compose start destination broker3 cache
for n in {1..6}; do ready "paused-$n"; done
docker compose run --rm --no-deps -e RUN=stress k6 run /load.js
for i in {1..90}; do
  if curl -fsS "$base/summary" | jq -e '.posted==1010 and .compensated==1 and .inflight==0 and .mismatches==0'; then exit 0; fi
  sleep 1
done
exit 1
