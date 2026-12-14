"use client";

import { useState } from "react";
import type {
  SekolahDashboardData,
  SekolahKasusItem,
  UndanganItem,
} from "@/lib/sekolah-types";
import { Card, CardDescription } from "@/components/ui";
import { KasusSekolahList } from "./kasus-sekolah-list";
import { PeringatanBanner } from "./peringatan-banner";
import { UndanganManager } from "./undangan-manager";

export function SekolahDashboardClient({
  initialData,
}: {
  initialData: SekolahDashboardData;
}) {
  const [peringatan, setPeringatan] = useState(initialData.peringatan);
  const [kasus, setKasus] = useState<SekolahKasusItem[]>(initialData.kasus);
  const [undangan, setUndangan] = useState<UndanganItem[]>(initialData.undangan);

  const peringatanAktifCount = peringatan.filter(
    (p) => p.diperiksa_at === null,
  ).length;
  const undanganAktifCount = undangan.filter(
    (u) =>
      !u.dicabut &&
      u.dipakai < u.maks_pakai &&
      new Date(u.berlaku_sampai).getTime() > Date.now(),
  ).length;

  const canMarkChecked =
    initialData.actor.peran === "sekolah" ||
    initialData.actor.peran === "guru";

  function handleMarkedChecked(id: string, diperiksaAt: string) {
    setPeringatan((prev) =>
      prev.map((p) => (p.id === id ? { ...p, diperiksa_at: diperiksaAt } : p)),
    );
  }

  function handleConfirmed(kasusId: string) {
    setKasus((prev) =>
      prev.map((k) =>
        k.id === kasusId
          ? {
              ...k,
              sudah_dikonfirmasi_user: true,
              menunggu_admin: true,
              jumlah_konfirmasi: k.jumlah_konfirmasi + 1,
            }
          : k,
      ),
    );
  }

  function handleUndanganCreated(item: UndanganItem) {
    setUndangan((prev) => [item, ...prev]);
  }

  function handleUndanganRevoked(kode: string) {
    setUndangan((prev) =>
      prev.map((u) => (u.kode === kode ? { ...u, dicabut: true } : u)),
    );
  }

  return (
    <div className="space-y-8">
      {/* Ringkasan metrik singkat */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
        <Card>
          <CardDescription>Peringatan perlu diperiksa</CardDescription>
          <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
            {peringatanAktifCount}
          </p>
        </Card>
        <Card>
          <CardDescription>Kasus terkait dapur sekolah</CardDescription>
          <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
            {kasus.length}
          </p>
        </Card>
        <Card>
          <CardDescription>Kode undangan aktif</CardDescription>
          <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
            {undanganAktifCount}
          </p>
        </Card>
      </div>

      {/* 1. Banner Peringatan Antar-Sekolah */}
      <PeringatanBanner
        items={peringatan}
        pesanStandar={initialData.pesan_peringatan_standar}
        modeSimulasiLokal={initialData.mode_simulasi_lokal}
        canMarkChecked={canMarkChecked}
        onMarkedChecked={handleMarkedChecked}
      />

      {/* 2. Kasus Terkait & Form Konfirmasi */}
      <KasusSekolahList
        items={kasus}
        peran={initialData.actor.peran}
        modeSimulasiLokal={initialData.mode_simulasi_lokal}
        onConfirmed={handleConfirmed}
      />

      {/* 3. Kelola Kode Undangan Guru & Siswa */}
      <UndanganManager
        items={undangan}
        peran={initialData.actor.peran}
        sekolahId={initialData.actor.sekolah?.id ?? null}
        modeSimulasiLokal={initialData.mode_simulasi_lokal}
        onCreated={handleUndanganCreated}
        onRevoked={handleUndanganRevoked}
      />
    </div>
  );
}
