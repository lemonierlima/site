# Integration Hub · Transfer reconciliation

What if the recipient records a credit but loses the reply? This independent lab reserves integer cents once, retries the same transfer ID and reconciles the receiver's record with the local journal. It uses synthetic data only.

## Reproduce

Use Docker Compose on an isolated machine with a fresh project. Demo credentials and unauthenticated endpoints are for loopback only. Start in this directory.

```sh
export COMPOSE_PROFILES=observe
export LOKI_URL=http://loki:3100/loki/api/v1/push
docker compose build hub
docker compose up --no-build -d --wait --wait-timeout 210
docker compose exec -T hub npm test
bash chaos.sh
bash verify.sh
```

Run these drills only on a disposable, empty stack before any manual submissions. They stop containers, expect exact totals, use curl and jq, and generate 1,000 synthetic transfers. To explore manually, open [Operations](http://localhost:3040/console), select lost response and submit. Look up the ID again after five seconds. Stop with docker compose down. To omit Grafana and Loki unset both environment variables and skip verify.sh.

## Transfer lifecycle

```mermaid
flowchart LR
  API -->|reserve and enqueue| PG[(PostgreSQL)]
  PG --> Relay -->|publisher confirms| Q[RabbitMQ quorum]
  Q --> Workers[Two consumers]
  Workers -->|same ID on retry| Receiver
  Receiver --> Receipts[(Receipt table)]
  Workers -->|post or reverse| PG
  Workers -->|final rejection| DLQ
  PG --> Audit[Reconciliation view]
  Audit --> SSE[Operations console]
  API --> Redis
```

POST /settlements accepts id, cents and scenario. GET /settlements/:id reads the projection. GET /audit/:id returns journal entries and the terminal comparison. Duplicate input yields one acceptance and nine repeat acknowledgements in each ten-request test. Changing the amount returns 409.

| Scenario | Destination behavior | Final posting |
| --- | --- | --- |
| normal | accepts immediately | 1 |
| transient | rejects once then accepts | 1 |
| persistent | rejects three times, reserve refunded, message dead-lettered | 0 |
| lost | commits, drops the reply, confirms existing receipt on retry | 1 |

The source wallet starts at 10 billion cents. The reserve moves funds from source to clearing. Finalization moves them to destination or back to source. Each pair commits atomically. The journal rebuilds balances independently of the mutable wallet. The reconciliation view checks terminal entries, clearing, credit, receipt and posting. History records logical outcomes. A network retry uses the same attempt number. Three transport failures open a per-worker circuit for three seconds. Unknown outcomes stay reserved for retry. Only explicit business rejection permits reversal.

## Operations

- [Grafana](http://localhost:3000/d/settlement-hub) shows in-flight transfers, compensations, queue depth, mismatches and Loki logs. Use the local Grafana first-login flow.
- [Jaeger](http://localhost:16686) links each publish span to delivery. Each retry starts a separate trace. Logs exclude amounts and account details.
- [Prometheus](http://localhost:9090/alerts) evaluates zero mismatches, sustained pending work and API availability. Rules have no external paging destination. Pending backlog is a coarse signal, not individual transfer age.
- k6 gates acceptance p95 below one second and checks all responses. The shell separately checks terminal counts, zero pending work and zero reconciliation mismatches. These are lab targets, not production commitments.

## Scope and failure boundaries

The gateway, workers and receiver are separate processes sharing one PostgreSQL instance with separate tables. The design uses a journal for balance replay and SQL read models. The database and primary broker connection remain single points of failure. The chaos drill stops a secondary node, Redis, workers and the receiver. It does not simulate region loss. Queue delivery is at least once. Redis caches final reads for 30 seconds. Loki delivery is best effort. Pending unknown transfers require operational investigation during prolonged outages. The public portfolio is an illustrative model, separate from the local stack.

## Português

O teste compara a reserva, o crédito e o estorno. O cenário de resposta perdida verifica se uma segunda tentativa reconhece o crédito já registrado. O console local permite consultar o histórico pelo identificador. A demonstração é independente dos sistemas bancários reais.
