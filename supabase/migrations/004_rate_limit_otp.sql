-- ============================================================================
-- OmpiCare Migration 004: Persistent Rate Limits, Hashed OTP Codes,
-- and Unique Evidence Path Constraint (Hardening A1, A2, A4)
-- ============================================================================

-- 1. Tabel rate_limits untuk lingkungan serverless multi-instance
create table if not exists public.rate_limits (
  key       text primary key,
  count     int not null,
  reset_at  timestamptz not null
);

create index if not exists idx_rate_limits_reset_at
  on public.rate_limits (reset_at);

-- 2. Tabel otp_codes (hanya menyimpan HMAC hash kode OTP & penghitung percobaan)
create table if not exists public.otp_codes (
  phone_hash  text primary key,
  code_hash   text not null,
  expires_at  timestamptz not null,
  attempts    int not null default 0
);

create index if not exists idx_otp_codes_expires_at
  on public.otp_codes (expires_at);

-- 3. RLS ketat: tidak ada akses langsung dari anon maupun authenticated
alter table public.rate_limits enable row level security;
alter table public.otp_codes enable row level security;

revoke all on public.rate_limits, public.otp_codes from public, anon, authenticated;
grant all on public.rate_limits, public.otp_codes to service_role;

-- 4. Fungsi atomik rate_limit_hit agar request paralel tidak dapat melewati batas
create or replace function public.rate_limit_hit(
  p_key        text,
  p_max        int,
  p_window_sec int
)
returns table(allowed boolean, remaining int, retry_after int)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.rate_limits;
begin
  insert into public.rate_limits as t (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_sec))
  on conflict (key) do update set
    count = case when t.reset_at <= now() then 1 else t.count + 1 end,
    reset_at = case
      when t.reset_at <= now() then now() + make_interval(secs => p_window_sec)
      else t.reset_at
    end
  returning * into r;

  return query select
    r.count <= p_max,
    greatest(p_max - r.count, 0),
    greatest(ceil(extract(epoch from r.reset_at - now()))::int, 1);
end
$$;

revoke all on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;

-- 5. Fungsi atomik pencatatan percobaan verifikasi OTP (mencegah race condition brute force)
create or replace function public.otp_record_attempt(
  p_phone_hash text
)
returns table(code_hash text, expires_at timestamptz, attempts int)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.otp_codes as o
  set attempts = o.attempts + 1
  where o.phone_hash = p_phone_hash
  returning o.code_hash, o.expires_at, o.attempts;
end
$$;

revoke all on function public.otp_record_attempt(text) from public, anon, authenticated;
grant execute on function public.otp_record_attempt(text) to service_role;

-- 6. Cegah pemakaian ulang satu file bukti pada lebih dari satu laporan (A4)
create unique index if not exists idx_laporan_bukti_path_private_unique
  on public.laporan_bukti (path_private);
