import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { kirimLaporanSchema } from "@/lib/validations/laporan";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import { hashDevice, hashIpFromRequest } from "@/lib/server/hash";
import {
  checkRateLimit,
  verifyTurnstileToken,
} from "@/lib/server/rate-limit";
import {
  buatKandidatKodeLacak,
  cekDuplikatServer,
  evaluasiNaikKeSinyal,
  hitungJarakKm,
  hitungSkorLaporanServer,
  sanitizeCatatanPII,
} from "@/lib/server/domain-rules";
import {
  kirimPeringatanAntarSekolah,
  rekalkulasiTrustScoreSppg,
} from "@/lib/server/kasus-service";

/**
 * POST /api/laporan
 * Satu-satunya jalur resmi pengiriman laporan (AGENTS.md Rule #5).
 * Menghitung skor, deteksi duplikat, pengelompokan klaster 72 jam,
 * evaluasi kenaikan level ke Sinyal, dan pengiriman peringatan antar-sekolah di server.
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRoles(
      ["publik", "siswa", "guru", "sekolah", "puskesmas", "admin"],
      req
    );
    if (!authCheck.ok) {
      return authCheck.response;
    }
    const { actor } = authCheck;

    const ipHash = hashIpFromRequest(req);
    const rlIp = await checkRateLimit(`laporan:ip:${ipHash}`, 10, 3600_000);
    if (!rlIp.allowed) {
      return apiError(
        "RATE_LIMITED_IP",
        `Terlalu banyak pengiriman laporan dari jaringan ini (maksimal 10 per jam). Coba lagi dalam ${rlIp.retryAfterSeconds} detik.`,
        429
      );
    }

    const rawBody = await req.json();
    const parsed = kirimLaporanSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiValidationError(parsed.error);
    }
    const input = parsed.data;

    const turnstileOk = await verifyTurnstileToken(input.turnstile_token);
    if (!turnstileOk) {
      return apiError(
        "BOT_CHECK_FAILED",
        "Verifikasi anti-bot gagal. Silakan muat ulang halaman dan coba lagi.",
        400
      );
    }

    const admin = createAdminClient();
    const now = new Date();
    const batas24JamIso = new Date(now.getTime() - 24 * 3600_000).toISOString();

    // Verifikasi kepemilikan, kecocokan ekstensi, keunikan, dan keberadaan file bukti di storage (A4)
    if (input.bukti.length > 0) {
      const uniquePaths = new Set<string>();
      for (const b of input.bukti) {
        if (uniquePaths.has(b.path_private)) {
          return apiError(
            "DUPLICATE_BUKTI_PATH",
            "Terdapat file bukti duplikat dalam satu laporan.",
            400
          );
        }
        uniquePaths.add(b.path_private);

        if (!b.path_private.startsWith(`${actor.userId}/`)) {
          return apiError(
            "FORBIDDEN_BUKTI_PATH",
            "Path file bukti tidak sesuai dengan akun pengunggah.",
            403
          );
        }

        const ext = b.path_private.split(".").pop()?.toLowerCase() ?? "";
        if (b.jenis === "foto" && !["jpg", "jpeg", "png", "webp"].includes(ext)) {
          return apiError(
            "INVALID_BUKTI_TYPE",
            "Bukti foto makanan harus berupa file gambar (JPG, PNG, atau WebP).",
            400
          );
        }
        if (
          b.jenis === "medis" &&
          !["jpg", "jpeg", "png", "webp", "pdf"].includes(ext)
        ) {
          return apiError(
            "INVALID_BUKTI_TYPE",
            "Bukti medis harus berupa gambar atau PDF.",
            400
          );
        }

        const lastSlash = b.path_private.lastIndexOf("/");
        const dirname = b.path_private.slice(0, lastSlash);
        const filename = b.path_private.slice(lastSlash + 1);
        const { data: listed, error: listErr } = await admin.storage
          .from("bukti-private")
          .list(dirname, { search: filename });

        const fileExists = (listed ?? []).some((item) => item.name === filename);
        if (listErr || !fileExists) {
          return apiError(
            "BUKTI_NOT_FOUND",
            "File bukti tidak ditemukan di penyimpanan. Silakan unggah ulang file sebelum mengirim laporan.",
            400
          );
        }
      }

      // Pastikan file bukti belum pernah dipakai di laporan lain sebelum insert laporan
      const { data: existingBukti } = await admin
        .from("laporan_bukti")
        .select("id")
        .in("path_private", Array.from(uniquePaths))
        .limit(1);

      if ((existingBukti ?? []).length > 0) {
        return apiError(
          "BUKTI_ALREADY_USED",
          "File bukti tersebut sudah digunakan pada laporan lain.",
          409
        );
      }
    }

    // Rate limit per akun: maksimal 3 laporan per hari (TRUST_AND_SAFETY.md §12)
    const { count: laporanHariIniCount } = await admin
      .from("laporan")
      .select("id", { count: "exact", head: true })
      .eq("pelapor_id", actor.userId)
      .gte("created_at", batas24JamIso);

    if ((laporanHariIniCount ?? 0) >= 3) {
      return apiError(
        "RATE_LIMITED_ACCOUNT",
        "Batas pengiriman laporan tercapai (maksimal 3 laporan per akun per 24 jam).",
        429
      );
    }

    // Ambil sekolah & SPPG terkait
    const { data: sekolah, error: sekErr } = await admin
      .from("sekolah")
      .select("id, nama, lat, lng, sppg_id")
      .eq("id", input.sekolah_id)
      .maybeSingle();

    if (sekErr || !sekolah || !sekolah.sppg_id) {
      return apiError(
        "SEKOLAH_NOT_FOUND",
        "Sekolah tidak ditemukan atau belum terhubung dengan dapur SPPG.",
        404
      );
    }

    const sppgId = sekolah.sppg_id as string;
    const deviceHash = hashDevice(input.device_hash, req);
    const catatanBersih = sanitizeCatatanPII(input.catatan);

    // Hitung jarak pelapor dari sekolah jika lokasi diberikan
    const jarakKm =
      typeof input.lat_pelapor === "number" &&
      typeof input.lng_pelapor === "number"
        ? hitungJarakKm(
            input.lat_pelapor,
            input.lng_pelapor,
            sekolah.lat,
            sekolah.lng
          )
        : null;

    // Cek riwayat laporan 24 jam terakhir pada SPPG yang sama untuk deteksi duplikat
    const { data: riwayatSppg } = await admin
      .from("laporan")
      .select("pelapor_id, sppg_id, device_hash, ip_hash, created_at")
      .eq("sppg_id", sppgId)
      .gte("created_at", batas24JamIso);

    const duplikat = cekDuplikatServer(
      {
        pelapor_id: actor.userId,
        sppg_id: sppgId,
        device_hash: deviceHash,
        ip_hash: ipHash,
        waktu: now,
      },
      riwayatSppg ?? []
    );

    const adaBuktiMedis = input.bukti.some((b) => b.jenis === "medis");
    const umurAkunHari = Math.max(
      0,
      (now.getTime() - new Date(actor.profile.created_at).getTime()) /
        (24 * 3600_000)
    );

    // Catatan: Saat baru dikirim, foto masih berstatus moderasi 'pending' sehingga belum mendapat bonus +0.25
    const skorLaporan = hitungSkorLaporanServer({
      peran: actor.profile.peran,
      tingkat: input.tingkat,
      kategori: input.kategori,
      reputasi: actor.profile.reputasi,
      fotoLolosModerasi: false,
      adaBuktiMedis,
      umurAkunHari,
      jarakKm,
      duplikat,
    });

    // Tentukan pengelompokan ke kasus aktif (jendela 72 jam) untuk laporan non-apresiasi
    let kasusId: string | null = null;
    let kasusBaruDibuat = false;
    const hanyaPorsiKurang =
      input.tingkat === "kualitas" &&
      input.kategori.every((k) => k === "porsi_kurang");

    if (input.tingkat !== "apresiasi" && !hanyaPorsiKurang) {
      const batas72JamIso = new Date(
        now.getTime() - 72 * 3600_000
      ).toISOString();

      const { data: kasusAktif } = await admin
        .from("kasus")
        .select("id, level, dibuka_at")
        .eq("sppg_id", sppgId)
        .not("level", "in", '("selesai","ditolak")')
        .is("ditutup_at", null)
        .gte("dibuka_at", batas72JamIso)
        .order("dibuka_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (kasusAktif) {
        kasusId = kasusAktif.id as string;
      } else {
        const { data: createdKasus, error: createKasusErr } = await admin
          .from("kasus")
          .insert({
            sppg_id: sppgId,
            level: "masuk",
            skor_total: skorLaporan,
            jumlah_laporan: 1,
            pelapor_independen: !duplikat && skorLaporan > 0 ? 1 : 0,
            dibuka_at: now.toISOString(),
            terakhir_laporan_at: now.toISOString(),
          })
          .select("id")
          .single();

        if (createKasusErr || !createdKasus) {
          return apiError(
            "KASUS_CREATE_FAILED",
            "Gagal membuat kelompok kasus pemantauan.",
            500
          );
        }
        kasusId = createdKasus.id as string;
        kasusBaruDibuat = true;
      }
    }

    // Generate kode lacak unik dengan penanganan benturan (maks 8 percobaan)
    let kodeLacak = "";
    let laporanInserted: { id: string; kode_lacak: string } | null = null;

    for (let attempt = 0; attempt < 8; attempt++) {
      kodeLacak = buatKandidatKodeLacak(now);
      const { data: inserted, error: insertErr } = await admin
        .from("laporan")
        .insert({
          kode_lacak: kodeLacak,
          pelapor_id: actor.userId,
          sekolah_id: input.sekolah_id,
          sppg_id: sppgId,
          kasus_id: kasusId,
          tingkat: input.tingkat,
          kategori: input.kategori,
          gejala: input.gejala,
          jumlah_terdampak: input.jumlah_terdampak ?? null,
          waktu_makan: input.waktu_makan,
          catatan: catatanBersih,
          ada_bukti_medis: adaBuktiMedis,
          jarak_km: jarakKm,
          device_hash: deviceHash,
          ip_hash: ipHash,
          skor: skorLaporan,
          duplikat,
          persetujuan_pdp: true,
        })
        .select("id, kode_lacak")
        .maybeSingle();

      if (!insertErr && inserted) {
        laporanInserted = inserted;
        break;
      }

      // 23505 = unique_violation pada kode_lacak -> ulangi dengan kode baru
      if (insertErr && insertErr.code !== "23505") {
        return apiError(
          "LAPORAN_INSERT_FAILED",
          insertErr.message || "Gagal menyimpan laporan.",
          500
        );
      }
    }

    if (!laporanInserted) {
      return apiError(
        "TRACKING_CODE_COLLISION",
        "Gagal menghasilkan kode lacak unik. Silakan coba sesaat lagi.",
        500
      );
    }

    // Simpan lampiran bukti bila ada (status moderasi selalu mulai dari 'pending')
    if (input.bukti.length > 0) {
      const buktiRows = input.bukti.map((b) => ({
        laporan_id: laporanInserted!.id,
        jenis: b.jenis,
        path_private: b.path_private,
        moderasi: "pending" as const,
      }));
      const { error: buktiErr } = await admin
        .from("laporan_bukti")
        .insert(buktiRows);
      if (buktiErr) {
        if (buktiErr.code === "23505") {
          return apiError(
            "BUKTI_ALREADY_USED",
            "File bukti tersebut sudah digunakan pada laporan lain.",
            409
          );
        }
        return apiError(
          "BUKTI_INSERT_FAILED",
          "Gagal menyimpan lampiran bukti laporan.",
          500
        );
      }
    }

    // Catat penerimaan laporan di status_log
    await admin.from("status_log").insert({
      kasus_id: kasusId,
      laporan_id: laporanInserted.id,
      aktor_id: null,
      aktor_peran: null,
      aksi: "laporan_diterima",
      dari: null,
      ke: kasusId ? "masuk" : "apresiasi",
      alasan:
        input.tingkat === "apresiasi"
          ? "Apresiasi pengguna diterima sistem."
          : duplikat
          ? "Laporan diterima sistem (terdeteksi duplikat dalam jendela waktu)."
          : "Laporan diterima sistem dan masuk antrean pemantauan.",
    });

    let levelKasusTerkini: string | null = kasusId ? "masuk" : null;
    let peringatanDikirim = 0;

    // Evaluasi skor 24 jam & kenaikan otomatis ke level 'sinyal'
    if (kasusId) {
      const { data: kasusRow } = await admin
        .from("kasus")
        .select("id, level")
        .eq("id", kasusId)
        .single();

      const { data: semuaLaporanKasus } = await admin
        .from("laporan")
        .select("pelapor_id, skor, duplikat, created_at")
        .eq("kasus_id", kasusId);

      const listLap = semuaLaporanKasus ?? [];
      const evalSinyal = evaluasiNaikKeSinyal(listLap, now);

      let targetLevel = (kasusRow?.level as string) ?? "masuk";
      if (targetLevel === "masuk" && evalSinyal.memenuhiSinyal) {
        targetLevel = "sinyal";
      }
      levelKasusTerkini = targetLevel;

      if (!kasusBaruDibuat || targetLevel !== "masuk") {
        await admin
          .from("kasus")
          .update({
            level: targetLevel,
            skor_total: evalSinyal.skor24Jam,
            jumlah_laporan: listLap.length,
            pelapor_independen: evalSinyal.pelaporIndependen,
            terakhir_laporan_at: now.toISOString(),
          })
          .eq("id", kasusId);
      }

      if (kasusRow?.level === "masuk" && targetLevel === "sinyal") {
        peringatanDikirim = await kirimPeringatanAntarSekolah(
          kasusId,
          sppgId,
          input.sekolah_id
        );

        await admin.from("status_log").insert({
          kasus_id: kasusId,
          laporan_id: laporanInserted.id,
          aktor_id: null,
          aktor_peran: null,
          aksi: "naik_level",
          dari: "masuk",
          ke: "sinyal",
          alasan: `Skor 24 jam mencapai ${evalSinyal.skor24Jam} dari ${evalSinyal.pelaporIndependen} pelapor independen. Peringatan pemeriksaan dikirim ke sekolah terkait.`,
        });
      }
    }

    if (input.tingkat === "apresiasi") {
      await rekalkulasiTrustScoreSppg(sppgId);
    }

    return apiOk(
      {
        kode_lacak: laporanInserted.kode_lacak,
        tingkat: input.tingkat,
        kasus_id: kasusId,
        level_kasus: levelKasusTerkini,
        peringatan_dikirim: peringatanDikirim,
        pesan:
          "Laporanmu berhasil disimpan. Simpan kode lacak ini untuk memantau perkembangannya.",
      },
      201
    );
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Terjadi kesalahan saat memproses laporan.",
      500
    );
  }
}
