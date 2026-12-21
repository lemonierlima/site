CREATE TABLE IF NOT EXISTS settlements(
 id text PRIMARY KEY, cents integer NOT NULL CHECK(cents>0),
 scenario text NOT NULL CHECK(scenario IN ('normal','transient','persistent')),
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
