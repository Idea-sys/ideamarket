# IdeaMarket | current development roadmap

## Phase 0 — Source audit and backup
- [x] Compare handover brief against the actual source archive.
- [x] Preserve the original `ideamarket-source.zip` unchanged.
- [x] Create a separate working copy, inspect `.env` key names without republishing values.
- [x] Document missing persistence, public Admin route, Lovable runtime dependency.

## Phase 1 — Node.js runtime migration (implementation complete; verification pending)
- [x] Replace Lovable-specific Vite config with official TanStack Start + Nitro node-server target.
- [x] Remove unused Supabase runtime middleware and dependencies.
- [x] Add a production Node start command and `.env.example`.
- [ ] Install dependencies in a network-enabled environment.
- [ ] Verify production Build + real HTTP serving on Node.

## Phase 2 — MySQL foundation (implementation complete; integration pending)
- [x] Define first 18 tables with FKs and uniqueness constraints.
- [x] Implement versioned SQL migrator and server-side connection pool.
- [ ] Execute SQL migration on a real MySQL 8+ database and check read/write operations.
- [ ] Add MySQL integration tests and backup/restore process.

## Phase 3 — Identity and permissions (partially implemented)
- [x] Password hashing, random opaque sessions, server-side session lookup.
- [x] Initial individual/business registration, login and logout server functions.
- [x] Role-based route guards and admin provisioning CLI.
- [ ] Verify end-to-end sessions with live MySQL and browsers.
- [ ] Implement rate limiting, password recovery, email verification and account management.
- [ ] Add authorization checks to every real server endpoint for private user data.

## Phases 4–9 — Not complete
- [ ] Real MySQL marketplace, image upload, interactions and moderation.
- [ ] Live individual/business dashboards.
- [ ] Full private admin actions and audit trails.
- [ ] Subscription logic; verified real payment only once provider/currency agreed.
- [ ] Hardening, integration tests, deployment and backups.

Test evidence and limitations are recorded in `DEVELOPMENT_REPORT_FA.md`.
