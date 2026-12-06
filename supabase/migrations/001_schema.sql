-- ============================================================================
-- OmpiCare Migration 001: Core Enums, Tables, Constraints, and Indexes
-- Sumber: docs/DATABASE.md & docs/TRUST_AND_SAFETY.md
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Enums (idempotent)
do $$ begin
  create type peran_t as enum ('publik','siswa','guru','sekolah','puskesmas','sppg','admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type tingkat_t as enum ('darurat','kualitas','apresiasi');
exception when duplicate_object then null; end $$;

do $$ begin
  create type kategori_t as enum ('gejala','basi','benda_asing','kotor','porsi_kurang','menu_enak','dapur_bersih');
exception when duplicate_object then null; end $$;

do $$ begin
  create type level_t as enum ('masuk','sinyal','waspada','terkonfirmasi','selesai','ditolak');
exception when duplicate_object then null; end $$;

do $$ begin
  create type slhs_t as enum ('aktif','segera_berakhir','tidak_ada','kedaluwarsa');
exception when duplicate_object then null; end $$;

do $$ begin
  create type moderasi_t as enum ('pending','disetujui','ditolak');
exception when duplicate_object then null; end $$;

-- 2. Tables

-- Dapur SPPG
create table if not exists sppg (
  id                uuid primary key default gen_random_uuid(),
  kode              text unique not null,
  nama              text not null,
  alamat            text not null,
  kecamatan         text not null,
  lat               double precision not null,
  lng               double precision not null,
  slhs_status       slhs_t not null default 'tidak_ada',
  slhs_berlaku      date,
  skor_kepercayaan  smallint not null default 90 check (skor_kepercayaan between 0 and 100),
  is_simulasi       boolean not null default true,
  created_at        timestamptz not null default now()
);
create index if not exists idx_sppg_kecamatan on sppg (kecamatan);

-- Sekolah
create table if not exists sekolah (
  id              uuid primary key default gen_random_uuid(),
  npsn            char(8) unique not null,
  nama            text not null,
  jenjang         text not null check (jenjang in ('SD','SMP','SMA','SMK','MI','MTs','MA')),
  alamat          text not null,
  kecamatan       text not null,
  lat             double precision not null,
  lng             double precision not null,
  sppg_id         uuid references sppg(id) on delete set null,
  terverifikasi   boolean not null default false,
  is_simulasi     boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists idx_sekolah_sppg on sekolah (sppg_id);
create index if not exists idx_sekolah_nama on sekolah (nama);

-- Profil pengguna (1-1 dengan auth.users)
create table if not exists profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  peran         peran_t not null default 'publik',
  nama_tampil   text,
  phone_hash    text unique,
  phone_mask    text,
  sekolah_id    uuid references sekolah(id) on delete set null,
  sppg_id       uuid references sppg(id) on delete set null,
  kelas         text,
  reputasi      numeric(3,2) not null default 1.00 check (reputasi between 0.5 and 1.5),
  created_at    timestamptz not null default now()
);
create index if not exists idx_profiles_peran on profiles (peran);
create index if not exists idx_profiles_sekolah on profiles (sekolah_id);
create index if not exists idx_profiles_sppg on profiles (sppg_id);

-- Kode undangan guru/siswa
create table if not exists undangan (
  kode            text primary key,
  sekolah_id      uuid not null references sekolah(id) on delete cascade,
  peran           peran_t not null check (peran in ('guru','siswa')),
  kelas           text,
  maks_pakai      smallint not null default 1 check (maks_pakai between 1 and 100),
  dipakai         smallint not null default 0 check (dipakai >= 0),
  berlaku_sampai  timestamptz not null,
  dicabut         boolean not null default false,
  dibuat_oleh     uuid references profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  check (dipakai <= maks_pakai)
);
create index if not exists idx_undangan_sekolah on undangan (sekolah_id);

-- Kasus: gabungan laporan per dapur per jendela 72 jam
create table if not exists kasus (
  id                      uuid primary key default gen_random_uuid(),
  sppg_id                 uuid not null references sppg(id),
  level                   level_t not null default 'masuk',
  skor_total              numeric(6,2) not null default 0,
  jumlah_laporan          int not null default 0,
  pelapor_independen      int not null default 0,
  menunggu_admin          boolean not null default false,
  dibuka_at               timestamptz not null default now(),
  terakhir_laporan_at     timestamptz not null default now(),
  ditutup_at              timestamptz,
  hasil_akhir             text check (hasil_akhir is null or hasil_akhir in ('terbukti','tidak_terbukti','perbaikan_selesai')),
  ringkasan_tindak_lanjut text
);
create index if not exists idx_kasus_sppg_level on kasus (sppg_id, level);
create index if not exists idx_kasus_dibuka on kasus (dibuka_at desc);

-- Laporan individu (tidak boleh dihapus - dijaga trigger laporan_no_delete)
create table if not exists laporan (
  id                uuid primary key default gen_random_uuid(),
  kode_lacak        text unique not null,
  pelapor_id        uuid not null references profiles(id),
  sekolah_id        uuid not null references sekolah(id),
  sppg_id           uuid not null references sppg(id),
  kasus_id          uuid references kasus(id),
  tingkat           tingkat_t not null,
  kategori          kategori_t[] not null check (coalesce(array_length(kategori, 1), 0) >= 1),
  gejala            text[] not null default '{}',
  jumlah_terdampak  smallint check (jumlah_terdampak is null or (jumlah_terdampak between 0 and 2000)),
  waktu_makan       timestamptz not null,
  catatan           text check (catatan is null or char_length(catatan) <= 500),
  ada_bukti_medis   boolean not null default false,
  jarak_km          numeric(6,2),
  device_hash       text,
  ip_hash           text,
  skor              numeric(5,2) not null default 0 check (skor >= 0),
  duplikat          boolean not null default false,
  persetujuan_pdp   boolean not null check (persetujuan_pdp = true),
  created_at        timestamptz not null default now(),
  constraint waktu_valid check (
    waktu_makan > created_at - interval '48 hours'
    and waktu_makan <= created_at + interval '15 minutes'
  )
);
create index if not exists idx_laporan_sppg_created on laporan (sppg_id, created_at desc);
create index if not exists idx_laporan_pelapor on laporan (pelapor_id);
create index if not exists idx_laporan_kasus on laporan (kasus_id);
create index if not exists idx_laporan_kode_lacak on laporan (kode_lacak);

-- Bukti foto / medis
create table if not exists laporan_bukti (
  id                uuid primary key default gen_random_uuid(),
  laporan_id        uuid not null references laporan(id),
  jenis             text not null check (jenis in ('foto','medis')),
  path_private      text not null,
  path_public       text,
  moderasi          moderasi_t not null default 'pending',
  catatan_moderasi  text,
  dimoderasi_oleh   uuid references profiles(id),
  created_at        timestamptz not null default now()
);
create index if not exists idx_laporan_bukti_laporan on laporan_bukti (laporan_id);
create index if not exists idx_laporan_bukti_moderasi on laporan_bukti (moderasi);

-- Konfirmasi pihak terverifikasi
create table if not exists konfirmasi (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  oleh        uuid not null references profiles(id),
  peran       peran_t not null check (peran in ('guru','sekolah','puskesmas')),
  catatan     text check (catatan is null or char_length(catatan) <= 1000),
  created_at  timestamptz not null default now(),
  unique (kasus_id, oleh)
);
create index if not exists idx_konfirmasi_kasus on konfirmasi (kasus_id);

-- Hasil laboratorium
create table if not exists hasil_lab (
  id              uuid primary key default gen_random_uuid(),
  kasus_id        uuid not null references kasus(id),
  diunggah_oleh   uuid not null references profiles(id),
  positif         boolean not null,
  ringkasan       text not null check (char_length(ringkasan) <= 1000),
  dokumen_path    text,
  is_simulasi     boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists idx_hasil_lab_kasus on hasil_lab (kasus_id);

-- Hak jawab SPPG
create table if not exists tanggapan_sppg (
  id              uuid primary key default gen_random_uuid(),
  kasus_id        uuid not null references kasus(id),
  oleh            uuid not null references profiles(id),
  isi             text not null check (char_length(isi) <= 2000),
  lampiran        text[] not null default '{}',
  disembunyikan   boolean not null default false,
  alasan_sembunyi text,
  created_at      timestamptz not null default now()
);
create index if not exists idx_tanggapan_kasus on tanggapan_sppg (kasus_id);

-- Peringatan antar-sekolah
create table if not exists peringatan (
  id              uuid primary key default gen_random_uuid(),
  kasus_id        uuid not null references kasus(id),
  sekolah_id      uuid not null references sekolah(id),
  dikirim_at      timestamptz not null default now(),
  diperiksa_at    timestamptz,
  diperiksa_oleh  uuid references profiles(id),
  unique (kasus_id, sekolah_id)
);
create index if not exists idx_peringatan_sekolah on peringatan (sekolah_id, diperiksa_at);

-- Persetujuan ganda admin
create table if not exists persetujuan (
  id              uuid primary key default gen_random_uuid(),
  kasus_id        uuid not null references kasus(id),
  aksi            level_t not null,
  hasil_akhir     text,
  alasan          text not null check (char_length(alasan) >= 5),
  diajukan_oleh   uuid not null references profiles(id),
  disetujui_oleh  uuid references profiles(id),
  status          text not null default 'pending' check (status in ('pending','disetujui','dibatalkan')),
  created_at      timestamptz not null default now(),
  check (disetujui_oleh is null or disetujui_oleh <> diajukan_oleh)
);
create index if not exists idx_persetujuan_kasus on persetujuan (kasus_id, status);

-- Audit log (append-only - dijaga trigger status_log_no_update)
create table if not exists status_log (
  id          bigint generated always as identity primary key,
  kasus_id    uuid references kasus(id),
  laporan_id  uuid references laporan(id),
  aktor_id    uuid references profiles(id),
  aktor_peran peran_t,
  aksi        text not null,
  dari        text,
  ke          text,
  alasan      text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_status_log_kasus on status_log (kasus_id, created_at);
create index if not exists idx_status_log_laporan on status_log (laporan_id, created_at);
