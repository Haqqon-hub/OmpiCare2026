# OmpiCare

> Platform pelaporan dan pemantauan keamanan pangan dapur Makan Bergizi Gratis (MBG) yang terverifikasi, berjenjang, dan transparan.

**Lomba:** Web Application — TECHCOMFEST 2027
**Sub-tema:** 1 — Smart Governance & Public Service
**SDG:** 16 — Peace, Justice, and Strong Institutions

🔗 **Web:** `https://OmpiCare.vercel.app` *(ganti dengan tautan hosting)*
🎬 **Video demo:** `https://drive.google.com/...` *(ganti, pastikan akses viewer)*

---

## Masalah

Kasus keracunan MBG terjadi berulang di banyak provinsi sepanjang 2026. Penyebab yang paling sering disebut adalah pelanggaran SOP dan dapur yang belum bersertifikat higiene. Selama ini laporan warga tercecer di media sosial dan berbagai posko. Akibatnya:

- tidak ada data insiden yang terstruktur,
- kasus kecil baru ketahuan setelah viral,
- sekolah lain yang dilayani dapur yang sama tidak mendapat peringatan,
- tindak lanjut tidak bisa dipantau publik.

Penjelasan lengkap dan sumbernya ada di [`docs/PRD.md`](docs/PRD.md).

## Solusi

OmpiCare mengubah laporan yang tercecer menjadi **data terverifikasi yang terpetakan**, dengan empat prinsip:

1. **Verifikasi berjenjang.** Nama dapur hanya tampil ke publik setelah laporan dikonfirmasi pihak terverifikasi (sekolah atau Puskesmas), bukan hanya berdasarkan klaim satu orang.
2. **Peringatan antar-sekolah.** Jika muncul sinyal insiden pada satu dapur, semua sekolah lain yang dilayani dapur tersebut mendapat peringatan untuk memeriksa menu sebelum dibagikan.
3. **Jejak akuntabilitas.** Setiap perubahan status tercatat permanen dan bisa dilihat publik. Laporan tidak bisa dihapus.
4. **Adil untuk kedua pihak.** Dapur SPPG punya hak jawab dengan bukti, dan laporan positif (apresiasi) juga tercatat.

## Fitur Utama

| Fitur | Keterangan |
|---|---|
| Lapor 3 langkah | Pilih sekolah, pilih kategori, lalu kirim. Laporan darurat bisa dikirim dalam waktu di bawah 60 detik |
| Peta pemantauan | Status dapur ditampilkan per level: Aman, Sinyal, Waspada, Terkonfirmasi |
| Deteksi klaster | Skor laporan berbobot dan independen. Lihat [`docs/TRUST_AND_SAFETY.md`](docs/TRUST_AND_SAFETY.md) |
| Peringatan antar-sekolah | Notifikasi ke sekolah lain yang dilayani dapur yang sama |
| Profil dapur SPPG | Status SLHS, skor kepercayaan, riwayat kasus, dan hak jawab |
| Lacak laporan | Kode unik (contoh `CD-2612-0142`) dengan timeline status |
| Dashboard admin | Antrean verifikasi, persetujuan ganda, dan audit log |
| Data terbuka | Unduh ringkasan kasus (CSV) tanpa data pribadi |

## Tech Stack

- **Frontend & API:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Database, Auth, Storage:** Supabase (PostgreSQL + Row Level Security)
- **Peta:** Leaflet + OpenStreetMap
- **Grafik:** Recharts
- **Hosting:** Vercel

Detail arsitektur ada di [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), dan skema database di [`docs/DATABASE.md`](docs/DATABASE.md).

## Menjalankan Secara Lokal

```bash
git clone https://github.com/<tim>/OmpiCare.git
cd OmpiCare
npm install
cp .env.example .env.local   # isi kredensial Supabase
npx supabase db push         # jalankan migrasi
npx supabase db seed         # isi data simulasi
npm run dev
```

Variabel lingkungan (`.env.example`):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # hanya di server, jangan di-commit
PHONE_HASH_SALT=                # openssl rand -hex 32 (wajib di production)
IP_HASH_SALT=                   # openssl rand -hex 32 (wajib di production)
DEVICE_HASH_SALT=               # openssl rand -hex 32 (wajib di production)
OTP_CODE_SECRET=                # openssl rand -hex 32 (wajib di production)
OTP_PASSWORD_SECRET=            # openssl rand -hex 32 (wajib di production)
CRON_SECRET=                    # openssl rand -hex 32 (wajib di production)
DEMO_MODE=false                 # true hanya untuk demo tanpa Turnstile
OTP_SIMULASI=false              # true hanya untuk mode demo OTP simulasi
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=           # wajib di production kecuali DEMO_MODE=true
```

## Akun Demo (untuk Juri)

| Peran | Email | Keterangan |
|---|---|---|
| Admin | `admin@demo.OmpiCare.id` | Verifikasi & tindak lanjut |
| Sekolah | `sdn01@demo.OmpiCare.id` | Konfirmasi laporan |
| SPPG | `sppg01@demo.OmpiCare.id` | Hak jawab |
| Orang tua | `ortu@demo.OmpiCare.id` | Membuat laporan |

*Kata sandi demo dibagikan di kolom deskripsi pengumpulan, tidak ditulis di repositori publik.*

## Catatan Data

⚠️ **Seluruh data dapur SPPG, sekolah, dan laporan di aplikasi ini adalah data simulasi** yang dibuat untuk demonstrasi. Data ini tidak mewakili dapur atau sekolah yang sebenarnya. Fitur OTP, integrasi Puskesmas, dan validasi NPSN berjalan dalam mode simulasi. Lihat [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Struktur Dokumentasi

```
docs/
├── PRD.md               # Latar belakang, urgensi, masalah, solusi, scope
├── DESIGN.md            # Design system & panduan UI/UX
├── ARCHITECTURE.md      # Arsitektur, routing, API, alur
├── DATABASE.md          # Skema tabel, RLS, trigger
├── TRUST_AND_SAFETY.md  # Anti-manipulasi, skor, level, privasi
├── ROADMAP.md           # Jadwal 19 hari & pengembangan lanjut
└── DEMO_SCRIPT.md       # Naskah video demo
AGENTS.md                # Konteks untuk asisten AI coding
```

## Penggunaan AI

Tim menggunakan asisten AI untuk membantu riset, penyusunan dokumentasi, dan sebagian kode. Seluruh kode telah ditinjau dan dipahami tim, dan bagian yang dibantu AI dapat dijelaskan saat verifikasi sesuai ketentuan lomba.

## Tim

| Nama | Peran |
|---|---|
| ... | Ketua / Full-stack |
| ... | Frontend & UI/UX |
| ... | Backend & Database |
