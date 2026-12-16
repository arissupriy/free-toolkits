// LAB Kasus CVE pertama (Aris setujui 2026-12-16: dua kasus teratas
// riset 2026-12-16 + ritme triwulanan). Dimodelkan, bukan disalin:
// bentuk path persis CVE-2026-105519 dan root cause persis
// CVE-2026-136858 tidak dipublikasikan vendor — yang diajarkan
// kelasnya di dunia fiktif, dinyatakan terbuka di skenario.
// Label "terbaru" hanya <1 triwulan sejak masuk KEV; sesudah itu
// label menua jadi misi kelas kerentanan (aturan di docs).
import type { MissionDef, Langkah } from './mission.ts';

const L = (id: string, fase: Langkah['fase'], judul: string, tujuan: string,
  buktiState: string, hint: [string, string, string]): Langkah =>
  ({ id, fase, judul, tujuan, buktiState, hint });

const penutup = (perbaikanTujuan: string): Langkah[] => [
  L('perbaikan', 'perbaikan', 'Pahami perbaikannya', perbaikanTujuan, 'ditambal',
    ['Perbaikan akar, bukan filter tambahan.', 'Aktifkan target ditambal di panel misi.', 'Tombolnya di bawah daftar langkah.']),
  L('buktikan', 'buktikan-perbaikan', 'Buktikan perbaikan', 'Serangan yang sama harus gagal di target ditambal.', 'ditambal-gagal',
    ['Ulangi persis serangan yang tadi berhasil.', 'Dampak tidak boleh muncul lagi.', 'Bandingkan skor jalur senyap vs bising.']),
];

type Inti = Omit<MissionDef, 'langkah' | 'perbaikan'> & {
  langkahInti: Langkah[]; perbaikan: string; perbaikanTujuan: string;
};
const misi = (m: Inti): MissionDef => {
  const { langkahInti, perbaikanTujuan, ...rest } = m;
  return { ...rest, langkah: [...langkahInti, ...penutup(perbaikanTujuan)] };
};

export const MISI_KASUS_CVE: MissionDef[] = [
  misi({
    slug: "lab-kasus-cve-dua-ejaan", topik: "Kasus CVE", model: "Path equivalence — kelas CVE-2026-105519",
    level: "menengah", judul: "Kasus CVE: Dua Ejaan, Satu Pintu (CVE-2026-105519)",
    skenario: "Kasus CVE terbaru (masuk KEV 10 Desember 2026, ditambal vendor hari yang sama): server IIS salah menyelesaikan ekuivalensi path sehingga aturan akses berbasis path bisa dilewati. Bentuk path persisnya tidak dipublikasikan Microsoft — misi ini memodelkan kelasnya (CWE-41) di TokoWirasekara fiktif, bukan payload aslinya. Panel laporan toko dijaga aturan path; handler-nya mungkin membaca ejaan lain sebagai pintu yang sama.",
    prasyarat: ["lab-path-traversal", "lab-idor-vertikal"],
    rujukan: { wstg: "WSTG-ATHZ-02", cwe: "CWE-41", top10: "A01:2025", asvs: "ASVS 5.0.0 §4.1.2", cve: "CVE-2026-105519" },
    cabang: {
      filter: "Proksi menormalisasi slash ganda + segmen titik sebelum cek; WAF menutup ejaan ter-encode sesudah kebisingan",
      reaksiTarget: "Probe traversal/encoding ganda menaikkan kewaspadaan; kelas encoding diblokir lebih dulu",
      jalurAlternatif: ["ejaan ter-encode huruf pertama panel lolos cek, diselesaikan handler", "huruf besar / titik koma parameter / titik akhir adalah ejaan yang sama bagi handler", "rantai dalam: ejaan backslash ke ekspor konfigurasi, kredensial layanan ke API pelanggan"],
      jalanBuntu: ["slash ganda dan /./ dinormalisasi sebelum cek — tetap dialihkan login", "traversal ../ ke .env sudah ditambal 403 — itu kelas lain, bukan ekuivalensi", "mengutak-atik parameter ID laporan tetap kena aturan path"],
      rantai: "Ekspor konfigurasi membocorkan kredensial layanan internal yang membuka API pelanggan.",
    },
    tujuanAkhir: "Baca panel laporan tanpa login lewat ejaan path alternatif, lalu buktikan perbaikannya.",
    aksiPertama: { label: "Mulai: buka panel laporan (dialihkan login)", tab: "target", url: "http://wirasekara.local/panel-laporan" },
    dampakLabel: { "pathEquiv": "Panel laporan terbaca lewat ejaan path alternatif", "pathEquivDalam": "Rantai dalam: ekspor + kredensial layanan membuka data pelanggan" },
    langkahInti: [
      L("recon", "recon", "Kenali aturannya", "Panel laporan dialihkan ke login; robots.txt menyebut path yang dijaga.", "interaksi", ["GET /panel-laporan: aturan berbasis path.", "robots.txt membocorkan path terlindungi.", "Log respons membandingkan path mentah vs ter-resolusi."]),
      L("hipotesis", "hipotesis", "Hipotesis dua parser", "Aturan akses dan handler diduga membaca ejaan path secara berbeda.", "pathEquiv", ["Cek otorisasi harus hidup di lapisan resolusi yang sama.", "Ekuivalensi: banyak ejaan, satu sumber daya.", "Uji ejaan mana yang dinormalisasi sebelum cek."]),
      L("uji", "uji", "Uji jalan buntunya", "Slash ganda, /./, dan traversal harus gagal — catat bedanya.", "interaksi", ["Yang dinormalisasi proksi tetap kena aturan.", "Traversal 403 adalah kelas yang sudah ditambal.", "Jaga kebisingan: WAF menutup encoding duluan."]),
      L("eksploitasi", "eksploitasi", "Ejaan yang lolos", "Buktikan satu ejaan alternatif sampai ke handler laporan yang sama.", "pathEquiv", ["Encode satu huruf, ubah huruf besar, atau titik koma.", "Satu ejaan tepat lebih senyap daripada fuzzing.", "Bila WAF menutup encoding, ganti kelas ejaan."]),
      L("dampak", "dampak", "Nilai dampak + rantai", "Laporan penjualan bocor tanpa login; ekspor membuka kredensial layanan. Ambil flag.", "pathEquiv", ["Bypass otorisasi penuh hanya dari ejaan.", "Ekspor via backslash adalah jalur dalamnya.", "Flag terbuka di panel penilaian."]),
    ],
    flagHash: "bc8e5bc435a7b4a3a2832e09f2d285c56bfa11d05654bcac4b010b92c5e611ba",
    perbaikan: "Kanonikalisasi path (decode, normalisasi separator/case/segmen) sebelum cek akses, dan otorisasi ulang di handler (defense in depth) — jangan percaya ejaan mentah. Deteksi: log path mentah vs ter-resolusi yang berbeda pada request yang sama. Advisory: CVE-2026-105519, KEV 10 Desember 2026, tambal out-of-band vendor.",
    perbaikanTujuan: "Kanonikalisasi sebelum cek membuat semua ejaan sama-sama dialihkan login.",
    dunia: { pathEquiv: true },
  }),
  misi({
    slug: "lab-kasus-cve-agen-kurir", topik: "Kasus CVE", model: "Pengambilalihan agen — kelas CVE-2026-136858",
    level: "menengah", judul: "Kasus CVE: Agen Kurir Diambil Alih (CVE-2026-136858)",
    skenario: "Kasus CVE terbaru (masuk KEV 10 Desember 2026, ditambal JetBrains 2 Desember 2026): registrasi build agent TeamCity bisa dibypass tanpa akun — penyerang mendaftar sebagai agent terotorisasi yang sudah ada dan menerima build + secret-nya. Root cause persisnya tidak dipublikasikan vendor — misi ini memodelkan kelasnya (CWE-639, identitas klien dipercaya dari ID yang dikendalikan pengguna) sebagai agen kurir gudang TokoWirasekara fiktif.",
    prasyarat: ["lab-auth-enumerasi-lemah", "lab-jwt-dasar"],
    rujukan: { wstg: "WSTG-ATHN-04", cwe: "CWE-639", top10: "A07:2025", asvs: "ASVS 5.0.0 §2.2.1", cve: "CVE-2026-136858" },
    cabang: {
      filter: "Agen baru menunggu persetujuan admin; tugas tanpa identitas agen ditolak 401",
      reaksiTarget: "Tebakan ID beruntun memicu alarm yang mengunci registrasi; heartbeat agen asli membatalkan token palsu",
      jalurAlternatif: ["recon ID agen dari halaman status, daftar ulang sebagai agen sah (senyap, sekali coba)", "header X-Agen-Id dipercaya langsung untuk mengambil tugas", "rantai: kode brankas dari tugas membuka manifest gudang"],
      jalanBuntu: ["mendaftar agen baru hanya menunggu persetujuan — tidak menerima tugas", "menebak ID acak memicu alarm dan kunci registrasi", "mengambil tugas tanpa identitas agen ditolak"],
      rantai: "Tugas agen berisi kode brankas gudang yang membuka manifest pengiriman.",
    },
    tujuanAkhir: "Ambil alih agen kurir terotorisasi dan terima tugasnya, lalu buktikan perbaikannya.",
    aksiPertama: { label: "Mulai: lihat status pengiriman", tab: "target", url: "http://wirasekara.local/status-pengiriman" },
    dampakLabel: { "agenKurirDiambilAlih": "Tugas agen kurir sah diterima pengambil alih", "manifestGudangTerbaca": "Rantai: kode brankas dari tugas membuka manifest gudang" },
    langkahInti: [
      L("recon", "recon", "Kenali agennya", "Halaman status menyebut agen bertugas dan cara agen mendaftar.", "interaksi", ["ID agen tampil di status pengiriman.", "Agen daftar lalu mengambil tugas.", "Pertanyaannya: apa yang membuktikan identitas agen?"]),
      L("hipotesis", "hipotesis", "Hipotesis ID = identitas", "Server diduga percaya ID agen yang dikirim klien, tanpa token.", "agenKurirDiambilAlih", ["ID bukan rahasia: ia tampil di halaman publik.", "Daftar ulang ID sah mungkin menggantikan agennya.", "Header identitas juga patut diuji."]),
      L("uji", "uji", "Uji jalan buntunya", "Agen baru menunggu persetujuan; tebakan ID memicu alarm.", "interaksi", ["202 menunggu = agen baru tidak terotorisasi.", "Tebakan beruntun mengunci registrasi.", "Satu percobaan tepat dari recon lebih senyap."]),
      L("eksploitasi", "eksploitasi", "Gantikan agen sah", "Daftar ulang sebagai agen terotorisasi, lalu ambil tugasnya segera.", "agenKurirDiambilAlih", ["POST /gudang/agen/daftar dengan ID agen sah.", "Ambil /gudang/agen/tugas sebelum heartbeat membatalkan.", "Atau uji header X-Agen-Id langsung."]),
      L("dampak", "dampak", "Nilai dampak + rantai", "Tugas berisi secret operasional; kode brankas membuka manifest. Ambil flag.", "agenKurirDiambilAlih", ["Pengambilalihan agen = menerima pekerjaan + secret-nya.", "Manifest adalah dampak rantainya.", "Flag terbuka di panel penilaian."]),
    ],
    flagHash: "d89d8c1c6c4c2ac15be67772a0f222c47336885c99965bd7a268af144c13b910",
    perbaikan: "Token registrasi per agen yang terikat kriptografis (secret hanya diketahui agen sah), tolak registrasi ulang ID terotorisasi tanpa persetujuan admin, dan jangan pernah percaya header/ID identitas dari klien. Deteksi: konflik heartbeat + registrasi ulang agen aktif. Advisory: CVE-2026-136858, KEV 10 Desember 2026, tambal vendor 2 Desember 2026.",
    perbaikanTujuan: "Token agen terikat membuat daftar ulang + header identitas ditolak, agen sah tetap jalan.",
    dunia: { agenKurir: true },
  }),
];
