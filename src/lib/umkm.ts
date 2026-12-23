// umkm — mesin harga-jual-umkm + pajak-umkm Kategori 14 (Sprint
// GAJ-6, spec §4.7-4.8) di atas dataset beku
// src/data/id-marketplace-fee.json + src/data/id-pph-umkm.json.
// Fungsi murni, integer rupiah di semua keluaran; jumlah segmen
// batang menutup harga jual persis (untung adalah sisa penutup,
// boleh negatif = rugi berlabel). Fee preset hanya yang
// terverifikasi resmi langsung (delta D-6); persen yang diedit
// pengguna menandai hasil fee kustom. Pajak penjualan TIDAK
// dicampur ke batang untung (spec §4.7) — diarahkan ke pajak-umkm.
import feeData from '../data/id-marketplace-fee.json' with { type: 'json' };
import pajakData from '../data/id-pph-umkm.json' with { type: 'json' };
import { formatIDR } from './finance-pipeline/money.ts';
import { marginMarkup } from './finance-pipeline/margin.ts';

export const FEE_META = feeData.meta;
export const PAJAK_META = pajakData.meta;
export const KATEGORI_DINAMIS = feeData.tokopediaTiktok.komisiDinamis.kategori;
export const TOKOPEDIA_TIKTOK = feeData.tokopediaTiktok;
export const SHOPEE = feeData.shopee;

const roundIDR = (x: number) => Math.floor(x + 0.5);
const clampPersen = (x: number) => Math.min(100, Math.max(0, Number.isFinite(x) ? x : 0));

export function labelProvenansFee(): string {
  return `Fee preset dicek ${feeData.dicekPada} dari halaman bantuan resmi platform (Seller University Tokopedia/TikTok Shop + Pusat Edukasi Penjual Shopee) · snapshot ${feeData.meta.frozenAt}, umur maksimum 3 bulan · setiap persen bisa diedit — angka final di dashboard seller-mu`;
}
export function labelProvenansPajak(): string {
  return `Tarif per PP 55/2022 sebagaimana diubah PP 20/2026 (berlaku 22 April 2026) + PMK 164/2023 · sumber resmi DJP pajak.go.id / JDIH Kemenkeu · snapshot ${pajakData.meta.frozenAt}`;
}
/** Banner basi fee: snapshot melewati umur maksimum 3 bulan (D-6). */
export function feeBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${feeData.meta.validUntil}T00:00:00+07:00`).getTime();
}
export function pajakBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${pajakData.meta.validUntil}T00:00:00+07:00`).getTime();
}

export type PlatformId = 'tokopedia-tiktok' | 'shopee' | 'ojol-food' | 'toko-sendiri';

export interface InputHargaJual {
  hpp: number;
  hargaJual: number;
  /** Diskon/voucher ditanggung penjual per unit (rupiah). */
  diskon: number;
  /** Fee platform persen dari (harga - diskon). */
  feePlatformPersen: number;
  /** Fee pembayaran/program persen dari (harga - diskon), cap opsional. */
  feePembayaranPersen: number;
  feePembayaranCap: number | null;
  /** Fee tetap per pesanan/unit (pemrosesan, logistik, kemasan). */
  feeTetap: number;
  /** true bila persen menyimpang dari preset resmi / isian manual. */
  feeKustom: boolean;
}

export interface HasilHargaJual {
  dasarFee: number;
  feePlatform: number;
  feePembayaran: number;
  feeTetap: number;
  totalFee: number;
  untung: number;
  rugi: boolean;
  marginPersen: number | null;
  markupPersen: number | null;
  feeKustom: boolean;
}

/**
 * Batang untung per unit: harga = HPP + diskon + fee platform +
 * fee pembayaran + fee tetap + untung (sisa penutup persis).
 * Dasar fee = harga - diskon penjual (rumus resmi kedua platform).
 */
export function hitungHargaJual(input: InputHargaJual): HasilHargaJual {
  const harga = Math.max(0, Math.round(input.hargaJual));
  const hpp = Math.max(0, Math.round(input.hpp));
  const diskon = Math.min(harga, Math.max(0, Math.round(input.diskon)));
  const dasarFee = harga - diskon;
  const feePlatform = roundIDR(dasarFee * clampPersen(input.feePlatformPersen) / 100);
  let feePembayaran = roundIDR(dasarFee * clampPersen(input.feePembayaranPersen) / 100);
  if (input.feePembayaranCap !== null) feePembayaran = Math.min(feePembayaran, Math.max(0, Math.round(input.feePembayaranCap)));
  const feeTetap = Math.max(0, Math.round(input.feeTetap));
  const totalFee = feePlatform + feePembayaran + feeTetap;
  const untung = harga - hpp - diskon - totalFee;
  const mm = marginMarkup(hpp + diskon + totalFee, harga);
  return {
    dasarFee, feePlatform, feePembayaran, feeTetap, totalFee, untung,
    rugi: untung < 0, marginPersen: mm.marginPct, markupPersen: mm.markupPct,
    feeKustom: input.feeKustom,
  };
}

export interface HasilHargaAman {
  /** Harga minimum eksak (ceil rupiah) mencapai margin target. */
  hargaMinimum: number;
  /** Pembulatan psikologis ke atas (…900 / …000 terdekat di atas). */
  hargaPsikologis: number;
  selisihPsikologis: number;
  untungDiHargaMinimum: number;
}

/**
 * Harga aman margin target: selesaikan harga terkecil sehingga
 * untung/harga >= target, dengan fee persen+cap+tetap yang sama.
 * Pencarian biner integer rupiah (fee cap membuat rumus tertutup
 * tidak cukup); null bila target mustahil (fee+target >= 100%).
 */
export function hargaAman(
  input: Omit<InputHargaJual, 'hargaJual'> & { marginTargetPersen: number },
): HasilHargaAman | null {
  const target = input.marginTargetPersen;
  if (target >= 100) return null;
  const persenTotal = clampPersen(input.feePlatformPersen)
    + (input.feePembayaranCap === null ? clampPersen(input.feePembayaranPersen) : 0);
  if (persenTotal + target >= 100) return null;
  const cukup = (harga: number) => {
    const h = hitungHargaJual({ ...input, hargaJual: harga });
    return harga > 0 && h.untung * 100 >= target * harga;
  };
  let lo = 1;
  let hi = Math.max(1000, Math.round(input.hpp) * 4 + Math.round(input.feeTetap) * 4 + 100000);
  while (!cukup(hi)) { hi *= 2; if (hi > 1e13) return null; }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (cukup(mid)) hi = mid; else lo = mid + 1;
  }
  const hargaMinimum = lo;
  // Psikologis: kelipatan Rp1.000 berikutnya, atau …900 bila lebih dekat di atas.
  const keRibu = Math.ceil(hargaMinimum / 1000) * 1000;
  const ke900 = Math.floor(hargaMinimum / 1000) * 1000 + 900;
  const hargaPsikologis = ke900 >= hargaMinimum ? ke900 : keRibu;
  return {
    hargaMinimum,
    hargaPsikologis,
    selisihPsikologis: hargaPsikologis - hargaMinimum,
    untungDiHargaMinimum: hitungHargaJual({ ...input, hargaJual: hargaMinimum }).untung,
  };
}

export interface HasilBep {
  /** Unit utuh per bulan agar kontribusi menutup biaya tetap; null bila untung/unit <= 0. */
  unit: number | null;
  kontribusiPerUnit: number;
}

export function bepUnit(untungPerUnit: number, biayaTetapBulanan: number): HasilBep {
  const tetap = Math.max(0, Math.round(biayaTetapBulanan));
  if (untungPerUnit <= 0) return { unit: null, kontribusiPerUnit: untungPerUnit };
  return { unit: Math.ceil(tetap / untungPerUnit), kontribusiPerUnit: untungPerUnit };
}

// --- PPh final UMKM ---

export type SubjekPajak = 'orang-pribadi' | 'perseroan-perorangan' | 'koperasi' | 'badan-lain';

export interface BulanPajak {
  omzet: number;
  kumulatif: number;
  kenaPajak: number;
  pph: number;
  /** Bulan ambang bebas Rp500jt pertama kali terlampaui (orang pribadi). */
  ambangTerlampaui: boolean;
  /** Bulan kumulatif pertama kali melewati plafon Rp4,8 miliar. */
  plafonTerlampaui: boolean;
}

export interface HasilPajakUmkm {
  subjek: SubjekPajak;
  bulan: BulanPajak[];
  totalOmzet: number;
  totalKenaPajak: number;
  totalPph: number;
  sisaBebas: number;
  melewatiPlafon: boolean;
  /** badan-lain: bukan subjek PP 20/2026 (kecuali peralihan lama). */
  bukanSubjek: boolean;
}

/**
 * PPh final 0,5% per bulan. Orang pribadi: bagian kumulatif sampai
 * Rp500jt/tahun tidak dikenai (PP 55/2022 Pasal 60 ayat 2, fixture
 * resmi Tuan R); bulan pelampauan hanya kelebihannya yang kena.
 * Perseroan perorangan/koperasi: tanpa fasilitas Rp500jt.
 * Melewati Rp4,8M di tengah tahun: tetap final sampai akhir tahun
 * pajak itu (penjelasan Pasal 61), tahun berikutnya ketentuan umum.
 */
export function hitungPajakUmkm(omzetBulanan: number[], subjek: SubjekPajak): HasilPajakUmkm {
  const bebas = subjek === 'orang-pribadi' ? pajakData.bebasOrangPribadi : 0;
  let kumulatif = 0;
  let ambangSudah = false;
  let plafonSudah = false;
  const bulan: BulanPajak[] = Array.from({ length: 12 }, (_, i) => {
    const omzet = Math.max(0, Math.round(omzetBulanan[i] ?? 0));
    const sebelum = kumulatif;
    kumulatif += omzet;
    const kenaPajak = Math.max(0, kumulatif - bebas) - Math.max(0, sebelum - bebas);
    const ambangTerlampaui = !ambangSudah && bebas > 0 && sebelum < bebas && kumulatif >= bebas && omzet > 0;
    if (ambangTerlampaui) ambangSudah = true;
    const plafonTerlampaui = !plafonSudah && sebelum <= pajakData.plafonOmzet && kumulatif > pajakData.plafonOmzet;
    if (plafonTerlampaui) plafonSudah = true;
    return {
      omzet, kumulatif, kenaPajak,
      pph: roundIDR(kenaPajak * pajakData.tarifPersen / 100),
      ambangTerlampaui, plafonTerlampaui,
    };
  });
  return {
    subjek, bulan,
    totalOmzet: kumulatif,
    totalKenaPajak: bulan.reduce((s, b) => s + b.kenaPajak, 0),
    totalPph: bulan.reduce((s, b) => s + b.pph, 0),
    sisaBebas: Math.max(0, bebas - kumulatif),
    melewatiPlafon: kumulatif > pajakData.plafonOmzet,
    bukanSubjek: subjek === 'badan-lain',
  };
}

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export { NAMA_BULAN };

/**
 * Tenggat setor masa pajak bulan ke-`bulanIdx` (0=Jan) tahun
 * `tahun`: tanggal 15 bulan berikutnya (PMK 164/2023), digeser ke
 * hari kerja berikutnya bila jatuh akhir pekan / hari libur SKB
 * pada himpunan `hariLibur` (YYYY-MM-DD). Geser adalah konvensi
 * pengingat berlabel, bukan ketetapan DJP.
 */
export function tenggatSetor(tahun: number, bulanIdx: number, hariLibur: Set<string> = new Set()): { tanggal: Date; digeser: boolean } {
  const d = new Date(Date.UTC(tahun, bulanIdx + 1, pajakData.setorTanggal));
  let digeser = false;
  const kunci = () => d.toISOString().slice(0, 10);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || hariLibur.has(kunci())) {
    d.setUTCDate(d.getUTCDate() + 1);
    digeser = true;
  }
  return { tanggal: d, digeser };
}

/** Berkas .ics pengingat setor 12 bulan, dibuat lokal (string). */
export function buatIcsSetor(
  tahun: number,
  hasil: HasilPajakUmkm,
  hariLibur: Set<string> = new Set(),
  sekarang: Date = new Date(),
  locale: 'id' | 'en' = 'id',
): string {
  const en = locale === 'en';
  const BULAN_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const stamp = sekarang.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const fmtTanggal = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');
  const baris = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//free-toolkits//pajak-umkm//ID', 'CALSCALE:GREGORIAN'];
  hasil.bulan.forEach((b, i) => {
    const { tanggal, digeser } = tenggatSetor(tahun, i, hariLibur);
    const akhir = new Date(tanggal); akhir.setUTCDate(akhir.getUTCDate() + 1);
    baris.push(
      'BEGIN:VEVENT',
      `UID:pph-final-umkm-${tahun}-${String(i + 1).padStart(2, '0')}@arc.ai.id`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${fmtTanggal(tanggal)}`,
      `DTEND;VALUE=DATE:${fmtTanggal(akhir)}`,
      en
        ? `SUMMARY:Pay small-business final PPh 0\\.5% for ${BULAN_EN[i]} ${tahun} — estimate ${formatIDR(b.pph)}`
        : `SUMMARY:Setor PPh final UMKM 0\\,5% masa ${NAMA_BULAN[i]} ${tahun} — estimasi ${formatIDR(b.pph)}`,
      en
        ? `DESCRIPTION:Local reminder from the free-toolkits small business tax calculator (Indonesia). Estimated final PPh for ${BULAN_EN[i]} ${tahun}: ${formatIDR(b.pph)} from taxable revenue ${formatIDR(b.kenaPajak)}. Deadline is the 15th of the following month (PMK 164/2023)${digeser ? ', shifted from a weekend/SKB holiday according to the snapshot-labelled holiday dataset' : ''}. Create the billing code in Coretax DJP (KAP-KJS ${pajakData.kapKjs}). An estimate, not an assessment; scheme eligibility is determined by DJP.`
        : `DESCRIPTION:Pengingat lokal dari kalkulator pajak-umkm free-toolkits. Estimasi PPh final masa ${NAMA_BULAN[i]} ${tahun}: ${formatIDR(b.pph)} dari omzet kena pajak ${formatIDR(b.kenaPajak)}. Tenggat tanggal 15 bulan berikutnya (PMK 164/2023)${digeser ? ', digeser dari akhir pekan/hari libur SKB menurut dataset libur berlabel snapshot' : ''}. Buat kode billing di Coretax DJP (KAP-KJS ${pajakData.kapKjs}). Estimasi bukan ketetapan; kelayakan skema ditentukan DJP.`,
      'BEGIN:VALARM', 'TRIGGER:-P3D', 'ACTION:DISPLAY', en ? 'DESCRIPTION:Pay small-business final PPh in 3 days' : 'DESCRIPTION:Setor PPh final UMKM dalam 3 hari', 'END:VALARM',
      'END:VEVENT',
    );
  });
  baris.push('END:VCALENDAR');
  return baris.join('\r\n') + '\r\n';
}

export const DISCLAIMER_HARGA =
  'Preset fee adalah titik awal berlabel tanggal dicek, bukan janji: fee berubah beberapa kali setahun dan berbeda per kategori produk/status seller. Angka final adalah rincian penghasilan di dashboard seller-mu. Pajak atas penjualan tidak dicampur ke batang ini — hitung di kalkulator pajak UMKM.';
export const DISCLAIMER_PAJAK =
  'Estimasi setor menurut PP 55/2022 sebagaimana diubah PP 20/2026 — bukan SPT dan bukan ketetapan. Kelayakan memakai tarif 0,5% (subjek, agregasi omzet suami-istri/perseroan perorangan, jasa pekerjaan bebas, ketentuan peralihan) ditentukan DJP, bukan tool ini. Omzet tidak disimpan dan tidak dikirim; .ics dibuat lokal di perangkatmu.';
