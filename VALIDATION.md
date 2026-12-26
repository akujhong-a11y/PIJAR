# Phase 00 — Validation Evidence

Date: 2026-12-26 (WIB). Workspace: `D:\pijar`. Environment: Windows build `10.0.26300.10251`, Windows PowerShell `5.1.26100.10248`. Git baseline: `master` before its first commit.

## Local environment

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

## Repository and acceptance verification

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
