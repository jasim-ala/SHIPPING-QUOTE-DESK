# Shipping Quote Desk

A standalone local freight enquiry review application for a Dubai operations workflow. The approved V4 UI uses real API reads and writes backed by server-side SQLite. This independent project uses fictional enquiries only. It does not quote carrier rates, send email, book shipments or contact a CRM/model.

## Quick start

Requires Node.js 24 or later (tested with 24.21.0). There are no third-party runtime packages, install step or API keys.

```sh
cd "/Users/jasim/dubai automation/shipping-quote-desk"
npm run setup:demo
npm start
```

Open http://localhost:4317. Training accounts:

| Account | Role | Purpose |
| --- | --- | --- |
| operator@example.test | operator | Intake, corrections, approval, sandbox |
| second@example.test | operator | Separate empty account for isolation checks |
| viewer@example.test | viewer | Read-only, own records only |

On first setup, choose a local training password at the hidden prompt; it is used for the three newly created accounts. For non-interactive setup, supply `SQD_DEMO_PASSWORD` privately in the process environment. No built-in password is published in source or printed by the script. The server only binds to loopback. No automatic login or guest write endpoint exists. Setup is idempotent and does not reset existing accounts or create enquiries.

Use **New Enquiry → load a fictional sample → Extract & save enquiry**. A fresh database starts empty. Browser QA has created three synthetic records in the current local workspace; a clean setup elsewhere will not contain them.

For a private local account, run `npm run account -- your-address@example.test operator` (or `viewer`). The CLI reads the password locally; terminal entry is visible. Do not paste credentials into chat. Roles cannot be changed through the web client. A viewer is not a team-wide auditor: ownership still applies and there is no cross-account sharing.

## Screens and behavior

- **Overview:** SQL-derived counts, status chart with text labels, missing-info attention list, next review, transport counts and recent records.
- **RFQ Queue:** server-side text/status/mode filters; up to 200 matches shown, narrowed by search. Account record limit is 500.
- **New Enquiry:** original text retained; deterministic rules extract explicit contact, route, cargo, weight/unit, date and mode. Ambiguity stays visible. No live AI.
- **RFQ Review:** editable fields beside immutable source, server-generated clarification/acknowledgement, human review checkbox, approval, minimal JSON export, audit and revision snapshots.
- **Activity:** actual transactional events for the signed-in owner, latest 100.

Incomplete enquiries produce clarification, never an approval or handoff. Approval covers a specific revision; any saved edit clears approval. Stale updates return HTTP 409 and the UI retains unsaved fields until reload. Approval is an operational RFQ review, **not a rate quote or booking confirmation**.

## Sandbox CRM

The sandbox is a real SQLite `deals` table with a unique RFQ key. Handoff requires server-verified current approval. Repeat and concurrent requests reuse the same deal, log each confirmed attempt and preserve its stage. Set the sandbox stage to In progress, then retry to see this behavior. Simulate outage writes a failed-attempt/audit event and no deal; a subsequent retry uses the same key. Editing a previously handed-off RFQ keeps the historical deal visible and marks its synced revision as older until reapproval and handoff.

No external CRM adapter or AI provider is enabled. Live HubSpot/test-portal verification is pending and was not attempted. Ask Shipping Desk is omitted from the functional app; the old design-only scripted visual remains a separate artifact and is not connected to this server.

## Commands

```sh
npm test                     # unit + SQLite + real HTTP/process restart tests
npm run build                # self-contained dist/ application; no data included
PORT=4320 npm start           # alternate loopback port
DB_PATH=.data/other.sqlite npm start
```

Environment variables are passed through the shell; `.env.example` documents supported settings, but `.env` is not automatically loaded. Local data lives in `.data/desk.sqlite` plus SQLite WAL/SHM files. Migrations run automatically on open and applied filenames are recorded in `schema_migrations`. Never delete `.data` to upgrade.

Back up while the server is stopped by copying `.data` to a private location. Restore with the server stopped. Keep the data directory out of version control and public archives. The build excludes databases, review previews and credentials.

## Implementation and verification

See `docs/ARCHITECTURE.md`, `docs/VERIFICATION.md` and `docs/DEPLOYMENT.md`. Runtime source is under `src/`, UI under `public/`, schema under `migrations/`, synthetic inputs under `fixtures/`, tests under `tests/`. V1–V4 standalone design previews are preserved in `design-only/` and are separate from this functional application.

The local app is verified. A separate hosted configuration now lives in `hosted/`; see `hosted/README.md` and `hosted/docs/VERIFICATION.md` for its deployment status and remaining database setup. It does not use local training accounts or import local records. Local authentication/session controls are implemented but this is not a claim of production security or a completed penetration test.
