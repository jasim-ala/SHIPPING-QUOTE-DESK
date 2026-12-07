# Packaging and deployment status

## Verified local delivery

`npm run build` copies this app into `dist/`. Move that folder to another Node 24 machine, run `npm run setup:demo`, then `npm start`. There are no dependencies to download. This package contains source, static UI, migrations and fictional examples; it excludes `.data`, `.env`, sessions and user records. Keep persistent DB files on durable local storage. The default launcher binds only to loopback.

## Hosted sharing is not enabled

No runnable hosted version has been deployed or verified. No public URL should be presented as this app. An empty private Sites project was registered during the initial phase, before the UI-only pause; its legacy `.openai/hosting.json` is retained as a historical registration reference, not a valid deployment configuration. No source push or deployment was performed.

The exact technical blocker for publishing the current app through Sites is runtime/identity compatibility: this app uses Node's native SQLite and a local cookie account system; Sites runs Cloudflare Workers with D1 and platform identity. A tested D1 migration package, Worker entrypoint and platform-auth ownership adapter are not completed. Current non-local authentication fails closed. Publishing only static assets or an ephemeral SQLite file would break persistence and is intentionally unsupported.

A future private preview requires a separately verified durable backend and authentication integration. Do not deploy the training accounts, place operational data in a recruiter demo, or change audience as part of routine setup. No hosting purchase, subscription, domain or billing configuration is needed for the delivered local build. Latest task scope was to finish and verify locally; no external account was accessed to provision a hosted runtime.

## Future HubSpot test adapter

Live verification remains pending. No credential is requested or accepted by this app. Any future adapter must remain server-only, require an explicitly configured test portal ID, verify the account is a developer test/sandbox account before a write, use a unique RFQ property for idempotency, preserve later deal stages and log non-sensitive outcomes. Never enable a primary portal or send raw enquiry text by default. Provider contract tests and live test-account verification are separate from the completed local sandbox tests.

## Vercel hosted variant (7 December 2026)

A separate `hosted/` implementation now packages the approved V4 UI with isolated expiring visitor sessions and a remote libSQL adapter. Local SQLite setup above remains supported. See `../hosted/README.md` and `../hosted/docs/VERIFICATION.md` for exact build status, the pending database authorization boundary and live checks still required. Never deploy the local training accounts or `.data` directory.
