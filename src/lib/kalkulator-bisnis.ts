// kalkulator-bisnis (Wave C2): logika murni break-even, ROI, ROAS,
// metrik iklan (CTR/CPM/CPC/CVR/CPA), dan interplay margin<->markup.
// Semua fungsi total: masukan tak masuk akal menghasilkan null, bukan NaN.

export interface SkenarioBep {
  biayaTetap: number; // per periode (Rp)
  harga: number; // harga jual per unit (Rp)
  biayaVariabel: number; // biaya variabel per unit (Rp)
}

export interface HasilBep {
  kontribusi: number; // harga - biayaVariabel per unit
  marginKontribusiPersen: number; // kontribusi / harga * 100
  unitEksak: number; // titik impas eksak (bisa pecahan)
  unit: number; // dibulatkan ke atas (unit utuh pertama yang tidak rugi)
  rupiah: number; // unitEksak * harga
}

export function breakEven(s: SkenarioBep): HasilBep | null {
  if (!(s.harga > 0) || s.biayaTetap < 0 || s.biayaVariabel < 0) return null;
  const kontribusi = s.harga - s.biayaVariabel;
  if (kontribusi <= 0) return null;
  const unitEksak = s.biayaTetap / kontribusi;
  return {
    kontribusi,
    marginKontribusiPersen: (kontribusi / s.harga) * 100,
    unitEksak,
    unit: Math.ceil(unitEksak),
    rupiah: unitEksak * s.harga,
  };
}

/** Laba (negatif = rugi) pada volume unit tertentu. */
export function labaPada(s: SkenarioBep, unit: number): number {
  return unit * (s.harga - s.biayaVariabel) - s.biayaTetap;
}

/** ROI persen: (hasil - modal) / modal * 100. */
export function roiPersen(modal: number, hasil: number): number | null {
  if (!(modal > 0)) return null;
  return ((hasil - modal) / modal) * 100;
}

/** ROAS: pendapatan per Rp1 belanja iklan (mis. 4,5x). */
export function roas(belanjaIklan: number, pendapatan: number): number | null {
  if (!(belanjaIklan > 0) || pendapatan < 0) return null;
  return pendapatan / belanjaIklan;
}

export interface MetrikIklan {
  ctrPersen: number | null; // klik / impresi
  cpm: number | null; // belanja per 1.000 impresi
  cpc: number | null; // belanja per klik
  cvrPersen: number | null; // konversi / klik
  cpa: number | null; // belanja per konversi
  roas: number | null;
  aov: number | null; // pendapatan per konversi
}

export function metrikIklan(m: {
  impresi: number; klik: number; konversi: number;
  belanja: number; pendapatan: number;
}): MetrikIklan {
  const bagi = (a: number, b: number) => (b > 0 && a >= 0 ? a / b : null);
  const ctr = bagi(m.klik, m.impresi);
  const cvr = bagi(m.konversi, m.klik);
  return {
    ctrPersen: ctr === null ? null : ctr * 100,
    cpm: m.impresi > 0 && m.belanja >= 0 ? (m.belanja / m.impresi) * 1000 : null,
    cpc: bagi(m.belanja, m.klik),
    cvrPersen: cvr === null ? null : cvr * 100,
    cpa: bagi(m.belanja, m.konversi),
    roas: roas(m.belanja, m.pendapatan),
    aov: bagi(m.pendapatan, m.konversi),
  };
}

/** Margin kotor % dari markup %: margin = markup / (100 + markup). */
export function marginDariMarkup(markupPersen: number): number | null {
  if (markupPersen <= -100) return null;
  return (markupPersen / (100 + markupPersen)) * 100;
}

/** Markup % dari margin %: markup = margin / (100 - margin). */
export function markupDariMargin(marginPersen: number): number | null {
  if (marginPersen >= 100) return null;
  return (marginPersen / (100 - marginPersen)) * 100;
}

/** Harga jual untuk margin target dari biaya per unit. */
export function hargaDariMargin(biaya: number, marginPersen: number): number | null {
  if (!(biaya >= 0) || marginPersen >= 100) return null;
  return biaya / (1 - marginPersen / 100);
}

/** Parse angka gaya Indonesia: "Rp1.500.000", "1,5", "1500000", "2,5jt", "750rb". */
export function parseAngkaID(teks: string): number | null {
  let t = teks.trim().toLowerCase().replace(/^rp\s*/, '').replace(/\s+/g, '');
  if (!t) return null;
  let kali = 1;
  if (t.endsWith('jt') || t.endsWith('juta')) { kali = 1_000_000; t = t.replace(/juta$|jt$/, ''); }
  else if (t.endsWith('rb') || t.endsWith('ribu')) { kali = 1_000; t = t.replace(/ribu$|rb$/, ''); }
  // titik = pemisah ribuan bila diikuti tepat 3 digit; koma = desimal
  t = t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n * kali : null;
}

export function formatRupiah(n: number): string {
  const bulat = Math.round(n);
  const tanda = bulat < 0 ? '−' : '';
  return `${tanda}Rp${Math.abs(bulat).toLocaleString('id-ID')}`;
}

export function formatPersen(n: number, desimal = 1): string {
  return `${n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal })}%`;
}

export function formatAngka(n: number, desimal = 0): string {
  return n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
}
