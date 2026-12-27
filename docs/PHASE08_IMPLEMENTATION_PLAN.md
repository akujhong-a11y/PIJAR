# PIJAR — Rencana implementasi UI/UX Phase 08

**27 Desember 2026 WIB.** Dokumen ini berasal dari audit Phase 08A. Implementasi 08B disetujui secara eksplisit. Tahap 08C–08F memerlukan persetujuan terpisah. Penomoran 18 phase dan acceptance criteria kanonis tetap berlaku. [Audit UI/UX](PHASE08_UI_UX_AUDIT.md) · [Roadmap kanonis](ROADMAP.md#phase-08--client-experience)

## Lingkup dan dependensi

Phase 08 kanonis adalah **Client Experience**. Audit 08A mencakup seluruh portal agar pola visual bersama konsisten. Usulan pembaruan portal operasional mencakup presentasi dan navigasi fitur yang telah tersedia. Apabila disetujui, perubahan ini dapat berjalan tanpa model AI. Metrik operasional baru, administrasi platform dan pengelolaan organisasi masuk Phase 09/10.

Galeri yang ada menampilkan thumbnail berizin per album acara. Galeri hasil memerlukan kontrak hasil Phase 06 yang lulus. Detail mandiri, favorit dan unduhan bertanda tangan masuk lingkup kanonis dan baru dijadwalkan setelah kontrak akses per foto, masa berlaku dan pencabutan disepakati. Sebelum membawa fitur hasil ke implementasi, dokumentasikan rancangan baru dan minta persetujuan tersendiri jika kontrak API, skema atau kebijakan perlu berubah. Pertahankan fallback acara/album tanpa biometrik yang sudah berfungsi. [Master Blueprint](MASTER_BLUEPRINT.md) · [Privasi](PRIVACY.md) · [Urutan dependensi](adr/0012-roadmap-dependency-order.md)

## Sistem visual yang diusulkan

### Warna dan design tokens

| Token | Nilai dan pemakaian |
| --- | --- |
| `canvas`, `surface`, `paper` | `#F7F5EF` untuk halaman, `#FFFFFF` untuk kontrol atau permukaan foto, `#F0ECE3` untuk bidang kontekstual. Gunakan bidang dan garis tipis untuk memisahkan bagian. |
| `primary`, `support` | `#242923` untuk teks utama, aksi primer dan rel Superadmin. `#595B50` untuk metadata dan bantuan. Gunakan `canvas` untuk teks di rel gelap. |
| `accent`, `accent-ink` | `#B77C42` untuk aksen dekoratif. `#825028` untuk tautan, ikon yang membawa makna, dan fokus di permukaan terang. Bedakan tautan dengan garis bawah atau penanda visual lain. |
| `border`, `muted` dan `control-edge` | `#DEDAD0` untuk pemisah dekoratif. `#77776D` boleh digunakan sebagai batas kontrol dan untuk teks yang lulus kontras pada `surface`. Pada `canvas` dan `paper`, gunakan `support` untuk teks kecil. |
| `success`, `warning`, `danger` | Usulan pasangan teks/latar `#285840/#E8F0E8`, `#825028/#FAEDDA`, `#8F3E36/#F7E8E4`. Gunakan label status dan ikon bila menambah kejelasan. |
| `space`, `radius`, `stroke`, `focus`, `motion` | Spasi 4/8/12/16/24/32/48/64 px. Radius 4 px untuk kontrol dan 8 px untuk panel/dialog bila membantu. Garis 1 px. Fokus 2 px dengan offset 2–4 px, gunakan `canvas` pada rel gelap. Transisi 150–200 ms untuk interaksi kecil dan hormati reduced motion. |

Perhitungan luminans atas token menghasilkan `primary/canvas` **13,60:1**, `support/paper` **5,87:1**, `accent-ink/canvas` **6,16:1**, `accent-ink/paper` **5,70:1**, `muted/canvas` **4,15:1**, `muted/paper` **3,84:1** dan `muted/surface` **4,52:1**. Ketiga pasangan status menghasilkan **7,05:1**, **5,82:1** dan **6,05:1**. Tolok ukur implementasi AA adalah minimal 4,5:1 untuk teks normal, 3:1 untuk teks besar dan elemen nonteks yang relevan. Verifikasi lagi pada komponen akhir, termasuk hover, fokus, disabled dan gambar di belakang teks. [Design system](DESIGN_SYSTEM.md) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

### Tipografi, fotografi dan komposisi

| Peran | Usulan |
| --- | --- |
| Display editorial | Fraunces Variable yang sudah tersedia, 36–44 px pada mobile dan 56–72 px pada desktop untuk landing. Pakai lebih hemat pada judul Client, 28–44 px, dan jaga aksi utama tetap terlihat. Leading sekitar 1,05–1,15. |
| Heading dan teks aplikasi | Manrope Variable. Judul workspace 24–36 px, bagian 18–22 px, label dan kontrol 14–16 px semi-bold, isi 16/24 px, metadata 14/20 px. 12/18 px hanya untuk keterangan pelengkap. |
| Data dan hierarki | Gunakan angka tabular untuk progres dan ukuran file, serta monospace sistem untuk ID. Batasi panjang teks baca sekitar 60–70 karakter per baris. Aksi primer gelap per bagian, aksi sekunder berupa tombol outline atau tautan dengan label eksplisit. |
| Fotografi | Pakai `apps/web/public/pijar-event.webp` sebagai ilustrasi publik yang ditandai. Galeri produk memakai thumbnail acara yang benar-benar diizinkan. Pertahankan rasio kotak gambar saat memuat, ukuran gambar responsif dan lazy loading kecuali foto hero yang telah diprioritaskan. Verifikasi hak pakai sebelum menambah aset. |

Gunakan whitespace untuk memisahkan level informasi, garis untuk membagi daftar dan bayangan ringan hanya bila membantu membedakan dialog atau menu. Foto menjadi fokus pada halaman publik dan galeri. Tampilan kerja memakai judul ringkas dan aksi yang mudah dicapai. Hindari gradien dekoratif, glassmorphism dan deretan kartu seragam.

### Inventaris komponen

| Kelompok | Komponen aktual yang dipakai ulang | Tanggung jawab refinement |
| --- | --- | --- |
| Dasar | `Button`, `Input`, `EmptyState`, Lucide, `Field`, `DataProblem`, `CatalogForm`, `PageControls` | Seragamkan varian tindakan, label/hint/error, kondisi busy, status kosong dan navigasi pagination. Pertahankan kontrol native dan pasangan label-ID. |
| Shell dan autentikasi | `RootLayout`, `WorkspaceTopbar`, `WorkspaceView`, `AccountMenu`, `GoogleButton`, `LogoutButton`, `SessionExpiry` | Header publik, navigasi role, lokasi aktif, breadcrumb bila membantu, nama tujuan logo yang tepat, dan satu menu akun. Gunakan keputusan sesi backend yang sudah ada. |
| Operasional | `SuperadminDashboard`, `AdminWorkspace`, `EventDirectory`, `EventDetails`, `AlbumDirectory`, `InvitationPanel`, `PhotoUpload`, `PhotoAlbum` | Heading daftar dan aksi utama, panel tujuan organisasi, pemilih metode, status job serta audiens, konfirmasi tindakan sensitif dan ringkasan undangan. |
| Drive | `DriveWorkspace`, `DriveAlbum`, `DrivePreviewImage`, `DrivePreviewSkeleton`, `openPicker` | Pisahkan tujuan, sumber, tinjauan dan riwayat dalam susunan visual. Konsistenkan tampilan item foto, ringkasan pilihan, dialog yang mengembalikan fokus dan progres import. |
| Client | `ClientWorkspace`, `CatalogPage`, `InvitationEntry`, `AlbumDirectory`, `PhotoAlbum` | Navigasi datar, heading acara, album yang mudah dibuka, thumbnail berizin, state kosong yang sesuai, dan alur undangan yang tetap terhubung. |

### Layout dan strategi responsif

- **Publik dan login.** Satu kolom dengan tindakan sebelum foto pada layar sempit. Pada desktop gunakan foto editorial sebagai bidang utama di samping teks singkat. Gunakan shell terpusat dengan lebar maksimum sekitar 1.376 px, margin fluida dan panjang baris terkendali.
- **Superadmin.** Rel charcoal sekitar 224–248 px mulai 1.024 px, topbar ringkas, area isi dengan daftar ringkas dan status aktual. Pada tablet navigasi bagian mendahului isi. Pada mobile navigasi membungkus dengan label terbaca.
- **Admin.** Rel workspace berbasis organisasi pada desktop. Pada tablet dan mobile gunakan baris konteks organisasi/event dan navigasi bagian yang dapat membungkus. Pertahankan satu kolom formulir pada lebar sempit. Pisahkan alur pengaturan acara dari pekerjaan album, tanpa mengubah URL rute yang berfungsi.
- **Client.** Header horizontal pendek dan satu kolom mobile-first. Acara saya tampil sebelum ilustrasi pada viewport sempit. Album memiliki grid fluida, mulai dari satu kolom pada 320 px dan bertambah bila judul serta kontrol thumbnail tetap terbaca. Grid tidak menambah request terhadap album yang masih tertutup.
- **Breakpoint verifikasi.** 320 px untuk reflow, 390 px untuk alur mobile, 768 px untuk tablet, 1.024 px untuk transisi rel, 1.440 px untuk desktop. Uji juga teks 200% dan 400% zoom pada viewport desktop yang memberi lebar efektif 320 CSS px. Target utama proyek 44×44 CSS px bagi aksi sentuh. Pertahankan minimal WCAG 2.2 AA pada target interaksi yang berlaku, dan pastikan bar/header tidak menutupi elemen fokus. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## User flow yang dipertahankan

| Role | Alur utama dan pemulihan |
| --- | --- |
| Guest | Beranda → masuk melalui satu pintu Google → portal efektif. Jika berangkat dari undangan, tetap di tab yang sama → masuk → kembali ke `/invite` → terima → acara yang diizinkan. Gangguan masuk memberi tindakan yang sesuai. |
| SUPERADMIN | Masuk → `/superadmin` → ringkasan dan health aktual → profil bila perlu → logout eksplisit. Akses efektif ke peran lain tetap mengikuti grant yang terpisah. |
| ADMIN | Masuk → `/admin` → lihat organisasi aktif → daftar acara atau buat draf → detail → album → pilih unggah foto/ZIP/Drive → tinjau hasil job → bagikan foto bila berizin → kelola undangan acara. Jalur Drive tersendiri memilih tujuan dahulu, kembali ke album sesudahnya. Bila akses sumber hilang, arahkan ke sambung ulang atau preview baru sesuai respons. |
| CLIENT | Masuk atau terima undangan → `/client` → Acara saya → acara terbit yang diizinkan → buka album → lihat thumbnail yang dibagikan. Akses yang dicabut menampilkan pesan pemulihan aman. Profil dan logout tersedia dari menu akun. |

## Subphase usulan dan acceptance criteria

| Subphase | Lingkup dan urutan | Kriteria penerimaan |
| --- | --- | --- |
| **08A · Audit dan arah desain** · **PASS** | Inventaris kode, tinjauan visual fixture dan rancangan dokumen | Semua 14 rute UI dan 18 area audit terpetakan. Dua dokumen memuat arah desain, token, alur role, kriteria tahap dan strategi regresi. Status Phase 07, checkpoint dan dependensi dicatat. |
| **08B · Fondasi visual, publik dan autentikasi** · **PASS** | Fondasi token/komponen, header, landing, login, profil, status dan state global | Navigasi menyesuaikan sesi dengan tujuan logo efektif. Regresi login, sesi, safe `next` dan logout. Cek 360, 390, 768, 1024, 1440 dan 1920 px, dengan 320 px sebagai reflow tambahan. Komponen umum lulus pemeriksaan keyboard, reflow dan kontras. [Hasil 08B](../VALIDATION.md#phase-08b--design-system-and-ui-foundation) |
| **08C · Workspace operasional yang ada** · **NOT RUN** | Setelah 08B. Superadmin, Admin, acara, album, foto, upload, undangan, Google Drive/Pickers dan riwayat | Menu hanya menuju operasi yang berfungsi. Organisasi, acara dan album tujuan terbaca sebelum tindakan. Validasi buat/edit/publikasi, unggah JPEG/PNG dan ZIP, thumbnail privat dan sharing, undangan/QR/pencabutan, serta Drive link/OAuth/Picker/preview/riwayat/retry. Status mengikuti respons nyata dan keyboard bisa menyelesaikan alur. Uji lintas tenant dan pencabutan akses. |
| **08D · Pengalaman peserta yang sudah tersedia** · **NOT RUN** | Setelah 08B dan diselaraskan dengan 08C. Beranda peserta, daftar acara, undangan yang diterima dan galeri album | Acara saya tampil di awal alur mobile. Empty state mengikuti hasil permintaan. Sesi tanpa izin tidak melihat acara/foto. Preview foto tetap berizin dan tidak muncul setelah akses dicabut. Jalur keyboard dari undangan ke galeri berfungsi dan semua viewport lolos pengecekan. |
| **08E · Client Experience kanonis** · **NOT RUN** | Setelah kontrak Phase 06 lulus dan persetujuan atas otorisasi per foto, favorit, preview asli, penandatanganan/expiry/pencabutan download | Satu hasil eligible menuju detail, banyak menuju galeri, nol menuju retry yang jelas. Detail dan favorit tunduk pada grant aktif. Preview/download memakai izin, URL berumur pendek dan aturan pencabutan yang terverifikasi. Validasi link kedaluwarsa, akses yang dicabut setelah penerbitan, percobaan foto terlarang, keyboard dan desktop/mobile. Hasil menampilkan kandidat sesuai kontrak tanpa mengklaim identitas. |
| **08F · Regresi dan final acceptance** · **NOT RUN** | Setelah perubahan yang disetujui dan seluruh kriteria kanonis tersedia | Semua AC kanonis dievaluasi per kriteria dan bukti automated/fixture/manual terpisah. Uji alur nyata terdampak, build lokal yang sesuai dan tidak ada blocker material. Status penutupan baru dicatat setelah penerimaan yang terverifikasi. |

## Strategi regresi untuk implementasi mendatang

1. Di `apps/web` jalankan `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `npm.cmd run build`, dan `npm.cmd test -- --workers 1 --output "$env:TEMP/pijar-phase08"`. Gunakan web uji terisolasi `http://localhost:3102` melalui `PIJAR_WEB_TEST_URL` dan `PIJAR_AUTH_BROWSER_URL` sesuai konfigurasi repo. Simpan tangkapan sintetis di luar Git. Jalankan `git -c core.autocrlf=false diff --check` dari root. [Perintah dan fixture](TESTING.md)
2. Gunakan `foundation.spec.ts` untuk landing, status, 404 dan viewport. Gunakan `auth.spec.ts` untuk redirect role, logo, role efektif, akses tanpa sesi, fokus dan logout. Periksa expiry dengan suite backend dan uji ulang tampilan sesi kedaluwarsa bila diubah. Gunakan `catalog.spec.ts` untuk regresi pada acara/publikasi, album, unggahan, sharing, undangan dan galeri yang dicabut. Gunakan `drive.spec.ts` untuk alur koneksi, Picker fixture, seleksi, thumbnail fallback/pembesaran, progres, pembatalan dan riwayat. Tambahkan regresi terarah untuk kasus yang belum tercakup atau perilaku yang berubah.
3. Untuk perubahan integrasi atau auth, jalankan suite yang relevan dengan database disposable sesuai `TESTING.md`, termasuk `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py` dan `docker compose --profile test run --rm --no-deps -T phase01-tests`. Pertahankan redaksi output, isolasi database, tenant dan fixture. Bukti sebelumnya dapat digunakan jika implementasi dan build yang relevan sama.
4. Pada lima viewport, cek isi padat dan kosong, judul panjang, kontrol native, state loading/offline/error/success, reduced motion dan fokus yang tidak tertutup. Periksa axe pada state utama, lalu tab/Shift+Tab, Enter/Space, Escape, pemulihan fokus dialog/Picker dan pembaca layar untuk nama kontrol serta status. Umumkan status penting tanpa menyuarakan setiap polling. Uji bagian halaman yang dituju logo, tautan fragmen, tombol kembali, dan pagination.
5. Pisahkan smoke runtime dari pengujian asli. Jika perubahan menyentuh perpindahan role, uji sign-in, switch account, refresh dan logout dengan akun uji berizin. Jika menyentuh Drive, uji link publik, Picker privat, pembatalan, grant yang dicabut, putus/sambung ulang, dan pemulihan sesuai hasil aktual. Gunakan foto sintetis atau berizin. Hindari menyimpan cookie, URL undangan, token, konfigurasi atau preview privat dalam log dan screenshot.

**Eksekusi 08A.** Pemeriksaan Git, health runtime, inventaris sumber dan perhitungan kontras dilakukan pada tahap audit. Lint, build, Playwright baru, tinjauan perangkat fisik, screen reader dan pengujian Google langsung untuk Phase 08 **NOT RUN**. Hasil penerimaan Phase 07 tercatat terpisah sebagai baseline. [Validasi](../VALIDATION.md#phase-08a--audit-uiux-dan-rencana-implementasi)

## File kandidat perubahan setelah persetujuan

Path dalam tabel relatif terhadap `apps/web/`, kecuali disebutkan lain. Lingkup utama adalah frontend. Komponen baru, jika diperlukan, ditempatkan bersama komponen terkait. Phase 08A tidak mengubah file di bawah.

| Tahap | File yang akan diperiksa untuk perubahan presentasi dan regresi |
| --- | --- |
| 08B | `src/styles/globals.css`, `src/app/layout.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/status/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/profile/page.tsx`, `src/app/(auth)/profile/loading.tsx`, `src/app/(auth)/access-denied/page.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`, `src/components/button.tsx`, `src/components/input.tsx`, `src/components/empty-state.tsx`, `src/features/auth/account-menu.tsx`, `src/features/auth/google-button.tsx`, `src/features/auth/workspace-topbar.tsx`, `src/features/status/connection-status.tsx`, `tests/foundation.spec.ts`, `tests/auth.spec.ts`. |
| 08C | `src/app/superadmin/page.tsx`, `src/app/admin/events/page.tsx`, `src/app/admin/events/[id]/page.tsx`, `src/app/admin/import/drive/page.tsx`, `src/features/auth/workspace-view.tsx`, `src/features/auth/admin-workspace.tsx`, `src/features/auth/superadmin-dashboard.tsx`, `src/features/catalog/catalog-pages.tsx`, `src/features/catalog/event-directory.tsx`, `src/features/catalog/event-details.tsx`, `src/features/catalog/event-fields.tsx`, `src/features/catalog/catalog-controls.tsx`, `src/features/catalog/album-directory.tsx`, `src/features/catalog/invitation-panel.tsx`, `src/features/photos/photo-upload.tsx`, `src/features/photos/photo-album.tsx`, `src/features/drive/drive-album.tsx`, `src/features/drive/drive-workspace.tsx`, `src/features/drive/drive-preview-image.tsx`, `src/features/indexing/indexing-status.tsx`, `tests/catalog.spec.ts`, `tests/drive.spec.ts`. Periksa `src/features/drive/google-picker.ts` jika lifecycle fokus host terdampak. |
| 08D | `src/app/client/page.tsx`, `src/app/client/events/page.tsx`, `src/app/client/events/[id]/page.tsx`, `src/app/invite/page.tsx`, `src/features/auth/client-workspace.tsx`, `src/features/catalog/invitation-entry.tsx`, `src/features/catalog/catalog-pages.tsx`, `src/features/catalog/album-directory.tsx`, `src/features/photos/photo-album.tsx`, `tests/catalog.spec.ts`. |
| 08E–08F | Usulan permukaan baru berada di `src/app/client/` dan komponen Client. Path spesifik menunggu kontrak Phase 06 dan akses per foto. Dokumentasi root `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `VALIDATION.md`, serta `docs/DESIGN_SYSTEM.md`, `docs/UI_UX_GUIDELINES.md` dan `docs/TESTING.md` mengikuti hasil implementasi yang disetujui. |

**Keputusan persetujuan berikutnya.** Usulkan 08C untuk memperjelas jalur kerja Admin dari acara ke album, metode unggah, dan undangan, dengan penataan tampilan workspace yang sudah ada. 08C menunggu persetujuan eksplisit pengguna.
