# Laporan QA & Kesiapan Rilis OmpiCare (Hari 6–7)

**Tanggal verifikasi:** 15 Desember 2026  
**Penanggung jawab QA & Logika Bisnis:** Abinaya (Anggota 3)  
**Branch diverifikasi:** `feat/abinaya` (tersinkron dengan `origin/dev` commit `6fb1b1b`)

---

## 1. Ringkasan Verifikasi Otomatis

Seluruh pemeriksaan berjalan bersih pada hasil integrasi gabungan (Frontend Azhad + Backend/DB Zia + Logika/Dashboard/QA Abinaya):

- **`npm run typecheck` (`tsc --noEmit`):** **0 error**.
- **`npm test` (`vitest run`):** **11 test files passed — 263 passed | 39 todo (302 total)**.
  - `tests/scoring.test.ts`: 38 passed | 7 todo
  - `tests/level.test.ts`: 36 passed | 9 todo
  - `tests/trust.test.ts`: 23 passed | 5 todo
  - `tests/reputasi.test.ts`: 8 passed | 2 todo
  - `tests/kode-lacak.test.ts`: 27 passed | 3 todo
  - `tests/sanitize.test.ts`: 25 passed | 5 todo
  - `tests/domain-rules.test.ts`: 53 passed (termasuk 5 `it.fails` bug terkonfirmasi) | 8 todo
  - `tests/kasus-service.test.ts`: 11 passed
  - `tests/alur-laporan.test.ts`: 8 passed
  - `tests/alur-verifikasi-admin.test.ts`: 19 passed
  - `tests/alur-sppg-publik-keamanan.test.ts`: 15 passed
- **`npm run build` (`next build`):** **Sukses** — 28 static pages, halaman publik, `/sekolah`, `/sppg`, `/admin`, `/admin/audit`, serta seluruh route `app/api/*` terkompilasi tanpa error.

---

## 2. Status 18 Skenario Pengujian Wajib (`PEMBAGIAN_TUGAS_OMPICARE_7_HARI.md §8`)

| No. | Skenario | Cakupan Otomatis (API / Unit Test) | Verifikasi Manual di URL Hosting |
|---:|---|---|---|
| 1 | Pengunjung membuka beranda | Komponen & route `/` lulus `next build` (`lib/server/beranda-data.ts`) | Cek tampilan live & label simulasi di hosting |
| 2 | Pengguna mengirim laporan darurat | Lulus di `tests/alur-laporan.test.ts` (HTTP 201, kode `CD-YYMM-XXXX`) | Cek alur 3 langkah + OTP simulasi di UI `/lapor` |
| 3 | Pengguna memasukkan kode lacak valid | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (`GET /api/lacak/[kode]`) | Cek tampilan timeline di `/lacak/[kode]` |
| 4 | Pengguna memasukkan kode lacak salah | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (404 tanpa kebocoran data) | Cek pesan ramah pada `/lacak` |
| 5 | Dua laporan SPPG sama dalam 72 jam | Lulus di `tests/alur-laporan.test.ts` & `tests/level.test.ts` | Cek di DB Supabase saat demo |
| 6 | Laporan duplikat akun/perangkat sama | Lulus di `tests/alur-laporan.test.ts` & `tests/domain-rules.test.ts` (`skor = 0`, `duplikat = true`) | Cek skenario 10–20 laporan di demo |
| 7 | Kasus memenuhi syarat Sinyal | Lulus di `tests/alur-laporan.test.ts` & `tests/kasus-service.test.ts` (naik ke `sinyal` + peringatan) | Cek notifikasi di `/sekolah` |
| 8 | Kasus belum terverifikasi (`masuk`/`sinyal`) | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (nama dapur disembunyikan di `/api/kasus/[id]`, `/api/lacak/[kode]`, `/api/peta`, `/api/export`) | Cek tampilan peta & feed publik |
| 9 | Sekolah/guru terverifikasi mengirim konfirmasi | Lulus di `tests/alur-verifikasi-admin.test.ts` (`POST /api/kasus/[id]/konfirmasi`, cek SPPG terkait) | Cek dari dashboard `/sekolah` |
| 10 | SPPG mengirim hak jawab | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (`POST /api/kasus/[id]/tanggapan`, batas 5, sensor PII) | Cek form & upload lampiran di `/sppg` |
| 11 | Admin memoderasi bukti & memproses kasus | Lulus di `tests/alur-verifikasi-admin.test.ts` (`PATCH /api/bukti/[id]/moderasi` strip EXIF APP1, `PATCH /api/kasus/[id]/status`, `GET /api/audit`) | Cek UI `/admin` & `/admin/audit` |
| 12 | Admin pertama menyetujui aksi 2 admin | Lulus di `tests/alur-verifikasi-admin.test.ts` (HTTP 202 pending, tolak admin sama `403`, eksekusi admin kedua `200`) | Uji bergantian 2 akun admin di `/admin` |
| 13 | Puskesmas/admin demo memasukkan hasil lab | Lulus di `tests/alur-verifikasi-admin.test.ts` (`POST /api/kasus/[id]/lab`, positif → `terkonfirmasi`, negatif → `selesai tidak_terbukti`) | Uji di `/admin` dengan akun Puskesmas |
| 14 | Sekolah membuka dashboard | Route `/sekolah` ter-guard di server (`app/(dashboard)/sekolah/page.tsx`) & lulus `next build` | Uji login akun sekolah di `/sekolah` |
| 15 | SPPG membuka dashboard | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (tanpa PII/pelapor) & `/sppg` guarded di server | Uji login akun SPPG di `/sppg` |
| 16 | Pengguna mengunduh CSV | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (`GET /api/export`, tanpa PII/hash, anti CSV formula injection) | Klik unduh CSV di `/transparansi` |
| 17 | Kode undangan valid / kedaluwarsa / dicabut | Lulus di `tests/alur-sppg-publik-keamanan.test.ts` (`GET /api/undangan/[kode]`: 200 vs 410) | Uji klaim kode undangan di `/undangan/[kode]` |
| 18 | Pengunjung membuka peta dari mobile | Komponen & route `/peta` lulus `next build` | Uji visual di viewport 390×844 (DevTools/HP) |

---

## 3. Audit Keamanan Minimum (`PEMBAGIAN_TUGAS_OMPICARE_7_HARI.md §8`)

- [x] **`SUPABASE_SERVICE_ROLE_KEY` hanya di server:** hasil `grep` memastikan tidak ada variabel `NEXT_PUBLIC_` untuk service role dan tidak ada pemakaiannya di `components/`. Seluruh akses service role berada di `lib/supabase/admin.ts`, `lib/server/*`, `app/api/*`, dan `app/(dashboard)/_lib/server-dashboard-guard.ts`.
- [x] **Tidak ada secret di Git:** `git ls-files` untuk pola `.env` hanya menampilkan `.env.example`.
- [x] **RLS aktif di seluruh tabel privat & storage:** diverifikasi di `supabase/migrations/003_rls_storage.sql` (`enable row level security` pada seluruh 13 tabel: `sppg`, `sekolah`, `profiles`, `undangan`, `kasus`, `laporan`, `laporan_bukti`, `konfirmasi`, `hasil_lab`, `tanggapan_sppg`, `peringatan`, `persetujuan`, `status_log`).
- [x] **`status_log` tidak bisa di-update/delete:** trigger `status_log_no_update` (`before update or delete`) ada di `supabase/migrations/002_triggers_views.sql`.
- [x] **`laporan` tidak bisa dihapus/diubah:** trigger `laporan_no_delete` dan `laporan_no_update` ada di `supabase/migrations/002_triggers_views.sql`.
- [x] **Identitas pelapor tidak muncul di publik/SPPG/CSV:** diverifikasi melalui `v_kasus_publik`, `v_status_log_publik`, `GET /api/kasus/[id]`, `GET /api/lacak/[kode]`, dan `GET /api/export`.
- [x] **Foto belum dimoderasi tidak tampil di feed publik:** hanya foto `moderasi = 'disetujui'` yang dipindah ke `bukti-public` setelah penghapusan segmen EXIF (`stripJpegExif` di `app/api/bukti/[id]/moderasi/route.ts`).
- [x] **Dashboard memeriksa role di server:** diverifikasi pada `middleware.ts`, `app/(dashboard)/sekolah/page.tsx` (`getSekolahDashboardData`), serta `app/(dashboard)/_lib/server-dashboard-guard.ts` untuk `/sppg`, `/admin`, dan `/admin/audit`.
- [x] **Label data simulasi:** tercantum di beranda, profil SPPG, peta, CSV (`DATA_SIMULASI_OMPICARE`), hasil lab (`[Data Simulasi]`), dan header dashboard.

---

## 4. Temuan Terbuka (Untuk Koordinasi Zia / Pasca-MVP)

Pada `tests/domain-rules.test.ts`, masih ada **5 bug yang sudah terkarakterisasi sebagai `it.fails`** di `lib/server/domain-rules.ts` (tidak memblokir build, tetapi disarankan diperbaiki Zia jika sempat sebelum presentasi):

1. `hitungTrustScoreServer`: kasus `level === "selesai"` tanpa `hasil_akhir` ikut dikurangi −10 (padahal §9 hanya mengurangi `waspada` dan `terkonfirmasi`).
2. `sanitizeCatatanPII`: format `+62 812-...` (spasi setelah `+62`) dan `+62-812-...` (strip setelah `+62`) lolos tanpa disensor.
3. `sanitizeCatatanPII`: NIK 16 digit dengan spasi (`3201 1234 5678 9012`) lolos tanpa disensor.
4. `sanitizeCatatanPII`: angka panjang yang memuat `62`+`8x` di tengah (mis. `20462812345678`) ikut terpotong sebagian (over-masking).

*(Catatan lain: 39 `it.todo` pada unit test adalah catatan keputusan bisnis jangka panjang / verifikasi skema lanjutan.)*

---

## 5. Checklist Rilis Final ke Hosting (Hari 7)

1. Push / buat Pull Request `feat/abinaya` → `dev` dan merge ke `main`.
2. Pastikan environment Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, dan bila ada Turnstile/cron secret) sudah terisi.
3. Jalankan migrasi & seed pada Supabase target (`npm run db:migrate`, `npm run db:seed`, `npm run db:verify`).
4. Lakukan uji smoke end-to-end pada URL hosting sesuai `docs/DEMO_SCRIPT.md` (termasuk tampilan mobile `390×844` untuk beranda, peta, lapor, lacak, serta login akun demo Sekolah, SPPG, Puskesmas, dan 2 akun Admin).
