# IdeaMarket — status and release checklist (2026-11-26)

The source archive is a reconstruction, not the live Windows repository. Confirm status against commits and run tests before release.

## Functional phases

- [x] Phase 1: Real individual and business profile identity, authenticated sessions.
- [x] Phase 2: Real idea submissions, bounded image uploads, private media, categories and public approved ideas.
- [x] Phase 3: Admin moderation, rejection reasons, transaction audit, image access.
- [x] Phase 4: Likes, comments, saved ideas, purchase interest with role checks.
- [x] Phase 5: Reports, content moderation/restoration and admin audit.
- [x] Phase 6: Database subscription plans, one-time free trial, paid subscription *requests*, server-side premium checks, admin queue and business analytics.

Above checkmarks mean the user reported passing browser/manual MySQL tests for those phases. They do **not** imply independent production security certification.

## Final quality / release

- [x] Phase 7A browser quality pass: user reported 8/8 manual browser checks passed (Windows automated output not supplied in this conversation).
- [ ] Phase 7B integration/security: patch prepared; requires Windows Build/Typecheck/lint, MySQL read-only audit and browser regression before sign-off.
- [ ] Phase 7C release candidate: full cross-role regression, accessibility/UX acceptance and deployment runbook sign-off.
- [ ] Full regression: roles, login/logout, private images, approved/rejected/hidden content, reports and subscriptions using `ideamarket_test`.
- [ ] Real production deployment: HTTPS, trusted origin, secrets, security headers, backups/restore drill, scheduled auth-rate-limit cleanup, access logs and monitoring.
- [ ] Decide and implement **real** email verification/password recovery. Currently disabled (no email is sent).
- [ ] Agree and implement a verified payment provider + currency, callback verification, reconciliation/refunds and accounting **before accepting money**. A paid request does not grant access.
- [ ] Decide and implement direct business-inquiry workflows if that feature is to be advertised. It is not yet live.
- [ ] A full accessibility audit (keyboard, focus traps in modal dialogs, screen reader, contrast, mobile devices).
- [ ] Production database migration/rollback plan and data retention policy for reports and audit logs.

Core implementation: TypeScript + TanStack Start + React + MySQL (no separate backend). Keep the Lovable visual identity and Persian RTL layout.
