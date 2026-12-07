CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window INTEGER NOT NULL, count INTEGER NOT NULL);
CREATE TABLE rfqs (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, raw TEXT NOT NULL,
 fields TEXT NOT NULL, issues TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('clarification','review','approved')),
 revision INTEGER NOT NULL DEFAULT 1, approved_revision INTEGER,
 mutation TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX rfqs_owner ON rfqs(owner, updated_at);
CREATE TABLE revisions (
 rfq_id TEXT NOT NULL REFERENCES rfqs(id), revision INTEGER NOT NULL, fields TEXT NOT NULL, issues TEXT NOT NULL,
 PRIMARY KEY(rfq_id, revision)
);
CREATE TABLE events (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, rfq_id TEXT NOT NULL REFERENCES rfqs(id),
 action TEXT NOT NULL, revision INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX events_owner ON events(owner, created_at);
CREATE TABLE deals (
 id TEXT PRIMARY KEY, rfq_id TEXT NOT NULL UNIQUE REFERENCES rfqs(id), owner TEXT NOT NULL,
 stage TEXT NOT NULL DEFAULT 'Received', payload TEXT NOT NULL, synced_revision INTEGER NOT NULL,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE attempts (
 id TEXT PRIMARY KEY, rfq_id TEXT NOT NULL REFERENCES rfqs(id), owner TEXT NOT NULL,
 outcome TEXT NOT NULL, revision INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX attempts_rfq ON attempts(rfq_id, created_at);
