# Integration Hub | Settlement reconciliation

A payment partner may repeat a confirmation after a timeout. One settlement must produce at most one posting. This independent synthetic lab exercises concurrent duplicates, recovery and isolation with NestJS, RabbitMQ, PostgreSQL, Redis and OpenTelemetry.

```mermaid
flowchart LR
  Partner -->|POST| API
  API -->|single transaction| Outbox[(Settlement and outbox)]
  Outbox --> Relay -->|confirmed publish| RabbitMQ
  RabbitMQ --> Consumer
  Consumer -->|success| Postings[(Unique postings)]
  Consumer -->|scheduled retry| Outbox
  Consumer -->|reject| DLQ
  Consumer --> Jaeger
  API -->|terminal reads| Redis
```

## Run with Docker Compose

From labs/integration-hub on an isolated demo machine:

```sh
docker compose up --build -d --wait
docker compose exec -T hub npm test
curl -H 'Content-Type: application/json' -d '{"id":"demo-42","cents":12345,"scenario":"transient"}' http://localhost:3040/settlements
curl http://localhost:3040/settlements/demo-42
```

Repeat the GET after two seconds. Inspect settlement.consume spans at http://localhost:16686. Stop with docker compose down. Use only synthetic inputs. The stack uses disposable credentials, local ports and no user authentication.

| Scenario | Expected history | Postings |
| --- | --- | ---: |
| normal | posted | 1 |
| transient | retry → posted | 1 |
| persistent | retry → retry → dead | 0 |

The contract sends ten concurrent submissions per scenario. An identical repeat returns HTTP 202 with duplicate=true. Changing cents or scenario for that ID returns 409. The persistent case checks the message ID in the dead-letter queue on a fresh broker.

## Failure boundaries

The outbox commits with the settlement. A crash after broker confirmation can republish a message. The consumer locks the settlement row, checks the next attempt and commits the posting and history before acknowledgement. A primary key provides a second guard. Retry delays are one and two seconds. PostgreSQL is authoritative. Redis caches final reads for 30 seconds.

This is an at-least-once lab with one application process. The simulated destination is a local table. External payment providers require their own idempotency support and reconciliation. A single broker and its dead-letter routing do not guarantee recovery from storage loss. Infrastructure errors requeue separately from the three simulated business attempts.

## Português

O laboratório simula confirmações repetidas de pagamento. A chave da liquidação impede duplicidade. Uma falha temporária permite nova tentativa e uma falha persistente envia a mensagem para análise. Os três cenários são independentes da experiência profissional com mais de 70 integrações.
