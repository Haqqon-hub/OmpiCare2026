# Trust & Safety — CekDapur

Dokumen ini menjelaskan bagaimana CekDapur menahan manipulasi, melindungi pelapor, berlaku adil kepada dapur SPPG, dan mematuhi perlindungan data.

> **Prinsip:** tidak ada sistem yang 100% kebal manipulasi. Targetnya adalah membuat manipulasi **mahal, lambat, dan ketahuan**.

---

## 1. Model Ancaman

| # | Pelaku | Cara | Dampak |
|---|---|---|---|
| A1 | Orang iseng / buzzer | Laporan palsu | Kepanikan, hoaks |
| A2 | Pesaing dapur | Laporan massal untuk satu dapur | Sabotase reputasi |
| A3 | Serangan terkoordinasi | Banyak akun dari satu perangkat/IP | Memicu deteksi klaster palsu |
| A4 | Pihak dapur | Mengintimidasi pelapor, membuat akun palsu untuk membantah | Menekan laporan asli |
| A5 | Admin | Menolak atau menghapus laporan diam-diam | Menutupi kasus |
| A6 | Siapa pun | Mengunggah foto wajah anak / data pribadi | Pelanggaran privasi |

---

## 2. Identitas Berjenjang

| Peran | Verifikasi | Bobot dasar |
|---|---|---|
| Publik / orang tua | Nomor HP + OTP, 1 nomor = 1 akun | 1.0 |
| Siswa | Kode undangan kelas dari akun sekolah | 1.0 |
| Guru | Kode undangan dari akun sekolah | 3.0 |
| Sekolah | NPSN diverifikasi admin | 3.0 (sebagai konfirmator) |
| Puskesmas / sanitarian | Dibuat oleh admin | 5.0 |

- **NPSN** (Nomor Pokok Sekolah Nasional) adalah nomor resmi sekolah yang bisa dicek publik. Pada MVP, validasinya disimulasikan dengan daftar NPSN di data seed.
- Kode undangan berlaku 7 hari, sekali pakai (guru) atau maksimal 40 kali (kelas siswa), dan bisa dicabut sekolah.
- Nomor HP, IP, dan sidik jari perangkat disimpan dalam bentuk **HMAC-SHA256** menggunakan secret env terpisah (`PHONE_HASH_SALT`, `IP_HASH_SALT`, `DEVICE_HASH_SALT`), tidak sebagai teks asli dan tanpa salt default di production.

---

## 3. Skor Laporan

Setiap laporan mendapat skor:

```
skor_laporan = bobot_peran × faktor_tingkat × faktor_reputasi × faktor_bukti × faktor_independensi
```

| Faktor | Nilai |
|---|---|
| `bobot_peran` | Lihat tabel §2 |
| `faktor_tingkat` | Darurat 1.0 · Kualitas (basi/benda asing/kotor) 0.5 · Porsi kurang & Apresiasi 0 (tidak dihitung ke klaster) |
| `faktor_reputasi` | 0.5 – 1.5 (lihat §5). Akun baru mulai dari 1.0 |
| `faktor_bukti` | 1.0 + 0.25 (foto lolos moderasi, timestamp ≤ 48 jam) + 0.5 (bukti medis), maksimal 1.75 |
| `faktor_independensi` | 1.0 normal · 0.5 jika umur akun < 7 hari · **0** jika duplikat (lihat di bawah) |

**Laporan dianggap duplikat (skor 0, tetap tersimpan) jika:**
- akun yang sama sudah melapor untuk dapur yang sama dalam 24 jam terakhir, atau
- `device_hash` atau IP yang sama sudah mengirim laporan untuk dapur yang sama dalam 1 jam terakhir.

**Syarat tambahan:** tanggal kejadian maksimal 48 jam sebelum laporan dikirim. Jika lokasi diizinkan dan jarak pelapor lebih dari 10 km dari sekolah, `faktor_independensi` dikali 0.5 (tidak ditolak, karena orang tua bisa melapor dari kantor).

### Contoh

| Laporan | Perhitungan | Skor |
|---|---|---|
| Orang tua, darurat, foto, akun lama | 1 × 1 × 1.0 × 1.25 × 1 | 1.25 |
| Guru, darurat, tanpa bukti | 3 × 1 × 1.0 × 1.0 × 1 | 3.00 |
| Akun baru, darurat | 1 × 1 × 1.0 × 1.0 × 0.5 | 0.50 |
| 20 akun baru dari 1 HP | laporan pertama 0.5, sisanya 0 | 0.50 |

Serangan 20 akun dari satu perangkat bernilai lebih kecil daripada satu laporan guru.

---

## 4. Kasus & Level

Laporan untuk dapur yang sama dalam **jendela 72 jam** digabung menjadi satu **kasus**. Level dimiliki oleh kasus, bukan oleh laporan.

| Level | Syarat naik | Yang terlihat publik |
|---|---|---|
| **Masuk** | ≥ 1 laporan | Tidak tampil. Hanya admin & sekolah terkait |
| **Sinyal** | Total skor 24 jam ≥ **3.0** **dan** ≥ 2 pelapor independen | Area abu-abu tingkat kecamatan, **tanpa nama dapur**. Peringatan antar-sekolah dikirim |
| **Waspada** (Terverifikasi) | Dikonfirmasi oleh akun sekolah/guru terverifikasi **atau** Puskesmas, **dan** disetujui admin | Nama dapur + level + hak jawab |
| **Terkonfirmasi** | Hasil lab diunggah Puskesmas/admin dan menyatakan positif | Level merah + ringkasan hasil lab |
| **Selesai** | Tindak lanjut dicatat (perbaikan, sanksi, atau dinyatakan negatif) | Kasus pindah ke tab Selesai |
| **Ditolak** | Admin menolak dengan alasan | Hanya dihitung di statistik ("X laporan tidak terverifikasi") |

**Jika hasil lab negatif**, kasus ditutup sebagai **Selesai — tidak terbukti**. Label ini tampil jelas di profil dapur dan tidak mengurangi skor kepercayaan.

**Peringatan antar-sekolah** dikirim saat kasus mencapai *Sinyal*, hanya ke akun sekolah/guru yang dilayani dapur tersebut (bukan ke publik). Isinya meminta pemeriksaan, bukan menyatakan makanan berbahaya.

---

## 5. Reputasi Pelapor

```
reputasi = clamp(1.0 + 0.1 × laporan_terverifikasi − 0.25 × laporan_ditolak_palsu, 0.5, 1.5)
```

- Hanya penolakan dengan alasan **"terindikasi palsu"** yang menurunkan reputasi. Penolakan karena "tidak cukup bukti" tidak menurunkan, supaya pelapor jujur tidak takut melapor.
- Reputasi tidak pernah ditampilkan ke publik.

---

## 6. Perlindungan Pelapor (A4)

- Akun SPPG **tidak pernah** melihat identitas pelapor, baik nama, nomor, sekolah spesifik pelapor, maupun waktu pasti per laporan. SPPG hanya melihat ringkasan agregat kasus.
- Di dashboard admin, nomor pelapor di-*mask* (`08••••••21`). Membuka identitas penuh membutuhkan alasan dan tercatat di audit log.
- Laporan **tidak bisa dihapus** oleh siapa pun lewat aplikasi (dijaga trigger database).

---

## 7. Hak Jawab SPPG

- SPPG dapat menanggapi setiap kasus level ≥ Sinyal dengan teks + bukti (hasil lab, foto dapur, sertifikat).
- Tanggapan tampil di detail kasus dan profil dapur, tanpa disunting admin. Admin hanya bisa menyembunyikan tanggapan yang melanggar (data pribadi, ujaran kebencian), dan aksi itu tercatat.
- Tanggapan yang cepat (< 24 jam) menambah skor kepercayaan.

---

## 8. Akuntabilitas Admin (A5)

- Semua aksi admin tercatat di `status_log` yang bersifat **append-only** (tidak bisa diubah atau dihapus).
- Menolak kasus level ≥ Waspada atau menutup kasus Terkonfirmasi membutuhkan **persetujuan 2 admin berbeda**.
- Halaman publik "Transparansi Moderasi" menampilkan ringkasan bulanan: jumlah laporan diterima, diverifikasi, ditolak per alasan, dan rata-rata waktu respons.

---

## 9. Skor Kepercayaan Dapur (0–100)

| Komponen | Bobot | Cara hitung |
|---|---|---|
| Sertifikat SLHS | 40 | Aktif = 40 · berakhir < 30 hari = 25 · tidak ada/kedaluwarsa = 0 |
| Riwayat insiden 90 hari | 30 | 30 − 10 per kasus Waspada − 20 per kasus Terkonfirmasi (minimal 0) |
| Responsivitas | 20 | Rata-rata waktu hak jawab: < 24 jam = 20 · < 72 jam = 10 · lainnya 0. Tanpa kasus = 20 |
| Apresiasi 30 hari | 10 | min(10, jumlah apresiasi terverifikasi ÷ 2) |

Label: ≥ 80 **Baik** · 60–79 **Cukup** · < 60 **Perlu perhatian**. Metodologi ini ditampilkan publik di halaman `/metodologi`.

---

## 10. Moderasi Konten (A6)

- Foto **tidak tampil publik** sebelum disetujui admin.
- Checklist moderasi: tidak ada wajah, tidak ada nama/seragam bernama, tidak ada data pribadi, relevan dengan makanan/dapur.
- Metadata EXIF lokasi dihapus sebelum foto disimpan publik. Timestamp hanya dibaca untuk validasi, lalu dibuang.
- Catatan teks disaring otomatis dari pola nomor HP, email, dan NIK sebelum ditampilkan.

---

## 11. Kepatuhan UU PDP (UU No. 27 Tahun 2022)

- **Minimisasi data:** tidak menyimpan nama anak, foto wajah, NIK, atau alamat rumah.
- **Data anak:** UU PDP menggolongkan data anak sebagai data pribadi spesifik. Akun siswa hanya menyimpan kelas dan sekolah. Pembuatan akun siswa melalui sekolah, dan sekolah menyatakan sudah memiliki persetujuan wali.
- **Persetujuan eksplisit** di setiap pengiriman laporan, dengan tautan kebijakan privasi.
- **Retensi:** data identitas pelapor dihapus atau dianonimkan 12 bulan setelah kasus selesai. Data agregat kasus tetap disimpan.
- **Hak subjek data:** pengguna bisa mengunduh dan menghapus akunnya. Laporan yang sudah masuk tetap ada tetapi dianonimkan.
- **Keamanan:** Row Level Security di semua tabel (termasuk `rate_limits` dan `otp_codes`), service role key hanya di server, HTTPS, verifikasi kepemilikan & keberadaan file bukti di bucket privat (unik per laporan), proteksi cron & Turnstile *fail-closed* di production, dan rate limit API atomik di PostgreSQL.

---

## 12. Rate Limit & Anti-Bot

| Aksi | Batas |
|---|---|
| Kirim laporan | 3 per akun per hari · 10 per IP per jam |
| Minta OTP | 3 per nomor per jam · 20 per IP per jam |
| Verifikasi OTP | Maksimal 5 percobaan per kode (otomatis hangus setelah 5× salah) · 15 per nomor / 20 per IP per jam |
| Login email | 10 per email per 15 menit · 20 per IP per jam |
| Unggah bukti | 20 per akun per jam · 30 per IP per jam |
| Tanggapan SPPG | 5 per kasus |

Tambahan:
- Rate limit & kode OTP ter-hash (HMAC-SHA256 dengan `OTP_CODE_SECRET`) disimpan di PostgreSQL (`rate_limits`, `otp_codes`) agar konsisten di serverless multi-instance, dan dibandingkan memakai `crypto.timingSafeEqual`.
- Cloudflare Turnstile di form lapor bersifat *fail-closed* di production (hanya dilewati jika `DEMO_MODE=true`).
- Pengembalian kode OTP simulasi di respons hanya aktif jika `OTP_SIMULASI=true`.

---

## 13. Yang Disimulasikan di MVP

| Fitur | MVP | Produksi |
|---|---|---|
| OTP | Kode tampil di layar / log | Penyedia SMS / WhatsApp |
| NPSN | Daftar di `seed.sql` | API referensi data Kemendikbud |
| Puskesmas | Akun demo | Integrasi Dinkes |
| Device hash | Fingerprint sederhana (user agent + layar) | Library fingerprint + sinyal risiko |
| Notifikasi | In-app | WhatsApp / email / push |
