# Ledger API · Concurrent account statements

[Measured run](sample.json) · [Service](main.ts) · [HTTP contract test](integration.cjs) · [Workload](load.cjs)

When more customers request statements than there are database connections, can a better access path shorten the queue? With 24 clients and eight connections, p95 fell from 83.905 to 13.735 ms. Throughput rose from 349 to 3,428 requests/s. Going from eight to 24 clients on the optimized path gained only 13% throughput while p95 quadrupled. For a latency-sensitive service, test admission limits before growing the pool.

## Run locally

Use a disposable synthetic database only. The Compose credentials are local demo defaults. The API binds to loopback on the host and has no account authentication. Never expose this lab to the internet.

```sh
docker compose up --build -d --wait
curl 'http://127.0.0.1:3030/v1/statement?account=42&limit=3'
docker compose run --rm api npm test
docker compose run --rm api npm run coverage
docker compose run --rm api npm run bench
docker compose down
```

For native Node 24 and PostgreSQL 17, set DATABASE_URL to a dedicated database with schema creation rights. Run npm ci, npm run build, npm test and npm run bench. Tests and benchmarks seed isolated schemas and remove them on completion. The benchmark writes run.json in the working directory (ephemeral in a disposable container). For a persistent native API apply seed.sql then index.sql once to an empty database and run npm start. GET /health checks database readiness. See the [statement contract](../README.md) for pagination and filters.

## Evidence and trade-offs

Six phases, 40 warmups and 400 measured requests each. Closed-loop clients issue one request at a time with no think time. The same 400 first-page queries run at each concurrency level. Every response must be HTTP 200 and match the corresponding baseline body. Latency includes body consumption. Percentiles use nearest rank. Throughput counts completed requests over wall time.

The sample records PostgreSQL 17.12 and Node on one host. The plan changed from parallel sequential scan and sort to index-only scan. The index consumed 7,897,088 bytes and took 104.44 ms to build. Extra write cost remains unmeasured. VACUUM before testing favors index-only reads. Fixed phase order, warm caches, shared load generator and short runs limit extrapolation. No employer data or production SLA is represented.

## Português

A API entrega extratos por conta e período, com paginação estável e valores inteiros em centavos. O teste compara as páginas contra uma consulta independente. O painel usa o arquivo sample.json da execução nativa. Para reproduzir em Docker, use os comandos acima. O banco e as credenciais são exclusivos do laboratório.

## Architecture and observability

```mermaid
flowchart LR
  A[Swagger UI or client] -->|HTTP| B[NestJS]
  B -->|8 pooled connections| C[(PostgreSQL 17)]
  B -->|OTLP HTTP| D[Jaeger]
  E[Prometheus] -->|GET /metrics every 5s| B
  F[GitHub Actions] -->|Compose tests| B
  F --> G[Benchmark artifact]
```

Open [Swagger UI](http://localhost:3030/docs) or [OpenAPI JSON](http://localhost:3030/docs-json). Try account 42. Copy X-Trace-Id from the response into [Jaeger](http://localhost:16686) to compare the HTTP span and its SELECT child. Database span time includes pool wait. The lab samples every statement. Export is enabled when OTEL_EXPORTER_OTLP_TRACES_ENDPOINT is set. No account identifiers or SQL parameters are added to spans.

Send repeated requests, then use [Prometheus](http://localhost:9090) to estimate successful request p95 in seconds over five minutes.

```promql
histogram_quantile(0.95, sum by (le) (rate(ledger_http_duration_seconds_bucket{status="200"}[5m])))
```

Status is the only histogram label to bound cardinality. This server-side estimate differs from the client-side nearest-rank benchmark. The dashboard sample predates instrumentation. See instrumented.json for the native rerun with tracing enabled and network export disabled. For native verification run npm run coverage, npm run bench and node regression.cjs after building. Coverage gates apply to compiled service code (85% lines, 75% branches). The benchmark checks that the covering index is used and improves p95 and throughput against the same run at every concurrency level. Investigate noisy runners before interpreting a failure.

The workflow builds a disposable stack, verifies traces and metrics, and uploads run.json. Vercel handles site previews separately. This workflow does not publish a database or deploy a public API.
