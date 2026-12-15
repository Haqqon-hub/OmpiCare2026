# Arsitektur — OmpiCare

## 1. Gambaran Umum

```
┌──────────────────────────────┐
│  Browser (mobile-first)      │
│  Next.js App Router (RSC)    │
└──────────────┬───────────────┘
               │ HTTPS
┌──────────────▼───────────────┐      ┌───────────────────────────┐
│  Vercel                      │      │  Supabase                 │
│  • Server Components         │─────▶│  • PostgreSQL + RLS       │
│  • Route Handlers (/api)     │      │  • Auth (email/OTP)       │
│  • Server Actions            │      │  • Storage (foto bukti)   │
│  • Cron: hitung skor/level   │      │  • DB functions/triggers  │
└──────────────────────────────┘      └───────────────────────────┘
```

- **Satu repositori (monorepo)** berisi frontend dan backend, sesuai ketentuan lomba.
- Logika penting (skor, level, audit) dijalankan di **server dan database**, tidak pernah di client, supaya tidak bisa dimanipulasi dari browser.

## 2. Tech Stack

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Framework | Next.js 15 (App Router) + TypeScript | SSR cepat, API dalam satu repo |
| Styling | Tailwind CSS | Token desain langsung dari `DESIGN.md` |
| Ikon | lucide-react | Ringan, konsisten |
| Peta | Leaflet + react-leaflet + OpenStreetMap | Gratis, tanpa API key |
| Grafik | Recharts | Sederhana |
| Form & validasi | react-hook-form + zod | Validasi sama di client & server |
| Database/Auth/Storage | Supabase | Postgres + RLS + Auth dalam satu layanan, ada free tier |
| Kompres gambar | browser-image-compression | Foto ≤ 300 KB sebelum diunggah |
| Anti-bot | Cloudflare Turnstile | Gratis, tidak mengganggu pengguna |
| Hosting | Vercel | Deploy otomatis dari GitHub |

## 3. Struktur Folder

```
OmpiCare/
├── app/
│   ├── (public)/
│   │   ├── page.tsx                 # Beranda: hero, bento, peta mini, feed
│   │   ├── peta/page.tsx
│   │   ├── lapor/page.tsx           # Form 3 langkah
│   │   ├── lapor/sukses/page.tsx
│   │   ├── lacak/page.tsx           # Input kode
│   │   ├── lacak/[kode]/page.tsx    # Timeline laporan
│   │   ├── kasus/[id]/page.tsx
│   │   ├── sppg/[id]/page.tsx
│   │   ├── transparansi/page.tsx    # Statistik moderasi
│   │   ├── metodologi/page.tsx
│   │   └── privasi/page.tsx
│   ├── (auth)/
│   │   ├── masuk/page.tsx
│   │   └── undangan/[kode]/page.tsx
│   ├── (dashboard)/
│   │   ├── sekolah/page.tsx         # Peringatan, konfirmasi, kelola undangan
│   │   ├── sppg/page.tsx            # Kasus & hak jawab
│   │   └── admin/
│   │       ├── page.tsx             # Antrean kasus
│   │       ├── kasus/[id]/page.tsx
│   │       └── audit/page.tsx
│   ├── api/
│   │   ├── laporan/route.ts         # POST kirim laporan
│   │   ├── lacak/[kode]/route.ts    # GET status
│   │   ├── kasus/[id]/status/route.ts
│   │   ├── kasus/[id]/konfirmasi/route.ts
│   │   ├── kasus/[id]/tanggapan/route.ts
│   │   ├── upload/route.ts          # Signed upload URL
│   │   ├── export/route.ts          # CSV agregat
│   │   └── cron/rekalkulasi/route.ts
│   └── layout.tsx
├── components/
│   ├── ui/                          # Button, Badge, Card, Chip, Stepper, Sheet
│   ├── map/                         # MapView, LevelMarker, Legend
│   ├── lapor/                       # StepSekolah, StepKejadian, StepBukti
│   ├── kasus/                       # KasusCard, Timeline, TanggapanCard
│   ├── sppg/                        # TrustRing, BadgeList, TrenChart
│   └── layout/                      # BottomNav, TopNav
├── lib/
│   ├── supabase/                    # client.ts, server.ts, admin.ts
│   ├── scoring.ts                   # Skor laporan (TRUST_AND_SAFETY §3)
│   ├── level.ts                     # Aturan naik level (§4)
│   ├── trust.ts                     # Skor kepercayaan dapur (§9)
│   ├── reputasi.ts
│   ├── kode-lacak.ts                # Generator CD-YYMM-XXXX
│   ├── sanitize.ts                  # Saring PII dari teks
│   └── validations/                 # Skema zod
├── supabase/
│   ├── migrations/                  # 001_schema.sql, 002_rls.sql, 003_triggers.sql
│   └── seed.sql                     # Data simulasi
├── tests/                           # Unit test scoring & level
├── docs/
├── public/
├── .env.example
├── AGENTS.md
└── README.md
```

## 4. Peran & Akses

| Peran | Halaman | Bisa |
|---|---|---|
| Tamu | Publik | Lihat peta, feed, profil SPPG, statistik |
| `publik` / `siswa` | + Lapor, Lacak | Kirim laporan, lihat laporan sendiri |
| `guru` | + Dashboard sekolah | Lapor (bobot 3), konfirmasi kasus sekolahnya |
| `sekolah` | + Kelola undangan | Konfirmasi, terima peringatan, buat kode undangan |
| `puskesmas` | + Konfirmasi medis | Konfirmasi (bobot 5), unggah hasil lab |
| `sppg` | Dashboard SPPG | Lihat kasus dapurnya (agregat), kirim hak jawab |
| `admin` | Dashboard admin | Moderasi, ubah status, persetujuan ganda |

Otorisasi ditegakkan di dua lapis: **middleware/route handler** (cek role) dan **RLS** di database.

## 5. Alur Utama

### 5.1 Kirim laporan
```
Client (form 3 langkah, zod)
  → POST /api/laporan  {sekolah_id, kategori, gejala, jumlah, waktu_makan, catatan, bukti[], device_hash, turnstile}
Server:
  1. Verifikasi Turnstile + rate limit
  2. Validasi zod + sanitasi teks (hapus nomor HP/email/NIK)
  3. Ambil sppg_id dari sekolah
  4. Cari/buat kasus aktif (sppg_id, jendela 72 jam)
  5. Hitung skor_laporan (lib/scoring.ts) — cek duplikat & independensi
  6. INSERT laporan + bukti (status moderasi: pending)
  7. Evaluasi level kasus (lib/level.ts)
     └─ jika naik ke Sinyal → INSERT peringatan untuk semua sekolah sppg_id (kecuali sekolah pelapor)
  8. INSERT status_log
  9. Return {kode_lacak}
```

### 5.2 Konfirmasi → Waspada
```
Guru/Sekolah/Puskesmas → POST /api/kasus/:id/konfirmasi
  → INSERT konfirmasi → kasus.menunggu_admin = true
Admin → POST /api/kasus/:id/status {ke: 'waspada'}
  → UPDATE kasus.level → INSERT status_log → rekalkulasi skor kepercayaan SPPG
```

### 5.3 Persetujuan ganda
```
Admin A → POST status {ke: 'ditolak', alasan}
  → jika level ≥ waspada: INSERT persetujuan (pending), kasus belum berubah
Admin B (≠ A) → POST persetujuan/:id/setujui
  → UPDATE kasus.level → INSERT status_log (mencatat kedua admin)
```

### 5.4 Rekalkulasi berkala
Vercel Cron setiap 15 menit memanggil `/api/cron/rekalkulasi` (dilindungi `CRON_SECRET`) untuk:
- menutup jendela kasus > 72 jam tanpa laporan baru dan masih level *Masuk*,
- menghitung ulang skor kepercayaan SPPG,
- memperbarui statistik bento (materialized view).

## 6. Endpoint API

| Method | Endpoint | Peran | Keterangan |
|---|---|---|---|
| POST | `/api/laporan` | publik, siswa, guru | Kirim laporan |
| GET | `/api/lacak/:kode` | pemilik / tamu dengan kode | Timeline tanpa data pribadi |
| POST | `/api/upload` | login | Signed URL ke bucket `bukti-private` |
| POST | `/api/kasus/:id/konfirmasi` | guru, sekolah, puskesmas | Konfirmasi |
| POST | `/api/kasus/:id/status` | admin | Ubah level/status + alasan |
| POST | `/api/persetujuan/:id/setujui` | admin (≠ pengaju) | Persetujuan ganda |
| POST | `/api/kasus/:id/tanggapan` | sppg pemilik | Hak jawab |
| POST | `/api/peringatan/:id/diperiksa` | sekolah, guru | Tandai sudah diperiksa |
| GET | `/api/export` | publik | CSV agregat kasus (tanpa PII) |

Format error seragam: `{ error: { code: string, message: string } }`.

## 7. Penyimpanan File

| Bucket | Akses | Isi |
|---|---|---|
| `bukti-private` | Hanya admin & puskesmas | Foto asli & bukti medis |
| `bukti-public` | Publik baca | Foto lolos moderasi (EXIF dihapus) |
| `tanggapan-sppg` | Publik baca | Lampiran hak jawab |

## 8. Performa & Keamanan

- Halaman publik memakai **ISR** (`revalidate: 60`) supaya cepat dan hemat kuota.
- Peta di-load dengan `dynamic(() => import(...), { ssr: false })`.
- Header keamanan: CSP, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di route handler server, tidak pernah dengan prefix `NEXT_PUBLIC_`.
- Proteksi *fail-closed* di production: endpoint `/api/cron/rekalkulasi` mewajibkan `CRON_SECRET`, verifikasi Turnstile mewajibkan `TURNSTILE_SECRET_KEY` kecuali `DEMO_MODE=true`, dan OTP simulasi hanya aktif jika `OTP_SIMULASI=true`.
- Hashing memakai HMAC-SHA256 dengan secret terpisah (`PHONE_HASH_SALT`, `IP_HASH_SALT`, `DEVICE_HASH_SALT`, `OTP_CODE_SECRET`, `OTP_PASSWORD_SECRET`) yang wajib diisi di production.
- Rate limit (`rate_limits` + RPC `rate_limit_hit`) dan kode OTP ter-hash (`otp_codes` + RPC `otp_record_attempt`, maks 5 percobaan, satu kali pakai) disimpan di PostgreSQL agar konsisten di serverless multi-instance, serta dibersihkan berkala oleh cron.
- Path bukti unggahan (`/api/upload` → `/api/laporan`) diawali `${actor.userId}/`, divalidasi format ketat + kecocokan ekstensi + keberadaan di bucket `bukti-private`, serta dikunci unik di tabel `laporan_bukti`.
- Unit test untuk `scoring.ts`, `level.ts`, `trust.ts`, `hash.ts`, dan keamanan A1–A5. Logika ini paling mungkin ditanya juri, jadi harus terbukti benar.
