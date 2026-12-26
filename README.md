# PIJAR — AI Photo Discovery Platform

**Temukan dirimu dalam setiap momen.** / Find Your Moment.

PIJAR merupakan rancangan platform web dan mobile untuk menemukan dokumentasi pribadi di koleksi event yang diizinkan. Admin mengimpor foto satuan, ZIP atau Google Drive; klien menggunakan foto dirinya untuk menemukan kandidat foto pada event yang diizinkan. Kemiripan tidak membuktikan identitas dan tidak memberikan hak akses.

## Status
- Blueprint: v1.0 (draft perencanaan, 26 Desember 2026).
- Versi produk target: v1.0.0; pengembangan awal v0.1.0 direncanakan.
- Phase 00 selesai dengan acceptance **PASS**, disimpan di `main` pada commit `fdd7427`. Bukti historis tersedia di [VALIDATION.md](VALIDATION.md).
- Phase 01 selesai dengan acceptance **PASS** untuk web, API, PostgreSQL/pgvector, Redis/Celery dan MinIO lokal. Phase 02 menunggu persetujuan eksplisit. Lihat [audit akhir](PROGRESS.md).

## Mulai di Windows / VS Code
Prasyarat: Git, Docker Desktop dalam mode Linux/WSL2, dan Python 3.13. Untuk pengujian web di host, gunakan Node 24, npm 11 dan Chrome atau Edge.

```powershell
python scripts/init_dev_env.py
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
docker compose ps --all
```

Buka web di `http://localhost:3100`, cek koneksi API di `http://localhost:3100/status`, dan buka OpenAPI interaktif di `http://localhost:8100/api/v1/docs`. Gunakan `docker compose down` untuk menutup stack PIJAR sambil mempertahankan volume. Lihat [setup dan troubleshooting](docs/DEPLOYMENT.md) serta [perintah pengujian](docs/TESTING.md).

## Dokumen utama
- [Master blueprint](docs/MASTER_BLUEPRINT.md), [PRD](docs/PRD.md), [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [API](docs/API_SPEC.md)
- [AI pipeline](docs/AI_PIPELINE.md), [Model licenses](docs/MODEL_LICENSES.md), [Dataset](docs/DATASET_GUIDE.md)
- [Design system](docs/DESIGN_SYSTEM.md), [UI/UX](docs/UI_UX_GUIDELINES.md)
- [Auth/RBAC](docs/AUTH_RBAC.md), [Google](docs/GOOGLE_INTEGRATION.md), [Privacy](docs/PRIVACY.md), [Threat model](docs/THREAT_MODEL.md)
- [Testing](docs/TESTING.md), [Deployment](docs/DEPLOYMENT.md), [ADRs](docs/adr/README.md)
- [Agent rules](AGENTS.md), [Master prompt](PROMPT.md), [Tasks](TASKS.md), [Progress](PROGRESS.md), [Security](SECURITY.md)

## Repository
`apps/web` berisi Next.js, `services/api` berisi FastAPI dan migrasi, `services/ai-worker` berisi worker diagnostik, `infrastructure` berisi inisialisasi layanan, dan `tests` berisi pengujian lintas layanan. `apps/mobile` dan area fitur fase berikutnya tetap berupa placeholder.

Hak distribusi: belum dipilih lisensi repository; jangan menganggap kode maupun bobot model memiliki lisensi open-source tertentu. Brand, domain serta nama aplikasi belum diverifikasi.
