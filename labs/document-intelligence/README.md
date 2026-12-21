# Document Intelligence | Invoice review

**A high OCR score can still hide a billing error.** Invoice 234501 reads 121.00 plus 12.00, with 138.00 printed as the total. The service routes the 5.00 discrepancy to review and retains the original evidence.

[Recorded run](report.json) · [Extraction rules](engine.py) · [Review API](app.py) · [Tests](test_lab.py)

## Evidence

The recorded run used 30 generated PNG invoices, one English template, four font sizes and three equally represented scenarios. All 30 transcriptions matched the generated lines. Ten passed validation. Ten arithmetic mismatches and ten missing taxes went to review. The lowest Tesseract word score is a heuristic, not a calibrated probability. No external invoices, scans, savings estimates or production accuracy claims are included.

## Architecture

```mermaid
flowchart LR
  PNG --> FastAPI --> OCR[Tesseract]
  OCR --> Rules[Integer cents and field checks]
  FastAPI --> S3[Moto S3 via MinIO SDK]
  Rules --> PostgreSQL
  PostgreSQL --> Review[Human decision]
  Review --> Audit[Immutable decision via API]
  Rules -. flag names only .-> Ollama
```

## Run on a fresh local stack

Use disposable synthetic documents only. Local demo credentials, no authentication, no public service. Docker Compose and curl are required. Run in this directory.

```sh
docker compose up --build -d --wait
docker compose exec -T api python -m unittest -v
docker compose exec -T api python benchmark.py
docker compose exec -T api python -c 'from benchmark import invoice; import sys; sys.stdout.buffer.write(invoice(4)[0])' > example.png
curl --data-binary @example.png -H 'Content-Type: image/png' localhost:8060/invoices
curl localhost:8060/review
```

The default object store is a local S3 emulator. For MinIO set S3_ENDPOINT, ACCESS and SECRET on the API to match an isolated HTTP test instance.

Visit http://localhost:8060/docs for the decision endpoint. POST /review/{key} accepts a decision of confirmed or rejected and a reason. GET /invoices/{key} returns the extraction and review trail. Identical bytes share a content key. A different scan of the same invoice requires a separate business-level duplicate check. A storage write can leave an orphan if the database write fails. No transfers or payments are executed.

Optional local explanations require an Ollama model available to the container. Set OLLAMA_MODEL to its name, run docker compose --profile llm up -d and docker compose exec ollama ollama pull "$OLLAMA_MODEL". POST /explain/{key} sends only rule flags. Model output cannot change decisions. The automated benchmark runs without model downloads. Stop with docker compose --profile llm down.

## Economics

For N documents, manual cost M per item, processing cost P, reviewed fraction R, human review cost H and fixed cost F, monthly net savings = N × (M − P − R × H) − F. The 20/30 review share is intentionally constructed. Estimate R on representative inputs before modeling a real deployment.

## Português

A conferência separa qualidade de leitura e consistência dos valores. O exemplo 234501 tem diferença de R$ 5,00 mesmo com leitura correta. O painel do portfólio usa resultados gravados. O percentual de economia do case profissional pertence a outra iniciativa.

## SQL Server 2022 | Cost of fetching the next 50 reviews

Run `bash labs/document-intelligence/sqlserver/run.sh` from the repository root with Docker on x86-64, Python 3 and OpenSSL. The script accepts the SQL Server Developer EULA for a disposable local test, exposes no ports and removes the container on exit.

[Queue procedure and test](sqlserver/queue.sql) · [I/O regression gate](sqlserver/verify.py)

The SQL lab consumes the recorded OCR JSON, independently checks the three arithmetic scenarios and expands them into one million synthetic events for 20 tenants. Only a fraction of flagged items remain open. This models a backlog, not a million OCR calls. PostgreSQL remains the API store.

The same procedure retrieves the first 50 pending records for tenant 7 on January 6, 2026, ordered by time and ID. The half-open range avoids a function on the timestamp. A literal pending flag makes the filtered index eligible. Equality on tenant precedes the time range. Including invoice and amount avoids fetching the wide evidence column. The trade-off is extra storage and maintenance as reviews close. The test reports both index sizes.

The procedure runs once per design with MAXDOP 1 and no forced index. Compare Inbox logical reads from STATISTICS IO, excluding temporary tables and index construction. Two EXCEPT checks protect result equivalence. For further analysis inspect actual plans in SSMS for sorting, lookups and estimated versus actual rows. Repeat for different queue densities before adopting the index. This experiment does not establish latency or throughput in production.
