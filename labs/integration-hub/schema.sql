CREATE TABLE IF NOT EXISTS settlements(
 id text PRIMARY KEY, cents integer NOT NULL CHECK(cents>0),
 scenario text NOT NULL CHECK(scenario IN ('normal','transient','persistent','lost')),
 state text NOT NULL DEFAULT 'pending', attempt int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS outbox(
 id text REFERENCES settlements, attempt int, due timestamptz DEFAULT now(),
 PRIMARY KEY(id,attempt)
);
CREATE TABLE IF NOT EXISTS postings(id text PRIMARY KEY REFERENCES settlements,cents integer NOT NULL);
CREATE TABLE IF NOT EXISTS history(
 id text REFERENCES settlements, attempt int, outcome text NOT NULL, recorded timestamptz DEFAULT now(),
 PRIMARY KEY(id,attempt)
);

CREATE TABLE IF NOT EXISTS wallet(name text PRIMARY KEY, balance bigint CHECK(balance>=0));
INSERT INTO wallet VALUES('source',10000000000) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS journal(
 id text REFERENCES settlements, stage text, account text, amount integer NOT NULL,
 recorded timestamptz DEFAULT now(), PRIMARY KEY(id,stage,account)
);
CREATE TABLE IF NOT EXISTS receipts(id text PRIMARY KEY,cents int NOT NULL);
CREATE OR REPLACE FUNCTION move_funds(ref text,step text,src text,dst text,n integer)
RETURNS void LANGUAGE sql AS $$
 INSERT INTO journal(id,stage,account,amount) VALUES(ref,step,src,-n),(ref,step,dst,n);
$$;
CREATE OR REPLACE VIEW reconciliation AS
SELECT s.id,s.state,s.cents,
 COALESCE(j.net,0) AS net,
 (COALESCE(j.net,0)<>0 OR j.lines IS DISTINCT FROM 4::bigint OR
 COALESCE(j.clearing,0)<>0 OR
 CASE WHEN s.state='posted' THEN
   r.cents IS DISTINCT FROM s.cents OR p.cents IS DISTINCT FROM s.cents
   OR j.dest IS DISTINCT FROM s.cents OR j.src IS DISTINCT FROM -s.cents
 ELSE r.id IS NOT NULL OR p.id IS NOT NULL OR j.src IS DISTINCT FROM 0::bigint END) AS mismatch
FROM settlements s LEFT JOIN receipts r USING(id) LEFT JOIN postings p USING(id)
LEFT JOIN LATERAL (
 SELECT count(*) lines,sum(amount) net,sum(amount) FILTER(WHERE account='source') src,
 sum(amount) FILTER(WHERE account='clearing') clearing,
 sum(amount) FILTER(WHERE account='destination') dest FROM journal WHERE id=s.id
) j ON true WHERE s.state IN ('posted','dead');
CREATE OR REPLACE VIEW replayed_balances AS
SELECT account, SUM(amount) + CASE WHEN account='source' THEN 10000000000 ELSE 0 END AS balance
FROM journal GROUP BY account;
