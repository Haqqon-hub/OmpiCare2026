# PEMBAGIAN TUGAS PENGEMBANGAN OMPICARE

**Sprint pengerjaan:** 7 hari, 4–10 Desember 2026  
**Jumlah anggota:** 3 orang  
**Target akhir:** seluruh fitur utama dapat dijalankan pada aplikasi yang sudah di-deploy, dengan data dan integrasi simulasi yang diberi label secara jelas.

> **Catatan nama proyek:** README/AGENTS menggunakan nama **OmpiCare**, sedangkan dokumen PRD, DESIGN, ARCHITECTURE, DATABASE, TRUST_AND_SAFETY, ROADMAP, dan DEMO_SCRIPT menggunakan nama **CekDapur**. Untuk sprint ini, gunakan satu nama tampilan yang disepakati tim. Rekomendasi: gunakan **OmpiCare** sebagai nama proyek dan tuliskan “OmpiCare (CekDapur)” hanya jika masih perlu menjelaskan hubungan dengan dokumen lama. Jangan mencampur nama pada UI, metadata, dan presentasi.

---

## 1. Target dan batas pengerjaan

Dalam tujuh hari, tim harus menghasilkan aplikasi web yang bisa dibuka melalui URL hosting dan menyelesaikan alur demo dari awal sampai akhir:

1. Pengguna membuka beranda dan melihat ringkasan informasi.
2. Pengguna mencari sekolah dan dapur SPPG yang terkait.
3. Pengguna mengirim laporan melalui formulir tiga langkah.
4. Sistem menyimpan laporan, memberi kode lacak, menghitung skor di server, dan mengelompokkan laporan ke kasus yang sesuai.
5. Pengguna dapat melacak status dan melihat timeline yang aman untuk publik.
6. Peta dan profil SPPG menampilkan data yang sesuai dengan level kasus.
7. Sekolah/guru menerima peringatan dan dapat mengirim konfirmasi.
8. SPPG dapat membaca kasus yang terkait dan mengirim hak jawab.
9. Admin dapat memoderasi bukti, memproses kasus, mengubah status sesuai aturan, melihat audit log, dan mengelola persetujuan.
10. Fitur tambahan berupa ekspor CSV, transparansi moderasi, dan kode undangan dapat dicoba.

### Batas realistis untuk tujuh hari

Targetnya adalah **MVP/demo end-to-end yang benar-benar berfungsi**, bukan sistem produksi pemerintah atau sistem medis. Fitur yang membutuhkan penyedia eksternal atau verifikasi lembaga resmi boleh dibuat dalam mode simulasi, dengan ketentuan:

- Login/OTP, verifikasi nomor telepon, dan verifikasi NPSN harus diberi keterangan **mode demo/simulasi** bila belum terhubung ke penyedia atau sumber resmi.
- Akun demo untuk setiap peran disediakan agar juri/penguji dapat mencoba semua dashboard.
- Hasil laboratorium hanya dapat diinput oleh akun Puskesmas/admin demo; data contoh wajib diberi label **data simulasi**.
- Data sekolah, SPPG, koordinat, laporan, dan hasil pemeriksaan yang dibuat tim harus diberi label **data simulasi**.
- Jangan menampilkan nama dapur pada status Sinyal. Nama dapur baru boleh ditampilkan sesuai aturan status pada `TRUST_AND_SAFETY.md`.
- Jangan pernah menampilkan identitas pelapor, nomor telepon, `pelapor_id`, `phone_hash`, `device_hash`, atau `ip_hash` kepada publik maupun akun SPPG.

---

## 2. Pembagian anggota dan tanggung jawab

Isi nama asli anggota pada kolom nama sebelum mulai bekerja.

| Anggota | Nama | Peran utama | Tanggung jawab akhir |
|---|---|---|---|
| **Anggota 1** | `AZHAD` | Frontend publik dan dashboard sekolah | Semua halaman publik, formulir laporan, peta, pelacakan, profil SPPG, dan dashboard sekolah berjalan serta responsif. |
| **Anggota 2** | `ZIA` | Backend, database, autentikasi, dan keamanan | Database, seed, RLS, API, autentikasi/peran demo, penyimpanan bukti, ekspor data, dan integrasi server berjalan. |
| **Anggota 3** | `ABINAYA` | Logika bisnis, dashboard SPPG/admin, pengujian, dan rilis | Skoring, klaster, level kasus, reputasi/kepercayaan, peringatan, hak jawab, moderasi, dashboard admin/SPPG, pengujian, serta kesiapan demo. |

### Aturan kepemilikan pekerjaan

- Pemilik tugas bertanggung jawab sampai fitur terintegrasi dan bisa diuji, bukan hanya sampai tampilan atau file selesai dibuat.
- Anggota lain boleh membantu, tetapi perubahan kode harus dikoordinasikan dengan pemilik file agar tidak terjadi konflik Git.
- Anggota 2 menjadi **integrator teknis** untuk migrasi database, kontrak API, environment variable, dan penggabungan ke `main`.
- Anggota 3 menjadi **penanggung jawab aturan bisnis dan quality assurance**. Anggota 3 memeriksa apakah implementasi sesuai `PRD.md`, `DATABASE.md`, dan `TRUST_AND_SAFETY.md`.
- Anggota 1 menjadi **penanggung jawab konsistensi UI** dan memastikan alur pengguna bisa dipahami tanpa bantuan teknis.
- Semua anggota wajib melakukan review minimal satu Pull Request dari anggota lain dan memahami kode yang dibuat sendiri maupun yang akan dipresentasikan.

---

## 3. Prioritas fitur berdasarkan urutan pengerjaan

Urutan di bawah harus diikuti. Jangan mengerjakan animasi, dekorasi, atau fitur kosmetik sebelum alur inti berhasil.

### P0 — Wajib selesai terlebih dahulu

| Urutan | Fitur | Detail pekerjaan | Kriteria selesai |
|---:|---|---|---|
| 1 | Fondasi aplikasi | Setup Next.js 15 App Router, TypeScript strict, Tailwind, struktur folder, koneksi Supabase, `.env.example`, deployment awal. | Aplikasi dapat dijalankan lokal dan URL preview/hosting dapat dibuka. |
| 2 | Database dan data demo | Buat tabel inti sesuai `DATABASE.md`: `sppg`, `sekolah`, `profiles`, `laporan`, `laporan_bukti`, `kasus`, `konfirmasi`, `hasil_lab`, `tanggapan_sppg`, `peringatan`, `persetujuan`, `status_log`, dan `undangan`; tambahkan enum, relasi, index, seed. | Migrasi dapat dijalankan dari database kosong; halaman memiliki data contoh yang konsisten. |
| 3 | Role dan akses dasar | Siapkan role publik, siswa, guru, sekolah, Puskesmas, SPPG, dan admin; sediakan akun demo; batasi akses berdasarkan role. | Akun setiap role hanya dapat membuka fungsi yang diperbolehkan. |
| 4 | Beranda dan direktori dasar | Buat hero, ringkasan statistik, daftar kasus publik yang boleh ditampilkan, daftar/akses profil SPPG, navigasi. | Beranda mengambil data dari database/endpoint, bukan angka statis yang tidak diberi label. |
| 5 | Form laporan tiga langkah | Langkah pilih sekolah; pilih kategori/kejadian; isi jumlah terdampak, waktu makan, catatan, persetujuan, dan bukti foto opsional. Validasi menggunakan Zod. | Form dapat dikirim; input wajib divalidasi; kegagalan menampilkan pesan yang jelas. |
| 6 | API penyimpanan laporan | Implementasikan `POST /api/laporan`; validasi ulang di server; tentukan SPPG dari sekolah; simpan laporan; buat kode lacak; proses bukti; jangan izinkan insert langsung dari browser. | Satu laporan berhasil masuk ke database dan menghasilkan kode unik. |
| 7 | Skor dan deteksi duplikat | Implementasikan `lib/scoring.ts`, reputasi, faktor bukti, faktor independensi, serta aturan laporan duplikat sesuai dokumen. | Skor dihitung hanya di server dan memiliki unit test untuk kasus normal, akun baru, bukti, dan duplikat. |
| 8 | Kasus 72 jam dan level | Implementasikan `lib/level.ts`; gabungkan laporan untuk SPPG yang sama dalam jendela 72 jam; hitung skor 24 jam dan pelapor independen; jalankan aturan Masuk/Sinyal/Waspada/Terkonfirmasi/Selesai/Ditolak. | Laporan baru masuk ke kasus yang benar dan level tidak dapat dinaikkan hanya dari sisi browser. |
| 9 | Pelacakan dan timeline | Implementasikan halaman input kode lacak, detail pelacakan, serta riwayat status dari `status_log`. | Kode lacak yang valid menampilkan status/timeline; kode salah menampilkan pesan yang aman. |
| 10 | Peta dan profil SPPG | Implementasikan peta Leaflet/OpenStreetMap, marker berdasarkan level, legenda, profil SPPG, status SLHS, skor kepercayaan, ringkasan dan tren. | Data peta dan profil berasal dari database; aturan penyembunyian nama dapur dipatuhi. |
| 11 | Dashboard admin minimum | Buat antrean kasus, detail kasus, moderasi bukti, konfirmasi, perubahan status, input hasil lab simulasi, dan audit log. | Admin dapat memproses satu kasus lengkap dan semua perubahan status tercatat. |

### P1 — Fitur pembeda yang harus menyusul setelah P0 stabil

| Urutan | Fitur | Detail pekerjaan | Kriteria selesai |
|---:|---|---|---|
| 12 | Peringatan antar-sekolah | Saat kasus memenuhi level Sinyal, buat peringatan untuk sekolah lain yang dilayani SPPG yang sama. Peringatan meminta pemeriksaan, bukan menyatakan makanan berbahaya. | Akun sekolah terkait dapat melihat peringatan; sekolah yang tidak terkait tidak dapat melihatnya. |
| 13 | Konfirmasi sekolah/guru/Puskesmas | Buat form konfirmasi untuk aktor terverifikasi; simpan identitas konfirmator hanya pada area berizin. | Konfirmasi tercatat dan dapat menjadi salah satu syarat kenaikan level. |
| 14 | Dashboard sekolah | Tampilkan peringatan, kasus terkait sekolah, riwayat konfirmasi, dan pembuatan/pencabutan kode undangan. | Sekolah dapat melihat data yang memang terkait dengannya dan melakukan aksi yang diizinkan. |
| 15 | Dashboard SPPG dan hak jawab | Tampilkan kasus terkait SPPG, ringkasan laporan, status tindak lanjut, serta form hak jawab. | SPPG dapat mengirim tanggapan; tanggapan tampil sesuai aturan visibilitas dan tidak dapat mengubah level kasus sendiri. |
| 16 | Reputasi pelapor dan skor kepercayaan SPPG | Implementasikan perhitungan reputasi pelapor dan trust score SPPG sesuai dokumen; tampilkan hanya ringkasan yang aman. | Nilai dihitung di server dan ada pengujian untuk perubahan nilai utama. |

### P2 — Tetap dibuat versi sederhana agar semua fitur demo dapat dicoba

| Urutan | Fitur | Detail pekerjaan | Kriteria selesai |
|---:|---|---|---|
| 17 | Persetujuan dua admin | Untuk aksi yang ditetapkan pada dokumen, simpan persetujuan admin pertama dan kedua; admin yang sama tidak boleh memenuhi dua persetujuan. | Aksi baru berjalan setelah syarat dua admin terpenuhi. |
| 18 | Ekspor CSV | Sediakan ekspor data agregat/laporan yang telah difilter; jangan sertakan identitas pelapor atau hash identitas. | File CSV dapat diunduh dan tidak mengandung data privat. |
| 19 | Transparansi moderasi | Tampilkan ringkasan jumlah laporan diterima, ditolak, menunggu, dan kasus selesai tanpa membuka identitas pelapor. | Angka berasal dari database dan halaman dapat dibuka publik. |
| 20 | Kode undangan siswa/guru | Buat kode undangan dengan role, sekolah, masa berlaku, batas penggunaan, dan status pencabutan. | Kode valid dapat digunakan sesuai batas; kode kedaluwarsa/tercabut ditolak. |
| 21 | Halaman metodologi dan privasi | Jelaskan cara kerja skor, level, pembatasan aplikasi, penggunaan data simulasi, dan perlindungan identitas. | Informasi dapat dibaca pengguna dan tidak menjanjikan verifikasi yang belum tersedia. |

**Catatan:** P2 bukan berarti boleh ditinggalkan. Sediakan implementasi minimal yang berjalan. Jika waktu benar-benar tidak cukup, sederhanakan alur dan UI-nya, bukan membuat tombol palsu yang tidak melakukan apa pun.

---

## 4. Rincian tugas per anggota

## Anggota 1 — Frontend publik dan dashboard sekolah

**Folder/file yang menjadi tanggung jawab utama:**

```text
app/(public)/
  page.tsx
  peta/page.tsx
  lapor/page.tsx
  lapor/sukses/page.tsx
  lacak/page.tsx
  lacak/[kode]/page.tsx
  kasus/[id]/page.tsx
  sppg/[id]/page.tsx
  transparansi/page.tsx
  metodologi/page.tsx
  privasi/page.tsx
app/(dashboard)/sekolah/
components/ui/
components/layout/
components/map/
components/lapor/
```

**Pekerjaan detail:**

1. Buat kerangka layout, navigasi desktop/mobile, komponen Button, Badge, Card, Chip, Stepper, Alert, EmptyState, LoadingState, dan ErrorState. Komponen ditulis sendiri; jangan memakai template/UI kit siap pakai.
2. Implementasikan beranda: hero, tombol lapor, pencarian sekolah/dapur, statistik, peta mini, feed kasus publik, dan tautan profil SPPG.
3. Implementasikan wizard laporan tiga langkah beserta validasi sisi client menggunakan skema Zod bersama yang disepakati dengan Anggota 2.
4. Hubungkan submit laporan ke `POST /api/laporan`. Setelah berhasil, tampilkan halaman sukses dan kode lacak. Jangan membuat kode lacak palsu di frontend.
5. Buat halaman lacak dan timeline yang mengambil data dari endpoint berdasarkan kode.
6. Buat halaman peta dengan Leaflet. Tampilkan legenda; klik marker membuka ringkasan kasus sesuai batas visibilitas.
7. Buat halaman detail kasus dan profil SPPG dengan status, ringkasan, SLHS, tren, dan tanggapan yang boleh dilihat publik.
8. Buat dashboard sekolah untuk peringatan, daftar kasus terkait, aksi konfirmasi, serta pengelolaan kode undangan jika endpoint sudah tersedia.
9. Buat halaman transparansi, metodologi, dan privasi.
10. Uji responsif pada ukuran mobile dan desktop; semua status harus menggunakan ikon **dan** teks, bukan warna saja; area sentuh minimal 44 px.

**Output yang wajib diserahkan:**

- Seluruh halaman publik dan dashboard sekolah dapat dibuka.
- Form laporan tersambung ke API dan menghasilkan kode lacak nyata.
- Peta dan profil SPPG mengambil data dari backend.
- Tampilan loading, data kosong, error, dan sukses tersedia.
- Tidak ada identitas pelapor atau foto mentah yang belum dimoderasi pada halaman publik.

---

## Anggota 2 — Backend, database, autentikasi, dan keamanan

**Folder/file yang menjadi tanggung jawab utama:**

```text
supabase/migrations/
supabase/seed.sql
lib/supabase/
lib/validations/
app/api/
.env.example
```

**Pekerjaan detail:**

1. Pastikan proyek Next.js, TypeScript strict, Tailwind, Supabase, dan dependency yang dibutuhkan dapat dijalankan.
2. Buat migrasi PostgreSQL sesuai `DATABASE.md`: enum, tabel, foreign key, unique constraint, check constraint, index, trigger, dan function yang dibutuhkan.
3. Buat seed data fiktif yang konsisten: minimal 3 SPPG, 6 sekolah, akun demo untuk semua role, beberapa laporan, dan kasus dengan beberapa level berbeda.
4. Buat Supabase client untuk browser dan server secara terpisah. Service role hanya boleh digunakan di server dan tidak boleh memakai prefix `NEXT_PUBLIC_`.
5. Aktifkan RLS pada tabel dan bucket storage. Uji bahwa publik hanya membaca data publik; sekolah hanya membaca sekolah/kasus terkait; SPPG hanya membaca kasus dapurnya; admin memiliki akses sesuai tugas.
6. Siapkan autentikasi dan pemeriksaan role. Untuk demo, boleh gunakan akun demo email/password atau alur OTP simulasi yang dijelaskan pada UI. Jangan mengklaim OTP SMS sungguhan apabila belum ada provider.
7. Implementasikan endpoint utama: `POST /api/laporan`, `GET /api/lacak/[kode]`, endpoint data peta/profil bila diperlukan, endpoint konfirmasi, tanggapan, perubahan status, upload, undangan, dan ekspor.
8. Validasi seluruh input ulang di server dengan Zod. Bentuk error API konsisten: `{ error: { code, message } }`.
9. Buat upload bukti ke Supabase Storage dengan bucket privat, pembatasan ukuran/tipe file, dan signed URL sesuai izin. Kompres foto menjadi maksimal 300 KB jika memungkinkan.
10. Pastikan `status_log` append-only dan `laporan` tidak bisa dihapus. Jangan membuat endpoint update/delete untuk keduanya.
11. Pastikan API tidak pernah mengirim `pelapor_id`, `phone_hash`, `device_hash`, atau `ip_hash` kepada client publik maupun akun SPPG.
12. Implementasikan export CSV untuk data yang sudah disanitasi dan endpoint/operasi kode undangan.
13. Buat `.env.example` tanpa secret asli; tulis panduan setup database dan environment di README bila dibutuhkan.

**Output yang wajib diserahkan:**

- Database dapat dibuat dari migrasi dan diisi seed.
- Semua API inti merespons dengan bentuk data yang konsisten.
- Hak akses diuji memakai akun dari beberapa role.
- Upload foto dan unduh CSV dapat dicoba.
- Tidak ada secret di GitHub atau bundle browser.

---

## Anggota 3 — Logika bisnis, dashboard SPPG/admin, QA, dan rilis

**Folder/file yang menjadi tanggung jawab utama:**

```text
lib/scoring.ts
lib/level.ts
lib/trust.ts
lib/reputasi.ts
lib/kode-lacak.ts
lib/sanitize.ts
app/(dashboard)/sppg/
app/(dashboard)/admin/
tests/
```

**Pekerjaan detail:**

1. Baca dan terjemahkan aturan `TRUST_AND_SAFETY.md` menjadi fungsi yang terpisah dan dapat diuji. Jangan mengubah bobot atau ambang batas tanpa persetujuan tim dan pembaruan dokumentasi.
2. Buat `scoring.ts` untuk menghitung skor berdasarkan role, tingkat laporan, reputasi, bukti, dan independensi.
3. Buat deteksi duplikat sesuai aturan dokumen: akun sama untuk SPPG sama dalam 24 jam, atau device/IP hash sama dalam 1 jam. Laporan duplikat tetap tersimpan dengan skor nol.
4. Buat `level.ts` untuk mengelompokkan laporan pada SPPG yang sama dalam jendela 72 jam dan menentukan status berdasarkan skor 24 jam, jumlah pelapor independen, konfirmasi, persetujuan admin, dan hasil lab.
5. Buat `trust.ts` dan `reputasi.ts` sesuai rumus dalam dokumentasi. Pastikan semua kalkulasi berjalan di server.
6. Buat generator kode lacak dan fungsi sanitasi catatan. Kode unik harus memiliki penanganan bila terjadi benturan.
7. Buat dashboard SPPG: kasus terkait, ringkasan status, riwayat, form hak jawab, dan tampilan tanggapan.
8. Buat dashboard admin: antrean kasus, detail bukti, moderasi, konfirmasi, perubahan status, hasil lab simulasi, persetujuan ganda, dan audit log.
9. Hubungkan proses naik level ke pembuatan peringatan antar-sekolah. Peringatan hanya dikirim kepada sekolah yang dilayani SPPG terkait.
10. Buat unit test untuk skor, duplikat, pengelompokan 72 jam, setiap transisi level, hak akses aksi penting, persetujuan ganda, dan skor kepercayaan.
11. Koordinasikan dengan Anggota 2 agar API memanggil logika bisnis di server, bukan menyalin perhitungan di client.
12. Pimpin pengujian end-to-end, daftar bug, pemeriksaan regresi, dan persiapan akun/demo. Pastikan label data simulasi terlihat.

**Output yang wajib diserahkan:**

- Skoring, deteksi duplikat, klaster, dan level sesuai dokumentasi serta memiliki unit test.
- Dashboard admin dan SPPG memiliki aksi yang benar-benar tersimpan.
- Hak jawab, peringatan, dan persetujuan ganda bekerja pada skenario demo.
- Pengujian utama lulus dan URL produksi/hosting siap untuk demo.

---

## 5. Jadwal kerja tujuh hari

Tanggal pelaksanaan: **4–10 Desember 2026**. Setiap hari harus menghasilkan fitur yang bisa dijalankan dan di-commit; hindari menumpuk semua integrasi pada hari terakhir.

| Hari | Anggota 1 — Frontend | Anggota 2 — Backend/DB | Anggota 3 — Logika/QA | Target gabungan hari itu |
|---|---|---|---|---|
| **Hari 1 — 4 Des** | Buat layout, token desain, navigasi, komponen UI dasar, dan kerangka beranda. | Setup Next.js/Supabase, environment, migrasi awal, enum/tabel inti, seed awal. | Petakan aturan bisnis ke fungsi dan test case; buat kerangka `scoring.ts`, `level.ts`, dan test. | Aplikasi jalan lokal dan preview; database terkoneksi; kontrak data/API disepakati. |
| **Hari 2 — 5 Des** | Selesaikan UI beranda dan form laporan 3 langkah; validasi client; state loading/error. | Selesaikan migrasi, relasi, index, trigger, RLS awal, Auth dan akun demo. | Implementasikan scoring, faktor bukti/reputasi/independensi, generator kode lacak, test skor. | Pengguna demo dapat masuk dan mengisi form; perhitungan skor lolos unit test. |
| **Hari 3 — 6 Des** | Hubungkan form ke API; buat halaman sukses, lacak, dan timeline. | Implementasikan `POST /api/laporan`, GET tracking, upload privat, validasi server. | Implementasikan deduplikasi, klaster 72 jam, perhitungan skor kasus; tes alur laporan. | **Checkpoint 1:** laporan sungguhan tersimpan di Supabase dan kode lacak berfungsi pada hosting. |
| **Hari 4 — 7 Des** | Buat peta, marker, legenda, detail kasus, dan profil SPPG. | Sediakan endpoint data peta/profil/kasus; perbaiki kebijakan RLS untuk pembacaan publik. | Implementasikan aturan level, transisi status, trust score, dan pembuatan peringatan. | Peta/profil menampilkan data database; satu skenario kasus dapat naik level sesuai aturan. |
| **Hari 5 — 8 Des** | Buat dashboard sekolah: peringatan, kasus terkait, dan form konfirmasi. | Implementasikan endpoint konfirmasi, peringatan, role guard, dan pengelolaan undangan. | Buat dashboard SPPG, form hak jawab, dashboard admin dan antrean kasus. | Sekolah dapat melihat peringatan/mengonfirmasi; SPPG dan admin dapat membuka dashboard sesuai role. |
| **Hari 6 — 9 Des** | Lengkapi transparansi, metodologi, privasi, state kosong/error, dan responsif. | Selesaikan export CSV, kode undangan, RLS final, upload, dan audit data. | Selesaikan moderasi, hasil lab simulasi, persetujuan dua admin, audit log, dan test integrasi. | **Feature freeze malam hari:** seluruh fitur P0–P2 minimal dapat didemokan; tidak menambah fitur baru. |
| **Hari 7 — 10 Des** | Perbaiki UI/UX, cek semua tautan, mobile, kontras, copywriting, dan tampilan demo. | Uji keamanan/akses, cek environment produksi, migrasi produksi, secret, dan kestabilan API. | Jalankan seluruh test, E2E, bug bash, cek skenario demo, backup dan rilis final. | **Checkpoint 2:** seluruh alur demo end-to-end berhasil pada URL hosting dan siap dipresentasikan. |

### Urutan wajib pada setiap hari

1. Awal hari: sepakati target kecil dan siapa yang membutuhkan output anggota lain.
2. Tengah hari: integrasikan fitur yang sudah selesai ke branch pengembangan; jangan menunggu sampai malam.
3. Akhir hari: jalankan aplikasi, lakukan smoke test, commit, dan tulis hambatan yang belum selesai.
4. Jangan menunda migrasi atau kontrak API. UI yang belum memiliki endpoint harus memakai mock data sementara yang jelas, lalu segera diganti ketika endpoint tersedia.

---

## 6. Kontrak integrasi agar pekerjaan tiga orang tidak saling bertabrakan

### Struktur folder yang disarankan

```text
app/
  (public)/
  (auth)/
  (dashboard)/
  api/
components/
  ui/
  layout/
  map/
  lapor/
  kasus/
  sppg/
lib/
  supabase/
  validations/
  scoring.ts
  level.ts
  trust.ts
  reputasi.ts
  kode-lacak.ts
  sanitize.ts
supabase/
  migrations/
  seed.sql
tests/
```

### Endpoint minimal yang harus disepakati pada Hari 1

| Method | Endpoint | Pemilik implementasi | Kegunaan |
|---|---|---|---|
| POST | `/api/laporan` | Anggota 2, logika dari Anggota 3 | Membuat laporan dan mengembalikan kode lacak. |
| GET | `/api/lacak/[kode]` | Anggota 2 | Mengambil status dan timeline yang aman untuk pelapor. |
| GET | `/api/peta` | Anggota 2 | Mengambil marker/level yang boleh ditampilkan publik. |
| GET | `/api/sppg/[id]` | Anggota 2 | Mengambil profil dan ringkasan SPPG. |
| POST | `/api/kasus/[id]/konfirmasi` | Anggota 2, aturan dari Anggota 3 | Mencatat konfirmasi pihak berwenang. |
| POST | `/api/kasus/[id]/tanggapan` | Anggota 2, UI Anggota 3 | Menyimpan hak jawab SPPG. |
| PATCH | `/api/kasus/[id]/status` | Anggota 2, aturan dari Anggota 3 | Memproses perubahan status oleh admin yang berhak. |
| POST | `/api/upload` | Anggota 2 | Menyimpan bukti melalui storage privat. |
| GET | `/api/export` | Anggota 2 | Menghasilkan CSV yang sudah disanitasi. |
| POST/GET | `/api/undangan` | Anggota 2, UI Anggota 1 | Membuat dan memvalidasi kode undangan. |

**Aturan kontrak:**

- Semua request/response ditulis dan disepakati sebelum implementasi paralel.
- Endpoint mengembalikan status HTTP yang sesuai dan pesan error yang dapat ditampilkan UI.
- Data sensitif tidak dimasukkan ke response publik.
- Perubahan schema/API harus diberitahukan di grup tim sebelum di-merge.

---

## 7. Alur Git dan aturan kolaborasi

Gunakan branch terpisah untuk menghindari anggota mengubah `main` secara bersamaan.

```text
main
├── feat/frontend-public
├── feat/backend-database-api
└── feat/business-logic-dashboard
```

Aturan kerja:

1. `main` harus selalu dalam kondisi dapat dijalankan.
2. Setiap anggota bekerja pada branch miliknya dan membuat Pull Request saat satu bagian siap.
3. Sebelum mulai bekerja, lakukan `git pull` agar tidak memakai kode lama.
4. Jangan mengubah file milik anggota lain tanpa koordinasi.
5. Setiap Pull Request harus menyebutkan fitur, file yang berubah, cara menguji, dan screenshot bila menyangkut UI.
6. Minimal satu anggota lain melakukan review sebelum merge.
7. Hindari commit besar berisi seluruh pekerjaan beberapa hari sekaligus.
8. Setelah merge, semua anggota menarik perubahan terbaru dan memastikan aplikasi tetap berjalan.

Contoh format commit:

```text
feat(report): add three-step report form
feat(api): create report submission endpoint
feat(case): implement 72-hour case grouping
fix(auth): restrict admin dashboard access
fix(map): hide unverified kitchen name
test(scoring): cover duplicate report cases
```

---

## 8. Skenario pengujian wajib sebelum dinyatakan selesai

Jangan menyatakan proyek selesai hanya karena semua halaman bisa dibuka. Skenario berikut harus berhasil pada URL hosting.

| No. | Skenario | Hasil yang diharapkan |
|---:|---|---|
| 1 | Pengunjung membuka beranda | Statistik, daftar kasus, navigasi, dan label data simulasi tampil. |
| 2 | Pengguna mengirim laporan darurat | Validasi berjalan, laporan tersimpan, kode lacak muncul. |
| 3 | Pengguna memasukkan kode lacak valid | Status dan timeline yang sesuai tampil. |
| 4 | Pengguna memasukkan kode lacak salah | Pesan tidak ditemukan tampil tanpa membocorkan data lain. |
| 5 | Dua laporan untuk SPPG yang sama dalam 72 jam | Keduanya terhubung pada kasus yang sama sesuai aturan. |
| 6 | Laporan duplikat dari akun/perangkat yang sama | Laporan tetap tersimpan tetapi skor duplikat nol. |
| 7 | Kasus memenuhi syarat Sinyal | Level berubah sesuai aturan dan peringatan dibuat untuk sekolah terkait. |
| 8 | Kasus belum terverifikasi | Nama dapur tidak ditampilkan ke publik. |
| 9 | Sekolah/guru terverifikasi mengirim konfirmasi | Konfirmasi tersimpan dan dapat dipakai dalam proses verifikasi. |
| 10 | SPPG mengirim hak jawab | Tanggapan tersimpan dan tampil sesuai aturan akses. |
| 11 | Admin memoderasi bukti dan memproses kasus | Perubahan status tercatat pada audit log. |
| 12 | Admin pertama menyetujui aksi dua admin | Aksi belum dijalankan sampai admin kedua menyetujui. |
| 13 | Puskesmas/admin demo memasukkan hasil lab | Hasil simulasi tersimpan dan aturan level diproses. |
| 14 | Sekolah membuka dashboard | Hanya data sekolah yang terkait yang terlihat. |
| 15 | SPPG membuka dashboard | Hanya kasus dari SPPG tersebut yang terlihat; identitas pelapor tidak tampil. |
| 16 | Pengguna mengunduh CSV | File berhasil diunduh dan tidak memuat data pribadi/hash. |
| 17 | Pengguna memakai kode undangan valid/kedaluwarsa | Kode valid diterima; kode kedaluwarsa/tercabut ditolak. |
| 18 | Pengunjung membuka peta dari perangkat mobile | Peta berfungsi, marker dan legenda dapat dibaca, layout tidak rusak. |

### Pemeriksaan keamanan minimum

- [ ] `SUPABASE_SERVICE_ROLE_KEY` hanya tersedia di server.
- [ ] Tidak ada API key atau secret di GitHub.
- [ ] Semua tabel dan storage yang berisi data privat dilindungi RLS.
- [ ] `status_log` tidak dapat di-update/delete.
- [ ] `laporan` tidak dapat dihapus.
- [ ] Identitas pelapor tidak muncul di response publik, dashboard SPPG, atau CSV.
- [ ] Foto belum dimoderasi tidak tampil di feed publik.
- [ ] Semua dashboard memeriksa role di server, bukan hanya menyembunyikan menu.
- [ ] Semua data contoh memiliki label simulasi.

---

## 9. Definition of Done (syarat pekerjaan dinyatakan selesai)

Satu fitur hanya boleh diberi status **Selesai** jika seluruh poin yang relevan terpenuhi:

- [ ] Kode sudah di-commit dan di-merge ke branch integrasi.
- [ ] Fitur berjalan di lokal dan URL hosting/preview.
- [ ] Data dibaca/disimpan melalui backend yang benar, bukan sekadar mock statis.
- [ ] Validasi input dan kondisi error tersedia.
- [ ] Hak akses sesuai role dan RLS.
- [ ] Tidak ada data pribadi yang terbuka.
- [ ] Pengujian manual atau otomatis sudah dilakukan dan hasilnya dicatat.
- [ ] Tidak merusak fitur yang sudah lebih dahulu selesai.
- [ ] Anggota pemilik fitur mampu menjelaskan alur kode dan cara mengujinya.

### Kriteria keberhasilan akhir pada 10 Desember 2026

1. Aplikasi dapat dibuka dari URL hosting tanpa menjalankan server di laptop anggota.
2. Pengguna dapat mengirim laporan dan melacaknya.
3. Skor, deteksi duplikat, klaster 72 jam, dan level kasus bekerja di server.
4. Peta, detail kasus, dan profil SPPG mengambil data yang benar.
5. Dashboard sekolah, SPPG, dan admin dapat digunakan dengan akun demo masing-masing.
6. Peringatan, konfirmasi, hak jawab, moderasi, audit log, dan persetujuan ganda dapat didemokan.
7. CSV, transparansi, metodologi, privasi, serta kode undangan dapat dicoba.
8. Tidak ada secret atau data identitas pelapor yang bocor.
9. Skenario demo utama dapat diselesaikan dari awal sampai akhir tanpa mengedit database secara manual di tengah demo.

---

## 10. Aturan prioritas ketika waktu mulai tidak cukup

Jangan langsung menghapus fitur. Terapkan urutan penyederhanaan berikut:

1. Pertahankan semua alur P0. Jika perlu, sederhanakan tampilan tetapi jangan menghilangkan proses penyimpanan dan hak akses.
2. Untuk P1, gunakan dashboard sederhana dan notifikasi di dalam aplikasi; tidak perlu membangun push notification/email eksternal.
3. Untuk P2, gunakan tabel dan form sederhana. Contohnya, kode undangan dapat dibuat oleh sekolah dan diverifikasi saat registrasi tanpa email otomatis.
4. Gunakan akun demo dan data simulasi untuk membuktikan alur role yang membutuhkan integrasi eksternal.
5. Jangan membuat tombol yang tidak berfungsi, angka statistik palsu tanpa label simulasi, atau status yang dapat diubah langsung dari browser.
6. Jika sebuah fitur belum selesai, tampilkan status “Belum tersedia pada demo” daripada berpura-pura fitur tersebut telah berjalan.

**Prinsip sprint:** selesaikan alur inti lebih dahulu, integrasikan setiap hari, bekukan fitur pada Hari 6, dan gunakan Hari 7 untuk pengujian serta perbaikan. Setiap anggota bertanggung jawab memastikan hasil pekerjaannya benar-benar dapat dijalankan.
