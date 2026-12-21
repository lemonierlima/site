CREATE TABLE ledger (
 id integer PRIMARY KEY,
 account integer NOT NULL CHECK(account BETWEEN 1 AND 1000),
 day integer NOT NULL CHECK(day BETWEEN 1 AND 365),
 cents integer NOT NULL
);
SELECT setseed(0.42);
INSERT INTO ledger
SELECT i,1+floor(random()*1000)::int,1+floor(random()*365)::int,
 floor(random()*200001)::int-100000 FROM generate_series(1,250000) AS i;
ANALYZE ledger;
