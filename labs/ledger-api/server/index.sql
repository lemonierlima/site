CREATE INDEX statement_idx ON ledger(account,day DESC,id DESC) INCLUDE(cents);
