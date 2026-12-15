import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { klaimUndanganSchema } from "@/lib/validations/undangan";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { hashIpFromRequest } from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/undangan/klaim
 * Mendaftarkan akun Guru atau Siswa menggunakan kode undangan sekolah yang masih aktif.
 * Kepatuhan UU PDP (TRUST_AND_SAFETY.md §11): Untuk akun siswa, sistem HANYA menyimpan
 * kelas dan sekolah_id (nama_tampil diabaikan/dikosongkan demi minimisasi data anak).
 */
export async function POST(req: NextRequest) {
  try {
    const ipHash = hashIpFromRequest(req);
    const rlIp = await checkRateLimit(`undangan:klaim:ip:${ipHash}`, 10, 3600_000);
    if (!rlIp.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan klaim undangan dari jaringan ini. Coba lagi dalam ${rlIp.retryAfterSeconds} detik.`,
        429
      );
    }

    const body = await req.json();
    const parsed = klaimUndanganSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const { kode, email, password, nama_tampil } = parsed.data;
    const admin = createAdminClient();

    const { data: undangan } = await admin
      .from("undangan")
      .select("*")
      .eq("kode", kode)
      .maybeSingle();

    if (!undangan) {
      return apiError("INVITE_NOT_FOUND", "Kode undangan tidak ditemukan.", 404);
    }
    if (undangan.dicabut) {
      return apiError(
        "INVITE_REVOKED",
        "Kode undangan ini telah dicabut oleh sekolah.",
        410
      );
    }
    if (new Date(undangan.berlaku_sampai).getTime() <= Date.now()) {
      return apiError(
        "INVITE_EXPIRED",
        "Kode undangan ini sudah kedaluwarsa.",
        410
      );
    }
    if (undangan.dipakai >= undangan.maks_pakai) {
      return apiError(
        "INVITE_MAXED_OUT",
        "Kuota penggunaan kode undangan ini sudah penuh.",
        410
      );
    }

    // Minimisasi data anak: jangan pernah menyimpan nama anak untuk peran 'siswa'
    const namaTampilAman =
      undangan.peran === "siswa" ? null : nama_tampil ?? null;

    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          peran: undangan.peran,
          nama_tampil: namaTampilAman,
        },
      });

    if (createErr || !created?.user) {
      return apiError(
        "REGISTER_FAILED",
        createErr?.message?.toLowerCase().includes("already")
          ? "Email tersebut sudah terdaftar."
          : "Gagal membuat akun dengan kode undangan.",
        400
      );
    }

    await admin.from("profiles").upsert({
      id: created.user.id,
      peran: undangan.peran,
      nama_tampil: namaTampilAman,
      sekolah_id: undangan.sekolah_id,
      kelas: undangan.peran === "siswa" ? undangan.kelas : null,
      reputasi: 1.0,
    });

    await admin
      .from("undangan")
      .update({ dipakai: undangan.dipakai + 1 })
      .eq("kode", kode);

    const supabase = await createClient();
    const { data: signInData } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    return apiOk(
      {
        user: {
          id: created.user.id,
          email: created.user.email,
          peran: undangan.peran,
          sekolah_id: undangan.sekolah_id,
          kelas: undangan.peran === "siswa" ? undangan.kelas : null,
        },
        access_token: signInData.session?.access_token ?? null,
        pesan: `Akun ${undangan.peran} berhasil diaktifkan melalui kode undangan sekolah.`,
      },
      201
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal mengklaim kode undangan.", 500);
  }
}
