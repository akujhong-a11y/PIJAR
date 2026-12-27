# PIJAR — AI Photo Discovery Platform

**Temukan dirimu dalam setiap momen.** / Find Your Moment.

PIJAR merupakan rancangan platform web dan mobile untuk menemukan dokumentasi pribadi di koleksi event yang diizinkan. Admin mengimpor foto satuan, ZIP atau Google Drive; klien menggunakan foto dirinya untuk menemukan kandidat foto pada event yang diizinkan. Kemiripan tidak membuktikan identitas dan tidak memberikan hak akses.

## Status
- Blueprint: v1.0 (draft perencanaan, 26 Desember 2026).
- Versi produk target: v1.0.0; pengembangan awal v0.1.0 direncanakan.
- Phase 00 selesai dengan acceptance **PASS**, disimpan di `main` pada commit `fdd7427`. Bukti historis tersedia di [VALIDATION.md](VALIDATION.md).
- Phase 01 selesai dengan acceptance **PASS** pada `9834bbe`. Phase 02 **CLOSED/PASS** dengan 22/22 kriteria audit dan laporan pengguna atas 21/21 pengujian manual. [Matriks validasi](VALIDATION.md#phase-02i--closure-audit) · [Catatan audit](PROGRESS.md#phase-02i-closure-audit)
- Phase 03 aktif di stack lokal `localhost:3100`. Admin membuka **Kelola acara** dari portal Admin. CLIENT membuka **Lihat acara saya** untuk melihat acara yang diizinkan. Phase 03 **CLOSED/PASS** pada 2026-12-27 WIB setelah audit dan laporan pengujian manual pengguna. [Matriks penutupan](VALIDATION.md#phase-03--event-and-album-management)
- Phase 04 aktif di `localhost:3100`. Admin membuka **Unggah dan kelola foto** dari album acara. Client membuka **Lihat foto album** untuk pratinjau yang diizinkan. Phase 04 **CLOSED/PASS** pada 2026-12-27 WIB setelah audit dan laporan pengujian manual pengguna. [Matriks validasi](VALIDATION.md#phase-04--photo-upload-pipeline)
- Phase 05 **OPEN**. Infrastruktur 05A lulus pengujian otomatis terisolasi. Laporan walkthrough pengguna belum tersedia. Integrasi model 05B **BLOCKED** hingga hak penggunaan dan persetujuan checkpoint tercatat. Runtime lokal belum memiliki provider indexing aktif. [Bukti dan gate 05B](VALIDATION.md#phase-05b--artifact-gate)
- Phase 06 **NOT RUN**. Phase 07 **CLOSED/PASS** pada 2026-12-27 WIB setelah konfirmasi manual pengguna dan verifikasi build lokal. Admin membuka **Import Google Drive** di `http://localhost:3100/admin/import/drive` untuk meninjau thumbnail, memilih foto, dan memulai impor. [Matriks penutupan Phase 07](VALIDATION.md#phase-07--final-acceptance-and-closure)
- Phase 08A **PASS** untuk audit dan perencanaan. Phase 08B menyediakan token, komponen dan fondasi layout di runtime lokal. Phase 08C dan galeri hasil kanonis masih **NOT RUN**. [Audit UI/UX](docs/PHASE08_UI_UX_AUDIT.md) · [Fondasi dan preview](docs/DESIGN_SYSTEM.md#phase-08b--ui-foundation) · [Validasi 08B](VALIDATION.md#phase-08b--design-system-and-ui-foundation)

## Mulai di Windows / VS Code
Prasyarat: Git, Docker Desktop dalam mode Linux/WSL2, dan Python 3.13. Untuk pengujian web di host, gunakan Node 24, npm 11 dan Chrome atau Edge.

```powershell
python scripts/init_dev_env.py
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
docker compose ps --all
```

Buka web di `http://localhost:3100`, cek koneksi API di `http://localhost:3100/status`, dan buka OpenAPI interaktif di `http://localhost:8100/api/v1/docs`. Gunakan `docker compose down` untuk menutup stack PIJAR sambil mempertahankan volume. Lihat [setup dan troubleshooting](docs/DEPLOYMENT.md) serta [perintah pengujian](docs/TESTING.md).

Buka `/login` dari origin yang sama dengan `WEB_BASE_URL`. Untuk mengaktifkan login, buat Google OAuth web client dengan callback `http://localhost:3100/api/auth/google/callback`. Simpan konfigurasi di `.env` lokal. Lihat [panduan Google](docs/GOOGLE_INTEGRATION.md) dan [bootstrap serta kewenangan akun](docs/AUTH_RBAC.md).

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
