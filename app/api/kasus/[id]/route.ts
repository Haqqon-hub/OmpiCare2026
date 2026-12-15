import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/kasus/[id]
 * Detail kasus dengan perlindungan berlapis terhadap identitas pelapor & nama dapur:
 * - Publik: tidak bisa membuka kasus 'masuk'/'ditolak'; nama dapur disembunyikan pada level 'sinyal';
 *   hanya menampilkan foto yang sudah lolos moderasi ('bukti-public').
 * - SPPG: hanya bisa melihat agregat kasus dapurnya sendiri (TANPA daftar laporan per individu,
 *   TANPA sekolah spesifik pelapor, TANPA waktu pasti per laporan — sesuai TRUST_AND_SAFETY.md §6).
 * - Admin & Puskesmas: melihat detail laporan dengan nomor ter-masking (phone_mask),
 *   signed URL sementara untuk bukti di 'bukti-private', konfirmasi, persetujuan ganda, & audit log.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const actor = await getAuthenticatedActor(req);
    const peran = actor?.profile.peran ?? "publik";
    const admin = createAdminClient();

    const { data: kasus, error } = await admin
      .from("kasus")
      .select(
        "*, sppg:sppg_id (id, kode, nama, alamat, kecamatan, lat, lng, slhs_status, skor_kepercayaan, is_simulasi)"
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !kasus) {
      return apiError("KASUS_NOT_FOUND", "Kasus tidak ditemukan.", 404);
    }

    const sppgObj = kasus.sppg as unknown as {
      id: string;
      kode: string;
      nama: string;
      alamat: string;
      kecamatan: string;
      lat: number;
      lng: number;
      slhs_status: string;
      skor_kepercayaan: number;
      is_simulasi: boolean;
    };

    const isRegulator = peran === "admin" || peran === "puskesmas";
    const isSppgOwner =
      peran === "sppg" && actor?.profile.sppg_id === kasus.sppg_id;

    let isRelatedSchool = false;
    if (peran === "guru" || peran === "sekolah") {
      if (actor?.profile.sppg_id === kasus.sppg_id) {
        isRelatedSchool = true;
      } else if (actor?.profile.sekolah_id) {
        const { data: sek } = await admin
          .from("sekolah")
          .select("sppg_id")
          .eq("id", actor.profile.sekolah_id)
          .maybeSingle();
        isRelatedSchool = sek?.sppg_id === kasus.sppg_id;
      }
    }

    // Kasus 'masuk' atau 'ditolak' tidak boleh dibuka publik atau SPPG lain
    if (
      (kasus.level === "masuk" || kasus.level === "ditolak") &&
      !isRegulator &&
      !isRelatedSchool
    ) {
      return apiError(
        "KASUS_NOT_PUBLIC",
        "Kasus ini belum dipublikasikan atau tidak tersedia untuk peranmu.",
        404
      );
    }

    if (peran === "sppg" && !isSppgOwner) {
      return apiError(
        "FORBIDDEN",
        "Akun SPPG hanya dapat mengakses kasus dapurnya sendiri.",
        403
      );
    }

    const bolehTampilNamaDapur =
      isRegulator ||
      isSppgOwner ||
      ["waspada", "terkonfirmasi", "selesai"].includes(kasus.level);

    const [{ data: tanggapanRows }, { data: labRows }, { data: timelinePublik }] =
      await Promise.all([
        admin
          .from("tanggapan_sppg")
          .select("id, isi, lampiran, disembunyikan, alasan_sembunyi, created_at")
          .eq("kasus_id", id)
          .order("created_at", { ascending: false }),
        admin
          .from("hasil_lab")
          .select("id, positif, ringkasan, dokumen_path, is_simulasi, created_at")
          .eq("kasus_id", id)
          .order("created_at", { ascending: false }),
        admin
          .from("v_status_log_publik")
          .select("id, aktor_peran, aksi, dari, ke, alasan, created_at")
          .eq("kasus_id", id)
          .order("created_at", { ascending: true }),
      ]);

    const tanggapanTampil = isRegulator
      ? tanggapanRows ?? []
      : (tanggapanRows ?? []).filter((t) => !t.disembunyikan);

    // Bukti foto publik (hanya yang sudah disetujui moderasi)
    const { data: laporanIdsRows } = await admin
      .from("laporan")
      .select("id, kategori, gejala, jumlah_terdampak")
      .eq("kasus_id", id)
      .eq("duplikat", false);

    const lapIds = (laporanIdsRows ?? []).map((l) => l.id as string);
    let fotoPublik: Array<{ id: string; url: string }> = [];
    if (lapIds.length > 0) {
      const { data: buktiDisetujui } = await admin
        .from("laporan_bukti")
        .select("id, path_public")
        .in("laporan_id", lapIds)
        .eq("moderasi", "disetujui")
        .eq("jenis", "foto")
        .not("path_public", "is", null);

      fotoPublik = (buktiDisetujui ?? []).map((b) => ({
        id: b.id as string,
        url: admin.storage
          .from("bukti-public")
          .getPublicUrl(b.path_public as string).data.publicUrl,
      }));
    }

    // Ringkasan gejala & kategori agregat (aman untuk SPPG maupun publik)
    const agregatKategori = new Set<string>();
    const agregatGejala = new Set<string>();
    let totalTerdampakDilaporkan = 0;
    for (const l of laporanIdsRows ?? []) {
      for (const kat of (l.kategori as string[]) ?? []) agregatKategori.add(kat);
      for (const gej of (l.gejala as string[]) ?? []) agregatGejala.add(gej);
      totalTerdampakDilaporkan += Number(l.jumlah_terdampak ?? 0);
    }

    // Detail tambahan khusus Admin / Puskesmas
    let adminDetail: Record<string, unknown> | undefined;
    if (isRegulator) {
      const [{ data: laporanLengkap }, { data: konfirmasiRows }, { data: persetujuanRows }] =
        await Promise.all([
          admin
            .from("laporan")
            .select(
              "id, kode_lacak, tingkat, kategori, gejala, jumlah_terdampak, waktu_makan, catatan, ada_bukti_medis, jarak_km, skor, duplikat, created_at, sekolah:sekolah_id (id, nama, npsn), pelapor:pelapor_id (peran, phone_mask, kelas)"
            )
            .eq("kasus_id", id)
            .order("created_at", { ascending: false }),
          admin
            .from("konfirmasi")
            .select("id, peran, catatan, created_at")
            .eq("kasus_id", id)
            .order("created_at", { ascending: false }),
          admin
            .from("persetujuan")
            .select("id, aksi, hasil_akhir, alasan, diajukan_oleh, disetujui_oleh, status, created_at")
            .eq("kasus_id", id)
            .order("created_at", { ascending: false }),
        ]);

      // Buat signed URL baca 15 menit untuk bukti di bucket privat
      const allLapIds = (laporanLengkap ?? []).map((l) => l.id as string);
      const buktiByLaporan = new Map<string, Array<Record<string, unknown>>>();

      if (allLapIds.length > 0) {
        const { data: semuaBukti } = await admin
          .from("laporan_bukti")
          .select("id, laporan_id, jenis, path_private, path_public, moderasi, catatan_moderasi, created_at")
          .in("laporan_id", allLapIds);

        for (const b of semuaBukti ?? []) {
          const { data: signed } = await admin.storage
            .from("bukti-private")
            .createSignedUrl(b.path_private, 900);

          const arr = buktiByLaporan.get(b.laporan_id) ?? [];
          arr.push({
            ...b,
            signed_private_url: signed?.signedUrl ?? null,
            public_url: b.path_public
              ? admin.storage.from("bukti-public").getPublicUrl(b.path_public)
                  .data.publicUrl
              : null,
          });
          buktiByLaporan.set(b.laporan_id, arr);
        }
      }

      adminDetail = {
        laporan_masuk: (laporanLengkap ?? []).map((l) => ({
          id: l.id,
          kode_lacak: l.kode_lacak,
          tingkat: l.tingkat,
          kategori: l.kategori,
          gejala: l.gejala,
          jumlah_terdampak: l.jumlah_terdampak,
          waktu_makan: l.waktu_makan,
          catatan: l.catatan,
          ada_bukti_medis: l.ada_bukti_medis,
          jarak_km: l.jarak_km,
          skor: l.skor,
          duplikat: l.duplikat,
          created_at: l.created_at,
          sekolah: l.sekolah,
          pelapor_terlindung: {
            peran:
              (l.pelapor as unknown as { peran?: string } | null)?.peran ??
              "publik",
            phone_mask:
              (l.pelapor as unknown as { phone_mask?: string } | null)
                ?.phone_mask ?? "Terlindung",
            kelas:
              (l.pelapor as unknown as { kelas?: string } | null)?.kelas ??
              null,
          },
          bukti: buktiByLaporan.get(l.id) ?? [],
        })),
        konfirmasi: konfirmasiRows ?? [],
        persetujuan: persetujuanRows ?? [],
      };
    }

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      kasus: {
        id: kasus.id,
        level: kasus.level,
        skor_total: isRegulator ? kasus.skor_total : undefined,
        jumlah_laporan: kasus.jumlah_laporan,
        pelapor_independen: kasus.pelapor_independen,
        menunggu_admin: isRegulator || isRelatedSchool ? kasus.menunggu_admin : undefined,
        dibuka_at: kasus.dibuka_at,
        terakhir_laporan_at: kasus.terakhir_laporan_at,
        ditutup_at: kasus.ditutup_at,
        hasil_akhir: kasus.hasil_akhir,
        ringkasan_tindak_lanjut: kasus.ringkasan_tindak_lanjut,
        kecamatan: sppgObj.kecamatan,
        sppg: bolehTampilNamaDapur
          ? {
              id: sppgObj.id,
              kode: sppgObj.kode,
              nama: sppgObj.nama,
              alamat: sppgObj.alamat,
              kecamatan: sppgObj.kecamatan,
              slhs_status: sppgObj.slhs_status,
              skor_kepercayaan: sppgObj.skor_kepercayaan,
              is_simulasi: sppgObj.is_simulasi,
            }
          : null,
        ringkasan_agregat: {
          kategori: Array.from(agregatKategori),
          gejala: Array.from(agregatGejala),
          estimasi_terdampak_dilaporkan: totalTerdampakDilaporkan,
        },
      },
      foto_termoderasi: fotoPublik,
      tanggapan_sppg: tanggapanTampil,
      hasil_lab:
        isRegulator ||
        kasus.level === "terkonfirmasi" ||
        kasus.level === "selesai"
          ? labRows ?? []
          : [],
      timeline: timelinePublik ?? [],
      ...(adminDetail ? { admin_detail: adminDetail } : {}),
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memuat detail kasus.", 500);
  }
}
