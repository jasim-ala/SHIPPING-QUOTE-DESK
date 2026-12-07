CREATE TABLE demo_visitors (owner TEXT PRIMARY KEY REFERENCES users(id), expires INTEGER NOT NULL, requests INTEGER NOT NULL DEFAULT 0);
CREATE INDEX demo_visitors_expiry ON demo_visitors(expires);
CREATE TABLE demo_budget (id INTEGER PRIMARY KEY CHECK(id=1), day TEXT NOT NULL, requests INTEGER NOT NULL, starts INTEGER NOT NULL);
INSERT INTO demo_budget VALUES(1,'',0,0);
CREATE TRIGGER demo_record_bound BEFORE INSERT ON rfqs WHEN (SELECT count(*) FROM rfqs WHERE owner=NEW.owner)>=12 BEGIN SELECT RAISE(ABORT,'demo_record_limit'); END;
CREATE TRIGGER demo_revision_bound BEFORE UPDATE OF revision ON rfqs WHEN NEW.revision>30 BEGIN SELECT RAISE(ABORT,'demo_revision_limit'); END;
CREATE TRIGGER demo_attempt_bound BEFORE INSERT ON attempts WHEN (SELECT count(*) FROM attempts WHERE rfq_id=NEW.rfq_id)>=40 BEGIN SELECT RAISE(ABORT,'demo_attempt_limit'); END;
