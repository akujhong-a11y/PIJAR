# PIJAR Roadmap and Acceptance Criteria

Canonical phase list. Each phase requires explicit approval to begin. Tests must be run and evidence recorded; document deviations and do not advance with unresolved critical issues. Phase 00 artifact validation is not a local environment audit.

## Urutan implementasi berdasarkan dependensi

Penyesuaian yang disetujui berlaku untuk urutan pengerjaan. Nomor Phase 00–17, scope, dan acceptance criteria kanonis di bawah tetap berlaku. Masing-masing phase atau bagian independennya memerlukan persetujuan eksplisit sebelum pengerjaan. Kriteria wajib yang tertunda tetap terbuka. [ADR 0012](adr/0012-roadmap-dependency-order.md)

**Status saat penyesuaian.** 05A **PASS** berdasarkan pengujian infrastruktur terisolasi. Walkthrough pemilik belum terverifikasi. Phase 05 **OPEN**, 05B **BLOCKED**, 05C dan 05D **NOT RUN**, dan Phase 06 **NOT RUN**. Audit lisensi dilanjutkan ketika ada bukti baru. Phase 07–17 **NOT RUN**. [Bukti 05A](../VALIDATION.md#phase-05a--model-agnostic-infrastructure) [Gate artefak](../VALIDATION.md#phase-05b--alternative-model-resolution)

### Prioritas pengerjaan

1. **Phase 07 Google Drive Integration.** Pengerjaan dapat diusulkan setelah mengecek checkpoint Phase 04 yang diterima, konfigurasi Drive terpisah, dan ketersediaan fixture atau akun Google uji berizin.
2. **Phase 09 dan 10.** Phase 09 dapat memakai data event dan upload yang sudah tersedia. Jadwalkan setelah 07 agar pemantauan juga dapat mencakup import Drive. Phase 10 mengandalkan identitas, RBAC, audit dan readiness yang sudah tersedia.
3. **Bagian independen 08, 11, 12, dan 14.** Kerjakan setelah dependensi terkait siap. Persiapan staging 13 dan bagian Mobile 15–16 menyusul bila baseline web, kontrak stabil, dan lingkungan uji yang diperlukan sudah siap.
4. **Jalur AI 05B–05D lalu 06.** Lanjutkan setelah ada bukti hak dan persetujuan artefak. Lengkapi kriteria yang membutuhkan hasil AI aktual, lintas fase, dan release audit 17 sebelum sign-off v1.0.

### Matriks dependensi Phase 07–17

| Phase | Dependensi minimum | Cakupan yang dapat dijadwalkan sebelum model aktif | Bukti yang tetap diperlukan |
|---|---|---|---|
| 07 — Google Drive Integration | 01 antrean dan penyimpanan, 02 RBAC, 03 event/album, 04 ingestion; konfigurasi Google Drive/API uji | Seluruh scope Drive. Foto yang tervalidasi masuk ke pipeline foto privat Phase 04. | Acceptance kanonis Phase 07, termasuk layanan Google aktual, fallback OAuth dan penanganan akses yang dicabut. |
| 08 — Client Experience | 02 sesi, 03 izin event, 04 sumber foto; 06 untuk kontrak hasil | Galeri acara berizin, detail, favorites, preview, dan signed download yang dicek di server. | Navigasi hasil kosong, satu, atau banyak melalui kontrak dan hasil Phase 06. Uji expiry dan pencabutan tetap berlaku. |
| 09 — Admin Dashboard | 02 organisasi/RBAC, 03 event, 04 metadata, storage dan jobs; 07 untuk metrik Drive | Dashboard event, status upload, retry, penggunaan storage dan metrik tenant aktual. | Buktikan metrik dari data aktual, isolasi tenant dan retry. Jika status AI ditampilkan, tampilkan ketersediaan aktual. |
| 10 — Superadmin Dashboard | 01 readiness, 02 akun, role, session revocation dan audit | Organisasi, akun, role, suspension, audit redacted dan health aktual. | Buktikan wewenang sensitif, audit, suspension/revocation dan ketiadaan akses biometrik default. |
| 11 — Security Hardening | Layanan yang diuji harus tersedia; 05–06 untuk alur biometrik lengkap | Hardening autentikasi, tenant/photo ACL, import, retensi, logging, abuse prevention, restore/delete. Uji kontrol 05A dengan fixture terisolasi dapat dipakai sesuai scope-nya. | Verifikasi consent, revocation, retensi dan penghapusan pada indexing dan query dengan model aktif sebelum penutupan penuh. |
| 12 — Performance Optimization | 03–04 untuk galeri dan media; 07 untuk import; 05–06 untuk benchmark AI | Optimasi gambar, cache yang mempertahankan izin, LCP, API p95 dan target 50 pengguna untuk jalur yang tersedia. | Benchmark indexing nyata dan pencarian 10.000 embedding sesuai target, hardware dan dataset tercatat. |
| 13 — Production Deployment | Build yang akan dirilis, kontrol keamanan yang relevan, lingkungan dan otorisasi terpisah | CI artefak, rencana TLS/secrets, backup/restore, rollback, monitoring dan staging terbatas sesuai otorisasi. | Smoke test, migrasi, restore, rollback dan alert pada lingkungan tujuan. Persiapan staging tidak menjadi bukti kesiapan produksi v1.0. |
| 14 — Mobile Foundation | Baseline web stabil, API versi sama, 02 rancangan sesi dan 03 kontrak event | Scaffold Flutter, konfigurasi API/sesi, debug build, analyzer, emulator dan perangkat fisik. | Verifikasi fondasi Android dengan API target. Kamera, pencarian dan galeri client mengikuti Phase 15. |
| 15 — Mobile Client Features | 14, 13 staging yang diotorisasi, 02–04 dan media berizin dari 08; 05–06 dan kontrak 08 untuk hasil AI | Login dan sesi, akses event, galeri berizin, izin kamera lokal, dan state offline/expiry. | Uji login nyata di staging, kamera dan pencarian, alur hasil, download serta penolakan akses. |
| 16 — Mobile Testing & Release | 14–15, staging dan konfigurasi signing yang diotorisasi | Persiapan matriks perangkat, privacy review dan uji debug/non-AI. | Build release APK/AAB, verifikasi signing, instalasi, kompatibilitas, distribusi dan regresi fitur lengkap. |
| 17 — Final Acceptance Audit | Bukti seluruh kriteria wajib, deployment dan pemulihan | Siapkan inventaris bukti, runbook dan checklist. | Full regression, recovery drill dan final sign-off tanpa blocker kritis. |

### Phase 07 yang direkomendasikan

Keberhasilan import berarti file didapat melalui akses Google yang sah, divalidasi dan tersimpan sebagai foto event/album melalui jalur ingestion Phase 04. Thumbnail, deduplikasi per event, penyimpanan privat, status job dan aturan berbagi acara mengikuti fondasi yang ada. Konfirmasi hak pemrosesan foto untuk galeri tetap terpisah dari consent biometrik. AI provider tetap fail-closed sampai disetujui. [Ingestion privat](adr/0010-private-photo-ingestion.md) [Arsitektur indexing](adr/0011-model-agnostic-indexing.md)

| Kriteria penerimaan Phase 07 | Bukti yang dibutuhkan |
|---|---|
| File dan folder publik yang didukung | Uji Drive aktual dengan foto uji berizin. Verifikasi enumerasi berpaginasi, file yang tidak didukung, unduhan yang diizinkan, thumbnail, dan hasil siap di album yang benar. |
| Akses Google yang dibatasi dan fallback terpisah | Tangani file privat, unduhan dibatasi, izin dicabut, dan resource key bila diperlukan. Buktikan consent Drive terpisah dari login, scope minimum untuk file pilihan dan bahwa pencabutan menghentikan akses selanjutnya. Verifikasi kemampuan enumerasi folder; akses per file tidak menjamin seluruh isi folder tersedia. [Scope Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) [Resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys) [File list](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list) [Download](https://developers.google.com/workspace/drive/api/guides/manage-downloads) |
| Proteksi URL dan batas operasi | Terima format link HTTPS yang didukung dan gunakan ID sumber melalui Drive API. Uji penolakan URL dan redirect yang tidak sah, batas ukuran/jumlah/kedalaman, MIME/signature, quota dan backoff terbatas. [Threat model](THREAT_MODEL.md) [Drive quotas](https://developers.google.com/workspace/drive/api/guides/quotas) |
| Isolasi dan status import | Admin aktif hanya mengimpor ke album organisasinya. Uji dua tenant, status dan retry sesuai izin, progres aktual, partial failure, dan deduplikasi setelah retry. Verifikasi foto baru mengikuti visibilitas privat, tanpa perubahan akses galeri sebelum dibagikan. |
| Bukti scope dan regresi | Uji ulang alur upload/ZIP, session dan RBAC yang terdampak. Pisahkan fixture otomatis dari pengujian Google aktual. Periksa tidak ada token, resource key, atau foto pribadi dalam Git dan log. |

Risiko utama adalah batas Google API atau kebijakan Workspace yang membuat link publik gagal dilist atau didownload, akses folder pilihan yang berbeda dari akses per file, quota, serta perpindahan data ke event yang keliru. Buktikan akses aktual dan batas privasi pada lingkungan uji. Tuntaskan keputusan scope OAuth dan kebutuhan Picker berdasarkan hasil uji. [Rencana integrasi Google](GOOGLE_INTEGRATION.md#drive-public-link-import)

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

**Status — Phase 05:** **OPEN**. Subphase internal berikut menggunakan acceptance criteria Phase 05 yang sama. [Bukti Phase 05A](../VALIDATION.md#phase-05a--model-agnostic-infrastructure)

| Subphase | Scope | Status |
|---|---|---|
| 05A — Model-Agnostic AI Infrastructure | Provider, registry, pgvector, antrean, status, consent, deletion, isolasi dan Admin UI | PASS |
| 05B — Approved AI Model Integration | Hak penggunaan, persetujuan checkpoint, adapter CPU, quality gate, preprocessing dan versi model | [BLOCKED](../VALIDATION.md#phase-05b--artifact-gate) |
| 05C — Runtime & Manual Testing | Aktivasi lokal yang disetujui, uji dengan peserta berizin dan pengukuran resource | NOT RUN |
| 05D — Final Acceptance Audit | Audit bukti otomatis, runtime dan manual berdasarkan kriteria Phase 05 | NOT RUN |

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

**Status:** **CLOSED/PASS** pada 2026-12-27 WIB. Lima kriteria wajib terpenuhi berdasarkan konfirmasi manual pengguna, bukti runtime dan regresi pada build yang sama. Phase 08 menunggu persetujuan eksplisit. [Matriks penutupan](../VALIDATION.md#phase-07--final-acceptance-and-closure)

## Phase 08 — Client Experience

**Scope:** Galeri hasil, detail, favorites, preview dan download.

**Status:** 08A audit dan perencanaan, 08B fondasi desain, 08C publik dan autentikasi, serta 08D workspace Admin/Superadmin **PASS**. 08E dan penerimaan produk kanonis **NOT RUN**. Navigasi galeri hasil kanonis memerlukan kontrak Phase 06. Setiap subphase implementasi memerlukan persetujuan eksplisit. [Rencana implementasi](PHASE08_IMPLEMENTATION_PLAN.md) · [ADR 0015](adr/0015-phase-08d-admin-workspace-boundary.md) · [Validasi 08D](../VALIDATION.md#phase-08d--admin-and-superadmin-workspaces)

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
