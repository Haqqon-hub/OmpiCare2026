# Product Requirements Document — CekDapur

## 1. Ringkasan

CekDapur adalah web application untuk melaporkan, memverifikasi, dan memantau insiden keamanan pangan di dapur Satuan Pelayanan Pemenuhan Gizi (SPPG) program Makan Bergizi Gratis (MBG). Platform ini menghubungkan orang tua, siswa, guru, sekolah, Puskesmas, dapur SPPG, dan pengawas dalam satu alur yang terverifikasi dan transparan.

**Sub-tema:** Smart Governance & Public Service (SDG 16)

## 2. Latar Belakang

1. **Skalanya besar dan tersebar.** Komisi IX DPR menyebut kasus keracunan MBG menembus lebih dari 50.000 orang di 36 provinsi hingga awal September 2026 [1]. Insiden juga dilaporkan di berbagai daerah, misalnya 333 siswa SD di Lombok Tengah pada 11 September 2026 [2] dan peningkatan kasus di Sumatera Utara yang disorot Ombudsman RI [3].
2. **Penyebabnya bisa dicegah.** Kepala BGN menyebut sekitar 80% penyebab keracunan adalah pelanggaran SOP waktu [4]. BGN juga memberi tenggat hingga 10 Agustus 2026 bagi SPPG yang belum memiliki Sertifikat Laik Higiene Sanitasi (SLHS) [5].
3. **Publik menuntut transparansi.** DPR mendorong keterbukaan hasil investigasi, temuan laboratorium, dan tindak lanjut terhadap penyelenggara bermasalah [6].
4. **Masyarakat sipil meminta dilibatkan.** CISDI merekomendasikan peningkatan transparansi dan pelibatan masyarakat sipil dalam pengawasan [7]. Ombudsman juga menekankan pelibatan sanitarian Puskesmas [3].

> **Catatan angka:** jumlah korban berbeda antar-sumber. JPPI misalnya mencatat 12.656 korban sepanjang Januari hingga awal Agustus 2026 [8]. Selalu sebutkan sumber ketika mengutip angka.

## 3. Rumusan Masalah

| # | Masalah | Akibat |
|---|---|---|
| M1 | Laporan warga tercecer di medsos, berita, dan posko | Tidak ada data terstruktur untuk dianalisis |
| M2 | Insiden baru diketahui setelah viral | Korban bertambah sebelum ada tindakan |
| M3 | Satu dapur melayani banyak sekolah, tetapi tidak ada peringatan silang | Sekolah lain tetap membagikan menu bermasalah |
| M4 | Status sertifikasi dan riwayat dapur tidak mudah dicek publik | Orang tua tidak bisa menilai risiko |
| M5 | Tindak lanjut tidak terlacak | Kepercayaan publik turun |
| M6 | Laporan di medsos mudah dipalsukan dan bisa mencemarkan nama dapur | Hoaks dan sabotase |

## 4. Urgensi

- Korban utamanya anak-anak, dan dampaknya bisa meluas ke keluarga yang ikut makan [5].
- Insiden tetap terjadi walau target resminya nol kasus. Statusnya bahkan dinaikkan menjadi "kejadian fatal" oleh BGN pada Agustus 2026 [9].
- Program terus berjalan dan berkembang, sehingga pemulihan kepercayaan publik membutuhkan mekanisme transparansi yang nyata.

## 5. Solusi & Pemetaan ke Masalah

| Masalah | Fitur | Dampak |
|---|---|---|
| M1 | Form laporan terstruktur + kode lacak | Data insiden rapi dan bisa diekspor |
| M2 | Deteksi klaster dengan skor berbobot | Deteksi dini |
| M3 | Peringatan antar-sekolah | Mencegah korban bertambah di sekolah lain |
| M4 | Profil SPPG: status SLHS + skor kepercayaan | Keputusan berbasis data |
| M5 | Timeline status publik + audit log permanen | Akuntabilitas |
| M6 | Verifikasi berjenjang, bobot laporan, hak jawab SPPG | Tahan manipulasi dan adil |

**Pernyataan nilai:**
> CekDapur tidak menggantikan pengawasan pemerintah. CekDapur mempercepatnya: dari laporan tercecer menjadi data terpetakan, dari kasus yang baru ketahuan setelah viral menjadi peringatan dini, dan dari tindak lanjut tertutup menjadi timeline yang bisa dipantau publik.

**Batasan yang diakui:** CekDapur tidak mencegah kontaminasi secara langsung dan tidak menggantikan uji laboratorium. CekDapur mempercepat informasi, verifikasi, dan akuntabilitas.

## 6. Mengapa Tidak Cukup Lewat Media Sosial?

| Aspek | Media sosial | Kanal pengaduan umum | CekDapur |
|---|---|---|---|
| Data terstruktur | ✗ | Sebagian | ✓ |
| Verifikasi pelapor | ✗ | Sebagian | ✓ Berjenjang |
| Peringatan ke sekolah lain | ✗ | ✗ | ✓ |
| Peta & profil dapur | ✗ | ✗ | ✓ |
| Hak jawab pihak dilaporkan | ✗ | Sebagian | ✓ |
| Perlindungan privasi anak | ✗ | Sebagian | ✓ |
| Tindak lanjut terlacak publik | ✗ | Sebagian | ✓ |

## 7. Persona & Peran

| Peran | Kebutuhan | Cara masuk |
|---|---|---|
| Orang tua / masyarakat | Melapor cepat, cek dapur sekolah anak | Nomor HP + OTP |
| Siswa | Melapor kualitas makanan, memberi apresiasi | Kode undangan kelas dari sekolah (data minimal) |
| Guru | Melapor dan mengonfirmasi insiden di kelasnya | Kode undangan dari akun sekolah |
| Sekolah | Mengelola guru, menerima peringatan, mengonfirmasi | Diverifikasi via NPSN oleh admin |
| Puskesmas / sanitarian | Validasi medis, unggah hasil lab | Akun dibuat admin |
| SPPG | Melihat kasus dapurnya, memberikan hak jawab | Akun dibuat admin |
| Admin (simulasi dinas/BGN) | Moderasi, verifikasi, tindak lanjut | Akun internal |

## 8. User Stories (MVP)

- Sebagai **orang tua**, saya ingin melapor gejala anak setelah makan MBG dalam kurang dari 1 menit, supaya cepat ditangani.
- Sebagai **orang tua**, saya ingin melihat status SLHS dan riwayat dapur yang melayani sekolah anak saya.
- Sebagai **pelapor**, saya ingin melacak status laporan saya dengan kode unik.
- Sebagai **guru**, saya ingin mengonfirmasi laporan dari kelas saya supaya laporan menjadi terverifikasi.
- Sebagai **sekolah**, saya ingin menerima peringatan jika dapur yang melayani kami sedang diselidiki.
- Sebagai **SPPG**, saya ingin menanggapi kasus dengan bukti supaya penilaian publik adil.
- Sebagai **admin**, saya ingin melihat antrean kasus berdasarkan skor dan level supaya prioritas jelas.
- Sebagai **publik**, saya ingin melihat peta dan statistik transparansi tanpa perlu login.

## 9. Kategori Laporan

| Tingkat | Kategori | Memicu deteksi klaster? |
|---|---|---|
| 🔴 Darurat | Gejala setelah makan (mual, muntah, diare, pusing) | Ya |
| 🟠 Kualitas | Makanan basi/berbau, benda asing, dapur/ompreng kotor, porsi kurang | Ya (bobot lebih rendah), kecuali porsi kurang |
| 🟢 Apresiasi | Menu enak & porsi pas, dapur bersih | Tidak, menambah skor kepercayaan |

## 10. Scope

**MVP (lomba):** lapor 3 langkah, peta, level bertingkat, skor berbobot dan reputasi, peringatan antar-sekolah (in-app), profil SPPG + skor kepercayaan + hak jawab, lacak laporan, dashboard admin + audit log, verifikasi sekolah via NPSN (simulasi), kode undangan guru/siswa, ekspor CSV, data simulasi satu kota.

**Disimulasikan:** pengiriman OTP, integrasi Puskesmas/Dinkes, validasi NPSN ke API resmi, notifikasi WhatsApp/email.

**Di luar scope:** integrasi data resmi BGN, analisis citra makanan otomatis, aplikasi mobile native.

## 11. Metrik Keberhasilan (untuk presentasi)

- Waktu rata-rata kirim laporan darurat di bawah 60 detik
- Waktu dari laporan pertama sampai peringatan antar-sekolah
- Persentase kasus dengan tindak lanjut tercatat
- Persentase laporan palsu yang tertahan di level Masuk/Sinyal

## 12. Sumber

1. Bisnis.com — "DPR Ungkap 50.000 Orang Keracunan MBG di 36 Provinsi" (4 Sep 2026). https://kabar24.bisnis.com/read/20260904/15/2001266/dpr-ungkap-50000-orang-keracunan-mbg-di-36-provinsi
2. Kumparan (konten pengguna) — "Keracunan Massal MBG". https://kumparan.com/anis-1762356919032060976/keracunan-massal-mbg-28HhvIJ5dCm
3. Ombudsman RI — Siaran Pers 046/HM.01/VIII/2026 (20 Agu 2026). https://ombudsman.go.id/news/download/ratusan-siswa-di-sumut-keracunan-mbg-ombudsman-ri-minta-bgn-tindak-tegas-sppg-dan-benahi-tata-kelola
4. detikHealth — "Kepala BGN Sebut 80 Persen Penyebab Keracunan MBG gegara Pelanggaran SOP Waktu". https://health.detik.com/berita-detikhealth/d-8648725/kepala-bgn-sebut-80-persen-penyebab-keracunan-mbg-gegara-pelanggaran-sop-waktu
5. CNN Indonesia — "BGN Minta Guru Edukasi Siswa agar MBG Tak Dibawa Pulang" (6 Agu 2026). https://www.cnnindonesia.com/ekonomi/20260806184050-92-1389441/bgn-minta-guru-edukasi-siswa-agar-mbg-tak-dibawa-pulang
6. Infobanknews — "Target Zero Case 2026 Tercoreng, DPR Soroti Keracunan Menu MBG". https://infobanknews.com/target-zero-case-2026-tercoreng-dpr-soroti-keracunan-menu-mbg/
7. Akurat.co — "CISDI Minta Pemerintah Perkuat Regulasi dan Pengawasan Program MBG". https://www.akurat.co/nasional/1306599425/cisdi-minta-pemerintah-perkuat-regulasi-dan-pengawasan-program-mbg
8. NU Online — "JPPI: Korban Keracunan MBG Capai 40.759 Orang sejak 2025" (13 Agu 2026). https://nu.or.id/nasional/jppi-korban-keracunan-mbg-capai-40-759-orang-sejak-2025-6MDir
9. RRI — "Sudaryono Naikkan Status Kasus Keracunan MBG Jadi 'Kejadian Fatal'" (3 Agu 2026). https://rri.co.id/nasional/2623183/sudaryono-naikkan-status-kasus-keracunan-mbg-jadi-kejadian-fatal
