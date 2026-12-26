# PIJAR — AI Photo Discovery Platform

**Temukan dirimu dalam setiap momen.** / Find Your Moment.

PIJAR merupakan rancangan platform web dan mobile untuk menemukan dokumentasi pribadi di koleksi event yang diizinkan. Admin mengimpor foto satuan, ZIP atau Google Drive; klien menggunakan foto dirinya untuk menemukan kandidat foto pada event yang diizinkan. Kemiripan tidak membuktikan identitas dan tidak memberikan hak akses.

## Status
- Blueprint: v1.0 (draft perencanaan, 26 Desember 2026).
- Versi produk target: v1.0.0; pengembangan awal v0.1.0 direncanakan.
- Phase 00 — Project Foundation selesai dengan acceptance **PASS**. Phase 01 menunggu persetujuan eksplisit pemilik. Lihat [hasil audit](PROGRESS.md) dan [bukti validasi](VALIDATION.md).
- Belum ada aplikasi runnable, dependency, database, model weights, akun Google Cloud, dataset, atau deployment.

## Mulai di Windows / VS Code
1. Buka folder `pijar` (folder berisi README ini). Ekstrak arsip dahulu jika starter diterima sebagai ZIP.
2. Buka terminal PowerShell: `git init` (hanya bila bukan repository Git); `code .`.
3. Cek tool: `git --version`, `node --version`, `python --version`, `docker --version`, `docker compose version`, `wsl --status` (opsional sesuai OS). Jangan install Flutter dahulu bila hanya mengerjakan web.
4. Jalankan `python scripts/validate_foundation.py` (Python 3.9+; standar library saja).
5. Buka Codex di workspace ini, salin isi PROMPT.md; minta audit Phase 00, bukan menulis ulang dokumen tanpa alasan.
6. Setelah review pengguna, pemilik dapat membuat checkpoint Git secara manual. Jalankan `git status --short --untracked-files=all`, tinjau isi file, stage file yang disetujui, lalu periksa `git diff --cached` sebelum commit awal.

## Dokumen utama
- [Master blueprint](docs/MASTER_BLUEPRINT.md), [PRD](docs/PRD.md), [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [API](docs/API_SPEC.md)
- [AI pipeline](docs/AI_PIPELINE.md), [Model licenses](docs/MODEL_LICENSES.md), [Dataset](docs/DATASET_GUIDE.md)
- [Design system](docs/DESIGN_SYSTEM.md), [UI/UX](docs/UI_UX_GUIDELINES.md)
- [Auth/RBAC](docs/AUTH_RBAC.md), [Google](docs/GOOGLE_INTEGRATION.md), [Privacy](docs/PRIVACY.md), [Threat model](docs/THREAT_MODEL.md)
- [Testing](docs/TESTING.md), [Deployment](docs/DEPLOYMENT.md), [ADRs](docs/adr/README.md)
- [Agent rules](AGENTS.md), [Master prompt](PROMPT.md), [Tasks](TASKS.md), [Progress](PROGRESS.md), [Security](SECURITY.md)

## Repository
`apps/web` dan `apps/mobile` untuk UI; `services/api` dan `services/ai-worker` untuk backend; `packages` untuk kontrak bersama; `infrastructure` untuk konfigurasi; `tests` untuk pengujian sistem. Semua folder runtime hanya placeholder Phase 00. File Compose dan manifest dependency baru dibuat pada phase yang relevan.

Hak distribusi: belum dipilih lisensi repository; jangan menganggap kode maupun bobot model memiliki lisensi open-source tertentu. Brand, domain serta nama aplikasi belum diverifikasi.
