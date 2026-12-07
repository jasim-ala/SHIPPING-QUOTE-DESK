# Hosted-mode verification — 7 December 2026

## Automated, locally executed

`npm test` in `hosted/`: **8 passed, 0 failed** on Node 24.21.0 with real libSQL local files (no mocked database results).

1. Fresh visitor entry, cookie attributes, cross-visitor reads/writes rejected, local-password login absent, same-origin enforcement and arbitrary customer text blocked.
2. Incomplete clarification, human review confirmation, revision-bound approval, export restrictions, edits revoke approval and stale updates fail.
3. Simulated outage creates no deal; eight concurrent retry requests produce one unique deal; Completed stage survives retry. New client/handler connection reads the same persisted record, attempts and approval.
4. Two concurrent edits have one winner. Forced audit failure rolls back record/revision. Revision bound enforced.
5. Expired sessions cannot access records. Cleanup removes associated records, revisions, audit, attempts, deal, session, visitor and user. Logout clears immediately.
6. Payload/content limits, record cap, session/global request budgets, new-session budget, synthetic field allowlist, and production file-database fallback refusal.
7. Actual exported Vercel Node entry tested with injected local database: route rewrite handling, cookie, origin and host checks, isolated access, security headers and missing-config failure.
8. Fresh HTTP preview process stopped and restarted against the same test database: existing cookie, approved RFQ and deal survived; retry reused deal; database and source paths inaccessible over HTTP.

Parent app `npm test`: **14 passed, 0 failed**, including operator/viewer roles, transactional audit rollback and actual process restart. The local server/runtime remains unchanged. Local account setup was separately adjusted to remove the former hard-coded training password before private source publication. Existing accounts are not reset.

`npm audit --omit=dev`: 0 reported vulnerabilities for the installed lockfile at check time. This is not a comprehensive security assessment.

## Actual browser, local hosted-mode preview

Opened a fresh visitor entry at localhost:4320. Confirmed the consent checkbox, empty Overview, sample-only New Enquiry, incomplete Dubai–Muscat clarification, complete Jebel Ali–Mombasa review/approval, simulated outage, retry, Completed stage, repeat handoff and reload persistence. Saving a changed fictional weight cleared approval and disabled handoff for the new revision.

At 390 CSS pixels: review selectors, mobile navigation, queue search Mombasa returning one match; document scrollWidth=390 and viewport width=390. Keyboard-focused search had a visible 3px outline. Desktop Overview captured at 1440×1000. CSS/layout are the preserved V4 assets; no FPS claim. Reduced-motion preference was not re-emulated in this hosted pass (unchanged V4 CSS retains its media rule).

Screenshots are synthetic-only local evidence in `docs/screenshots/`: overview-desktop.jpg, queue-mobile.jpg, review-mobile.jpg. No browser storage backs core records.

## Actual Vercel build and signed-out entry

Uploaded an explicit 16-file manifest to ONLY project `prj_AH2zGhXEPpd7wkRLIO71qZvnH2L7` in `jasim-alas-projects`. Build `dpl_HW91PnimyxXvB8bdToqnEdr5qVT8` reached READY. Vercel installed the lockfile, ran the V4 build and bundled the Node function successfully.

The first deployment automatically became production despite omission of a production target. Its generated deployment hostname redirects signed-out traffic to Vercel SSO, but the production alias serves the UI. The API returns HTTP 503 with an explicit missing dedicated database message. A fresh browser opened the production entry and clicked Start private demo; it displayed this error and re-enabled the button. No working hosted record flow is claimed.

An attempt to temporarily pause ONLY this newly created project was rejected by automatic approval review because pausing needs explicit availability-change authorization. Permission was requested; no alternate disabling workaround was attempted. No other project was accessed or changed.

## Pending, not simulated as verified

- User/provider authorization for a NEW dedicated free Turso libSQL database; actual $0 Marketplace eligibility and consent.
- Private server environment configuration and applying migrations to that empty remote database.
- Remote SQL transaction/concurrency behavior, persistence across real Vercel invocations, deployed visitor isolation, and end-to-end approval/handoff/retry.
- A fully functioning fresh signed-out public demo URL. The current incomplete URL is not a completed app handoff.
- Live external CRM, email, pricing, bookings and AI are intentionally absent; no external model or CRM calls were made.

Use a fresh synthetic session for final live QA. Do not copy either local `.data` directory or the public training-account setup into a hosted database.
