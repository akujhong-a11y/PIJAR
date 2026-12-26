# PIJAR — Validation Evidence

## Phase 00 — Historical validation evidence

Date: 2026-12-26 (WIB). Workspace: `D:\pijar`. Environment: Windows build `10.0.26300.10251`, Windows PowerShell `5.1.26100.10248`. Git baseline: `master` before its first commit.

### Local environment

| Check and command | Result | Evidence |
|---|---|---|
| `git --version` | PASS | `2.54.0.windows.1`, exit 0. |
| `node --version` | PASS | `v24.14.1`, exit 0. |
| `python --version` | PASS | `3.13.7`, exit 0. |
| `docker --version` | PASS | `29.10.2`, build `57d3ebd`, exit 0. |
| `docker compose version` and `docker-compose --version` | PASS | Both reported `v5.8.1`, exit 0. |
| `docker context show`, `docker version`, `docker info --format '{{.OSType}}/{{.Architecture}} {{.ServerVersion}}'` | PASS | Context `desktop-linux`. Docker Desktop `4.103.0`, Linux server `29.10.2`; `docker info` returned `linux/x86_64 29.10.2`. |
| `wsl --version`, `wsl --status`, `wsl --list --verbose` | PASS | WSL `3.0.5.0`, kernel `6.18.58.1-1`, default version `2`, distribution `docker-desktop` listed as `Stopped` at query time. All commands returned exit 0. |
| Flutter and Android Studio | NOT RUN | Tool checks deferred to Phase 14. |

### Repository and acceptance verification

| Check | Result | Evidence |
|---|---|---|
| Working tree and index | PASS | `git status --short --branch` reported `No commits yet on master`. `git rev-parse --show-toplevel` returned `D:/pijar`. `git status --porcelain=v1 --untracked-files=all` initially listed 97 untracked starter files. `git ls-files --stage` printed no entries. `git log -1 --oneline` returned exit 128 for the unborn branch. |
| Structural validator before and after documentation edits | PASS | `python scripts/validate_foundation.py` returned exit 0 and reported 38 required files, 53 placeholders and 18 consistent phase gates, including the finalization rerun. It also checked relative Markdown link destinations, an empty model manifest, dataset paths and credential fields. The manual review covered `VALIDATION.md` and all Markdown files under `docs/`. |
| Scope and local tooling files | PASS | `rg --files --hidden --no-ignore -g '!.git/**'` and `git status --porcelain=v1 --untracked-files=all --ignored` corroborated the inventory. Five pre-existing files under `.github/modernize/.runtime/agent-hooks/` are ignored by local hook configuration and were left untouched. |
| Private-path ignore rules and starter allowlist | PASS | `git check-ignore` reported all 10 sample private paths, exit 0. It reported no paths for the five expected trackable files, exit 1. No sample files were created. Commands are recorded below. |
| Starter ZIP acceptance criterion | PASS | External evidence accepted per user direction. On 2026-12-26, the user relayed the starter author's report that ZIP integrity testing, re-extraction, file comparison and structural validation were completed before handoff. See [ADR 0006](docs/adr/0006-phase-00-audit-clarifications.md). |
| Direct starter ZIP testing by Codex | NOT RUN | The original ZIP was unavailable in the workspace. `rg --files --hidden --no-ignore -g '!.git/**' -g '*.zip'` returned exit 1 with no output during the initial audit. The external evidence is a report of the checks performed. Original commands, logs and checksums were not supplied. |
| Design token contrast | PASS | Local Python calculation from the documented sRGB values reproduced the ratios in [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md). Runtime accessibility checks are NOT RUN. |
| Runtime, AI evaluation, OAuth/Drive, security integration and deployment | NOT RUN | Scope and planned evidence are listed in [ROADMAP.md](docs/ROADMAP.md). The validator only evaluates static artifacts. |

```powershell
git check-ignore -- .env .env.local google_client_secret.json datasets/raw/sample.jpg datasets/processed/sample.csv datasets/evaluation/sample.csv models/sample.onnx uploads/sample.jpg storage/sample.bin backups/sample.dump
git check-ignore -- .env.example datasets/raw/.gitkeep datasets/processed/.gitkeep datasets/evaluation/.gitkeep models/manifest.json
```

Phase 00 acceptance is **PASS**. The [progress record](PROGRESS.md) documents closure and the separate approval gate for Phase 01.

## Phase 02 — Final acceptance audit

Date: 2026-12-27 WIB. Local working tree on `main` at base `9834bbe`. Acceptance is **PARTIAL**.

| Validation | Status | Evidence |
|---|---|---|
| Production build and automated web, backend and infrastructure checks | PASS | Web build, lint, typecheck and format passed. Playwright passed 8 tests. Phase 02 Pytest passed 14 tests and Phase 01 regression passed 7 tests. The backend suite ran Alembic upgrade, downgrade and upgrade on its disposable database. The development database reported `0002_identity_and_rbac` and pgvector `0.8.3`. |
| UI visual, accessibility and failure states | PASS | Reviewed six desktop views. A separate Chrome probe checked the six pages at 768 and 1440 px with 12 axe scans and no horizontal overflow. The Playwright suite checked 320 px. A simulated submit exercised the pending sign-in state, and a stopped isolated API exercised the login and profile error states. |
| Google OAuth readiness | PASS | Live HTTP probes confirmed the configured web origin and callback, canonical host redirect, Google authorization redirect and S256 parameters, expected loopback cookie flags, and a safe restart when the browser has no matching flow. OAuth exchange and session controls were tested with signed fixtures. |
| Live account acceptance | PARTIAL | The owner and organizer have active Google links and retained their intended grants. An earlier live organizer session opened `/admin` and was denied `/superadmin`. The requested client account was absent and no owner logout and re-login sequence was recorded at the audit checkpoint. |
| Credential and asset exposure checks | PASS | Seven configured values were checked against 188 Git-visible files. Eleven public or unauthenticated HTTP responses and 60 minutes of API and web logs were scanned for applicable secrets and a synthetic callback marker. No matches were found. The only Git-visible image is the synthetic editorial asset documented in [apps/web/README.md](apps/web/README.md). |

Exact commands, results and recovery steps are in the [Phase 02 progress record](PROGRESS.md).
