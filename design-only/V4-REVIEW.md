# V4 design review — awaiting approval

Open Shipping-Quote-Desk-UI-Preview-v4.html with a browser from Finder. All code and styles are inline; no server, external assets or keys are required. V1/V2/V3 remain unchanged.

## Visual revision
Overview now uses an asymmetric 12-column grid: a broad status summary, a charcoal attention module spanning two rows, compact next-review and transport-mix cards, recent enquiries and workflow actions. Header/sidebar remain white, with cobalt view chips and charcoal selected sidebar. Typography is solid, with no blur. Counts derive from the in-memory fictional queue: 6 records, 2 per status; Road 2, Ocean 3, Air 1. Chart has visible counts and an accessible text caption. Five routes and source-versus-fields review are preserved.

## Verified
- JavaScript syntax and single-file/no-external-assets checks passed; CSP connect-src none.
- Browser render of this same HTML via existing localhost preview: 1440×1050 desktop and 390×844 mobile.
- All five routes opened; keyboard Tab focused queue with a computed 3px blue outline and Enter opened it.
- Status chart label and segment proportions verified against the six fictional records. No elements had backdrop blur.
- At 390px, document width equals viewport width. Desktop Overview, Queue and Review screenshots plus mobile Overview and Review saved in screenshots/v4-*.jpg.
- Normal hover uses only a 140ms opacity transition. Reduced-motion CSS was exercised in a temporary forced-rule test fixture: transition duration 0s and zero active CSS animations. Actual OS preference switching was not tested or changed.
- Finder double-click was not automated; offline readiness checked structurally. No FPS measurements or live/backend claims.

## Pending implementation
Backend work remains paused. Existing SQL/API files are preserved but core integration and server tests are unfinished. No backend files were modified in this revision; no auth/API/CRM/hosting actions occurred. Resume only after V4 approval or explicit confirmation that the earlier approval applies.
