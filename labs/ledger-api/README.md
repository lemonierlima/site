# Ledger API | Faster account statements
 
**[Explore the NestJS and PostgreSQL concurrent benchmark](server/README.md)**

[Português](#em-português) · [Raw measurements and query plans](results.json) · [HTTP service](ledger.mjs) · [Tests](ledger.test.mjs)

A customer opens a statement filtered by account and date. How much work does the database do to show the latest 25 entries? This independent experiment uses 250,000 synthetic postings across 1,000 accounts. No employer code, customer records or production measurements are used.

| Local HTTP latency | Table scan | Covering index |
| --- | ---: | ---: |
| Median | 8.445 ms | 0.463 ms |
| p95 | 9.957 ms | 1.085 ms |
| p99 | 10.459 ms | 2.983 ms |

**120 of 120 response bodies matched byte for byte.** Index creation took 127.48 ms in this run. These values describe the committed sample only.

## Reproduce

Node.js 24, no npm packages. Run from this directory.

```sh
node --test
node benchmark.mjs > my-run.json
node ledger.mjs
```

From a second terminal, try a three-entry page.

```sh
curl 'http://127.0.0.1:3030/v1/statement?account=42&from=1&to=365&limit=3'
```

GET /v1/statement requires account (1–1000). Inclusive day-of-year bounds default to 1 and 365. Limit is 1–100, default 25. Append &cursor= followed by the returned next value, retaining the same filters. Stop at null. Signed amounts are integer cents. pageNetCents sums only that page. Invalid filters return 400.

## Why the plan changes

The baseline scans every row and sorts matches in a temporary B-tree. The index starts with account for equality, then day and id descending for bounded traversal and deterministic pagination. Including cents lets SQLite satisfy the projection from the index alone. The cursor excludes the last returned pair, even when entries share a date.

This trades extra storage and index maintenance on writes for cheaper reads. Measure write latency and disk usage before adopting it on a write-heavy ledger.

## Measurement boundaries

The benchmark seeds one in-memory SQLite database deterministically, starts a loopback HTTP server and runs the same SQL before and after creating the index. Each phase warms up with 15 requests then records 120 sequential first-page requests with varying accounts and lower date bounds. Timings include HTTP through body consumption. Percentiles use nearest rank. An exact response comparison must pass before the script prints JSON.

The fixed order can favor the second phase. Host load, caches and runtime warmup affect timings. This single-process synchronous demo has no authentication, durable storage or concurrent load test. Keep it local and synthetic. Production planning would require access controls, representative workload replay and repeated trials.

## Em português

O experimento mede a consulta de extratos por conta e período. Mantive a consulta e os dados iguais e alterei apenas o índice entre as duas fases. O plano de execução mostra por que a busca passou a dispensar a ordenação temporária. Os testes cobrem paginação, datas empatadas, filtros, isolamento por conta e valores negativos.

Os resultados acima são de uma execução local com dados sintéticos. O histórico profissional apresentado no portfólio é independente deste experimento. Para reproduzir, execute os três comandos da seção Reproduce com Node.js 24.
