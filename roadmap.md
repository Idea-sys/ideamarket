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

## Phase 7C — academic release candidate (accepted 2026-11-26)

- [x] Add guarded, read-only release-preflight checks (test/production mode, DB target, build artifacts, upload directory safety).
- [x] Add loopback-only, unauthenticated HTTP smoke tool checking public pages, security headers, RTL and invalid private media ID.
- [x] Unit-test both tools without network or database writes (five new Core tests; 92/92 Core checks passed on Windows).
- [x] Update Persian developer README and prepare explicit delivery/acceptance checklist.
- [x] Windows: Build / Typecheck / 92 Core / 17 Vitest / ESLint (0 errors) / Git whitespace and read-only DB audit passed (user-provided logs).
- [x] Windows: preflight and HTTP smoke tool run against `ideamarket_test`; smoke confirmed public page/status/headers.
- [x] Windows: user reported 9/9 cross-role and release-readiness manual checks passed.
- [x] Signed off and committed Phase 7C: `635a1ba` (`phase7-release-c`).

## Outside academic release scope — not complete

- Verified real payment gateway, provider callback validation, currency/reconciliation, refunds, invoicing.
- Real email account recovery, direct business-to-inventor communications.
- Public production hardening: HTTPS at edge, CSP nonce audit, penetration testing, rate limits at network edge, secrets rotation, monitoring, log retention, backup/restore drill, migration rollback, privacy and data retention review.
- Full automated MySQL/browser end-to-end tests and real concurrency/load test; existing Core checks are largely isolated/structural.

## Enhancement E2 — referral marketplace pivot (2026-12-02)

- [x] Draft additive `006_contact_referrals.sql` (phone, opt-in contact preference, ownership confirmation, introduction outcome/fee metadata); old migrations untouched.
- [x] Add phone to signup and contact preferences to account panels (default no disclosure for legacy users).
- [x] Replace business subscription UI with interest-based searchable/sortable/filterable idea directory and owner-approved introduction requests.
- [x] Hide featured ideas for anonymous visitors and rename homepage labels.
- [x] Server-enforce creator ownership checkbox and individual-only submission.
- [x] Retire public pricing/checkout routes and new subscription requests while preserving historical DB records.
- [x] Add admin referral report and structural/isolated Core tests.
- [ ] Windows: Prettier / Build / Typecheck / Core / Vitest / Lint verification on the live repository.
- [ ] Windows: export test DB, apply migration 006, verify MySQL joins and constraints.
- [ ] Browser: verify end-to-end referral creation, refusal, acceptance, and no contact leaks with two business accounts.
- [ ] Final Git commit only after user-approved role/security regressions.

**Deferred**: setting a real referral fee amount, invoicing, verified provider payments and settlements, email/SMS notifications, privacy policy and production security audit.
