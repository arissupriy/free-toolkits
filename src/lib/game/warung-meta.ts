// Lapisan meta Warung Tycoon (spec §2.4, §3.2–3.7, §4.3; GAM-4
// sub-sprint 3): validasi pembelian harga/upgrade/rekrut/lokasi/
// cabang dengan alasan berbahasa Indonesia, pratinjau elastisitas
// harga, perkiraan balik modal yang jujur (hanya jalur yang bisa
// dihitung dari model yang dinyatakan angkanya; kapasitas tidak
// dikarang jadi rupiah), progres 20 target, keputusan sambutan
// offline, dan filter nama warung untuk kartu skor yang dibagikan.
// Murni tanpa DOM: UI warung-main membaca hasil dari sini, rules
// ekonomi tetap di warung-rules. Kas tidak pernah negatif lewat
// jalur ini dan tidak ada bangkrut permanen (spec §3.9).

import {
  MENU_BY_ID, UPGRADE, KARYAWAN, TAHAP_LOKASI, CABANG, TARGET_WARUNG,
  hargaSah, hargaJual, faktorPermintaanHarga, efekDari, gajiHarian,
  perkiraanLabaHarian, syaratPindahTahap, tahapDari, formatRupiah,
  labaBersihCabangPerHari, hitungSettleOffline,
  beliUpgrade, rekrut, pindahTahap, beliCabang,
  type MetaWarung, type JalurUpgrade, type PeranKaryawan,
  type HasilSettleOffline,
} from './warung-rules.ts';

export interface HasilMeta {
  ok: boolean;
  /** Pesan untuk pemain: keberhasilan atau alasan penolakan. */
  pesan: string;
}
const gagal = (pesan: string): HasilMeta => ({ ok: false, pesan });
const berhasil = (pesan: string): HasilMeta => ({ ok: true, pesan });

// --- Harga per menu (spec §3.2) ---

export interface PratinjauHarga {
  harga: number;
  rasio: number;
  /** Faktor permintaan terhadap harga acuan (1 = acuan). */
  faktorPermintaan: number;
  /** Margin kotor pada harga ini, 0–1. */
  margin: number;
  label: string;
}

export function pratinjauHarga(
  menuId: string, harga: number, bintangResep = 0,
): PratinjauHarga | null {
  const menu = MENU_BY_ID[menuId];
  if (!menu) return null;
  const sah = hargaSah(menu, harga);
  const rasio = sah / menu.harga;
  const faktor = faktorPermintaanHarga(rasio, bintangResep);
  const persen = Math.round(faktor * 100);
  const label = rasio < 0.85
    ? `Diskon: permintaan ±${persen}% dari acuan (dibatasi antrean)`
    : rasio <= 1.3
      ? `Permintaan ±${persen}% dari acuan`
      : `Mahal: permintaan turun curam ke ±${persen}% dari acuan`;
  return {
    harga: sah, rasio, faktorPermintaan: faktor,
    margin: (sah - menu.cogs) / sah, label,
  };
}

/**
 * Atur harga menu terbuka; clamp 0,6×–1,8× langkah Rp500 lewat
 * hargaSah. Harga = acuan menghapus override agar save tetap ramping.
 */
export function aturHarga(meta: MetaWarung, menuId: string, harga: number): HasilMeta {
  const menu = MENU_BY_ID[menuId];
  if (!menu) return gagal('Menu tidak dikenal.');
  if (!meta.menuTerbuka.includes(menuId)) {
    return gagal(`${menu.nama} belum terbuka (tahap ${menu.bukaTahap}, reputasi ${String(menu.bukaReputasi).replace('.', ',')}).`);
  }
  if (!Number.isFinite(harga)) return gagal('Harga tidak valid.');
  const sah = hargaSah(menu, harga);
  if (sah === menu.harga) delete meta.harga[menuId];
  else meta.harga[menuId] = sah;
  return berhasil(`Harga ${menu.nama} menjadi ${formatRupiah(sah)}.`);
}

// --- Upgrade 5 jalur × 3 tingkat (spec §3.5) ---

export interface InfoUpgrade {
  jalur: JalurUpgrade;
  namaJalur: string;
  tingkat: number;
  maks: boolean;
  berikut: { nama: string; biaya: number; efek: string } | null;
  bisaBeli: boolean;
  alasan: string;
  /** Teks balik modal jujur (perkiraan berlabel, atau kapasitas). */
  balikModal: string;
}

/**
 * Perkiraan tambahan laba harian dari tingkat berikutnya, hanya
 * untuk efek yang terhubung langsung ke model perkiraan harian:
 * promosi (λ naik) dan logistik (COGS turun). Dapur/etalase/kursi
 * membeli kapasitas & ketenangan — dinyatakan apa adanya, tidak
 * dikarang menjadi angka rupiah.
 */
export function tambahanLabaHarianUpgrade(
  meta: MetaWarung, jalur: JalurUpgrade,
): number | null {
  const tingkat = meta.upgrade[jalur] ?? 0;
  if (tingkat >= 3) return null;
  const perkiraan = perkiraanLabaHarian(meta.tahap);
  const efekKini = efekDari(meta.tahap, meta.upgrade, meta.karyawan, meta.bintangResep);
  const efekBaru = efekDari(
    meta.tahap, { ...meta.upgrade, [jalur]: tingkat + 1 },
    meta.karyawan, meta.bintangResep,
  );
  if (jalur === 'promosi') {
    const delta = efekBaru.faktorLambda / efekKini.faktorLambda - 1;
    // Pelanggan tambahan membawa margin kotor, bukan omzet penuh.
    return delta * Math.max(0, perkiraan.omzet - perkiraan.biayaBahan);
  }
  if (jalur === 'logistik') {
    const hemat = 1 - efekBaru.faktorCogs / efekKini.faktorCogs;
    return hemat * perkiraan.biayaBahan;
  }
  return null;
}

export function infoUpgrade(meta: MetaWarung, jalur: JalurUpgrade): InfoUpgrade {
  const def = UPGRADE[jalur];
  const tingkat = Math.min(3, Math.max(0, meta.upgrade[jalur] ?? 0));
  const berikut = tingkat < 3 ? def.tingkat[tingkat] : null;
  let balikModal: string;
  if (!berikut) {
    balikModal = 'Jalur ini sudah tingkat tertinggi.';
  } else {
    const tambahan = tambahanLabaHarianUpgrade(meta, jalur);
    balikModal = tambahan && tambahan > 0
      ? `Perkiraan kasar balik modal ±${Math.max(1, Math.round(berikut.biaya / tambahan))} hari `
        + `(tambahan laba ±${formatRupiah(Math.round(tambahan / 1000) * 1000)}/hari pada profil tahap ini; bukan janji`
        + (jalur === 'promosi'
          ? '; promosi hanya membayar bila antreanmu belum penuh — pelanggan tambahan yang pergi tidak menghasilkan apa-apa).'
          : ').')
      : 'Membeli kapasitas & ketenangan antrean — manfaatnya tidak dihitung sebagai rupiah harian.';
  }
  return {
    jalur, namaJalur: def.nama, tingkat, maks: !berikut, berikut,
    bisaBeli: !!berikut && meta.kas >= berikut.biaya,
    alasan: !berikut ? 'Sudah tingkat tertinggi.'
      : meta.kas >= berikut.biaya ? `Kas cukup (${formatRupiah(meta.kas)}).`
        : `Kas kurang ${formatRupiah(berikut.biaya - meta.kas)} lagi.`,
    balikModal,
  };
}

export function beliUpgradeMeta(meta: MetaWarung, jalur: JalurUpgrade): HasilMeta {
  const info = infoUpgrade(meta, jalur);
  if (!info.berikut) return gagal(`${info.namaJalur} sudah tingkat tertinggi.`);
  if (meta.kas < info.berikut.biaya) {
    return gagal(`Kas tidak cukup untuk ${info.berikut.nama}: butuh ${formatRupiah(info.berikut.biaya)}, kas ${formatRupiah(meta.kas)}.`);
  }
  if (!beliUpgrade(meta, jalur)) return gagal(info.alasan);
  return berhasil(`${info.berikut.nama} terpasang — ${info.berikut.efek}.`);
}

// --- Rekrut 5 peran (spec §3.4) ---

export interface InfoKaryawan {
  peran: PeranKaryawan;
  nama: string;
  jumlah: number;
  maks: number;
  gajiPerHari: number;
  efek: string;
  bisaRekrut: boolean;
  alasan: string;
}

export function infoKaryawan(meta: MetaWarung, peran: PeranKaryawan): InfoKaryawan {
  const def = KARYAWAN[peran];
  const jumlah = meta.karyawan[peran] ?? 0;
  const maks = peran === 'manajer' ? meta.cabang : def.maks;
  let alasan: string;
  let bisa = true;
  if (peran === 'manajer' && meta.cabang === 0) {
    bisa = false;
    alasan = 'Manajer direkrut otomatis satu per cabang — buka cabang dulu di Lokasi.';
  } else if (meta.tahap < def.tahapMin) {
    bisa = false;
    alasan = `Terbuka di tahap ${def.tahapMin} (${tahapDari(def.tahapMin).nama}).`;
  } else if (jumlah >= maks) {
    bisa = false;
    alasan = peran === 'manajer'
      ? 'Satu manajer per cabang sudah terisi.'
      : `Sudah maksimum ${maks} orang untuk tahap ini.`;
  } else {
    alasan = `Gaji ${formatRupiah(def.gajiPerHari)}/hari dibayar saat tutup; kas tidak cukup = tidak masuk besok, tanpa utang.`;
    // Peringatan jujur playtest sub-sprint 4: gaji karyawan awal
    // (pembantu tahap 1 = ±30% laba harian) adalah jebakan bila
    // direkrut sebelum laba sanggup menanggungnya.
    const rata = meta.labaHarianTerakhir.slice(-3);
    const rataLaba = rata.length
      ? rata.reduce((s, n) => s + n, 0) / rata.length : 0;
    const totalGajiBaru = gajiHarian(meta.karyawan) + def.gajiPerHari;
    if (rataLaba > 0 && totalGajiBaru > rataLaba * 0.25) {
      alasan += ` Hati-hati: total gaji menjadi ${formatRupiah(totalGajiBaru)}/hari, `
        + `±${Math.round(totalGajiBaru / rataLaba * 100)}% dari rata-rata laba `
        + `${formatRupiah(rataLaba)}/hari terakhir — pertimbangkan menunggu laba naik.`;
    }
  }
  return {
    peran, nama: def.nama, jumlah, maks, gajiPerHari: def.gajiPerHari,
    efek: def.efek, bisaRekrut: bisa, alasan,
  };
}

export function rekrutMeta(meta: MetaWarung, peran: PeranKaryawan): HasilMeta {
  const info = infoKaryawan(meta, peran);
  if (!info.bisaRekrut) return gagal(info.alasan);
  if (!rekrut(meta, peran)) return gagal(info.alasan);
  return berhasil(
    `${info.nama} direkrut (${info.jumlah + 1} orang). Total gaji kini `
    + `${formatRupiah(gajiHarian(meta.karyawan))}/hari.`,
  );
}

// --- Lokasi 5 tahap + cabang (spec §2.4) ---

export interface InfoTahap {
  tahap: number;
  nama: string;
  karakter: string;
  status: 'kini' | 'tercapai' | 'berikut' | 'terkunci' | 'cabang';
  syaratKas: number;
  syaratReputasi: number;
  sewaPerHari: number;
  bisaPindah: boolean;
  alasan: string;
}

export function daftarTahap(meta: MetaWarung): InfoTahap[] {
  const daftar: InfoTahap[] = TAHAP_LOKASI.map((t) => {
    const status: InfoTahap['status'] = t.tahap === meta.tahap ? 'kini'
      : t.tahap < meta.tahap ? 'tercapai'
        : t.tahap === meta.tahap + 1 ? 'berikut' : 'terkunci';
    const syarat = status === 'berikut' ? syaratPindahTahap(meta) : null;
    return {
      tahap: t.tahap, nama: t.nama, karakter: t.karakter, status,
      syaratKas: t.syaratKas, syaratReputasi: t.syaratReputasi,
      sewaPerHari: t.sewaPerHari,
      bisaPindah: !!syarat?.bisa,
      alasan: status === 'kini' ? 'Lokasimu sekarang.'
        : status === 'tercapai' ? 'Sudah dilewati.'
          : syarat ? syarat.alasan
            : `Syarat kas ${formatRupiah(t.syaratKas)} + reputasi ${String(t.syaratReputasi).replace('.', ',')}.`,
    };
  });
  daftar.push({
    tahap: 5, nama: 'Cabang ke-2 & seterusnya',
    karakter: 'Cabang berjalan semi-otomatis (manajer); laba pasif masuk laporan hari',
    status: 'cabang',
    syaratKas: CABANG.biayaPerCabang, syaratReputasi: 0,
    sewaPerHari: 0,
    bisaPindah: meta.tahap >= 4 && meta.kas >= CABANG.biayaPerCabang,
    alasan: meta.tahap < 4
      ? 'Terbuka sesudah warung modern 2 lantai (tahap 4).'
      : meta.kas >= CABANG.biayaPerCabang
        ? `Siap buka cabang ke-${meta.cabang + 1}: laba bersih pasif ±${formatRupiah(labaBersihCabangPerHari())}/hari sesudah gaji manajer.`
        : `Butuh kas ${formatRupiah(CABANG.biayaPerCabang)} per cabang (kurang ${formatRupiah(CABANG.biayaPerCabang - meta.kas)}).`,
  });
  return daftar;
}

export function pindahTahapMeta(meta: MetaWarung): HasilMeta {
  const syarat = syaratPindahTahap(meta);
  if (!syarat.bisa) return gagal(syarat.alasan);
  if (!pindahTahap(meta)) return gagal(syarat.alasan);
  return berhasil(`Pindah ke ${tahapDari(meta.tahap).nama}! Sewa kini ${formatRupiah(tahapDari(meta.tahap).sewaPerHari)}/hari.`);
}

export function beliCabangMeta(meta: MetaWarung): HasilMeta {
  if (meta.tahap < 4) return gagal('Cabang terbuka sesudah tahap 4 (warung modern 2 lantai).');
  if (meta.kas < CABANG.biayaPerCabang) {
    return gagal(`Kas tidak cukup untuk cabang: butuh ${formatRupiah(CABANG.biayaPerCabang)}, kas ${formatRupiah(meta.kas)}.`);
  }
  if (!beliCabang(meta)) return gagal('Cabang belum bisa dibuka.');
  return berhasil(
    `Cabang ke-${meta.cabang} dibuka dengan manajernya. Laba bersih pasif `
    + `±${formatRupiah(labaBersihCabangPerHari())}/hari masuk laporan.`,
  );
}

// --- Target 20 (spec §2.4) ---

export interface InfoTarget {
  id: string;
  label: string;
  nilai: number;
  kini: number;
  selesai: boolean;
  persen: number;
  teksKini: string;
}

function nilaiKiniTarget(meta: MetaWarung, ukur: string): number {
  switch (ukur) {
    case 'menuTerbuka': return meta.menuTerbuka.length;
    case 'karyawan': return Object.values(meta.karyawan).reduce((s, n) => s + (n ?? 0), 0);
    case 'tahap': return meta.tahap;
    case 'cabang': return meta.cabang;
    case 'kas': return meta.kas;
    case 'reputasi': return meta.reputasi;
    case 'hariKe': return meta.hariKe;
    default: return meta.totalPelanggan;
  }
}

export function daftarTarget(meta: MetaWarung): InfoTarget[] {
  return TARGET_WARUNG.map((t) => {
    const kini = nilaiKiniTarget(meta, t.ukur);
    const selesai = meta.targetSelesai.includes(t.id) || kini >= t.nilai;
    const teksKini = t.ukur === 'kas'
      ? `${formatRupiah(Math.min(kini, t.nilai))} / ${formatRupiah(t.nilai)}`
      : t.ukur === 'reputasi'
        ? `★ ${kini.toFixed(1).replace('.', ',')} / ${t.nilai.toFixed(1).replace('.', ',')}`
        : `${Math.min(kini, t.nilai).toLocaleString('id-ID')} / ${t.nilai.toLocaleString('id-ID')}`;
    return {
      id: t.id, label: t.label, nilai: t.nilai, kini, selesai,
      persen: Math.min(100, Math.round((kini / t.nilai) * 100)), teksKini,
    };
  });
}

// --- Sambutan offline (spec §3.7, dinyatakan terbuka) ---

/** Ambang tampil modal: pergi ≥5 menit dan ada hasil nyata. */
export const SAMBUTAN_MIN_ELAPSED_MS = 5 * 60_000;

export interface SambutanOffline {
  tampil: boolean;
  hasil: HasilSettleOffline;
  teksPergi: string;
  teksCap: string;
}

export function formatDurasiPergi(elapsedMs: number): string {
  const menit = Math.floor(elapsedMs / 60_000);
  if (menit < 60) return `${Math.max(1, menit)} menit`;
  const jam = Math.floor(menit / 60);
  const sisaMenit = menit % 60;
  if (jam < 24) return sisaMenit ? `${jam} jam ${sisaMenit} menit` : `${jam} jam`;
  const hari = Math.floor(jam / 24);
  return `${hari} hari ${jam % 24} jam`;
}

/**
 * Hitung settle + keputusan tampil tanpa mengubah meta; pemanggil
 * menerapkan hasil.hasil ke kas hanya bila tampil (sekali, lalu
 * simpan agar tidak dobel). Cap yang mengikat dinyatakan terbuka.
 */
export function sambutanOffline(
  meta: MetaWarung, lastSeenMs: number, sekarangMs: number,
): SambutanOffline {
  const hasil = hitungSettleOffline({
    labaHarianTerakhir: meta.labaHarianTerakhir, lastSeenMs, sekarangMs,
  });
  const tampil = hasil.hasil > 0 && hasil.elapsedMs >= SAMBUTAN_MIN_ELAPSED_MS;
  const teksCap = hasil.terpotongOleh === 'tiga-hari'
    ? `Terpotong cap ≤3× laba harian (${formatRupiah(hasil.capTigaHari)}), bukan cap waktu.`
    : hasil.terpotongOleh === 'waktu'
      ? `Terpotong cap waktu ${hasil.capJam} jam @50%.`
      : 'Tidak terpotong cap mana pun.';
  return { tampil, hasil, teksPergi: formatDurasiPergi(hasil.elapsedMs), teksCap };
}

// --- Filter nama kartu skor (lokal saja, spec §8.2) ---

// Kata kasar umum Indonesia + Inggris. Kata pendek (<5 huruf)
// hanya dicocokkan sebagai token utuh agar nama sah seperti
// "Taiwan" atau "Sate Asu..." tidak ikut tersensor; kata panjang
// dicocokkan sebagai substring token sesudah normalisasi leet.
const KATA_KASAR = [
  'anjing', 'bangsat', 'bajingan', 'brengsek', 'kampret', 'keparat',
  'jancok', 'jancuk', 'kontol', 'memek', 'ngentot', 'goblok', 'tolol',
  'sialan', 'monyet', 'babi', 'asu', 'tai', 'tahi', 'perek', 'lonte',
  'fuck', 'shit', 'bitch', 'bastard', 'dick', 'pussy', 'whore', 'slut',
];

function normalisasiToken(token: string): string {
  return token.toLowerCase()
    .replace(/[013457@$]/g, (c) => ({
      '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's',
    }[c] ?? c))
    .replace(/[^a-z]/g, '');
}

function tokenKasar(token: string): boolean {
  const n = normalisasiToken(token);
  if (!n) return false;
  return KATA_KASAR.some((kata) => (kata.length >= 5 ? n.includes(kata) : n === kata));
}

export interface NamaKartu {
  nama: string;
  tersaring: boolean;
}

/**
 * Nama untuk kartu skor yang dibagikan: token kasar disensor,
 * sisanya dipertahankan. Nama di spanduk perangkat tidak diubah —
 * filter hanya untuk kartu keluar (lokal, tanpa server).
 */
export function namaUntukKartu(namaWarung: string): NamaKartu {
  const token = namaWarung.split(/\s+/).filter(Boolean);
  let tersaring = false;
  const bersih = token.map((t) => {
    if (tokenKasar(t)) { tersaring = true; return '•••'; }
    return t;
  }).join(' ');
  return { nama: bersih || 'Warungku', tersaring };
}

// --- Ringkasan kartu skor (spec §4.3) ---

export interface RingkasanKartu {
  judul: string;
  skor: string;
  subjudul: string;
  baris: string[];
  tersaring: boolean;
}

export function ringkasanKartu(meta: MetaWarung, namaWarung: string): RingkasanKartu {
  const nama = namaUntukKartu(namaWarung);
  return {
    judul: nama.nama,
    skor: `★ ${meta.reputasi.toFixed(1).replace('.', ',')}`,
    subjudul: `${tahapDari(meta.tahap).nama} · hari ke-${meta.hariKe}`,
    baris: [
      `${meta.totalPelanggan.toLocaleString('id-ID')} pelanggan terlayani`,
      `Omzet total ${formatRupiah(meta.totalOmzet)}`,
      meta.cabang > 0 ? `${meta.cabang} cabang` : `${meta.menuTerbuka.length} menu terbuka`,
    ],
    tersaring: nama.tersaring,
  };
}

/** Harga jual kini semua menu terbuka (untuk layar Harga). */
export function daftarHarga(meta: MetaWarung) {
  return meta.menuTerbuka.map((id) => ({
    menu: MENU_BY_ID[id],
    harga: hargaJual(meta, id),
    pratinjau: pratinjauHarga(id, hargaJual(meta, id), meta.bintangResep)!,
  }));
}
