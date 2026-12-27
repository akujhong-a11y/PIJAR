# PIJAR Roadmap and Acceptance Criteria

Canonical phase list. Each phase requires explicit approval to begin. Tests must be run and evidence recorded; document deviations and do not advance with unresolved critical issues. Phase 00 artifact validation is not a local environment audit.

## Phase 00 — Project Foundation

**Scope:** Dokumentasi, keputusan arsitektur, struktur monorepo dan audit lingkungan.

**Acceptance criteria:** Semua dokumen wajib ada; scope dan keputusan konsisten; ZIP tervalidasi; environment lokal pengguna dicatat; belum ada layanan runtime.

**Verification:** Jalankan validator pada working tree, inspeksi Git dan audit tool lokal, lalu review keputusan. Catat pengujian ZIP starter secara terpisah. Jika arsip tidak tersedia saat audit, catat bahwa pengujian langsung tidak dijalankan dan dokumentasikan hasil pengujian eksternal yang diterima untuk kriteria pengemasan.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 01 — Core Infrastructure

**Scope:** Bootstrap Next.js, FastAPI, PostgreSQL/pgvector, Redis, Celery dengan satu tugas diagnostik, MinIO dan Compose development.

**Acceptance criteria:** Build bersih, health check, migrasi awal, konektivitas antar layanan; secrets di luar Git.

**Verification:** Smoke test Compose, migrasi up/down di DB disposable, lint/typecheck dan startup.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 02 — Authentication & RBAC

**Scope:** Google OIDC, akun, sesi, organization membership dan otorisasi server.

**Acceptance criteria:** Login/logout berjalan; client/admin/superadmin tidak dapat eskalasi; akses lintas tenant ditolak.

**Verification:** Uji callback valid/invalid, expiry, CSRF, role matrix, dua tenant dan IDOR.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

### Phase 02H — UI/UX refinement

**Scope:** Refinement visual halaman publik, login, profil, navigasi akun, dan portal CLIENT, ADMIN, serta SUPERADMIN. Gunakan aset dan komponen PIJAR yang tersedia. Mekanisme autentikasi, redirect, dan otorisasi Phase 02 tetap menjadi batas akses.

**Acceptance criteria:** Hierarki dan navigasi sesuai fungsi setiap portal. State login, status membership dan izin efektif terbaca. Logo dan menu akun mengikuti sesi dan izin aktual. Interaksi dapat digunakan dengan keyboard pada layar 320, 390, 768, 1024, dan 1440 px.

**Verification:** Jalankan lint, typecheck, format, build produksi, regresi browser dan RBAC, serta cek responsif dan aksesibilitas di kelima viewport. Catat laporan pengujian Google pengguna sebagai bukti terpisah dari fixture.

**Gate:** Catat bukti dan langkah pengecekan manual. Hentikan pekerjaan setelah Phase 02H dan tunggu persetujuan eksplisit.

**Status:** PASS pada 2026-12-27 WIB. Bukti uji terisolasi dan langkah pengecekan Google manual tercatat di [PROGRESS.md](../PROGRESS.md#phase-02h-uiux-refinement).

### Phase 02I — Final acceptance audit

**Status:** Phase 02 **CLOSED/PASS** pada 2026-12-27 WIB. Seluruh 22 kriteria wajib terpenuhi. Laporan pengguna atas 21/21 pengujian manual tercatat terpisah dari suite otomatis, fixture dan hasil pemeriksaan database main. Pada saat penutupan Phase 02, Phase 03 masih menunggu persetujuan eksplisit. [Matriks validasi](../VALIDATION.md#phase-02i--closure-audit)

## Phase 03 — Event & Album Management

**Scope:** CRUD event/album, undangan dan event access.

**Acceptance criteria:** CRUD sesuai tenant; undangan kedaluwarsa/dicabut ditolak; slug tidak memberi akses.

**Verification:** Integration test CRUD, validasi state, invitation dan cross-tenant.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

**Status:** Phase 03 **CLOSED/PASS** pada 2026-12-27 WIB. Pengujian otomatis dan laporan manual pengguna memenuhi kriteria penutupan. [Bukti Phase 03](../VALIDATION.md#phase-03--event-and-album-management)

## Phase 04 — Photo Upload Pipeline

**Scope:** Multiple upload, ZIP, storage privat, thumbnail, deduplikasi dan jobs.

**Acceptance criteria:** File sah diproses, archive berbahaya ditolak, status/retry terbaca, duplikat ditangani per event.

**Verification:** Uji fixture lokal, batas ukuran, traversal, ZIP bomb, MIME palsu, retry idempotent.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

**Status — Phase 04:** **CLOSED/PASS** pada 2026-12-27 WIB. Audit, pengujian otomatis, verifikasi runtime utama, dan laporan manual pengguna memenuhi kriteria penutupan. Phase 05 menunggu persetujuan eksplisit. [Bukti Phase 04](../VALIDATION.md#phase-04--photo-upload-pipeline)

## Phase 05 — AI Face Indexing

**Scope:** Seleksi model berlisensi, deteksi, quality gate, embedding dan evaluasi.

**Acceptance criteria:** Lisensi model tercatat; hanya foto yang disetujui diindeks; beberapa wajah per foto; versi indeks tercatat.

**Verification:** Uji dengan peserta berizin, no-face/multi-face, rerun, kegagalan parsial, evaluasi baseline.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 06 — AI Face Search

**Scope:** Selfie sementara, quality check, similarity ranking dalam event dan kontrak hasil kosong, satu, atau banyak kandidat untuk navigasi Phase 08.

**Acceptance criteria:** Scope tenant, event, consent dan izin foto diterapkan sebelum ranking dan dicek ulang sebelum hasil dikirim; threshold terkalibrasi; no-result/low-quality ditangani; expiry dan penghapusan selfie serta vektor query.

**Verification:** Uji known/unknown, lookalike, revoked access, dua tenant, latency dan privacy cleanup.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 07 — Google Drive Integration

**Scope:** Public link import, OAuth terpisah, Picker bila diperlukan.

**Acceptance criteria:** Folder/file publik yang didukung diimpor; akses terbatas dan pagination ditangani; status/retry jelas; fallback OAuth.

**Verification:** Uji public/private/revoked link, invalid URL, quota, SSRF, pagination, duplicate, partial failure.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 08 — Client Experience

**Scope:** Galeri hasil, detail, favorites, preview dan download.

**Acceptance criteria:** Satu hasil eligible ke detail; banyak ke galeri; tidak ada hasil ke retry; accessible dan responsive; signed download sesuai izin.

**Verification:** Playwright pada desktop/mobile, keyboard, expiry link, pencabutan akses setelah penerbitan link, akses foto terlarang, empty/loading/error.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 09 — Admin Dashboard

**Scope:** Dashboard event, upload monitor, storage dan analytics.

**Acceptance criteria:** Angka dari data aktual tenant; status job dapat dipantau dan retry sesuai izin; tidak mengekspos embedding.

**Verification:** Uji dua tenant, real metrics, job states, retry, responsive UI.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 10 — Superadmin Dashboard

**Scope:** Organisasi, akun, role, audit dan health.

**Acceptance criteria:** Aksi sensitif diaudit; suspension efektif; tidak ada akses biometrik default; health aktual.

**Verification:** Uji permissions, suspend/revoke, redaksi log, system health, audit immutability policy.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 11 — Security Hardening

**Scope:** Threat model, hardening dan verifikasi lintas layanan untuk retensi, deletion, abuse prevention dan security tests.

**Acceptance criteria:** Temuan kritis ditutup; consent/revocation/deletion berjalan; backup dan log punya retensi.

**Verification:** Security integration tests, penetration checklist, restore/delete reconciliation.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 12 — Performance Optimization

**Scope:** Image optimization, cache, indexing dan benchmarks.

**Acceptance criteria:** Hasil benchmark direkam dengan hardware dan dataset; target tercapai atau deviasi didokumentasikan dan disetujui.

**Verification:** Load test 50 concurrent sebagai target awal, 10k embedding, LCP dan p95 latency.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 13 — Production Deployment

**Scope:** Staging/production VPS, HTTPS, CI/CD, backup dan monitoring.

**Acceptance criteria:** Deploy staging sukses, secrets non-Git, backup/restore teruji, rollback dan health monitoring.

**Verification:** Smoke test HTTPS, migration, restore drill, rollback, monitoring alerts.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 14 — Mobile Foundation

**Scope:** Flutter, Android Studio, API client dan secure session design.

**Acceptance criteria:** Android debug build berjalan; environment dan API contract konsisten; device config terdokumentasi.

**Verification:** flutter analyze/test, emulator dan physical-device smoke test.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 15 — Mobile Client Features

**Scope:** Google login, event access, camera, pencarian dan galeri.

**Acceptance criteria:** Fitur client memakai API sama; permission kamera, error offline dan session expiry ditangani.

**Verification:** Widget/integration tests, login real staging, camera, download dan unauthorized access.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 16 — Mobile Testing & Release

**Scope:** Device matrix, release signing, APK/AAB dan privacy review.

**Acceptance criteria:** Build release valid; signing key tidak masuk Git; compatibility dan distribution checklist terpenuhi.

**Verification:** Uji device/emulator, release build, network interruption, regression dan install.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.

## Phase 17 — Final Acceptance Audit

**Scope:** Audit end-to-end, docs, security, performance dan release v1.0.

**Acceptance criteria:** Seluruh acceptance criteria wajib PASS atau deviasi non-kritis disetujui eksplisit; tidak ada blocker/critical; evidence dan runbook lengkap.

**Verification:** Full regression, deployment and recovery drill, final sign-off dan release checklist.

**Gate:** update TASKS.md, PROGRESS.md, CHANGELOG.md; report actual status, request user approval before next phase.
