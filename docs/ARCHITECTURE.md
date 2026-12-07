# Architecture and boundaries

## Runtime

Node 24 HTTP server → `handleAPI` → prepared SQL through a small SQLite adapter. `node:sqlite` provides a real on-disk SQL store. No npm runtime dependencies. Static UI uses semantic HTML, CSS and JavaScript; history routes map to `/overview`, `/queue`, `/new`, `/rfqs/:id`, `/activity`, with server fallback for reloads. The reviewed V4 design is the visual source; records and events are not bundled mocks.

## Authentication and authorization

Local accounts are created through a local CLI or explicit training setup. Passwords use PBKDF2-SHA256, unique random salts and 210,000 iterations. Sessions use random opaque tokens; only SHA-256 token hashes are stored in SQLite. Cookies are HttpOnly, SameSite=Strict, 12-hour lifetime; Secure is added if used in an HTTPS request context (the supplied launcher is loopback HTTP only). Logout deletes the token. Expired sessions are rejected and pruned during login.

Each request resolves the session owner and role from SQL. Records, lists, events, exports, handoffs and stage changes are owner-scoped; unauthorized IDs return 404. Operators may write their own records; viewers cannot mutate. Client role/owner/approved flags are never authoritative. Hosted identity is explicitly unavailable: arbitrary identity headers are ignored locally and non-local mode fails closed.

Mutations require matching Origin and application/json. Allowed Hosts are loopback with the actual listening port. Bounded input, body size, DB-backed login/write throttles, parameterized queries, output escaping and restrictive content policy reduce exposure. No shell/model tools or arbitrary file routes are exposed.

## Schema and state machine

- `users`, `sessions`: local identity, roles and expiring tokens.
- `rfqs`: immutable raw input, structured fields, issue map, owner, status, revision and approved revision.
- `revisions`: immutable saved snapshots keyed by RFQ/revision.
- `events`: append-only application audit writes (not tamper-proof against a local database administrator).
- `deals`: unique RFQ mapping, minimal shipment payload, preserved stage, synced revision and stage version.
- `attempts`: sandbox outcome and RFQ revision per attempt.
- `rate_limits`, `schema_migrations`: throttles and migration history.

Intake → clarification when validation fails, otherwise review. Operator correction increments revision, revalidates and clears approval. Approval requires complete fields, explicit review acknowledgement, matching revision and review state. It increments the state revision and records that approved revision atomically. A handoff requires approved state and matching approved/current/request revisions. Export only succeeds for current approval and omits source text/contact email.

Every mutation transaction uses conditional updates on ownership/version. A unique mutation marker ties snapshots/audit to the successful update. If another update wins, no audit/snapshot is inserted for the loser. SQLite BEGIN IMMEDIATE batches all statements and rolls back on any failure. Tests inject audit insertion failures to verify rollback.

## Retry semantics

Each RFQ has one durable UUID key; `deals.rfq_id` is UNIQUE. Atomic upsert changes payload and synced revision, not stage. Concurrent HTTP retries serialize at the SQL boundary and return the same deal ID. Stage edits have their own optimistic version to reject stale stage changes. Handoff vs edit races either commit a valid approved snapshot before the edit or fail after it; a subsequent edit clearly leaves the existing deal on an older revision.

Outage simulation records a failed attempt without writing a deal. This proves local sandbox behavior, not a network-provider exactly-once guarantee. A future external adapter would need provider-native idempotency and reconciliation of uncertain outcomes; local SQL transactions alone cannot guarantee that across an external API.

## Limits and known gaps

Local synthetic desk only. No TLS termination, password recovery, account management UI, shared team roles, backup automation, MFA or production monitoring. Failed/throttled requests are not a security-event audit trail. The parser is intentionally conservative and can miss natural-language details; human source review remains required. Dates are calendar-validated, not constrained to future dates. Pagination is bounded rather than unlimited. No external-model or HubSpot adapter was tested. No claim of perfect security or complete accessibility certification.
