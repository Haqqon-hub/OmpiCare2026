import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Peran } from "../lib/supabase/types";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function normalizePhoneSeed(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  if (digits.startsWith("8")) return `0${digits}`;
  return digits;
}

function hashPhoneSeed(phone: string): string {
  const normalized = normalizePhoneSeed(phone);
  const salt = process.env.PHONE_HASH_SALT?.trim();
  if (!salt) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Missing PHONE_HASH_SALT in environment");
    }
    return crypto
      .createHmac("sha256", "dev-only-PHONE_HASH_SALT")
      .update(normalized)
      .digest("hex");
  }
  return crypto.createHmac("sha256", salt).update(normalized).digest("hex");
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const demoPassword = process.env.DEMO_USER_PASSWORD;

  if (!url || !serviceKey || !demoPassword) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or DEMO_USER_PASSWORD in .env.local"
    );
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("1. Seeding SPPG (8 Dapur Simulasi di 6 Kecamatan)...");
  const sppgList = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      kode: "SPPG-SMG-01",
      nama: "[Simulasi] Dapur SPPG Tembalang 01",
      alamat: "Jl. Prof. Soedarto No. 10, Tembalang (Data Simulasi)",
      kecamatan: "Tembalang",
      lat: -7.0523,
      lng: 110.4381,
      slhs_status: "aktif",
      slhs_berlaku: "2027-06-30",
      skor_kepercayaan: 82,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      kode: "SPPG-SMG-02",
      nama: "[Simulasi] Dapur SPPG Banyumanik 01",
      alamat: "Jl. Setiabudi No. 45, Banyumanik (Data Simulasi)",
      kecamatan: "Banyumanik",
      lat: -7.0652,
      lng: 110.4184,
      slhs_status: "tidak_ada",
      slhs_berlaku: null,
      skor_kepercayaan: 30,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      kode: "SPPG-SMG-03",
      nama: "[Simulasi] Dapur SPPG Pedurungan 01",
      alamat: "Jl. Majapahit No. 88, Pedurungan (Data Simulasi)",
      kecamatan: "Pedurungan",
      lat: -7.0085,
      lng: 110.4648,
      slhs_status: "segera_berakhir",
      slhs_berlaku: "2026-12-24",
      skor_kepercayaan: 75,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      kode: "SPPG-SMG-04",
      nama: "[Simulasi] Dapur SPPG Candisari 01",
      alamat: "Jl. Sultan Agung No. 22, Candisari (Data Simulasi)",
      kecamatan: "Candisari",
      lat: -7.0209,
      lng: 110.4227,
      slhs_status: "aktif",
      slhs_berlaku: "2027-09-15",
      skor_kepercayaan: 93,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      kode: "SPPG-SMG-05",
      nama: "[Simulasi] Dapur SPPG Semarang Tengah 01",
      alamat: "Jl. Pemuda No. 14, Semarang Tengah (Data Simulasi)",
      kecamatan: "Semarang Tengah",
      lat: -6.9825,
      lng: 110.4132,
      slhs_status: "aktif",
      slhs_berlaku: "2027-08-01",
      skor_kepercayaan: 95,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111106",
      kode: "SPPG-SMG-06",
      nama: "[Simulasi] Dapur SPPG Ngaliyan 01",
      alamat: "Jl. Prof. Hamka No. 31, Ngaliyan (Data Simulasi)",
      kecamatan: "Ngaliyan",
      lat: -6.9992,
      lng: 110.3489,
      slhs_status: "kedaluwarsa",
      slhs_berlaku: "2026-09-01",
      skor_kepercayaan: 52,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111107",
      kode: "SPPG-SMG-07",
      nama: "[Simulasi] Dapur SPPG Tembalang 02",
      alamat: "Jl. Tirto Agung No. 9, Tembalang (Data Simulasi)",
      kecamatan: "Tembalang",
      lat: -7.0601,
      lng: 110.4312,
      slhs_status: "aktif",
      slhs_berlaku: "2027-11-20",
      skor_kepercayaan: 94,
      is_simulasi: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111108",
      kode: "SPPG-SMG-08",
      nama: "[Simulasi] Dapur SPPG Pedurungan 02",
      alamat: "Jl. Supriyadi No. 17, Pedurungan (Data Simulasi)",
      kecamatan: "Pedurungan",
      lat: -7.0012,
      lng: 110.4534,
      slhs_status: "aktif",
      slhs_berlaku: "2027-05-10",
      skor_kepercayaan: 91,
      is_simulasi: true,
    },
  ];
  const { error: sppgErr } = await admin.from("sppg").upsert(sppgList);
  if (sppgErr) throw sppgErr;

  console.log("2. Seeding Sekolah (16 Sekolah Simulasi)...");
  const sekolahList = [
    { id: "22222222-2222-4222-8222-222222222201", npsn: "99000101", nama: "SDN 01 Tembalang (Simulasi)", jenjang: "SD", alamat: "Jl. Banjarsari No. 1, Tembalang", kecamatan: "Tembalang", lat: -7.0541, lng: 110.4395, sppg_id: sppgList[0].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222202", npsn: "99000102", nama: "SDN 02 Tembalang (Simulasi)", jenjang: "SD", alamat: "Jl. Gondang Raya No. 5, Tembalang", kecamatan: "Tembalang", lat: -7.0568, lng: 110.4422, sppg_id: sppgList[0].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222203", npsn: "99000103", nama: "SMPN 01 Tembalang (Simulasi)", jenjang: "SMP", alamat: "Jl. Sirojudin No. 12, Tembalang", kecamatan: "Tembalang", lat: -7.0504, lng: 110.4352, sppg_id: sppgList[0].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222204", npsn: "99000201", nama: "SDN 01 Banyumanik (Simulasi)", jenjang: "SD", alamat: "Jl. Karangrejo No. 8, Banyumanik", kecamatan: "Banyumanik", lat: -7.0671, lng: 110.4165, sppg_id: sppgList[1].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222205", npsn: "99000202", nama: "SMPN 02 Banyumanik (Simulasi)", jenjang: "SMP", alamat: "Jl. Ngesrep Timur No. 19, Banyumanik", kecamatan: "Banyumanik", lat: -7.0630, lng: 110.4210, sppg_id: sppgList[1].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222206", npsn: "99000301", nama: "SDN 01 Pedurungan (Simulasi)", jenjang: "SD", alamat: "Jl. Fatmawati No. 15, Pedurungan", kecamatan: "Pedurungan", lat: -7.0102, lng: 110.4621, sppg_id: sppgList[2].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222207", npsn: "99000302", nama: "SDN 02 Pedurungan (Simulasi)", jenjang: "SD", alamat: "Jl. Wolter Monginsidi No. 7, Pedurungan", kecamatan: "Pedurungan", lat: -7.0061, lng: 110.4680, sppg_id: sppgList[2].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222208", npsn: "99000401", nama: "SDN 01 Candisari (Simulasi)", jenjang: "SD", alamat: "Jl. Sriwijaya No. 30, Candisari", kecamatan: "Candisari", lat: -7.0221, lng: 110.4240, sppg_id: sppgList[3].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222209", npsn: "99000402", nama: "SMPN 05 Candisari (Simulasi)", jenjang: "SMP", alamat: "Jl. Tegalsari No. 14, Candisari", kecamatan: "Candisari", lat: -7.0188, lng: 110.4265, sppg_id: sppgList[3].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222210", npsn: "99000501", nama: "SMAN 01 Semarang Tengah (Simulasi)", jenjang: "SMA", alamat: "Jl. Taman Menteri Supeno No. 1", kecamatan: "Semarang Tengah", lat: -6.9891, lng: 110.4182, sppg_id: sppgList[4].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222211", npsn: "99000502", nama: "SDN 03 Semarang Tengah (Simulasi)", jenjang: "SD", alamat: "Jl. Imam Bonjol No. 40", kecamatan: "Semarang Tengah", lat: -6.9795, lng: 110.4112, sppg_id: sppgList[4].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222212", npsn: "99000601", nama: "SMKN 01 Ngaliyan (Simulasi)", jenjang: "SMK", alamat: "Jl. Wismasari No. 3, Ngaliyan", kecamatan: "Ngaliyan", lat: -7.0015, lng: 110.3512, sppg_id: sppgList[5].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222213", npsn: "99000602", nama: "SDN 02 Ngaliyan (Simulasi)", jenjang: "SD", alamat: "Jl. Bringin Raya No. 11, Ngaliyan", kecamatan: "Ngaliyan", lat: -7.0042, lng: 110.3455, sppg_id: sppgList[5].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222214", npsn: "99000701", nama: "SDN 04 Tembalang (Simulasi)", jenjang: "SD", alamat: "Jl. Ketileng Raya No. 21, Tembalang", kecamatan: "Tembalang", lat: -7.0589, lng: 110.4335, sppg_id: sppgList[6].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222215", npsn: "99000801", nama: "SDN 03 Pedurungan (Simulasi)", jenjang: "SD", alamat: "Jl. Tlogosari Raya No. 9, Pedurungan", kecamatan: "Pedurungan", lat: -6.9988, lng: 110.4561, sppg_id: sppgList[7].id, terverifikasi: true, is_simulasi: true },
    { id: "22222222-2222-4222-8222-222222222216", npsn: "99000802", nama: "SMPN 04 Pedurungan (Simulasi)", jenjang: "SMP", alamat: "Jl. Soekarno Hatta No. 50, Pedurungan", kecamatan: "Pedurungan", lat: -6.9955, lng: 110.4501, sppg_id: sppgList[7].id, terverifikasi: false, is_simulasi: true },
  ];
  const { error: sekErr } = await admin.from("sekolah").upsert(sekolahList);
  if (sekErr) throw sekErr;

  console.log("3. Seeding Akun Demo untuk Semua Peran...");
  const demoUsers: Array<{
    key: string;
    email: string;
    peran: Peran;
    nama_tampil: string;
    phone?: string;
    sekolah_id?: string | null;
    sppg_id?: string | null;
    kelas?: string | null;
    reputasi?: number;
    createdDaysAgo: number;
  }> = [
    { key: "admin1", email: "admin@demo.ompicare.id", peran: "admin", nama_tampil: "Admin Pengawas 1 (Simulasi)", createdDaysAgo: 60 },
    { key: "admin2", email: "admin2@demo.ompicare.id", peran: "admin", nama_tampil: "Admin Pengawas 2 (Simulasi)", createdDaysAgo: 60 },
    { key: "puskesmas", email: "puskesmas@demo.ompicare.id", peran: "puskesmas", nama_tampil: "Sanitarian Puskesmas (Simulasi)", createdDaysAgo: 45 },
    { key: "sekolah1", email: "sdn01@demo.ompicare.id", peran: "sekolah", nama_tampil: "Operator SDN 01 Tembalang", sekolah_id: sekolahList[0].id, createdDaysAgo: 45 },
    { key: "sekolah2", email: "sdn02@demo.ompicare.id", peran: "sekolah", nama_tampil: "Operator SDN 02 Tembalang", sekolah_id: sekolahList[1].id, createdDaysAgo: 45 },
    { key: "guru1", email: "guru01@demo.ompicare.id", peran: "guru", nama_tampil: "Guru Wali Kelas SDN 01", sekolah_id: sekolahList[0].id, createdDaysAgo: 30 },
    { key: "siswa1", email: "siswa01@demo.ompicare.id", peran: "siswa", nama_tampil: null as unknown as string, sekolah_id: sekolahList[0].id, kelas: "5A", createdDaysAgo: 20 },
    { key: "sppg1", email: "sppg01@demo.ompicare.id", peran: "sppg", nama_tampil: "Pengelola SPPG Tembalang 01", sppg_id: sppgList[0].id, createdDaysAgo: 45 },
    { key: "sppg2", email: "sppg02@demo.ompicare.id", peran: "sppg", nama_tampil: "Pengelola SPPG Banyumanik 01", sppg_id: sppgList[1].id, createdDaysAgo: 45 },
    { key: "ortu1", email: "ortu@demo.ompicare.id", peran: "publik", nama_tampil: "Wali Murid Demo 1", phone: "081200000021", reputasi: 1.1, createdDaysAgo: 30 },
    { key: "ortu2", email: "ortu2@demo.ompicare.id", peran: "publik", nama_tampil: "Wali Murid Demo 2", phone: "081200000034", reputasi: 1.0, createdDaysAgo: 25 },
    { key: "ortu3", email: "ortu3@demo.ompicare.id", peran: "publik", nama_tampil: "Wali Murid Demo 3", phone: "081200000055", reputasi: 1.0, createdDaysAgo: 15 },
  ];

  const { data: existingList } = await admin.auth.admin.listUsers({ perPage: 200 });
  const existingByEmail = new Map(
    (existingList?.users ?? []).map((u) => [u.email?.toLowerCase() ?? "", u.id])
  );

  const userIds: Record<string, string> = {};
  for (const u of demoUsers) {
    let uid = existingByEmail.get(u.email.toLowerCase());
    if (!uid) {
      const { data: created, error } = await admin.auth.admin.createUser({
        email: u.email,
        password: demoPassword,
        email_confirm: true,
        user_metadata: { peran: u.peran, nama_tampil: u.nama_tampil },
      });
      if (error) throw error;
      uid = created.user.id;
    } else {
      await admin.auth.admin.updateUserById(uid, {
        password: demoPassword,
        email_confirm: true,
      });
    }
    userIds[u.key] = uid;

    const createdAtIso = new Date(
      Date.now() - u.createdDaysAgo * 24 * 3600_000
    ).toISOString();

    const phoneMask = u.phone ? `${u.phone.slice(0, 2)}••••••${u.phone.slice(-2)}` : null;
    const phoneHash = u.phone ? hashPhoneSeed(u.phone) : null;

    const { error: profErr } = await admin.from("profiles").upsert({
      id: uid,
      peran: u.peran,
      nama_tampil: u.nama_tampil ?? null,
      phone_hash: phoneHash,
      phone_mask: phoneMask,
      sekolah_id: u.sekolah_id ?? null,
      sppg_id: u.sppg_id ?? null,
      kelas: u.kelas ?? null,
      reputasi: u.reputasi ?? 1.0,
      created_at: createdAtIso,
    });
    if (profErr) throw profErr;
  }

  console.log("4. Seeding Kode Undangan Demo...");
  const now = Date.now();
  const undanganList = [
    {
      kode: "GURU-SIM001",
      sekolah_id: sekolahList[0].id,
      peran: "guru",
      kelas: null,
      maks_pakai: 1,
      dipakai: 0,
      berlaku_sampai: new Date(now + 7 * 24 * 3600_000).toISOString(),
      dicabut: false,
      dibuat_oleh: userIds.sekolah1,
    },
    {
      kode: "SISWA-5ASIM",
      sekolah_id: sekolahList[0].id,
      peran: "siswa",
      kelas: "5A",
      maks_pakai: 40,
      dipakai: 3,
      berlaku_sampai: new Date(now + 7 * 24 * 3600_000).toISOString(),
      dicabut: false,
      dibuat_oleh: userIds.sekolah1,
    },
    {
      kode: "GURU-EXP999",
      sekolah_id: sekolahList[0].id,
      peran: "guru",
      kelas: null,
      maks_pakai: 1,
      dipakai: 0,
      berlaku_sampai: new Date(now - 2 * 24 * 3600_000).toISOString(),
      dicabut: false,
      dibuat_oleh: userIds.sekolah1,
    },
    {
      kode: "SISWA-REV888",
      sekolah_id: sekolahList[0].id,
      peran: "siswa",
      kelas: "6B",
      maks_pakai: 40,
      dipakai: 1,
      berlaku_sampai: new Date(now + 5 * 24 * 3600_000).toISOString(),
      dicabut: true,
      dibuat_oleh: userIds.sekolah1,
    },
  ];
  const { error: undErr } = await admin.from("undangan").upsert(undanganList);
  if (undErr) throw undErr;

  console.log("5. Seeding Skenario Kasus Multi-Level & Laporan Simulasi...");
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const kasusSeed = [
    {
      // Kasus 1: WASPADA di SPPG-01 (Tembalang 01) — dikonfirmasi guru, disetujui admin, ada hak jawab & peringatan ke SDN 02 + SMPN 01
      id: "33333333-3333-4333-8333-333333333301",
      sppg_id: sppgList[0].id,
      level: "waspada",
      skor_total: 4.25,
      jumlah_laporan: 2,
      pelapor_independen: 2,
      menunggu_admin: false,
      dibuka_at: hoursAgo(8),
      terakhir_laporan_at: hoursAgo(6),
      ditutup_at: null,
      hasil_akhir: null,
      ringkasan_tindak_lanjut: "Sampel makanan telah diambil sanitarian untuk pemeriksaan laboratorium.",
    },
    {
      // Kasus 2: TERKONFIRMASI di SPPG-02 (Banyumanik 01) — hasil lab simulasi positif
      id: "33333333-3333-4333-8333-333333333302",
      sppg_id: sppgList[1].id,
      level: "terkonfirmasi",
      skor_total: 5.5,
      jumlah_laporan: 3,
      pelapor_independen: 3,
      menunggu_admin: false,
      dibuka_at: hoursAgo(36),
      terakhir_laporan_at: hoursAgo(28),
      ditutup_at: null,
      hasil_akhir: "terbukti",
      ringkasan_tindak_lanjut: "Operasional sementara dihentikan untuk audit sanitasi menyeluruh (Simulasi).",
    },
    {
      // Kasus 3: SINYAL di SPPG-03 (Pedurungan 01) — nama dapur tersembunyi di publik, peringatan sekolah aktif!
      id: "33333333-3333-4333-8333-333333333303",
      sppg_id: sppgList[2].id,
      level: "sinyal",
      skor_total: 3.5,
      jumlah_laporan: 2,
      pelapor_independen: 2,
      menunggu_admin: true,
      dibuka_at: hoursAgo(5),
      terakhir_laporan_at: hoursAgo(3),
      ditutup_at: null,
      hasil_akhir: null,
      ringkasan_tindak_lanjut: null,
    },
    {
      // Kasus 4: MASUK di SPPG-04 (Candisari 01) — 1 laporan, belum tampil publik, tampil di antrean admin
      id: "33333333-3333-4333-8333-333333333304",
      sppg_id: sppgList[3].id,
      level: "masuk",
      skor_total: 0.5,
      jumlah_laporan: 1,
      pelapor_independen: 1,
      menunggu_admin: false,
      dibuka_at: hoursAgo(2),
      terakhir_laporan_at: hoursAgo(2),
      ditutup_at: null,
      hasil_akhir: null,
      ringkasan_tindak_lanjut: null,
    },
    {
      // Kasus 5: SELESAI (tidak terbukti) di SPPG-05 (Semarang Tengah 01) — hasil lab negatif, tidak mengurangi trust score
      id: "33333333-3333-4333-8333-333333333305",
      sppg_id: sppgList[4].id,
      level: "selesai",
      skor_total: 4.0,
      jumlah_laporan: 2,
      pelapor_independen: 2,
      menunggu_admin: false,
      dibuka_at: hoursAgo(120),
      terakhir_laporan_at: hoursAgo(118),
      ditutup_at: hoursAgo(96),
      hasil_akhir: "tidak_terbukti",
      ringkasan_tindak_lanjut: "Uji laboratorium sampel makanan negatif cemaran bakteri; keluhan berasal dari faktor non-pangan MBG (Simulasi).",
    },
  ];
  const { error: kasErr } = await admin.from("kasus").upsert(kasusSeed);
  if (kasErr) throw kasErr;

  // Laporan (hanya INSERT bila kode_lacak belum ada karena laporan tidak boleh di-update/delete!)
  const laporanCandidates = [
    {
      id: "44444444-4444-4444-8444-444444444401",
      kode_lacak: "CD-2612-0142",
      pelapor_id: userIds.ortu1,
      sekolah_id: sekolahList[0].id,
      sppg_id: sppgList[0].id,
      kasus_id: kasusSeed[0].id,
      tingkat: "darurat",
      kategori: ["gejala"],
      gejala: ["mual", "muntah"],
      jumlah_terdampak: 4,
      waktu_makan: hoursAgo(9),
      catatan: "[Data Simulasi] Anak mengeluh mual sekitar 1 jam setelah makan siang menu ayam suwir.",
      ada_bukti_medis: false,
      jarak_km: 1.4,
      device_hash: "seed-dev-ortu1",
      ip_hash: "seed-ip-ortu1",
      skor: 1.25,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(8),
    },
    {
      id: "44444444-4444-4444-8444-444444444402",
      kode_lacak: "CD-2612-0143",
      pelapor_id: userIds.guru1,
      sekolah_id: sekolahList[0].id,
      sppg_id: sppgList[0].id,
      kasus_id: kasusSeed[0].id,
      tingkat: "darurat",
      kategori: ["gejala", "basi"],
      gejala: ["mual", "pusing"],
      jumlah_terdampak: 6,
      waktu_makan: hoursAgo(8),
      catatan: "[Data Simulasi] Enam siswa kelas 5A mengalami keluhan mual ringan dan sayur tercium agak asam.",
      ada_bukti_medis: false,
      jarak_km: 0.1,
      device_hash: "seed-dev-guru1",
      ip_hash: "seed-ip-guru1",
      skor: 3.0,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(6),
    },
    {
      id: "44444444-4444-4444-8444-444444444403",
      kode_lacak: "CD-2612-0144",
      pelapor_id: userIds.ortu2,
      sekolah_id: sekolahList[3].id,
      sppg_id: sppgList[1].id,
      kasus_id: kasusSeed[1].id,
      tingkat: "darurat",
      kategori: ["gejala"],
      gejala: ["mual", "muntah", "diare"],
      jumlah_terdampak: 12,
      waktu_makan: hoursAgo(38),
      catatan: "[Data Simulasi] Beberapa siswa dibawa ke Puskesmas untuk pemeriksaan gejala diare setelah jam makan siang.",
      ada_bukti_medis: true,
      jarak_km: 2.1,
      device_hash: "seed-dev-ortu2",
      ip_hash: "seed-ip-ortu2",
      skor: 1.5,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(36),
    },
    {
      id: "44444444-4444-4444-8444-444444444404",
      kode_lacak: "CD-2612-0145",
      pelapor_id: userIds.ortu3,
      sekolah_id: sekolahList[4].id,
      sppg_id: sppgList[1].id,
      kasus_id: kasusSeed[1].id,
      tingkat: "darurat",
      kategori: ["gejala", "basi"],
      gejala: ["mual", "diare"],
      jumlah_terdampak: 9,
      waktu_makan: hoursAgo(31),
      catatan: "[Data Simulasi] Nasi terasa berlendir saat dibuka di kelas siang tadi.",
      ada_bukti_medis: false,
      jarak_km: 1.8,
      device_hash: "seed-dev-ortu3",
      ip_hash: "seed-ip-ortu3",
      skor: 1.0,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(29),
    },
    {
      id: "44444444-4444-4444-8444-444444444405",
      kode_lacak: "CD-2612-0146",
      pelapor_id: userIds.ortu1,
      sekolah_id: sekolahList[5].id,
      sppg_id: sppgList[2].id,
      kasus_id: kasusSeed[2].id,
      tingkat: "darurat",
      kategori: ["gejala"],
      gejala: ["mual"],
      jumlah_terdampak: 3,
      waktu_makan: hoursAgo(6),
      catatan: "[Data Simulasi] Lauk berbau kurang segar saat jam istirahat pertama.",
      ada_bukti_medis: true,
      jarak_km: 3.2,
      device_hash: "seed-dev-ped1",
      ip_hash: "seed-ip-ped1",
      skor: 1.65,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(5),
    },
    {
      id: "44444444-4444-4444-8444-444444444406",
      kode_lacak: "CD-2612-0147",
      pelapor_id: userIds.ortu2,
      sekolah_id: sekolahList[6].id,
      sppg_id: sppgList[2].id,
      kasus_id: kasusSeed[2].id,
      tingkat: "darurat",
      kategori: ["gejala"],
      gejala: ["pusing", "mual"],
      jumlah_terdampak: 2,
      waktu_makan: hoursAgo(4),
      catatan: "[Data Simulasi] Dua siswa mengeluh pusing dan mual setelah makan siang.",
      ada_bukti_medis: true,
      jarak_km: 2.0,
      device_hash: "seed-dev-ped2",
      ip_hash: "seed-ip-ped2",
      skor: 1.85,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(3),
    },
    {
      id: "44444444-4444-4444-8444-444444444407",
      kode_lacak: "CD-2612-0148",
      pelapor_id: userIds.ortu3,
      sekolah_id: sekolahList[7].id,
      sppg_id: sppgList[3].id,
      kasus_id: kasusSeed[3].id,
      tingkat: "kualitas",
      kategori: ["kotor"],
      gejala: [],
      jumlah_terdampak: 1,
      waktu_makan: hoursAgo(3),
      catatan: "[Data Simulasi] Bagian luar wadah ompreng tampak masih basah dan kurang bersih.",
      ada_bukti_medis: false,
      jarak_km: 1.1,
      device_hash: "seed-dev-can1",
      ip_hash: "seed-ip-can1",
      skor: 0.5,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(2),
    },
    {
      id: "44444444-4444-4444-8444-444444444408",
      kode_lacak: "CD-2612-0149",
      pelapor_id: userIds.siswa1,
      sekolah_id: sekolahList[0].id,
      sppg_id: sppgList[0].id,
      kasus_id: null,
      tingkat: "apresiasi",
      kategori: ["menu_enak", "dapur_bersih"],
      gejala: [],
      jumlah_terdampak: 0,
      waktu_makan: hoursAgo(50),
      catatan: "[Data Simulasi] Menu ikan fillet dan buah pisang minggu lalu segar, hangat, dan ompreng rapi.",
      ada_bukti_medis: false,
      jarak_km: 0.1,
      device_hash: "seed-dev-siswa1",
      ip_hash: "seed-ip-siswa1",
      skor: 0,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(49),
    },
    {
      id: "44444444-4444-4444-8444-444444444409",
      kode_lacak: "CD-2612-0150",
      pelapor_id: userIds.ortu1,
      sekolah_id: sekolahList[9].id,
      sppg_id: sppgList[4].id,
      kasus_id: null,
      tingkat: "apresiasi",
      kategori: ["menu_enak", "dapur_bersih"],
      gejala: [],
      jumlah_terdampak: 0,
      waktu_makan: hoursAgo(20),
      catatan: "[Data Simulasi] Porsi sayur sop dan telur lengkap, anak-anak suka dan wadah bersih.",
      ada_bukti_medis: false,
      jarak_km: 1.5,
      device_hash: "seed-dev-apr2",
      ip_hash: "seed-ip-apr2",
      skor: 0,
      duplikat: false,
      persetujuan_pdp: true,
      created_at: hoursAgo(19),
    },
  ];

  const { data: existingLap } = await admin.from("laporan").select("kode_lacak");
  const existingCodes = new Set((existingLap ?? []).map((x) => x.kode_lacak));
  const newLaporan = laporanCandidates.filter((l) => !existingCodes.has(l.kode_lacak));
  if (newLaporan.length > 0) {
    const { error: lapErr } = await admin.from("laporan").insert(newLaporan);
    if (lapErr) throw lapErr;
  }

  console.log("6. Seeding Konfirmasi, Hasil Lab, Hak Jawab SPPG, Peringatan & Audit Log...");
  await admin.from("konfirmasi").upsert(
    [
      {
        id: "55555555-5555-4555-8555-555555555501",
        kasus_id: kasusSeed[0].id,
        oleh: userIds.guru1,
        peran: "guru",
        catatan: "[Data Simulasi] Dikonfirmasi wali kelas 5A, 6 siswa telah diperiksa di UKS dan kondisi membaik.",
        created_at: hoursAgo(5.5),
      },
      {
        id: "55555555-5555-4555-8555-555555555502",
        kasus_id: kasusSeed[1].id,
        oleh: userIds.puskesmas,
        peran: "puskesmas",
        catatan: "[Data Simulasi] Sanitarian Puskesmas telah memeriksa pasien dan mengambil sampel muntahan serta sisa nasi.",
        created_at: hoursAgo(27),
      },
    ],
    { onConflict: "kasus_id,oleh" }
  );

  await admin.from("hasil_lab").upsert([
    {
      id: "66666666-6666-4666-8666-666666666601",
      kasus_id: kasusSeed[1].id,
      diunggah_oleh: userIds.puskesmas,
      positif: true,
      ringkasan: "[Data Simulasi] Positif cemaran Bacillus cereus melebihi ambang batas aman pada sampel nasi kotak.",
      dokumen_path: null,
      is_simulasi: true,
      created_at: hoursAgo(20),
    },
    {
      id: "66666666-6666-4666-8666-666666666602",
      kasus_id: kasusSeed[4].id,
      diunggah_oleh: userIds.puskesmas,
      positif: false,
      ringkasan: "[Data Simulasi] Negatif E. coli, Salmonella, dan Bacillus cereus pada seluruh sampel retain menu.",
      dokumen_path: null,
      is_simulasi: true,
      created_at: hoursAgo(97),
    },
  ]);

  await admin.from("tanggapan_sppg").upsert([
    {
      id: "77777777-7777-4777-8777-777777777701",
      kasus_id: kasusSeed[0].id,
      oleh: userIds.sppg1,
      isi: "[Data Simulasi] Kami telah menahan batch distribusi siang, menyerahkan sampel retain ke Puskesmas Tembalang, dan melakukan pengecekan ulang suhu penyimpanan.",
      lampiran: [],
      disembunyikan: false,
      created_at: hoursAgo(4),
    },
  ]);

  await admin.from("peringatan").upsert(
    [
      {
        id: "88888888-8888-4888-8888-888888888801",
        kasus_id: kasusSeed[0].id,
        sekolah_id: sekolahList[1].id, // SDN 02 Tembalang
        dikirim_at: hoursAgo(6),
        diperiksa_at: null,
        diperiksa_oleh: null,
      },
      {
        id: "88888888-8888-4888-8888-888888888802",
        kasus_id: kasusSeed[0].id,
        sekolah_id: sekolahList[2].id, // SMPN 01 Tembalang
        dikirim_at: hoursAgo(6),
        diperiksa_at: hoursAgo(5.8),
        diperiksa_oleh: userIds.sekolah1,
      },
      {
        id: "88888888-8888-4888-8888-888888888803",
        kasus_id: kasusSeed[2].id,
        sekolah_id: sekolahList[6].id, // SDN 02 Pedurungan
        dikirim_at: hoursAgo(3),
        diperiksa_at: null,
        diperiksa_oleh: null,
      },
    ],
    { onConflict: "kasus_id,sekolah_id" }
  );

  // status_log bersifat append-only, jadi cek dulu apakah log untuk kasusSeed[0] sudah ada
  const { count: logCount } = await admin
    .from("status_log")
    .select("id", { count: "exact", head: true })
    .eq("kasus_id", kasusSeed[0].id);

  if (!logCount || logCount === 0) {
    const { error: logErr } = await admin.from("status_log").insert([
      {
        kasus_id: kasusSeed[0].id,
        laporan_id: "44444444-4444-4444-8444-444444444401",
        aktor_id: null,
        aktor_peran: null,
        aksi: "laporan_diterima",
        dari: null,
        ke: "masuk",
        alasan: "Laporan awal diterima sistem (Data Simulasi).",
        created_at: hoursAgo(8),
      },
      {
        kasus_id: kasusSeed[0].id,
        laporan_id: "44444444-4444-4444-8444-444444444402",
        aktor_id: null,
        aktor_peran: null,
        aksi: "naik_level",
        dari: "masuk",
        ke: "sinyal",
        alasan: "Skor 24 jam mencapai 4.25 dari 2 pelapor independen. Peringatan dikirim ke sekolah terkait.",
        created_at: hoursAgo(6),
      },
      {
        kasus_id: kasusSeed[0].id,
        laporan_id: null,
        aktor_id: userIds.guru1,
        aktor_peran: "guru",
        aksi: "konfirmasi",
        dari: "sinyal",
        ke: "sinyal",
        alasan: "Dikonfirmasi oleh guru terverifikasi.",
        created_at: hoursAgo(5.5),
      },
      {
        kasus_id: kasusSeed[0].id,
        laporan_id: null,
        aktor_id: userIds.admin1,
        aktor_peran: "admin",
        aksi: "naik_level",
        dari: "sinyal",
        ke: "waspada",
        alasan: "Konfirmasi sekolah diverifikasi admin; kasus berstatus Waspada dan sedang diselidiki.",
        created_at: hoursAgo(5),
      },
      {
        kasus_id: kasusSeed[0].id,
        laporan_id: null,
        aktor_id: userIds.sppg1,
        aktor_peran: "sppg",
        aksi: "hak_jawab",
        dari: "waspada",
        ke: "waspada",
        alasan: "Dapur SPPG mengirimkan tanggapan hak jawab.",
        created_at: hoursAgo(4),
      },
      // Log untuk kasus 2 (Terkonfirmasi)
      {
        kasus_id: kasusSeed[1].id,
        laporan_id: "44444444-4444-4444-8444-444444444403",
        aktor_id: null,
        aktor_peran: null,
        aksi: "naik_level",
        dari: "masuk",
        ke: "sinyal",
        alasan: "Ambang skor klaster terpenuhi.",
        created_at: hoursAgo(29),
      },
      {
        kasus_id: kasusSeed[1].id,
        laporan_id: null,
        aktor_id: userIds.admin1,
        aktor_peran: "admin",
        aksi: "naik_level",
        dari: "sinyal",
        ke: "waspada",
        alasan: "Konfirmasi Puskesmas diverifikasi admin.",
        created_at: hoursAgo(26),
      },
      {
        kasus_id: kasusSeed[1].id,
        laporan_id: null,
        aktor_id: userIds.puskesmas,
        aktor_peran: "puskesmas",
        aksi: "hasil_lab",
        dari: "waspada",
        ke: "terkonfirmasi",
        alasan: "Hasil laboratorium simulasi positif Bacillus cereus.",
        created_at: hoursAgo(20),
      },
      // Log untuk kasus 3 (Sinyal)
      {
        kasus_id: kasusSeed[2].id,
        laporan_id: "44444444-4444-4444-8444-444444444406",
        aktor_id: null,
        aktor_peran: null,
        aksi: "naik_level",
        dari: "masuk",
        ke: "sinyal",
        alasan: "Skor 24 jam mencapai 3.50 dari 2 pelapor independen.",
        created_at: hoursAgo(3),
      },
    ]);
    if (logErr) throw logErr;
  }

  console.log("\n✓ Seed selesai! Akun demo yang tersedia:");
  for (const u of demoUsers) {
    console.log(`  - [${u.peran.padEnd(9)}] ${u.email}`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
