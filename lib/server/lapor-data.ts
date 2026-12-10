import "server-only";
import type { PelaporSessionInfo, SekolahLapor } from "@/components/lapor/lapor-types";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

/** Data simulasi cadangan (sama dengan scripts/db-seed.ts) bila Supabase belum dikonfigurasi. */
const SEKOLAH_SIMULASI: SekolahLapor[] = [
  { id: "22222222-2222-4222-8222-222222222201", npsn: "99000101", nama: "SDN 01 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", lat: -7.0541, lng: 110.4395, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222202", npsn: "99000102", nama: "SDN 02 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", lat: -7.0568, lng: 110.4422, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222203", npsn: "99000103", nama: "SMPN 01 Tembalang (Simulasi)", jenjang: "SMP", kecamatan: "Tembalang", lat: -7.0504, lng: 110.4352, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222204", npsn: "99000201", nama: "SDN 01 Banyumanik (Simulasi)", jenjang: "SD", kecamatan: "Banyumanik", lat: -7.0671, lng: 110.4165, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222205", npsn: "99000202", nama: "SMPN 02 Banyumanik (Simulasi)", jenjang: "SMP", kecamatan: "Banyumanik", lat: -7.063, lng: 110.421, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222206", npsn: "99000301", nama: "SDN 01 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", lat: -7.0102, lng: 110.4621, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222207", npsn: "99000302", nama: "SDN 02 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", lat: -7.0061, lng: 110.468, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222208", npsn: "99000401", nama: "SDN 01 Candisari (Simulasi)", jenjang: "SD", kecamatan: "Candisari", lat: -7.0221, lng: 110.424, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222209", npsn: "99000402", nama: "SMPN 05 Candisari (Simulasi)", jenjang: "SMP", kecamatan: "Candisari", lat: -7.0188, lng: 110.4265, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222210", npsn: "99000501", nama: "SMAN 01 Semarang Tengah (Simulasi)", jenjang: "SMA", kecamatan: "Semarang Tengah", lat: -6.9891, lng: 110.4182, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222211", npsn: "99000502", nama: "SDN 03 Semarang Tengah (Simulasi)", jenjang: "SD", kecamatan: "Semarang Tengah", lat: -6.9795, lng: 110.4112, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222212", npsn: "99000601", nama: "SMKN 01 Ngaliyan (Simulasi)", jenjang: "SMK", kecamatan: "Ngaliyan", lat: -7.0015, lng: 110.3512, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222213", npsn: "99000602", nama: "SDN 02 Ngaliyan (Simulasi)", jenjang: "SD", kecamatan: "Ngaliyan", lat: -7.0042, lng: 110.3455, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222214", npsn: "99000701", nama: "SDN 04 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", lat: -7.0589, lng: 110.4335, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222215", npsn: "99000801", nama: "SDN 03 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", lat: -6.9988, lng: 110.4561, punya_sppg: true },
  { id: "22222222-2222-4222-8222-222222222216", npsn: "99000802", nama: "SMPN 04 Pedurungan (Simulasi)", jenjang: "SMP", kecamatan: "Pedurungan", lat: -6.9955, lng: 110.4501, punya_sppg: true },
];

export function isBackendTersedia(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

/** Daftar sekolah untuk pencarian instan di langkah 1 (tanpa nama dapur). */
export async function getSekolahUntukLapor(): Promise<SekolahLapor[]> {
  if (!isBackendTersedia()) return SEKOLAH_SIMULASI;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("sekolah")
      .select("id, npsn, nama, jenjang, kecamatan, lat, lng, sppg_id")
      .order("nama", { ascending: true })
      .limit(200);

    if (error || !data) return SEKOLAH_SIMULASI;

    return data.map((s) => ({
      id: String(s.id),
      npsn: String(s.npsn),
      nama: String(s.nama),
      jenjang: String(s.jenjang),
      kecamatan: String(s.kecamatan),
      lat: typeof s.lat === "number" ? s.lat : null,
      lng: typeof s.lng === "number" ? s.lng : null,
      punya_sppg: Boolean(s.sppg_id),
    }));
  } catch {
    return SEKOLAH_SIMULASI;
  }
}

/**
 * Mengambil sesi pelapor aktif tanpa pernah menyertakan userId, pelapor_id,
 * phone_hash, device_hash, atau ip_hash (AGENTS.md Rule #3).
 */
export async function getPelaporSession(): Promise<PelaporSessionInfo | null> {
  if (!isBackendTersedia()) return null;

  try {
    const actor = await getAuthenticatedActor();
    if (!actor) return null;

    const label_identitas =
      actor.profile.phone_mask ??
      actor.profile.nama_tampil ??
      actor.email ??
      "Pelapor terverifikasi";

    return {
      peran: actor.profile.peran,
      label_identitas,
      sekolah_id: actor.profile.sekolah_id ?? null,
    };
  } catch {
    return null;
  }
}
