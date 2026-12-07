# Verification evidence — 4 December 2026

## Automated: local unit and SQL integration

`npm test` passes 13 tests (Node 24.21.0). Each test uses a new temporary SQLite database and cleans up after itself.

1. Rules parser: complete and unstructured examples, missing fields, conflicting weights, multiple emails, ambiguous units, invalid dates and defensive numeric bounds.
2. Incomplete record → clarification; approval/export/handoff rejected.
3. Explicit review and revision required; edits revoke approval; stale update fails without extra audit.
4. Cross-account isolation on reads, search, activity, edit, approve, stage, handoff and export; viewer writes blocked; spoofed identity headers ineffective.
5. Simulated outage, eight concurrent retries, repeat handoff and stage preservation → one deal.
6. Two edits on the same revision → one success and one 409; consistent audit/revisions.
7. Edit racing approval/handoff obeys state/version guards.
8. Audit insertion fault rolls back record and revision writes.
9. Closing/reopening SQLite retains records, sessions, audit and deal.
10. Request bounds, malformed fields, origin rejection and throttling.
11. Actual password verification, session cookie attributes, expiry and logout; unconfigured hosted identity fails closed.
12. Fresh child-process HTTP server: sign-in, routes, 12 concurrent handoffs, process stop/restart on the same database and port; the prior session, approved record, deal ID and attempts survive. Also HTTP body bound, unauthorized request, origin rejection and static source-path isolation.

13. Editing approved shipment details to an incomplete state also blocks changes to an existing sandbox deal stage.

## Browser: actual local application

Verified through the in-app browser at localhost:4317, not design-only files:

- Sign in with local training account; initial empty workspace.
- Load and save Dubai–Muscat incomplete sample; source, three missing fields (weight, unit, date), clarification draft and audit visible; no approval/handoff action.
- Load complete Jebel Ali–Mombasa sample, check human review and approve.
- Simulate outage; failed-attempt message and history visible; retry creates sandbox deal.
- Set deal to In progress; repeated handoff retains stage and same ID.
- Save edited cargo; approval clears. A second stale browser tab's save gets conflict and retains its text. Reapprove and handoff updates synced revision while preserving deal/stage.
- Reload detail URL; saved data and history remain. After restarting the actual preview server, the existing browser session and deal still worked; setting stage to Completed then retrying preserved Completed. Activity and Overview loaded, with no console errors in that final pass.
- Create unstructured Dubai–Heathrow sample, left ready for review.
- Sign in as second account: another account's direct RFQ URL returns Not found and queue is empty. Sign back in; owner records remain.
- Search Mombasa filters queue to one result; clearing restores three.
- Desktop 1440×1000: Overview, Queue and Review inspected/captured. Mobile 390×844: Queue and Review captured; document width equals viewport, no horizontal overflow. Keyboard Tab gives visible 3px navigation focus.

Screenshots under `docs/screenshots/` show the functional app with persisted synthetic data. `design-only/screenshots/` are earlier visual references and are not backend evidence.

## Simulated / not verified

CRM is a local SQL sandbox; outage is an explicit test action. No live HubSpot, other CRM, model, email or booking API was called. Hosted deployment is not completed. No FPS benchmark, full screen-reader audit, penetration test or multi-machine deployment test is claimed. Reduced-motion CSS was checked during V4 design review; actual OS preference switching was not tested. Database process restart is automated HTTP evidence; browser reload is separately verified UI evidence.
