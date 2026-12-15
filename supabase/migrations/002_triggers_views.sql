-- ============================================================================
-- OmpiCare Migration 002: Immutability Triggers, Auth Sync, and Safe Views
-- Sumber: docs/DATABASE.md §4-§5 & AGENTS.md Rule #3-#4
-- ============================================================================

-- 1. Append-only & No-delete Trigger Function
create or replace function public.tolak_ubah()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Tabel % bersifat permanen/append-only dan tidak dapat diubah atau dihapus', tg_table_name;
end;
$$;

drop trigger if exists status_log_no_update on public.status_log;
create trigger status_log_no_update
  before update or delete on public.status_log
  for each row execute function public.tolak_ubah();

drop trigger if exists laporan_no_delete on public.laporan;
create trigger laporan_no_delete
  before delete on public.laporan
  for each row execute function public.tolak_ubah();

drop trigger if exists laporan_no_update on public.laporan;
create trigger laporan_no_update
  before update on public.laporan
  for each row execute function public.tolak_ubah();

-- 2. Auto-sync auth.users -> public.profiles
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peran peran_t := 'publik';
begin
  if new.raw_user_meta_data ? 'peran' then
    begin
      v_peran := (new.raw_user_meta_data->>'peran')::peran_t;
    exception when others then
      v_peran := 'publik';
    end;
  end if;

  insert into public.profiles (id, peran, nama_tampil)
  values (
    new.id,
    v_peran,
    nullif(trim(coalesce(new.raw_user_meta_data->>'nama_tampil', '')), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. View Kasus Publik (nama & koordinat dapur HANYA tampil untuk level >= waspada)
drop view if exists public.v_kasus_publik cascade;
create view public.v_kasus_publik
with (security_invoker = false)
as
select
  k.id,
  k.level,
  k.jumlah_laporan,
  k.pelapor_independen,
  k.dibuka_at,
  k.terakhir_laporan_at,
  k.ditutup_at,
  k.hasil_akhir,
  k.ringkasan_tindak_lanjut,
  s.kecamatan,
  s.is_simulasi,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.id   else null end as sppg_id,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.kode else null end as sppg_kode,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.nama else null end as sppg_nama,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.lat  else null end as lat,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.lng  else null end as lng,
  (
    select count(*)::int
    from public.tanggapan_sppg t
    where t.kasus_id = k.id and t.disembunyikan = false
  ) as jumlah_tanggapan,
  (
    select count(distinct l.sekolah_id)::int
    from public.laporan l
    where l.kasus_id = k.id and l.duplikat = false
  ) as jumlah_sekolah_terdampak
from public.kasus k
join public.sppg s on s.id = k.sppg_id
where k.level not in ('masuk','ditolak');

grant select on public.v_kasus_publik to anon, authenticated;

-- 4. View Status Log Publik (tanpa aktor_id pribadi)
drop view if exists public.v_status_log_publik cascade;
create view public.v_status_log_publik
with (security_invoker = false)
as
select
  sl.id,
  sl.kasus_id,
  sl.laporan_id,
  sl.aktor_peran,
  sl.aksi,
  sl.dari,
  sl.ke,
  sl.alasan,
  sl.created_at
from public.status_log sl
where sl.aksi <> 'buka_identitas';

grant select on public.v_status_log_publik to anon, authenticated;

-- 5. View Laporan Sekolah (tanpa pelapor_id, device_hash, ip_hash untuk guru/sekolah)
drop view if exists public.v_laporan_sekolah cascade;
create view public.v_laporan_sekolah
with (security_invoker = true)
as
select
  l.id,
  l.sekolah_id,
  l.sppg_id,
  l.kasus_id,
  l.tingkat,
  l.kategori,
  l.gejala,
  l.jumlah_terdampak,
  l.waktu_makan,
  l.catatan,
  l.ada_bukti_medis,
  l.duplikat,
  l.created_at
from public.laporan l;

grant select on public.v_laporan_sekolah to authenticated;
