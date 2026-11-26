# IdeaMarket — status / academic release candidate (2026-11-26)

This archive is reconstructed from the previously shared code; it is **not** the user's live Windows Git repo. Confirm commits, dependencies, DB state and browser behavior there before sign-off.

## Completed functional phases — based on user-reported manual tests

- [x] Phase 1: authenticated profiles and identity (Individual / Business / Admin).
- [x] Phase 2: real idea submissions, bounded images and public approved listings.
- [x] Phase 3: admin moderation with audit logs and image access.
- [x] Phase 4: likes, comments, saves and purchase interests.
- [x] Phase 5: reporting, moderation, restoration and audit.
- [x] Phase 6: DB-backed plans, one-time Trial, paid subscription **requests** and premium access gating.
- [x] Phase 7A: user reported 8/8 manual browser quality tests successful.
- [x] Phase 7B: user reported 7/7 manual security/integration tests successful; Windows Build/Typecheck, 87 Core, 17 Vitest, ESLint (0 errors), read-only DB audit also passed after correcting 2 formatting-sensitive test assertions.

These checks do **not** constitute independent production security certification.

## Phase 7C — academic release candidate / pending user acceptance

- [x] Add guarded, read-only release-preflight checks (test/production mode, DB target, build artifacts, upload directory safety).
- [x] Add loopback-only, unauthenticated HTTP smoke tool checking public pages, security headers, RTL and invalid private media ID.
- [x] Unit-test both tools without network or database writes (five new Core tests; 91/91 Core checks passed in authoring environment).
- [x] Update Persian developer README and prepare explicit delivery/acceptance checklist.
- [ ] Windows: Build / Typecheck / Core / Vitest / ESLint / Git whitespace and read-only DB audit.
- [ ] Windows: preflight and HTTP smoke tool run against `ideamarket_test`.
- [ ] Windows: cross-role manual regression, export/backup exercise, mobile/keyboard checks, and final screenshots.
- [ ] Sign off and Git commit Phase 7C after the user confirms checks.

## Outside academic release scope — not complete

- Verified real payment gateway, provider callback validation, currency/reconciliation, refunds, invoicing.
- Real email account recovery, direct business-to-inventor communications.
- Public production hardening: HTTPS at edge, CSP nonce audit, penetration testing, rate limits at network edge, secrets rotation, monitoring, log retention, backup/restore drill, migration rollback, privacy and data retention review.
- Full automated MySQL/browser end-to-end tests and real concurrency/load test; existing Core checks are largely isolated/structural.
