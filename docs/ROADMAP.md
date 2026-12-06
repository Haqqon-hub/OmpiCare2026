# Roadmap — CekDapur

## 0. Tanggal Penting (Rulebook)

| Tanggal | Agenda |
|---|---|
| s.d. **17 Des 2026** | Pendaftaran Gelombang II (Rp85.000) |
| s.d. **18 Des 2026, 23.59 WIB** | Batas pengumpulan karya |
| 2–9 Jan 2027 | Konfirmasi finalis |
| 6 Jan 2027 | Pengumuman finalis (IG @techcomfest) |

> ⚠️ **Daftar secepatnya.** Panitia memverifikasi berkas paling lambat 7 hari, dan hanya tim terverifikasi yang bisa mengumpulkan karya. Siapkan KTM, surat aktif (jika diminta), screenshot twibbon, dan screenshot follow @techcomfest dalam satu PDF `WebApplication-NamaTim.pdf`.

## 1. Jadwal 19 Hari (30 Nov – 18 Des 2026)

### Minggu 1 — Fondasi (30 Nov – 6 Des)
| Hari | Tanggal | Target | PIC |
|---|---|---|---|
| 1 | Sen 30 Nov | Daftar lomba · setup repo, Next.js, Tailwind, Supabase · deploy kosong ke Vercel | Semua |
| 2 | Sel 1 Des | Figma: beranda, lapor 3 langkah, profil SPPG (mobile) · migrasi skema DB | FE / BE |
| 3 | Rab 2 Des | Figma: peta, detail kasus, dashboard admin · RLS + trigger · seed data | FE / BE |
| 4 | Kam 3 Des | Komponen UI dasar (Button, Badge, Card, Chip, BottomNav) · auth + OTP simulasi | FE / BE |
| 5 | Jum 4 Des | Form lapor 3 langkah (UI) · `scoring.ts` + unit test | FE / BE |
| 6 | Sab 5 Des | Integrasi form → `/api/laporan` · upload foto + kompres | FS |
| 7 | Min 6 Des | **Checkpoint:** laporan bisa dikirim & dilacak di hosting | Semua |

### Minggu 2 — Fitur Inti (7 – 13 Des)
| Hari | Tanggal | Target |
|---|---|---|
| 8 | Sen 7 Des | `level.ts` + kasus 72 jam + unit test · halaman lacak + timeline |
| 9 | Sel 8 Des | Peta (Leaflet) + marker level + legenda · view publik |
| 10 | Rab 9 Des | Profil SPPG + `trust.ts` + badge + grafik tren |
| 11 | Kam 10 Des | Dashboard sekolah: peringatan antar-sekolah, konfirmasi, kode undangan |
| 12 | Jum 11 Des | Dashboard admin: antrean, ubah status, moderasi foto, persetujuan ganda |
| 13 | Sab 12 Des | Dashboard SPPG: hak jawab · beranda bento + feed |
| 14 | Min 13 Des | **Checkpoint:** skenario demo end-to-end jalan di hosting |

### Minggu 3 — Poles & Kumpul (14 – 18 Des)
| Hari | Tanggal | Target |
|---|---|---|
| 15 | Sen 14 Des | Halaman metodologi, privasi, transparansi · ekspor CSV · state kosong/error |
| 16 | Sel 15 Des | Bug bash · Lighthouse (target ≥ 90 mobile) · cek aksesibilitas & kontras · uji di HP asli |
| 17 | Rab 16 Des | Rekam video demo (lihat `DEMO_SCRIPT.md`) · finalisasi README |
| 18 | Kam 17 Des | Edit video · upload Drive (akses viewer) · uji semua tautan di mode incognito |
| 19 | Jum 18 Des | **Submit sebelum 12.00 WIB.** Sisa hari untuk cadangan. Jangan ubah kode produksi setelah submit |

### Aturan Tim
- Setiap fitur dikerjakan di branch terpisah lalu digabung lewat Pull Request. Riwayat commit menunjukkan karya orisinal.
- Deploy preview Vercel untuk setiap PR. `main` harus selalu bisa diakses.
- Jika di hari ke-14 ada fitur yang belum jalan, potong fitur itu dan pindahkan ke roadmap, jangan tunda poles.

## 2. Prioritas Jika Waktu Mepet

| Prioritas | Fitur |
|---|---|
| **P0 (wajib)** | Lapor 3 langkah, lacak, kasus + level, peta, profil SPPG, dashboard admin dasar, audit log |
| **P1 (pembeda)** | Peringatan antar-sekolah, skor berbobot + reputasi, hak jawab SPPG, skor kepercayaan |
| **P2 (nilai tambah)** | Persetujuan ganda, ekspor CSV, halaman transparansi moderasi, kode undangan siswa |

## 3. Checklist Pengumpulan

- [ ] Web ter-hosting dan bisa diakses publik tanpa login (halaman publik)
- [ ] Akun demo semua peran berfungsi
- [ ] Repository GitHub publik (monorepo) dengan README lengkap
- [ ] Video demo di Google Drive dengan akses "Anyone with the link → Viewer"
- [ ] Ketiga tautan diinput di website Techcomfest
- [ ] Tidak ada API key/secret di repo (`git log -p | grep -i key`)
- [ ] Label "data simulasi" terlihat di web
- [ ] Tidak memakai template dan tidak ada unsur promosi

## 4. Pengembangan Lanjutan (untuk Presentasi Final)

| Fase | Rencana |
|---|---|
| Pilot | Uji coba di 1 kecamatan bersama sekolah & Puskesmas mitra |
| Integrasi | Validasi NPSN ke data referensi Kemendikbud, OTP & notifikasi WhatsApp |
| Data resmi | Sinkronisasi status SLHS dan daftar SPPG jika tersedia data terbuka |
| Analitik | Deteksi pola (menu, jam distribusi, cuaca) untuk peringatan prediktif |
| Kelembagaan | Dashboard khusus Dinkes/Pemda dan laporan bulanan otomatis |
