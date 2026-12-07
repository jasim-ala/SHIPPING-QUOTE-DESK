# Shipping Quote Desk — isolated hosted demo

Approved V4 interface and the existing freight review rules, packaged separately for Vercel Node.js 24 Functions and a **new, dedicated remote libSQL database**. The local SQLite application in the parent directory is preserved.

## Current status

[Live portfolio demo](https://shipping-quote-desk.vercel.app/) on Vercel with a dedicated Turso Starter database. No GitHub or Vercel sign-in is needed for visitors. On 7 December 2026, a fresh visitor session saved and approved a synthetic RFQ, performed two sandbox handoffs that produced a single deal, and retained the approved RFQ and deal after refresh. The test session was ended and cleaned up. No external CRM, email, or AI was connected.

## Run the hosted mode locally

Requires Node.js 24 and npm. From this directory:

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run preview
```

Open http://localhost:4320. Start a private demo, choose a sample in New Enquiry, compare the source and fields, approve, and hand off to the SQL sandbox. No account password or external AI is used. The test preview uses its own `.data/hosted-preview.db`, never the operational/local application's database. It survives a preview process restart. Two-hour expiry is intentional.

`npm run prepare:source` refreshes the checked-in shared rules/UI from the parent application using an explicit allowlist. Re-run build and all tests after refreshing. Builds themselves are self-contained and do not access the parent directory.

## Architecture and limits

- Browser → Vercel Node function → remote libSQL. SQL, not browser storage or a Vercel filesystem, owns records, sessions, revisions, audit, attempts and unique deals.
- A random opaque session identifier (two UUIDs) is kept in an HttpOnly, Secure, SameSite=Strict cookie; only its SHA-256 digest is stored. A server-owned operator principal is created per visitor. No public login endpoint/shared training accounts.
- All reads/writes are owner scoped. The shared core retains role checks, revision-conditional approval, edit revocation, transactions and unique `deals.rfq_id` deduplication. Transactional retry preserves later deal stages. No price, email, booking, external CRM or AI provider.
- Two-hour absolute session lifetime, 20 active desks, 40 new desks/day (UTC), 5,000 API requests/day globally, 400 requests/session, 12 RFQs/session, 30 revisions/RFQ, 40 handoff attempts/RFQ, 8 KB mutation body, 300-character query-string bound. Core write throttle: 60/minute/owner. SQL guards make record/revision/attempt caps race safe.
- New enquiries must exactly match supplied fictional fixtures. Every edited field must come from its server-held synthetic allowlist. Altering client controls cannot upload arbitrary text. No upload endpoint or arbitrary URL fetch.
- Expired records become inaccessible immediately. Cleanup runs on the next demo start; ending a demo clears that visitor's rows immediately. If idle, expired physical rows can remain until the next start. Storage stays bounded by 20 retained visitor desks; no claim of immediate scheduled erasure.
- Global limits reduce database work; rejected traffic still consumes an invocation and some database work. This is a small portfolio demo, not a complete DDoS defense or a guarantee against provider limits. Use the provider's free hard limits; never enable overage billing.
- Queries, bodies, credentials and tokens are not logged by application code. Platform access logs may retain URLs. Do not enter real data, including into search.

## Deployment boundary and exact setup

Authorized target: existing standalone Vercel project `shipping-quote-desk`, project ID `prj_AH2zGhXEPpd7wkRLIO71qZvnH2L7`, team `jasim-alas-projects`. Do not create a duplicate or link another project.

1. Authorize a NEW dedicated Turso **libSQL** database on the $0 plan through the provider/Marketplace consent flow. Never reuse an existing application's database. If the interface requires a paid plan, billing/card, or expanded account access, stop.
2. Configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` privately as Vercel server environment variables for this project. No `NEXT_PUBLIC_` prefixes and no secrets in chat. The URL must be `libsql://<dedicated-host>.turso.io`. No file fallback is allowed in production. The deployed project receives both variables from its Turso Starter Marketplace connection.
3. Apply the three versioned migrations once using the same new database credentials, with `CONFIRM_DEDICATED_DEMO_DATABASE=yes npm run migrate`. Credentials must already be in the private process environment. This imports schema only; it never reads `.data`. The production release applied the migrations as a guarded Vercel build step using only the dedicated project’s environment variables.
4. Build/test, then `node scripts/package.mjs` creates an explicitly vetted deployment manifest. Deploy the manifest to the named project with Node.js 24, `npm run build`, output `public`. Keep preview protection enabled while testing.
5. Verify the real deployment entry, cookie, approval, out-of-date rejection, handoff/retry, isolation and database persistence. Only then configure the explicitly authorized portfolio production audience and verify a fresh signed-out browser. A Vercel login wall is not recruiter access. No custom domain or paid services are required by this code.

Vercel settings are in `vercel.json`; `api/index.mjs` validates deployment hosts using `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL`, forwards bounded same-origin requests and fails closed if the database is missing. No migration/admin HTTP endpoint exists. Host aliases beyond these names must be deliberately reviewed before adding support.

## Official references checked 7 December 2026

- https://vercel.com/docs/marketplace-storage — Marketplace durable relational storage and Turso integration.
- https://vercel.com/docs/functions/runtimes/node-js — Node Functions runtime.
- https://docs.turso.tech/sdk/ts/reference — libSQL client and transactional batch semantics.
- https://turso.tech/pricing — $0 plan advertised; the live project uses the Marketplace Starter $0 plan.

See `docs/VERIFICATION.md` for exact verified and pending checks.
