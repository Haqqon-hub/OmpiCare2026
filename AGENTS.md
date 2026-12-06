# AGENTS.md — Konteks untuk Asisten AI Coding

Baca file ini sebelum menulis kode di repositori ini.

## Proyek
OmpiCare: web app pelaporan & pemantauan keamanan pangan dapur MBG untuk lomba Web Application TECHCOMFEST 2027 (Sub-tema 1, SDG 16). Detail ada di `docs/`.

## Stack
Next.js 15 App Router + TypeScript (strict) · Tailwind CSS · Supabase (Postgres, Auth, Storage, RLS) · Leaflet · Recharts · react-hook-form + zod · lucide-react.

## Aturan Wajib
1. **Tanpa template dan tanpa UI kit siap pakai.** Ini larangan rulebook. Komponen ditulis sendiri di `components/ui`.
2. **Logika skor, level, dan reputasi hanya di server** (`lib/scoring.ts`, `lib/level.ts`, `lib/trust.ts`), sesuai rumus persis di `docs/TRUST_AND_SAFETY.md`. Jangan mengubah angka tanpa memperbarui dokumen itu.
3. **Jangan pernah** mengekspos `pelapor_id`, `phone_hash`, `device_hash`, atau `ip_hash` ke client maupun ke akun SPPG.
4. `status_log` append-only dan `laporan` tidak bisa dihapus. Jangan menulis kode update/delete untuk keduanya.
5. Insert laporan hanya lewat `POST /api/laporan` dengan service role. Client tidak boleh insert langsung.
6. `SUPABASE_SERVICE_ROLE_KEY` hanya di kode server. Jangan pernah memberi prefix `NEXT_PUBLIC_`.
7. Warna mengikuti token di `docs/DESIGN.md` §3. Warna `*-accent` dilarang untuk teks.
8. Semua status memakai ikon + teks. Touch target ≥ 44px.
9. Teks UI dalam Bahasa Indonesia, dengan copywriting sesuai `docs/DESIGN.md` §6.
10. Data seed fiktif dan diberi label simulasi.

## Konvensi
- Nama file komponen: `PascalCase.tsx`. Util: `kebab-case.ts`.
- Validasi input dengan zod di `lib/validations/`, dipakai bersama oleh client dan server.
- Error API: `{ error: { code, message } }`.
- Setiap perubahan pada `scoring.ts` / `level.ts` / `trust.ts` wajib disertai unit test di `tests/`.

## Catatan untuk Tim
Rulebook mewajibkan peserta memahami dan mampu menjelaskan bagian yang dibantu AI. Setiap kode dari AI harus dibaca, dipahami, dan diuji oleh anggota tim sebelum di-merge.
