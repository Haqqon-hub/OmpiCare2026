import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/server/api-response";

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  let str = String(val).replace(/\r?\n/g, " ").trim();
  // Cegah CSV Formula Injection (=, +, -, @)
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/export
 * Mengunduh ringkasan kasus publik dalam format CSV (data terbuka tanpa PII/hash).
 * Mengambil data dari v_kasus_publik sehingga:
 * - Tidak pernah memuat pelapor_id, phone_hash, device_hash, ip_hash, atau catatan pribadi.
 * - Nama dapur SPPG pada level 'sinyal' tetap kosong/tersembunyi.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const level = searchParams.get("level")?.trim().toLowerCase() ?? "";
    const kecamatan = searchParams.get("kecamatan")?.trim() ?? "";

    const admin = createAdminClient();
    let query = admin
      .from("v_kasus_publik")
      .select("*")
      .order("dibuka_at", { ascending: false });

    if (level && ["sinyal", "waspada", "terkonfirmasi", "selesai"].includes(level)) {
      query = query.eq("level", level);
    }
    if (kecamatan) {
      query = query.eq("kecamatan", kecamatan);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal menyiapkan data ekspor CSV.", 500);
    }

    const headers = [
      "id_kasus",
      "level",
      "kecamatan",
      "kode_sppg",
      "nama_sppg",
      "jumlah_laporan",
      "jumlah_sekolah_terdampak",
      "jumlah_tanggapan_sppg",
      "dibuka_pada",
      "ditutup_pada",
      "hasil_akhir",
      "keterangan_data",
    ];

    const lines = [headers.join(",")];
    for (const row of data ?? []) {
      const cells = [
        row.id,
        row.level,
        row.kecamatan,
        row.sppg_kode ?? "TERSEMBUNYI_BELUM_TERVERIFIKASI",
        row.sppg_nama ?? "Disembunyikan hingga terverifikasi",
        row.jumlah_laporan,
        row.jumlah_sekolah_terdampak,
        row.jumlah_tanggapan,
        row.dibuka_at,
        row.ditutup_at ?? "",
        row.hasil_akhir ?? "",
        row.is_simulasi ? "DATA_SIMULASI_OMPICARE" : "DATA_TERVERIFIKASI",
      ].map(escapeCsvCell);
      lines.push(cells.join(","));
    }

    const csvContent = `\uFEFF${lines.join("\r\n")}\r\n`;
    const tanggal = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ompicare-data-terbuka-simulasi-${tanggal}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal menghasilkan file CSV.", 500);
  }
}
