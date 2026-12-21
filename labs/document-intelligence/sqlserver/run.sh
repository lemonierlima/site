#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export MSSQL_SA_PASSWORD="Demo!9$(openssl rand -hex 16)"
id=$(docker run -d --rm -e ACCEPT_EULA=Y -e MSSQL_PID=Developer -e MSSQL_SA_PASSWORD mcr.microsoft.com/mssql/server:2022-latest)
trap 'docker stop "$id" >/dev/null' EXIT
query() {
  docker exec -i -e SQLCMDPASSWORD="$MSSQL_SA_PASSWORD" "$id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -r1 "$@"
}
for i in {1..60}; do
  if query -l 2 -Q 'SELECT 1' >/dev/null 2>&1; then break; fi
  sleep 2
done
{ python3 -c "import json; print(\"DECLARE @ocr nvarchar(max)=N'\"+json.dumps(json.load(open('../report.json')),indent=2).replace(chr(39),chr(39)*2)+\"';\")"
  cat queue.sql
} | query 2>&1 | tee /dev/stderr | python3 verify.py
