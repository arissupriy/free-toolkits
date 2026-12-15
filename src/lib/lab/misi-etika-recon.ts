// LAB-1 misi pembuka etika/recon (fondasi §13, kurikulum G1).
import type { MissionDef } from './mission.ts';

export const MISI_ETIKA_RECON: MissionDef = {
  slug: 'lab-etika-recon', topik: 'Fondasi & Recon', model: 'Etika + pemetaan permukaan',
  level: 'pemula', judul: 'Etika & Recon: Kenali Targetmu',
  skenario: 'Kamu diberi izin tertulis menguji TokoWirasekara, toko fiktif di wirasekara.local. Petakan permukaannya tanpa menyerang apa pun di luar dunia virtual ini.',
  prasyarat: [],
  rujukan: { wstg: 'WSTG-INFO', top10: 'A02:2025', cwe: 'CWE-200' },
  cabang: {
    filter: 'WAF menutup kelas UNION di parameter pencarian',
    reaksiTarget: 'Probe bising menaikkan kewaspadaan; sesi bisa dibatalkan admin virtual',
    jalurAlternatif: ['recon lewat browser virtual', 'recon lewat terminal curl/ffuf-lite', 'recon lewat repeater'],
    jalanBuntu: ['layanan internal tidak terjangkau langsung — itu memang benar, bukan celah'],
  },
  langkah: [
    { id: 'etika', fase: 'recon', judul: 'Baca aturan main', tujuan: 'Pahami: hanya target berizin, di sini dunia fiktif terisolasi.', buktiState: 'mulai', hint: ['Panel misi memuat aturan.', 'Tidak ada target nyata di lab ini.', 'Lanjut ke pemetaan permukaan.'] },
    { id: 'peta', fase: 'recon', judul: 'Petakan permukaan', tujuan: 'Temukan halaman dan parameter yang bisa diuji.', buktiState: 'errorSqlTerlihat', hint: ['Jelajahi katalog dan pencarian.', 'Parameter pencarian menerima masukan pengguna.', 'Uji karakter penutup konteks di pencarian.'] },
    { id: 'hipotesis', fase: 'hipotesis', judul: 'Rumuskan hipotesis', tujuan: 'Error database asli berarti masukan masuk query.', buktiState: 'errorSqlTerlihat', hint: ['Bandingkan respons normal vs probe.', 'Error SQLite asli adalah bukti, bukan simulasi.', 'Catat parameter dan konteksnya.'] },
    { id: 'uji', fase: 'uji', judul: 'Uji kecil', tujuan: 'Probe pembeda: respons berubah karena masukanmu.', buktiState: 'errorSqlTerlihat', hint: ['Satu karakter cukup.', 'Bandingkan dengan pencarian normal.', 'Error asli = masukan masuk query.'] },
    { id: 'dampak', fase: 'eksploitasi', judul: 'Buktikan dampak (kasus mini)', tujuan: 'WAF menutup satu vektor; temukan vektor alternatif yang sah.', buktiState: 'dumpPengguna', hint: ['Vektor pencarian disaring WAF.', 'Cookie preferensi juga masuk query.', 'Susun UNION lewat cookie kategori.'] },
    { id: 'bukti', fase: 'dampak', judul: 'Nilai dampaknya', tujuan: 'Data pengguna lain bocor: itu dampak nyata kelasnya.', buktiState: 'dumpPengguna', hint: ['Perhatikan baris yang bukan produk.', 'Kredensial bocor berarti akun bisa diambil alih.', 'Flag ada di catatan admin yang bocor.'] },
    { id: 'perbaikan', fase: 'perbaikan', judul: 'Perbaikan', tujuan: 'Parameterized query, bukan penyaringan kata kunci.', buktiState: 'ditambal', hint: ['WAF bukan perbaikan akar.', 'Pisahkan kode SQL dari data.', 'Aktifkan mode ditambal di panel misi.'] },
    { id: 'buktikan', fase: 'buktikan-perbaikan', judul: 'Buktikan perbaikan', tujuan: 'Serangan yang sama harus gagal di target ditambal.', buktiState: 'ditambal-gagal', hint: ['Ulangi probe yang tadi berhasil.', 'Error/dump tidak boleh muncul lagi.', 'Bandingkan skor jalur senyap vs bising.'] },
  ],
  flagHash: 'f0ca6385f0753d117a8f4373bb67b3e83aeb8b6504845a908afbf2d4aa03e145',
  tujuanAkhir: 'Petakan permukaan toko fiktif dan buktikan satu dampak, lalu buktikan perbaikannya.',
  aksiPertama: { label: 'Mulai: buka toko virtual', tab: 'target', url: 'http://wirasekara.local/' },
  dampakLabel: { errorSqlTerlihat: 'Error database asli terlihat', dumpPengguna: 'Data pengguna lain bocor' },
  perbaikan: 'Gunakan parameterized query/prepared statement untuk semua masukan (termasuk cookie), tampilkan error generik ke pengguna, dan perlakukan WAF hanya sebagai lapisan tambahan.',
  dunia: { sqli: true, xss: true, traversal: true, ssrf: true },
};
