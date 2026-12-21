#!/bin/bash
set -euo pipefail
for i in {1..40}; do
  if curl -fsS localhost:3000/api/health | jq -e '.database=="ok"' &&
    curl -fsS 'localhost:9090/api/v1/query?query=hub_mismatches' | jq -e '.data.result[0].value[1]=="0"' &&
    curl -fsS 'localhost:16686/api/services' | jq -e '.data | index("integration-hub")!=null' &&
    docker compose exec -T hub node -e "fetch('http://loki:3100/loki/api/v1/labels').then(r=>r.json()).then(x=>process.exit(x.data.includes('service')?0:1))"; then exit 0; fi
  sleep 2
done
exit 1
