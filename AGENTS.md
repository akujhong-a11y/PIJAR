# PIJAR — Rules for Codex and contributors

## Source of truth
Read README.md, AGENTS.md, PROMPT.md, TASKS.md, PROGRESS.md, docs/MASTER_BLUEPRINT.md, docs/ROADMAP.md and relevant domain docs first. New user instructions take precedence. If docs conflict, flag it, propose a change and record an ADR before implementation. Never silently change scope, stack or privileges.

## Work cycle
1. Inspect workspace, Git status (if initialized), environment and actual existing code. Preserve user edits.
2. Identify active phase from PROGRESS.md and explicit user authorization. Plan small increments with affected files and acceptance criteria.
3. Implement only the approved phase. Keep public contracts versioned and migrations reversible when feasible.
4. Run relevant tests/lint/typecheck/build and record exact commands, output summary, environment, failures and dates. No invented evidence. Use PASS, FAIL, NOT RUN, BLOCKED, PARTIAL. A skipped test is not PASS.
5. Update TASKS.md, PROGRESS.md and CHANGELOG.md, relevant docs and ADRs. Log blockers with reproducible steps and next action.
6. Perform phase acceptance audit; report changes, verification, known issues and checkpoint suggestion. Stop at phase boundary and wait for explicit approval.
7. Never automatically commit, push, deploy, destroy data, overwrite unrelated files, purchase services or request live secrets. Ask before destructive migration or elevated access.

## Architecture and implementation
- Web-first, shared versioned API for Flutter. TypeScript strict, typed schemas, validation, clear modules. Prefer modular monolith and separate async worker; avoid premature microservices.
- Pin compatible dependency versions and lockfiles in the applicable phase; avoid unverified downloads, deprecated libraries and arbitrary stack substitution.
- No dummy data as production, no mocked feature presented as working. Test fixtures must be clearly labeled and artificial/consented.
- Use pagination, thumbnail sizes, lazy loading, bounded background tasks, idempotency and observable job states.
- Keep UI photography-first, warm editorial, no generic purple-blue gradients, neon, needless cards/glass effects, emoji icons, filler badges or decorative copy. Accessible focus, contrast, keyboard, responsive layout and real action/error states.

## Security and privacy (non-negotiable)
- Server-side least privilege, tenant and event scope, consent and revocation; never search globally or treat similarity as authorization. Only permitted event photos may be returned or downloaded.
- No raw biometric data in logs; no public embeddings or face identity labels. Prefer strict candidate thresholds, avoid exposing similar strangers without independent permission, allow manual correction.
- Private storage, expiring signed delivery, audit metadata, delete/retention controls. Never commit user data, model binaries, credentials, OAuth tokens or production backups.
- Validate file signatures and archive paths, size/ratio/count and external import targets; prevent SSRF, ZIP slip/bomb, IDOR, injection, CSRF and abuse.
- Model choice and data use gated on documented licensing and consent; do not scrape faces, use unauthorized galleries or download model weights without review.

## Phase 00 restriction
Documentation and directory placeholders only. Validator and environment template permitted. No application, migrations, Docker services, AI training, data collection, integration credentials or production deployment. Local audit remains pending until actually run.
