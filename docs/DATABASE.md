# Skema Database — CekDapur

PostgreSQL di Supabase. Semua tabel memakai Row Level Security (RLS).

## 1. Diagram Relasi

```
sppg 1──* sekolah 1──* profiles (guru/siswa/sekolah)
  │          │
  │          └──* laporan *──1 profiles (pelapor)
  │                 │
  └──* kasus 1──────┘ (laporan.kasus_id)
         │
         ├──* konfirmasi
         ├──* tanggapan_sppg
         ├──* peringatan *──1 sekolah
         ├──* hasil_lab
         ├──* persetujuan
         └──* status_log  (append-only)
laporan 1──* laporan_bukti
sekolah 1──* undangan
```

## 2. Enum

```sql
create type peran_t      as enum ('publik','siswa','guru','sekolah','puskesmas','sppg','admin');
create type tingkat_t    as enum ('darurat','kualitas','apresiasi');
create type kategori_t   as enum ('gejala','basi','benda_asing','kotor','porsi_kurang','menu_enak','dapur_bersih');
create type level_t      as enum ('masuk','sinyal','waspada','terkonfirmasi','selesai','ditolak');
create type slhs_t       as enum ('aktif','segera_berakhir','tidak_ada','kedaluwarsa');
create type moderasi_t   as enum ('pending','disetujui','ditolak');
```

## 3. Tabel

```sql
-- Dapur SPPG
create table sppg (
  id              uuid primary key default gen_random_uuid(),
  kode            text unique not null,
  nama            text not null,
  alamat          text not null,
  kecamatan       text not null,
  lat             double precision not null,
  lng             double precision not null,
  slhs_status     slhs_t not null default 'tidak_ada',
  slhs_berlaku    date,
  skor_kepercayaan smallint not null default 0 check (skor_kepercayaan between 0 and 100),
  created_at      timestamptz not null default now()
);

-- Sekolah
create table sekolah (
  id          uuid primary key default gen_random_uuid(),
  npsn        char(8) unique not null,
  nama        text not null,
  jenjang     text not null,           -- SD/SMP/SMA/SMK
  alamat      text not null,
  kecamatan   text not null,
  lat         double precision not null,
  lng         double precision not null,
  sppg_id     uuid references sppg(id),
  terverifikasi boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Profil pengguna (1-1 dengan auth.users)
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  peran         peran_t not null default 'publik',
  nama_tampil   text,                  -- tidak wajib, tidak pernah publik
  phone_hash    text unique,           -- sha256(salt || nomor)
  phone_mask    text,                  -- 08••••••21
  sekolah_id    uuid references sekolah(id),
  sppg_id       uuid references sppg(id),
  kelas         text,                  -- khusus siswa
  reputasi      numeric(3,2) not null default 1.00 check (reputasi between 0.5 and 1.5),
  created_at    timestamptz not null default now()
);

-- Kode undangan guru/siswa
create table undangan (
  kode        text primary key,        -- contoh: GURU-7KQ2X9
  sekolah_id  uuid not null references sekolah(id),
  peran       peran_t not null check (peran in ('guru','siswa')),
  kelas       text,
  maks_pakai  smallint not null default 1,
  dipakai     smallint not null default 0,
  berlaku_sampai timestamptz not null,
  dicabut     boolean not null default false
);

-- Kasus: gabungan laporan per dapur per jendela 72 jam
create table kasus (
  id            uuid primary key default gen_random_uuid(),
  sppg_id       uuid not null references sppg(id),
  level         level_t not null default 'masuk',
  skor_total    numeric(6,2) not null default 0,
  jumlah_laporan int not null default 0,
  pelapor_independen int not null default 0,
  menunggu_admin boolean not null default false,
  dibuka_at     timestamptz not null default now(),
  terakhir_laporan_at timestamptz not null default now(),
  ditutup_at    timestamptz,
  hasil_akhir   text                   -- 'terbukti' | 'tidak_terbukti' | null
);
create index on kasus (sppg_id, level);

-- Laporan individu
create table laporan (
  id              uuid primary key default gen_random_uuid(),
  kode_lacak      text unique not null,          -- CD-2612-0142
  pelapor_id      uuid not null references profiles(id),
  sekolah_id      uuid not null references sekolah(id),
  sppg_id         uuid not null references sppg(id),
  kasus_id        uuid references kasus(id),     -- null untuk apresiasi
  tingkat         tingkat_t not null,
  kategori        kategori_t[] not null,
  gejala          text[] default '{}',
  jumlah_terdampak smallint check (jumlah_terdampak between 0 and 2000),
  waktu_makan     timestamptz not null,
  catatan         text check (char_length(catatan) <= 500),
  ada_bukti_medis boolean not null default false,
  jarak_km        numeric(6,2),
  device_hash     text,
  ip_hash         text,
  skor            numeric(5,2) not null default 0,
  duplikat        boolean not null default false,
  persetujuan_pdp boolean not null check (persetujuan_pdp),
  created_at      timestamptz not null default now(),
  constraint waktu_valid check (waktu_makan > created_at - interval '48 hours')
);
create index on laporan (sppg_id, created_at desc);
create index on laporan (pelapor_id);

-- Bukti foto
create table laporan_bukti (
  id          uuid primary key default gen_random_uuid(),
  laporan_id  uuid not null references laporan(id),
  jenis       text not null check (jenis in ('foto','medis')),
  path_private text not null,
  path_public  text,                    -- terisi setelah moderasi disetujui
  moderasi    moderasi_t not null default 'pending',
  dimoderasi_oleh uuid references profiles(id)
);

-- Konfirmasi pihak terverifikasi
create table konfirmasi (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  oleh        uuid not null references profiles(id),
  peran       peran_t not null,
  catatan     text,
  created_at  timestamptz not null default now(),
  unique (kasus_id, oleh)
);

-- Hasil laboratorium
create table hasil_lab (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  diunggah_oleh uuid not null references profiles(id),
  positif     boolean not null,
  ringkasan   text not null,            -- contoh: "Positif Bacillus cereus pada nasi"
  dokumen_path text,
  created_at  timestamptz not null default now()
);

-- Hak jawab SPPG
create table tanggapan_sppg (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  oleh        uuid not null references profiles(id),
  isi         text not null check (char_length(isi) <= 2000),
  lampiran    text[] default '{}',
  disembunyikan boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Peringatan antar-sekolah
create table peringatan (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  sekolah_id  uuid not null references sekolah(id),
  dikirim_at  timestamptz not null default now(),
  diperiksa_at timestamptz,
  diperiksa_oleh uuid references profiles(id),
  unique (kasus_id, sekolah_id)
);

-- Persetujuan ganda admin
create table persetujuan (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references kasus(id),
  aksi        level_t not null,
  alasan      text not null,
  diajukan_oleh uuid not null references profiles(id),
  disetujui_oleh uuid references profiles(id),
  status      text not null default 'pending' check (status in ('pending','disetujui','dibatalkan')),
  created_at  timestamptz not null default now(),
  check (disetujui_oleh is null or disetujui_oleh <> diajukan_oleh)
);

-- Audit log (append-only)
create table status_log (
  id          bigint generated always as identity primary key,
  kasus_id    uuid references kasus(id),
  laporan_id  uuid references laporan(id),
  aktor_id    uuid references profiles(id),  -- null = sistem
  aktor_peran peran_t,
  aksi        text not null,          -- 'naik_level','konfirmasi','tolak','buka_identitas',...
  dari        text,
  ke          text,
  alasan      text,
  created_at  timestamptz not null default now()
);
create index on status_log (kasus_id, created_at);
```

## 4. Trigger Penting

```sql
-- status_log tidak bisa diubah/dihapus
create or replace function tolak_ubah() returns trigger language plpgsql as $$
begin
  raise exception 'Tabel % bersifat append-only', tg_table_name;
end $$;

create trigger status_log_no_update before update or delete on status_log
  for each row execute function tolak_ubah();

-- laporan tidak bisa dihapus
create trigger laporan_no_delete before delete on laporan
  for each row execute function tolak_ubah();
```

## 5. View Publik (tanpa data pribadi)

```sql
-- Kasus publik: nama dapur hanya untuk level >= waspada
create view v_kasus_publik with (security_invoker = false) as
select
  k.id,
  k.level,
  k.jumlah_laporan,
  k.dibuka_at,
  k.hasil_akhir,
  s.kecamatan,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.id   end as sppg_id,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.nama end as sppg_nama,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.lat  end as lat,
  case when k.level in ('waspada','terkonfirmasi','selesai') then s.lng  end as lng
from kasus k
join sppg s on s.id = k.sppg_id
where k.level not in ('masuk','ditolak');

grant select on v_kasus_publik to anon, authenticated;
```

Untuk level *Sinyal*, peta memakai titik tengah kecamatan (bukan koordinat dapur), dihitung di sisi aplikasi.

## 6. Ringkasan RLS

| Tabel | anon | publik/siswa | guru/sekolah | sppg | puskesmas | admin |
|---|---|---|---|---|---|---|
| `sppg`, `sekolah` | baca | baca | baca | baca | baca | semua |
| `profiles` | — | baca/ubah milik sendiri | sama | sama | sama | baca |
| `laporan` | — | baca milik sendiri | baca laporan sekolahnya (tanpa `pelapor_id`) | — | baca | baca |
| `laporan_bukti` | — | milik sendiri | — | — | baca | semua |
| `kasus` | via view | via view | baca kasus SPPG sekolahnya | baca kasus dapurnya | baca | semua |
| `konfirmasi` | — | — | tulis | — | tulis | baca |
| `tanggapan_sppg` | baca (tidak disembunyikan) | baca | baca | tulis milik dapurnya | baca | ubah `disembunyikan` |
| `peringatan` | — | — | baca/ubah sekolahnya | — | — | baca |
| `status_log` | baca kolom non-aktor | sama | sama | sama | sama | baca |

Contoh kebijakan:

```sql
alter table laporan enable row level security;

create policy "pelapor baca laporannya" on laporan
  for select using (auth.uid() = pelapor_id);

create policy "admin & puskesmas baca semua" on laporan
  for select using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.peran in ('admin','puskesmas'))
  );

-- INSERT hanya lewat route handler dengan service role (skor dihitung di server),
-- jadi tidak ada policy insert untuk authenticated.
```

## 7. Data Seed (Simulasi)

| Data | Jumlah | Catatan |
|---|---|---|
| SPPG | 30 | Satu kota, tersebar di 6 kecamatan. Campuran status SLHS |
| Sekolah | 100 | Tiap SPPG melayani 2–5 sekolah, NPSN fiktif berformat 8 digit |
| Akun demo | 1 per peran | Lihat README |
| Laporan | ±150 | 8 minggu terakhir, termasuk 1 skenario klaster untuk demo |
| Apresiasi | ±60 | Supaya feed tidak hanya keluhan |

Seluruh nama dapur dan sekolah di seed **fiktif** dan diberi awalan/penanda simulasi.
