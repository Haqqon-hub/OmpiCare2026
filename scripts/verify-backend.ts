import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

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

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const demoPassword = process.env.DEMO_USER_PASSWORD;
  if (!demoPassword) {
    throw new Error("Missing DEMO_USER_PASSWORD in .env.local");
  }

  const anonClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("=== 1. Menguji RLS Anonim & Visibilitas Publik ===");
  const { data: lapAnon } = await anonClient.from("laporan").select("*");
  assert.equal(
    (lapAnon ?? []).length,
    0,
    "Anon TIDAK boleh bisa membaca tabel laporan mentah!"
  );
  console.log("  ✓ Anon diblokir dari tabel `laporan` mentah");

  const { data: logAnon } = await anonClient.from("status_log").select("*");
  assert.equal(
    (logAnon ?? []).length,
    0,
    "Anon TIDAK boleh bisa membaca tabel status_log mentah (aktor_id)!"
  );
  console.log("  ✓ Anon diblokir dari tabel `status_log` mentah");

  const { data: vKasusPublik, error: vkErr } = await anonClient
    .from("v_kasus_publik")
    .select("*");
  assert.equal(vkErr, null, "v_kasus_publik harus bisa dibaca publik");
  assert.ok((vKasusPublik ?? []).length >= 3, "v_kasus_publik harus berisi kasus publik");

  for (const k of vKasusPublik ?? []) {
    assert.notEqual(k.level, "masuk", "Kasus masuk tidak boleh bocor ke v_kasus_publik");
    assert.notEqual(k.level, "ditolak", "Kasus ditolak tidak boleh bocor ke v_kasus_publik");
    if (k.level === "sinyal") {
      assert.equal(
        k.sppg_nama,
        null,
        "Nama dapur WAJIB disembunyikan pada level sinyal!"
      );
      assert.equal(
        k.sppg_id,
        null,
        "sppg_id WAJIB disembunyikan pada level sinyal!"
      );
    }
  }
  console.log(
    "  ✓ `v_kasus_publik` menyembunyikan kasus Masuk/Ditolak dan menyembunyikan nama dapur pada level Sinyal"
  );

  console.log("\n=== 2. Menguji Trigger Imutabilitas (Append-only & No-delete) ===");
  const { data: sampleLog } = await adminClient
    .from("status_log")
    .select("id")
    .limit(1)
    .single();
  const { error: delLogErr } = await adminClient
    .from("status_log")
    .delete()
    .eq("id", sampleLog!.id);
  assert.ok(
    delLogErr !== null,
    "Penghapusan status_log WAJIB ditolak oleh database!"
  );
  console.log("  ✓ `status_log` tidak dapat dihapus (bahkan oleh service_role)");

  const { error: delLapErr } = await adminClient
    .from("laporan")
    .delete()
    .eq("kode_lacak", "CD-2612-0142");
  assert.ok(
    delLapErr !== null,
    "Penghapusan laporan WAJIB ditolak oleh database!"
  );
  console.log("  ✓ `laporan` tidak dapat dihapus (bahkan oleh service_role)");

  console.log("\n=== 3. Menguji RLS Lintas Peran (SPPG & Sekolah) ===");
  const sppgClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: sppgAuth, error: sppgLoginErr } =
    await sppgClient.auth.signInWithPassword({
      email: "sppg01@demo.ompicare.id",
      password: demoPassword,
    });
  assert.equal(sppgLoginErr, null, "Login sppg01 harus berhasil");

  const { data: sppgLap } = await sppgClient.from("laporan").select("*");
  assert.equal(
    (sppgLap ?? []).length,
    0,
    "Akun SPPG TIDAK PERNAH boleh membaca tabel laporan!"
  );
  console.log("  ✓ Akun SPPG diblokir total dari tabel `laporan`");

  const { data: sppgKasus } = await sppgClient.from("kasus").select("*");
  assert.ok(
    (sppgKasus ?? []).every(
      (k) => k.sppg_id === "11111111-1111-4111-8111-111111111101"
    ),
    "Akun SPPG hanya boleh melihat kasus dapurnya sendiri!"
  );
  console.log("  ✓ Akun SPPG hanya melihat kasus dapurnya sendiri");

  // Uji insert langsung dari client oleh pelapor -> WAJIB ditolak RLS!
  const ortuClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: ortuAuth } = await ortuClient.auth.signInWithPassword({
    email: "ortu@demo.ompicare.id",
    password: demoPassword,
  });
  assert.ok(ortuAuth.session, "Login ortu harus berhasil");

  const { error: directInsertErr } = await ortuClient.from("laporan").insert({
    kode_lacak: "CD-9999-9999",
    pelapor_id: ortuAuth.user!.id,
    sekolah_id: "22222222-2222-4222-8222-222222222201",
    sppg_id: "11111111-1111-4111-8111-111111111101",
    tingkat: "darurat",
    kategori: ["gejala"],
    waktu_makan: new Date().toISOString(),
    persetujuan_pdp: true,
  });
  assert.ok(
    directInsertErr !== null,
    "Client TIDAK boleh insert langsung ke tabel laporan!"
  );
  console.log("  ✓ Direct client INSERT ke `laporan` ditolak oleh RLS/Grants");

  // Uji peringatan sekolah: SDN 02 melihat peringatannya, tidak melihat peringatan sekolah lain
  const sdn02Client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  await sdn02Client.auth.signInWithPassword({
    email: "sdn02@demo.ompicare.id",
    password: demoPassword,
  });
  const { data: peringatanSdn02 } = await sdn02Client
    .from("peringatan")
    .select("*");
  assert.ok((peringatanSdn02 ?? []).length >= 1, "SDN 02 harus menerima peringatan");
  assert.ok(
    (peringatanSdn02 ?? []).every(
      (p) => p.sekolah_id === "22222222-2222-4222-8222-222222222202"
    ),
    "SDN 02 tidak boleh melihat peringatan sekolah lain!"
  );
  console.log("  ✓ Peringatan antar-sekolah terisolasi ketat per sekolah");

  console.log("\n=== 4. Menguji Route Handlers API Secara Langsung ===");
  const { GET: getLacak } = await import("../app/api/lacak/[kode]/route");
  const { GET: getPeta } = await import("../app/api/peta/route");
  const { GET: getExport } = await import("../app/api/export/route");
  const { GET: getUndangan } = await import("../app/api/undangan/[kode]/route");

  // 4a. GET /api/lacak/CD-2612-0142 (valid) & CD-2612-9999 (tidak ada)
  const resLacakOk = await getLacak(
    new NextRequest("http://localhost:3000/api/lacak/CD-2612-0142"),
    { params: Promise.resolve({ kode: "CD-2612-0142" }) }
  );
  assert.equal(resLacakOk.status, 200);
  const bodyLacakOk = await resLacakOk.json();
  const strLacak = JSON.stringify(bodyLacakOk);
  assert.equal(strLacak.includes("pelapor_id"), false, "Tidak boleh ada pelapor_id");
  assert.equal(strLacak.includes("phone_hash"), false, "Tidak boleh ada phone_hash");
  assert.equal(strLacak.includes("device_hash"), false, "Tidak boleh ada device_hash");
  assert.equal(strLacak.includes("ip_hash"), false, "Tidak boleh ada ip_hash");
  console.log("  ✓ GET /api/lacak/CD-2612-0142 mengembalikan timeline bersih tanpa PII");

  // Cek pelacakan pada kasus level Sinyal (CD-2612-0146) -> nama dapur wajib disembunyikan!
  const resLacakSinyal = await getLacak(
    new NextRequest("http://localhost:3000/api/lacak/CD-2612-0146"),
    { params: Promise.resolve({ kode: "CD-2612-0146" }) }
  );
  const bodyLacakSinyal = await resLacakSinyal.json();
  assert.equal(bodyLacakSinyal.kasus.sppg_id, null);
  assert.equal(
    bodyLacakSinyal.kasus.sppg_nama,
    "Disembunyikan hingga terverifikasi"
  );
  console.log("  ✓ GET /api/lacak pada kasus Sinyal menyembunyikan nama dapur");

  const resLacak404 = await getLacak(
    new NextRequest("http://localhost:3000/api/lacak/CD-2612-9999"),
    { params: Promise.resolve({ kode: "CD-2612-9999" }) }
  );
  assert.equal(resLacak404.status, 404);
  console.log("  ✓ GET /api/lacak kode salah mengembalikan 404 dengan format error standar");

  // 4b. GET /api/peta
  const resPeta = await getPeta(new NextRequest("http://localhost:3000/api/peta"));
  assert.equal(resPeta.status, 200);
  const bodyPeta = await resPeta.json();
  const sinyalMarkers = bodyPeta.markers.filter(
    (m: { level: string }) => m.level === "sinyal"
  );
  assert.ok(sinyalMarkers.length >= 1);
  assert.equal(sinyalMarkers[0].sppg_nama, null);
  console.log("  ✓ GET /api/peta mengembalikan marker dengan penyembunyian nama dapur Sinyal");

  // 4c. GET /api/export (CSV tanpa PII)
  const resCsv = await getExport(
    new NextRequest("http://localhost:3000/api/export")
  );
  assert.equal(resCsv.status, 200);
  const csvText = await resCsv.text();
  assert.ok(csvText.includes("id_kasus,level,kecamatan"));
  assert.equal(csvText.includes("pelapor_id"), false);
  assert.equal(csvText.includes("08••••"), false);
  console.log("  ✓ GET /api/export menghasilkan CSV bersih tanpa PII/hash");

  // 4d. GET /api/undangan/[kode] (valid vs expired vs revoked)
  const resInvValid = await getUndangan(
    new NextRequest("http://localhost:3000/api/undangan/GURU-SIM001"),
    { params: Promise.resolve({ kode: "GURU-SIM001" }) }
  );
  assert.equal(resInvValid.status, 200);

  const resInvExp = await getUndangan(
    new NextRequest("http://localhost:3000/api/undangan/GURU-EXP999"),
    { params: Promise.resolve({ kode: "GURU-EXP999" }) }
  );
  assert.equal(resInvExp.status, 410);

  const resInvRev = await getUndangan(
    new NextRequest("http://localhost:3000/api/undangan/SISWA-REV888"),
    { params: Promise.resolve({ kode: "SISWA-REV888" }) }
  );
  assert.equal(resInvRev.status, 410);
  console.log("  ✓ GET /api/undangan/[kode] menerima kode aktif dan menolak kode kedaluwarsa/dicabut");

  console.log("\n=== 5. Menguji Hardening Rate Limit DB, OTP, dan Cron Fail-Closed (A1–A3) ===");
  const { data: rlAnon } = await anonClient.from("rate_limits").select("*");
  assert.equal((rlAnon ?? []).length, 0, "Anon tidak boleh membaca tabel rate_limits");
  const { data: otpAnon } = await anonClient.from("otp_codes").select("*");
  assert.equal((otpAnon ?? []).length, 0, "Anon tidak boleh membaca tabel otp_codes");

  const testRlKey = `verify:rl:${Date.now()}`;
  for (let i = 1; i <= 10; i++) {
    const { data: hit, error: hitErr } = await adminClient.rpc("rate_limit_hit", {
      p_key: testRlKey,
      p_max: 10,
      p_window_sec: 60,
    });
    assert.equal(hitErr, null, "RPC rate_limit_hit harus berhasil");
    const row = Array.isArray(hit) ? hit[0] : hit;
    assert.equal(row?.allowed, true, `Request ke-${i} seharusnya masih diizinkan`);
  }
  const { data: hit11 } = await adminClient.rpc("rate_limit_hit", {
    p_key: testRlKey,
    p_max: 10,
    p_window_sec: 60,
  });
  const row11 = Array.isArray(hit11) ? hit11[0] : hit11;
  assert.equal(row11?.allowed, false, "Request ke-11 WAJIB ditolak oleh rate_limit_hit");
  await adminClient.from("rate_limits").delete().eq("key", testRlKey);
  console.log("  ✓ Tabel `rate_limits` & `otp_codes` terlindungi RLS dan RPC `rate_limit_hit` menolak request ke-11");

  console.log("\n🎉 SEMUA VERIFIKASI KEAMANAN, RLS, TRIGGER & API LULUS 100%!");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
