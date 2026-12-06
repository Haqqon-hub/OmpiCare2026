-- ============================================================================
-- OmpiCare Data Seed Reference (Simulasi)
-- Catatan: Untuk membuat akun auth.users beserta relasi lengkap secara idempoten,
-- jalankan `npm run db:seed` (scripts/db-seed.ts). File SQL ini menyediakan seed
-- dasar SPPG & Sekolah simulasi apabila dijalankan lewat Supabase SQL Editor.
-- ============================================================================

insert into public.sppg (id, kode, nama, alamat, kecamatan, lat, lng, slhs_status, slhs_berlaku, skor_kepercayaan, is_simulasi)
values
  ('11111111-1111-4111-8111-111111111101', 'SPPG-SMG-01', '[Simulasi] Dapur SPPG Tembalang 01', 'Jl. Prof. Soedarto No. 10 (Simulasi)', 'Tembalang', -7.0523, 110.4381, 'aktif', '2027-06-30', 82, true),
  ('11111111-1111-4111-8111-111111111102', 'SPPG-SMG-02', '[Simulasi] Dapur SPPG Banyumanik 01', 'Jl. Setiabudi No. 45 (Simulasi)', 'Banyumanik', -7.0652, 110.4184, 'tidak_ada', null, 35, true),
  ('11111111-1111-4111-8111-111111111103', 'SPPG-SMG-03', '[Simulasi] Dapur SPPG Pedurungan 01', 'Jl. Majapahit No. 88 (Simulasi)', 'Pedurungan', -7.0085, 110.4648, 'segera_berakhir', '2026-12-24', 75, true),
  ('11111111-1111-4111-8111-111111111104', 'SPPG-SMG-04', '[Simulasi] Dapur SPPG Candisari 01', 'Jl. Sultan Agung No. 22 (Simulasi)', 'Candisari', -7.0209, 110.4227, 'aktif', '2027-09-15', 92, true),
  ('11111111-1111-4111-8111-111111111105', 'SPPG-SMG-05', '[Simulasi] Dapur SPPG Semarang Tengah 01', 'Jl. Pemuda No. 14 (Simulasi)', 'Semarang Tengah', -6.9825, 110.4132, 'aktif', '2027-08-01', 94, true),
  ('11111111-1111-4111-8111-111111111106', 'SPPG-SMG-06', '[Simulasi] Dapur SPPG Ngaliyan 01', 'Jl. Prof. Hamka No. 31 (Simulasi)', 'Ngaliyan', -6.9992, 110.3489, 'kedaluwarsa', '2026-09-01', 52, true)
on conflict (id) do nothing;

insert into public.sekolah (id, npsn, nama, jenjang, alamat, kecamatan, lat, lng, sppg_id, terverifikasi, is_simulasi)
values
  ('22222222-2222-4222-8222-222222222201', '99000101', 'SDN 01 Tembalang (Simulasi)', 'SD', 'Jl. Banjarsari No. 1, Tembalang', 'Tembalang', -7.0541, 110.4395, '11111111-1111-4111-8111-111111111101', true, true),
  ('22222222-2222-4222-8222-222222222202', '99000102', 'SDN 02 Tembalang (Simulasi)', 'SD', 'Jl. Gondang Raya No. 5, Tembalang', 'Tembalang', -7.0568, 110.4422, '11111111-1111-4111-8111-111111111101', true, true),
  ('22222222-2222-4222-8222-222222222203', '99000103', 'SMPN 01 Tembalang (Simulasi)', 'SMP', 'Jl. Sirojudin No. 12, Tembalang', 'Tembalang', -7.0504, 110.4352, '11111111-1111-4111-8111-111111111101', true, true),
  ('22222222-2222-4222-8222-222222222204', '99000201', 'SDN 01 Banyumanik (Simulasi)', 'SD', 'Jl. Karangrejo No. 8, Banyumanik', 'Banyumanik', -7.0671, 110.4165, '11111111-1111-4111-8111-111111111102', true, true),
  ('22222222-2222-4222-8222-222222222205', '99000202', 'SMPN 02 Banyumanik (Simulasi)', 'SMP', 'Jl. Ngesrep Timur No. 19, Banyumanik', 'Banyumanik', -7.0630, 110.4210, '11111111-1111-4111-8111-111111111102', true, true),
  ('22222222-2222-4222-8222-222222222206', '99000301', 'SDN 01 Pedurungan (Simulasi)', 'SD', 'Jl. Fatmawati No. 15, Pedurungan', 'Pedurungan', -7.0102, 110.4621, '11111111-1111-4111-8111-111111111103', true, true),
  ('22222222-2222-4222-8222-222222222207', '99000302', 'SDN 02 Pedurungan (Simulasi)', 'SD', 'Jl. Wolter Monginsidi No. 7, Pedurungan', 'Pedurungan', -7.0061, 110.4680, '11111111-1111-4111-8111-111111111103', true, true),
  ('22222222-2222-4222-8222-222222222208', '99000401', 'SDN 01 Candisari (Simulasi)', 'SD', 'Jl. Sriwijaya No. 30, Candisari', 'Candisari', -7.0221, 110.4240, '11111111-1111-4111-8111-111111111104', true, true),
  ('22222222-2222-4222-8222-222222222209', '99000501', 'SMAN 01 Semarang Tengah (Simulasi)', 'SMA', 'Jl. Taman Menteri Supeno No. 1, Semarang Tengah', 'Semarang Tengah', -6.9891, 110.4182, '11111111-1111-4111-8111-111111111105', true, true),
  ('22222222-2222-4222-8222-222222222210', '99000601', 'SMKN 01 Ngaliyan (Simulasi)', 'SMK', 'Jl. Wismasari No. 3, Ngaliyan', 'Ngaliyan', -7.0015, 110.3512, '11111111-1111-4111-8111-111111111106', true, true)
on conflict (id) do nothing;
