# Design System & Panduan UI/UX — OmpiCare

Gunakan dokumen ini sebagai referensi utama saat merancang antarmuka di Figma maupun saat menulis kode frontend (Next.js + Tailwind CSS).

> **Changelog dari versi awal**
> 1. **Warna disesuaikan ke WCAG AA.** Emerald `#10B981`, amber `#F59E0B` dengan teks putih, red `#EF4444`, dan orange `#F97316` tidak lolos kontras 4.5:1 untuk teks. Warna aslinya tetap dipakai untuk aksen dan ikon. Untuk teks dan tombol dipakai shade yang lebih gelap (lihat §3).
> 2. **"Tanpa akun / anonim" diganti "anonim ke publik".** Pelapor tetap terverifikasi (OTP/kode undangan) supaya tahan manipulasi, tetapi identitasnya disembunyikan dari publik dan SPPG.
> 3. **Feed publik tidak menampilkan foto mentah dan nama dapur secara langsung.** Foto dimoderasi dulu, dan nama dapur baru tampil di level *Terverifikasi*.
> 4. **Status disesuaikan dengan sistem level & tindak lanjut** (lihat [`TRUST_AND_SAFETY.md`](TRUST_AND_SAFETY.md)).
> 5. **Badge "98% Higienis" diganti badge yang bisa dibuktikan** (SLHS aktif, tanpa insiden 90 hari, respons < 24 jam), karena persentase higienitas tidak bisa diukur oleh platform.
> 6. **Komponen baru:** peta level, banner peringatan antar-sekolah, timeline status, kartu hak jawab, halaman lacak.

---

## 1. Master Prompt (Siap Pakai untuk AI / Designer)

> "Rancang UI/UX web app responsif (*mobile-first*) bernama **OmpiCare**, platform pelaporan dan pemantauan keamanan pangan dapur program Makan Bergizi Gratis (MBG). Gaya visual **Clean Civic-Tech dengan Modern Bento Grid**: bersih, higienis, dan tepercaya seperti platform transparansi publik modern, tetapi tetap ramah untuk orang tua, guru, dan siswa, tanpa kesan birokrasi yang kaku dan tanpa kesan sensasional atau menakut-nakuti.
>
> **Palet:** Emerald untuk status aman/terverifikasi (teks `#047857`, aksen `#10B981`). Amber `#F59E0B` untuk tombol aksi utama dengan teks gelap `#0F172A`. Merah `#B91C1C` untuk status terkonfirmasi/darurat. Orange `#C2410C` untuk status waspada. Slate `#64748B` untuk status sinyal yang sedang dicek. Latar `#F8FAFC` dengan kartu putih ber-border `#E2E8F0`. Teks `#0F172A` dan `#475569`.
>
> **Tipografi:** heading Plus Jakarta Sans (700/600, tracking rapat), body Inter.
>
> **Halaman utama:** (1) Hero dengan tombol 'Lapor Sekarang' dan kolom 'Cek dapur sekolahku'; (2) Bento grid statistik transparansi; (3) Peta pemantauan dengan legenda level; (4) Feed kasus publik; (5) Direktori dapur SPPG dengan badge yang bisa dibuktikan.
>
> **Alur lapor 3 langkah:** (1) pilih sekolah (pencarian + deteksi lokasi), (2) pilih kategori dengan *visual chips* yang dikelompokkan Darurat / Kualitas / Apresiasi, lalu detail gejala dan jumlah terdampak, (3) foto opsional + catatan + konfirmasi. Setelah kirim, tampilkan kode lacak.
>
> **Mobile:** bottom navigation 5 item (Beranda, Peta, Lapor (tombol tengah menonjol), Lacak, Akun). Semua status memakai ikon + teks, bukan hanya warna."

---

## 2. Prinsip Desain

1. **Tenang, bukan sensasional.** Ini platform keselamatan anak. Hindari bahasa dan visual yang memicu panik. Gunakan "Waspada, sedang diselidiki" alih-alih "BERACUN!".
2. **Adil untuk semua pihak.** Setiap kasus yang menampilkan nama dapur juga menampilkan hak jawab dapur. Apresiasi diberi ruang yang setara dengan keluhan.
3. **Bukti di atas klaim.** Status dan badge hanya menyatakan hal yang bisa dibuktikan oleh data di sistem.
4. **Privasi sejak desain.** Tidak ada nama atau wajah anak. Identitas pelapor tidak pernah tampil di publik.
5. **Cepat saat darurat.** Laporan darurat bisa selesai dalam waktu di bawah 60 detik dari layar mana pun.

---

## 3. Design Tokens

### A. Warna

| Token | Hex | Kontras* | Penggunaan |
|---|---|---|---|
| `--color-primary` | `#047857` | 5.48 vs putih | Teks/tombol status aman, link, badge terverifikasi |
| `--color-primary-hover` | `#065F46` | — | Hover primary |
| `--color-primary-accent` | `#10B981` | dekoratif | Ikon, ilustrasi, titik peta *Aman*, progress bar |
| `--color-primary-soft` | `#ECFDF5` | — | Latar badge aman (teks `#047857`, 5.21) |
| `--color-cta` | `#F59E0B` | 8.31 vs `#0F172A` | Tombol aksi utama, **teks harus gelap** |
| `--color-cta-hover` | `#D97706` | 5.6 vs `#0F172A` | Hover CTA |
| `--color-danger` | `#B91C1C` | 6.47 vs putih | Level *Terkonfirmasi*, kategori Darurat |
| `--color-danger-accent` | `#EF4444` | dekoratif | Titik peta, ikon besar |
| `--color-danger-soft` | `#FEF2F2` | — | Latar banner darurat (teks `#B91C1C`, 5.91) |
| `--color-warning` | `#C2410C` | 5.18 vs putih | Level *Waspada*, kategori Kualitas |
| `--color-warning-accent` | `#F97316` | dekoratif | Titik peta waspada |
| `--color-warning-soft` | `#FFF7ED` | — | Latar banner peringatan (teks `#C2410C`, 4.88) |
| `--color-signal` | `#64748B` | 4.76 vs putih | Level *Sinyal* (sedang dicek) |
| `--color-signal-soft` | `#F1F5F9` | — | Latar badge sinyal (teks `#334155`, 9.45) |
| `--color-bg-canvas` | `#F8FAFC` | — | Latar halaman |
| `--color-bg-surface` | `#FFFFFF` | — | Kartu, modal, form |
| `--color-border` | `#E2E8F0` | — | Border kartu `1px solid` |
| `--color-text-main` | `#0F172A` | 17.06 | Judul, angka statistik |
| `--color-text-muted` | `#475569` | 7.24 | Deskripsi, metadata |

\* Rasio kontras dihitung dengan rumus WCAG 2.1. Target minimum AA: 4.5:1 untuk teks normal, 3:1 untuk teks besar dan elemen UI.

> ⚠️ **Aturan keras:** warna `-accent` hanya untuk elemen dekoratif atau grafis, **tidak pernah untuk teks**.

### B. Warna Level (dipakai konsisten di peta, badge, dan kartu)

| Level | Warna teks / latar | Ikon (Lucide) | Label |
|---|---|---|---|
| Aman | `#047857` / `#ECFDF5` | `shield-check` | Aman |
| Sinyal | `#334155` / `#F1F5F9` | `radar` | Sedang dicek |
| Waspada | `#C2410C` / `#FFF7ED` | `alert-triangle` | Waspada |
| Terkonfirmasi | `#B91C1C` / `#FEF2F2` | `flask-conical` | Terkonfirmasi lab |
| Selesai | `#047857` / `#ECFDF5` | `check-circle-2` | Ditindaklanjuti |

Di peta, level dibedakan **warna + bentuk penanda** (lingkaran = aman, belah ketupat = sinyal, segitiga = waspada, segi delapan = terkonfirmasi) supaya ramah buta warna.

### C. Tipografi

- **Heading:** `'Plus Jakarta Sans', sans-serif`
  - H1 (Hero): 36px mobile / 48px desktop, weight 700, `tracking-tight`
  - H2 (Section): 24px, weight 700
  - H3 (Card title): 18px, weight 600
  - Angka statistik: 32px, weight 700, `tabular-nums`
- **Body & UI:** `'Inter', sans-serif`
  - Body: 15px, line-height 1.6
  - Label form: 14px, weight 500
  - Caption / badge: 12px, weight 500 (**hanya** di atas latar dengan kontras ≥ 4.5:1)
- Muat font lewat `next/font/google` supaya tidak terjadi layout shift (CLS).

### D. Radius, Spacing & Elevation

- **Radius:** kartu bento & modal `16px` (`rounded-2xl`); input & tombol `12px` (`rounded-xl`); badge & chips `9999px` (`rounded-full`).
- **Spacing:** skala 4px. Jarak antar-kartu bento `16px` di mobile dan `24px` di desktop. Padding kartu `20px` / `24px`.
- **Shadow:** border `1px solid #E2E8F0` + `0 4px 20px -2px rgba(15, 23, 42, 0.04)`. Modal: `0 20px 40px -8px rgba(15, 23, 42, 0.12)`.
- **Breakpoint:** `sm 640` · `md 768` · `lg 1024` · `xl 1280`. Konten maksimal `1200px`.

### E. Konfigurasi Tailwind

```ts
// tailwind.config.ts (potongan)
theme: {
  extend: {
    colors: {
      primary: { DEFAULT: '#047857', hover: '#065F46', accent: '#10B981', soft: '#ECFDF5' },
      cta:     { DEFAULT: '#F59E0B', hover: '#D97706' },
      danger:  { DEFAULT: '#B91C1C', accent: '#EF4444', soft: '#FEF2F2' },
      warning: { DEFAULT: '#C2410C', accent: '#F97316', soft: '#FFF7ED' },
      signal:  { DEFAULT: '#64748B', text: '#334155', soft: '#F1F5F9' },
      canvas: '#F8FAFC',
      line: '#E2E8F0',
      ink: { DEFAULT: '#0F172A', muted: '#475569' },
    },
    fontFamily: {
      display: ['var(--font-jakarta)', 'sans-serif'],
      sans: ['var(--font-inter)', 'sans-serif'],
    },
    boxShadow: {
      card: '0 4px 20px -2px rgba(15, 23, 42, 0.04)',
      modal: '0 20px 40px -8px rgba(15, 23, 42, 0.12)',
    },
  },
}
```

---

## 4. Komponen

### 4.1 Hero & Quick Action
- Judul singkat, misalnya "Pastikan makanan anak kita aman.", plus satu kalimat penjelasan.
- Dua aksi: **[Lapor Sekarang]** (CTA amber) dan kolom **"Cek dapur sekolahku"** (cari nama sekolah, lalu tampil profil dapur yang melayaninya).
- Di bawahnya, satu baris status hari ini, misalnya "Hari ini: 2 dapur waspada · 41 aman".

### 4.2 Bento Grid Statistik Transparansi
| Kartu | Isi | Ukuran |
|---|---|---|
| Laporan bulan ini | Angka + sparkline tren | 2×1 |
| Ditindaklanjuti | Persentase + progress bar | 1×1 |
| Rata-rata waktu respons | Jam, contoh "18 jam" | 1×1 |
| Dapur ber-SLHS aktif | "38 / 42" | 1×1 |
| Status hari ini | Jumlah per level dengan ikon | 1×1 |
| Apresiasi terbaru | Kutipan singkat laporan positif | 2×1 |

Semua angka diberi label sumber: "Data simulasi OmpiCare".

### 4.3 Peta Pemantauan
- Leaflet + OpenStreetMap. Penanda dapur memakai warna + bentuk sesuai level (§3B).
- Level *Sinyal* tampil sebagai area abu-abu di tingkat kecamatan, **tanpa nama dapur**.
- Klik penanda membuka bottom sheet (mobile) atau panel samping (desktop) berisi nama dapur, level, jumlah sekolah yang dilayani, dan tombol "Lihat profil".
- Filter chips: Semua · Waspada · Terkonfirmasi · Aman. Ada legenda yang selalu terlihat.

### 4.4 Form Lapor 3 Langkah (Progressive Form)
Indikator langkah di atas ("1 Sekolah · 2 Kejadian · 3 Kirim"). Tombol "Kembali" tidak menghapus isian.

**Langkah 1 — Sekolah**
- Pencarian sekolah (autocomplete) + tombol "Gunakan lokasi saya".
- Setelah dipilih, tampil kartu kecil: "Dilayani oleh: SPPG ••• (nama disembunyikan sampai terverifikasi)". Nama dapur tetap tersimpan di sistem.

**Langkah 2 — Kejadian**
- *Visual chips* yang dikelompokkan:
  - 🔴 **Darurat:** Ada gejala setelah makan
  - 🟠 **Kualitas:** Basi/berbau · Benda asing · Ompreng/dapur kotor · Porsi kurang
  - 🟢 **Apresiasi:** Menu enak & porsi pas · Dapur bersih
- Jika memilih Darurat, muncul: checklist gejala (mual, muntah, diare, pusing, ruam), jumlah terdampak (stepper), dan perkiraan jam makan.
- Jika ada gejala, tampilkan banner: "Segera bawa ke Puskesmas/IGD terdekat. Laporan ini tidak menggantikan pertolongan medis." Banner ini tidak menghalangi pengiriman.

**Langkah 3 — Bukti & Kirim**
- Unggah foto opsional (ompreng/menu). Tampilkan petunjuk: "Jangan foto wajah anak."
- Bukti medis opsional (foto surat berobat) dengan label "Menambah bobot laporan".
- Catatan singkat (maksimal 500 karakter).
- Info anonimitas (bukan toggle): "🔒 Identitasmu tidak ditampilkan ke publik maupun pihak dapur."
- Checkbox persetujuan pemrosesan data (UU PDP) + tautan kebijakan privasi.
- Jika belum login: verifikasi nomor HP (OTP) di langkah ini, bukan di awal, supaya tidak menghambat.

**Layar sukses:** kode lacak besar (contoh `CD-2612-0142`) + tombol salin + "Simpan kode ini untuk melacak laporanmu."

### 4.5 Feed Kasus Publik
Feed berisi **kasus** (gabungan laporan per dapur), bukan laporan individu.

- Kartu kasus: badge level (pojok kiri atas), nama dapur (hanya level ≥ Waspada), jumlah sekolah terdampak, jumlah laporan, waktu, dan ringkasan timeline 3 langkah terakhir.
- Foto: hanya foto yang lolos moderasi, rasio 4:3, **tidak pernah berisi wajah**. Jika tidak ada foto, gunakan ilustrasi ikon kategori.
- Jika ada tanggapan SPPG, tampilkan label "💬 Dapur sudah menanggapi".
- Tab feed: Kasus aktif · Selesai · Apresiasi.

### 4.6 Profil & Badge Dapur SPPG
- Header: nama, alamat, level saat ini, **skor kepercayaan** (0–100) dalam bentuk ring progress dengan label teks, misalnya "82 · Baik".
- Badge yang bisa dibuktikan:
  - `SLHS Aktif s.d. Mar 2027`
  - `Tanpa insiden terverifikasi 90 hari`
  - `Respons < 24 jam`
  - `12 apresiasi bulan ini`
- Bagian: Sekolah yang dilayani · Riwayat kasus · Tanggapan dapur · Tren laporan (grafik batang 8 minggu).
- Skor kepercayaan selalu disertai tautan "Bagaimana skor dihitung?" ke halaman metodologi.

### 4.7 Banner Peringatan Antar-Sekolah
Ditampilkan di dashboard akun sekolah/guru dan dikirim sebagai notifikasi:

> ⚠️ **Waspada untuk menu hari ini**
> Ada laporan gejala dari sekolah lain yang dilayani dapur yang sama. Periksa kondisi makanan (bau, warna, suhu) sebelum dibagikan.
> [Tandai sudah diperiksa] [Lihat detail]

Latar `--color-warning-soft`, ikon `alert-triangle`, tanpa animasi berkedip.

### 4.8 Timeline Status (Halaman Lacak & Detail Kasus)
Timeline vertikal berisi ikon, label status, waktu, aktor (peran saja, contoh "Admin", "Puskesmas"), dan catatan. Langkah yang belum terjadi tampil abu-abu terputus-putus.

Urutan: Diterima → Sinyal → Diverifikasi → Diselidiki → Hasil lab → Selesai (atau Ditolak, disertai alasan).

### 4.9 Kartu Hak Jawab SPPG
Kartu dengan border kiri `4px` warna primary, label "Tanggapan Dapur", isi tanggapan, lampiran bukti (thumbnail), dan waktu. Selalu ditampilkan di bawah ringkasan kasus, tidak disembunyikan.

### 4.10 Dashboard Admin
- Tabel antrean kasus: urut skor tertinggi, kolom level, skor, jumlah laporan independen, umur kasus.
- Panel detail: daftar laporan (identitas pelapor di-*mask*, contoh `08••••••21`), tombol aksi status, kolom alasan **wajib** untuk menolak.
- Aksi sensitif (menolak kasus level ≥ Waspada) membutuhkan persetujuan admin kedua. Tampilkan status "Menunggu persetujuan 1/2".

### 4.11 Navigasi
- **Mobile:** bottom navigation `Beranda · Peta · [Lapor] · Lacak · Akun`. Tombol Lapor berbentuk lingkaran amber 56px yang sedikit menonjol ke atas. Tinggi bar 64px + safe-area.
- **Desktop:** top navbar dengan menu yang sama dan tombol CTA "Lapor Sekarang" di kanan.

### 4.12 State Kosong, Loading & Error
- **Loading:** skeleton dengan bentuk sama seperti kartu, tanpa spinner penuh layar.
- **Kosong:** ilustrasi sederhana + kalimat positif, misalnya "Belum ada kasus aktif di kotamu. 👍"
- **Error/offline:** isian form disimpan di memori, lalu tampil "Koneksi terputus, laporanmu belum terkirim. [Coba lagi]".

---

## 5. Prinsip UX

1. **Lapor cepat, tetap terverifikasi.** Tidak wajib membuat akun lengkap. Verifikasi cukup lewat OTP di langkah terakhir. Pelapor anonim ke publik dan dapur, tetapi tetap tercatat di sistem.
2. **Bukti visual yang aman.** Foto diprioritaskan di feed, tetapi hanya foto yang lolos moderasi dan tanpa wajah.
3. **Constructive feedback loop.** Kategori apresiasi menambah skor kepercayaan dapur, sehingga platform tidak hanya berisi keluhan.
4. **Transparan soal metode.** Setiap angka, skor, dan level punya penjelasan cara hitungnya.
5. **Aksesibilitas (WCAG 2.1 AA):**
   - Kontras teks ≥ 4.5:1 (lihat §3A)
   - Touch target minimal 44×44px
   - Status selalu memakai ikon + teks, tidak hanya warna
   - Semua input punya `<label>`, fokus keyboard terlihat (`ring-2 ring-primary`)
   - Hormati `prefers-reduced-motion`
6. **Performa (masuk penilaian juri):** target Lighthouse mobile ≥ 90. Gambar via `next/image` (WebP), peta di-*lazy load*, font via `next/font`.

---

## 6. Copywriting

| Hindari | Gunakan |
|---|---|
| "Dapur X beracun!" | "Dapur X: Waspada, sedang diselidiki" |
| "Laporkan dapur nakal" | "Laporkan kejadian setelah makan MBG" |
| "Anonim" (tanpa konteks) | "Identitasmu tidak ditampilkan ke publik maupun dapur" |
| "98% Higienis" | "SLHS aktif · Tanpa insiden 90 hari" |
| "Laporan ditolak" | "Laporan tidak dapat diverifikasi — alasan: …" |

Gunakan bahasa Indonesia baku tetapi santai. Sapaan "kamu" untuk publik, dan "Bapak/Ibu" di dashboard sekolah, Puskesmas, dan SPPG.

---

## 7. Daftar Halaman (untuk Figma)

| # | Halaman | Peran |
|---|---|---|
| 1 | Beranda (hero, bento, peta mini, feed) | Publik |
| 2 | Peta pemantauan | Publik |
| 3 | Lapor (3 langkah + sukses) | Pelapor |
| 4 | Lacak laporan | Pelapor |
| 5 | Detail kasus | Publik |
| 6 | Profil SPPG | Publik |
| 7 | Metodologi & kebijakan privasi | Publik |
| 8 | Dashboard sekolah/guru (peringatan, konfirmasi, undangan) | Sekolah/Guru |
| 9 | Dashboard SPPG (kasus, hak jawab) | SPPG |
| 10 | Dashboard admin (antrean, detail, audit log) | Admin |
| 11 | Login / OTP | Semua |

> **Catatan rulebook:** desain harus orisinal. Dilarang memakai template, sehingga komponen dibangun sendiri. Ikon (Lucide) dan font (Google Fonts) boleh dipakai karena merupakan aset, bukan template.
