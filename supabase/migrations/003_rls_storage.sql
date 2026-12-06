-- ============================================================================
-- OmpiCare Migration 003: Row Level Security (RLS) & Storage Buckets
-- Sumber: docs/DATABASE.md §6 & docs/ARCHITECTURE.md §7
-- ============================================================================

-- 1. Security Definer Helper Functions (mencegah infinite recursion pada RLS profiles)
create or replace function public.current_user_peran()
returns peran_t
language sql
stable
security definer
set search_path = public
as $$
  select peran from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_sekolah_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select sekolah_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_sppg_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    p.sppg_id,
    (select s.sppg_id from public.sekolah s where s.id = p.sekolah_id)
  )
  from public.profiles p
  where p.id = auth.uid();
$$;

-- 2. Schema & Table Grants for Supabase API Roles (RLS enforces row access)
grant usage on schema public to anon, authenticated, service_role;

grant select on public.sppg, public.sekolah, public.v_kasus_publik, public.v_status_log_publik to anon;

grant select on
  public.sppg,
  public.sekolah,
  public.profiles,
  public.undangan,
  public.kasus,
  public.laporan,
  public.laporan_bukti,
  public.konfirmasi,
  public.hasil_lab,
  public.tanggapan_sppg,
  public.peringatan,
  public.persetujuan,
  public.status_log,
  public.v_kasus_publik,
  public.v_status_log_publik,
  public.v_laporan_sekolah
to authenticated;

grant update (nama_tampil) on public.profiles to authenticated;
grant insert, update on public.undangan to authenticated;
grant update on public.laporan_bukti to authenticated;
grant insert on public.konfirmasi to authenticated;
grant insert on public.hasil_lab to authenticated;
grant insert, update on public.tanggapan_sppg to authenticated;
grant update (diperiksa_at, diperiksa_oleh) on public.peringatan to authenticated;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
revoke delete on public.laporan from anon, authenticated, service_role;
revoke update on public.laporan from anon, authenticated, service_role;
revoke update, delete on public.status_log from anon, authenticated, service_role;

-- Enable RLS on ALL 13 Tables
alter table public.sppg enable row level security;
alter table public.sekolah enable row level security;
alter table public.profiles enable row level security;
alter table public.undangan enable row level security;
alter table public.kasus enable row level security;
alter table public.laporan enable row level security;
alter table public.laporan_bukti enable row level security;
alter table public.konfirmasi enable row level security;
alter table public.hasil_lab enable row level security;
alter table public.tanggapan_sppg enable row level security;
alter table public.peringatan enable row level security;
alter table public.persetujuan enable row level security;
alter table public.status_log enable row level security;

-- 3. Policies per Table

-- sppg: semua baca, admin tulis
drop policy if exists "sppg_select_all" on public.sppg;
create policy "sppg_select_all" on public.sppg
  for select using (true);

drop policy if exists "sppg_admin_write" on public.sppg;
create policy "sppg_admin_write" on public.sppg
  for all using (public.current_user_peran() = 'admin')
  with check (public.current_user_peran() = 'admin');

-- sekolah: semua baca, admin tulis
drop policy if exists "sekolah_select_all" on public.sekolah;
create policy "sekolah_select_all" on public.sekolah
  for select using (true);

drop policy if exists "sekolah_admin_write" on public.sekolah;
create policy "sekolah_admin_write" on public.sekolah
  for all using (public.current_user_peran() = 'admin')
  with check (public.current_user_peran() = 'admin');

-- profiles: pemilik baca/ubah miliknya (tanpa menaikkan peran/reputasi), admin baca semua
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (
    auth.uid() = id
    or public.current_user_peran() = 'admin'
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and peran = public.current_user_peran()
  );

-- undangan: sekolah pembuat & admin kelola
drop policy if exists "undangan_sekolah_select" on public.undangan;
create policy "undangan_sekolah_select" on public.undangan
  for select using (
    public.current_user_peran() = 'admin'
    or (
      public.current_user_peran() = 'sekolah'
      and sekolah_id = public.current_user_sekolah_id()
    )
  );

drop policy if exists "undangan_sekolah_insert" on public.undangan;
create policy "undangan_sekolah_insert" on public.undangan
  for insert with check (
    public.current_user_peran() = 'admin'
    or (
      public.current_user_peran() = 'sekolah'
      and sekolah_id = public.current_user_sekolah_id()
    )
  );

drop policy if exists "undangan_sekolah_update" on public.undangan;
create policy "undangan_sekolah_update" on public.undangan
  for update using (
    public.current_user_peran() = 'admin'
    or (
      public.current_user_peran() = 'sekolah'
      and sekolah_id = public.current_user_sekolah_id()
    )
  );

-- kasus: publik baca lewat v_kasus_publik; guru/sekolah baca kasus SPPG sekolahnya;
-- sppg baca kasus dapurnya (level >= sinyal); puskesmas & admin baca semua
drop policy if exists "kasus_select_authorized" on public.kasus;
create policy "kasus_select_authorized" on public.kasus
  for select using (
    public.current_user_peran() in ('admin','puskesmas')
    or (
      public.current_user_peran() in ('guru','sekolah')
      and sppg_id = public.current_user_sppg_id()
    )
    or (
      public.current_user_peran() = 'sppg'
      and sppg_id = public.current_user_sppg_id()
      and level not in ('masuk','ditolak')
    )
  );

-- laporan:
-- PENTING (AGENTS.md #3 & #5):
-- 1) TIDAK ADA policy INSERT untuk client (insert wajib lewat POST /api/laporan via service role).
-- 2) SPPG TIDAK PERNAH bisa SELECT tabel laporan.
-- 3) Guru/sekolah TIDAK SELECT tabel laporan mentah langsung dari client agar pelapor_id/hash aman;
--    akses laporan sekolah disediakan lewat endpoint server yang menyaring PII.
drop policy if exists "laporan_select_own_or_regulator" on public.laporan;
create policy "laporan_select_own_or_regulator" on public.laporan
  for select using (
    auth.uid() = pelapor_id
    or public.current_user_peran() in ('admin','puskesmas')
  );

-- laporan_bukti: pemilik laporan, puskesmas, admin; publik hanya yang moderasi = 'disetujui'
drop policy if exists "laporan_bukti_select" on public.laporan_bukti;
create policy "laporan_bukti_select" on public.laporan_bukti
  for select using (
    moderasi = 'disetujui'
    or public.current_user_peran() in ('admin','puskesmas')
    or exists (
      select 1 from public.laporan l
      where l.id = laporan_bukti.laporan_id and l.pelapor_id = auth.uid()
    )
  );

drop policy if exists "laporan_bukti_admin_update" on public.laporan_bukti;
create policy "laporan_bukti_admin_update" on public.laporan_bukti
  for update using (public.current_user_peran() = 'admin')
  with check (public.current_user_peran() = 'admin');

-- konfirmasi: guru/sekolah/puskesmas baca & tulis sesuai cakupan, admin baca semua
drop policy if exists "konfirmasi_select" on public.konfirmasi;
create policy "konfirmasi_select" on public.konfirmasi
  for select using (
    public.current_user_peran() in ('admin','puskesmas')
    or auth.uid() = oleh
    or (
      public.current_user_peran() in ('guru','sekolah')
      and exists (
        select 1 from public.kasus k
        where k.id = konfirmasi.kasus_id and k.sppg_id = public.current_user_sppg_id()
      )
    )
  );

drop policy if exists "konfirmasi_insert" on public.konfirmasi;
create policy "konfirmasi_insert" on public.konfirmasi
  for insert with check (
    auth.uid() = oleh
    and public.current_user_peran() in ('guru','sekolah','puskesmas')
  );

-- hasil_lab: publik baca untuk kasus terkonfirmasi/selesai; puskesmas & admin baca/tulis
drop policy if exists "hasil_lab_select" on public.hasil_lab;
create policy "hasil_lab_select" on public.hasil_lab
  for select using (
    public.current_user_peran() in ('admin','puskesmas')
    or exists (
      select 1 from public.kasus k
      where k.id = hasil_lab.kasus_id and k.level in ('terkonfirmasi','selesai')
    )
  );

drop policy if exists "hasil_lab_insert" on public.hasil_lab;
create policy "hasil_lab_insert" on public.hasil_lab
  for insert with check (
    auth.uid() = diunggah_oleh
    and public.current_user_peran() in ('admin','puskesmas')
  );

-- tanggapan_sppg: publik baca yang tidak disembunyikan; sppg tulis untuk dapurnya; admin ubah disembunyikan
drop policy if exists "tanggapan_select_visible" on public.tanggapan_sppg;
create policy "tanggapan_select_visible" on public.tanggapan_sppg
  for select using (
    disembunyikan = false
    or public.current_user_peran() = 'admin'
    or auth.uid() = oleh
  );

drop policy if exists "tanggapan_sppg_insert" on public.tanggapan_sppg;
create policy "tanggapan_sppg_insert" on public.tanggapan_sppg
  for insert with check (
    auth.uid() = oleh
    and public.current_user_peran() = 'sppg'
    and exists (
      select 1 from public.kasus k
      where k.id = tanggapan_sppg.kasus_id
        and k.sppg_id = public.current_user_sppg_id()
        and k.level not in ('masuk','ditolak')
    )
  );

drop policy if exists "tanggapan_admin_moderate" on public.tanggapan_sppg;
create policy "tanggapan_admin_moderate" on public.tanggapan_sppg
  for update using (public.current_user_peran() = 'admin')
  with check (public.current_user_peran() = 'admin');

-- peringatan: hanya sekolah/guru dari sekolah terkait & admin
drop policy if exists "peringatan_select" on public.peringatan;
create policy "peringatan_select" on public.peringatan
  for select using (
    public.current_user_peran() = 'admin'
    or (
      public.current_user_peran() in ('guru','sekolah')
      and sekolah_id = public.current_user_sekolah_id()
    )
  );

drop policy if exists "peringatan_update_sekolah" on public.peringatan;
create policy "peringatan_update_sekolah" on public.peringatan
  for update using (
    public.current_user_peran() in ('guru','sekolah')
    and sekolah_id = public.current_user_sekolah_id()
  )
  with check (
    public.current_user_peran() in ('guru','sekolah')
    and sekolah_id = public.current_user_sekolah_id()
  );

-- persetujuan: khusus admin
drop policy if exists "persetujuan_admin_all" on public.persetujuan;
create policy "persetujuan_admin_all" on public.persetujuan
  for select using (public.current_user_peran() = 'admin');

-- status_log: tabel mentah (mengandung aktor_id) hanya dibaca admin;
-- publik & peran lain membaca lewat v_status_log_publik (tanpa aktor_id).
drop policy if exists "status_log_admin_select" on public.status_log;
create policy "status_log_admin_select" on public.status_log
  for select using (public.current_user_peran() = 'admin');

-- 4. Storage Buckets & Storage Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('bukti-private', 'bukti-private', false, 2097152, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('bukti-public', 'bukti-public', true, 524288, array['image/jpeg','image/png','image/webp']),
  ('tanggapan-sppg', 'tanggapan-sppg', true, 2097152, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- bukti-private: hanya admin & puskesmas yang bisa baca langsung via RLS; upload via signed URL server
drop policy if exists "storage_bukti_private_regulator_read" on storage.objects;
create policy "storage_bukti_private_regulator_read" on storage.objects
  for select using (
    bucket_id = 'bukti-private'
    and public.current_user_peran() in ('admin','puskesmas')
  );

-- bukti-public: publik bisa baca
drop policy if exists "storage_bukti_public_read" on storage.objects;
create policy "storage_bukti_public_read" on storage.objects
  for select using (bucket_id = 'bukti-public');

-- tanggapan-sppg: publik bisa baca
drop policy if exists "storage_tanggapan_sppg_read" on storage.objects;
create policy "storage_tanggapan_sppg_read" on storage.objects
  for select using (bucket_id = 'tanggapan-sppg');
