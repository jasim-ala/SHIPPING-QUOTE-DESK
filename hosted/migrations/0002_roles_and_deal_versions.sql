ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'operator' CHECK(role IN ('operator','viewer'));
ALTER TABLE deals ADD COLUMN stage_version INTEGER NOT NULL DEFAULT 1;
CREATE INDEX sessions_expiry ON sessions(expires);
