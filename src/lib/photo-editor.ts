// Logika murni Photo Editor ber-layer (photo-editor).
// Tanpa DOM: diuji Node (tests/photo-editor.test.mjs), dipakai
// PhotoEditorTool.astro. Semua koordinat layer dalam piksel ruang
// keluaran (foto dasar sesudah rotasi/flip, resolusi penuh sesudah
// cap) — pratinjau tinggal menskala saat menggambar, ekspor skala 1.

/** Sisi terpanjang foto dasar yang diproses (px). Di atas ini foto
 *  diperkecil proporsional dan UI wajib menyatakannya jujur. */
export const MAKS_SISI_PX = 8000;

/** Batas riwayat undo agar snapshot tidak menumpuk tanpa akhir. */
export const MAKS_RIWAYAT = 50;

export type JenisLayer = 'teks' | 'bentuk' | 'gambar';
export type JenisBentuk = 'persegi' | 'elips' | 'garis';

export interface Layer {
  id: string;
  jenis: JenisLayer;
  nama: string;
  /** Kiri-atas kotak layer (px ruang keluaran). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0..1 */
  opasitas: number;
  terlihat: boolean;
  // teks
  teks?: string;
  ukuranFont?: number;
  tebal?: boolean;
  // teks + bentuk
  warna?: string;
  // bentuk
  bentuk?: JenisBentuk;
  /** Ketebalan garis untuk bentuk 'garis' (px). */
  ketebalan?: number;
  // gambar: kunci bitmap yang dipegang komponen (snapshot riwayat
  // hanya menyimpan kunci ini, bukan bitmap-nya).
  srcId?: string;
}

export interface Penyesuaian {
  /** Eksposur -100..100 dipetakan -2..+2 EV (faktor 2^EV). */
  eksposur: number;
  /** Persen delta -100..100 (0 = asli). */
  kecerahan: number;
  kontras: number;
  saturasi: number;
  /** Derajat -180..180. */
  rona: number;
  /** Radius blur px ruang keluaran 0..50. */
  blur: number;
  /** Persen 0..100. */
  grayscale: number;
  sepia: number;
  /** -100..100: saturasi adaptif (warna kusam naik lebih banyak). */
  vibrance: number;
  /** -100..100: dingin (biru) .. hangat (kuning/merah). */
  temperatur: number;
  /** -100..100: hijau .. magenta. */
  tint: number;
  /** -100..100: area terang saja. */
  highlight: number;
  /** -100..100: area gelap saja. */
  bayangan: number;
  /** -100..100: negatif melembutkan, positif menajamkan (unsharp). */
  ketajaman: number;
  /** -100..100: positif menggelapkan tepi, negatif menerangkan. */
  vignette: number;
}

export const PENYESUAIAN_NOL: Penyesuaian = {
  eksposur: 0, kecerahan: 0, kontras: 0, saturasi: 0, rona: 0,
  blur: 0, grayscale: 0, sepia: 0, vibrance: 0, temperatur: 0,
  tint: 0, highlight: 0, bayangan: 0, ketajaman: 0, vignette: 0,
};

/** 12 slider adjust utama (Wave F): eksposur, kecerahan, kontras,
 *  saturasi, vibrance, temperatur, tint, highlight, bayangan,
 *  ketajaman, blur, vignette. Rona/grayscale/sepia = efek kreatif. */
export const SLIDER_ADJUST_12 = [
  'eksposur', 'kecerahan', 'kontras', 'saturasi', 'vibrance',
  'temperatur', 'tint', 'highlight', 'bayangan', 'ketajaman',
  'blur', 'vignette',
] as const;

/** Keadaan yang masuk snapshot undo/redo. Foto dasar sendiri tidak
 *  ikut: memuat foto baru mereset riwayat (dinyatakan di UI). */
export interface KeadaanEditor {
  penyesuaian: Penyesuaian;
  /** 0 | 90 | 180 | 270 searah jarum jam. */
  rotasi: number;
  balikH: boolean;
  balikV: boolean;
  layers: Layer[];
  terpilihId: string | null;
}

const jepit = (v: number, min: number, maks: number): number =>
  Math.min(maks, Math.max(min, Number.isFinite(v) ? v : min));

const bulat = (v: number): number => Math.round(v * 1000) / 1000;

/** String ctx.filter dari penyesuaian. Nilai nol/default dihilangkan;
 *  semua nilai dijepit ke rentang sah. `skala` menskala blur untuk
 *  pratinjau yang diperkecil agar tampak sama dengan ekspor. */
export function stringFilter(p: Penyesuaian, skala = 1): string {
  const bagian: string[] = [];
  const persen = (nama: string, v: number) => {
    const d = jepit(v, -100, 100);
    if (d !== 0) bagian.push(`${nama}(${bulat(1 + d / 100)})`);
  };
  persen('brightness', p.kecerahan);
  persen('contrast', p.kontras);
  persen('saturate', p.saturasi);
  const rona = jepit(p.rona, -180, 180);
  if (rona !== 0) bagian.push(`hue-rotate(${bulat(rona)}deg)`);
  const blur = jepit(p.blur, 0, 50) * Math.max(0, skala);
  if (blur > 0) bagian.push(`blur(${bulat(blur)}px)`);
  const gray = jepit(p.grayscale, 0, 100);
  if (gray > 0) bagian.push(`grayscale(${bulat(gray / 100)})`);
  const sepia = jepit(p.sepia, 0, 100);
  if (sepia > 0) bagian.push(`sepia(${bulat(sepia / 100)})`);
  return bagian.length ? bagian.join(' ') : 'none';
}

export function penyesuaianBerubah(p: Penyesuaian): boolean {
  return stringFilter(p) !== 'none' || penyesuaianPikselBerubah(p);
}

export function penyesuaianPikselBerubah(p: Penyesuaian): boolean {
  return [p.eksposur, p.vibrance, p.temperatur, p.tint, p.highlight,
    p.bayangan, p.ketajaman, p.vignette].some((v) => (v ?? 0) !== 0);
}

/**
 * Terapkan penyesuaian piksel (di luar ctx.filter) langsung ke
 * buffer RGBA: eksposur EV, vibrance adaptif, temperatur/tint,
 * highlight/bayangan berbobot luminansi, vignette radial, dan
 * ketajaman unsharp 3x3 (negatif = lembut). Murni & diuji Node.
 * Pratinjau diperkecil + ekspor resolusi penuh memakai fungsi sama.
 */
export function terapkanPenyesuaianPiksel(
  data: Uint8ClampedArray, w: number, h: number, p: Penyesuaian,
): void {
  if (!penyesuaianPikselBerubah(p) || w < 1 || h < 1) return;
  const ev = Math.pow(2, jepit(p.eksposur ?? 0, -100, 100) / 50);
  const vib = jepit(p.vibrance ?? 0, -100, 100) / 100;
  const temp = jepit(p.temperatur ?? 0, -100, 100) / 100;
  const tint = jepit(p.tint ?? 0, -100, 100) / 100;
  const hi = jepit(p.highlight ?? 0, -100, 100) / 100;
  const sh = jepit(p.bayangan ?? 0, -100, 100) / 100;
  const vig = jepit(p.vignette ?? 0, -100, 100) / 100;
  const cx = w / 2, cy = h / 2;
  const maksJarak = Math.hypot(cx, cy) || 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = data[i] * ev, g = data[i + 1] * ev, b = data[i + 2] * ev;
      // Temperatur/tint: geser kanal berlawanan.
      r += temp * 28; b -= temp * 28;
      g -= tint * 22; r += tint * 11; b += tint * 11;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Highlight/bayangan berbobot posisi luminansi.
      const wHi = Math.max(0, (lum / 255 - 0.45) / 0.55);
      const wSh = Math.max(0, (0.55 - lum / 255) / 0.55);
      const geser = hi * 70 * wHi * wHi + sh * 70 * wSh * wSh;
      r += geser; g += geser; b += geser;
      // Vibrance: dorong dari rata-rata, lebih kuat saat kusam.
      if (vib !== 0) {
        const rata = (r + g + b) / 3;
        const jenuh = Math.max(r, g, b) - Math.min(r, g, b);
        const faktor = 1 + vib * (1 - Math.min(1, jenuh / 180));
        r = rata + (r - rata) * faktor;
        g = rata + (g - rata) * faktor;
        b = rata + (b - rata) * faktor;
      }
      if (vig !== 0) {
        const d = Math.hypot(x - cx, y - cy) / maksJarak;
        const f = 1 - vig * 0.75 * d * d;
        r *= f; g *= f; b *= f;
      }
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
    }
  }
  const tajam = jepit(p.ketajaman ?? 0, -100, 100) / 100;
  if (tajam !== 0 && w > 2 && h > 2) {
    const asli = new Uint8ClampedArray(data);
    const k = tajam * 0.9;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const tetangga = (asli[i - 4 + c] + asli[i + 4 + c]
            + asli[i - w * 4 + c] + asli[i + w * 4 + c]) / 4;
          data[i + c] = asli[i + c] + k * (asli[i + c] - tetangga);
        }
      }
    }
  }
}

/** Dimensi sesudah cap sisi terpanjang; tidak pernah memperbesar. */
export function capDimensi(
  w: number, h: number, maks = MAKS_SISI_PX,
): { w: number; h: number; dicap: boolean } {
  const terpanjang = Math.max(w, h);
  if (terpanjang <= maks) return { w, h, dicap: false };
  const f = maks / terpanjang;
  return {
    w: Math.max(1, Math.round(w * f)),
    h: Math.max(1, Math.round(h * f)),
    dicap: true,
  };
}

/** Dimensi keluaran sesudah rotasi 90/270 (sisi bertukar). */
export function dimensiKeluaran(
  w: number, h: number, rotasi: number,
): { w: number; h: number } {
  return rotasi % 180 === 0 ? { w, h } : { w: h, h: w };
}

/** Muat gambar layer ke dalam kotak maks tanpa mengubah rasio. */
export function muatKeKotak(
  w: number, h: number, maksW: number, maksH: number,
): { w: number; h: number } {
  const f = Math.min(1, maksW / w, maksH / h);
  return { w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f)) };
}

// --- Pabrik layer (id disuntik pemanggil agar murni/dapat diuji) ---

export function buatLayerTeks(
  id: string, kanvasW: number, kanvasH: number, teks = 'Teks baru',
): Layer {
  const ukuranFont = Math.max(24, Math.round(Math.min(kanvasW, kanvasH) * 0.09));
  const w = Math.round(kanvasW * 0.7);
  const h = Math.round(ukuranFont * 1.3);
  return {
    id, jenis: 'teks', nama: 'Teks', teks, ukuranFont, tebal: true,
    warna: '#ffffff', x: Math.round((kanvasW - w) / 2),
    y: Math.round((kanvasH - h) / 2), w, h, opasitas: 1, terlihat: true,
  };
}

export function buatLayerBentuk(
  id: string, bentuk: JenisBentuk, kanvasW: number, kanvasH: number,
): Layer {
  const sisi = Math.round(Math.min(kanvasW, kanvasH) * 0.34);
  const nama = bentuk === 'persegi' ? 'Persegi'
    : bentuk === 'elips' ? 'Elips' : 'Garis';
  return {
    id, jenis: 'bentuk', bentuk, nama, warna: '#f59e0b',
    ketebalan: Math.max(4, Math.round(Math.min(kanvasW, kanvasH) * 0.012)),
    x: Math.round((kanvasW - sisi) / 2), y: Math.round((kanvasH - sisi) / 2),
    w: sisi, h: bentuk === 'garis' ? Math.round(sisi / 2) : sisi,
    opasitas: 1, terlihat: true,
  };
}

export function buatLayerGambar(
  id: string, srcId: string, imgW: number, imgH: number,
  kanvasW: number, kanvasH: number, nama = 'Gambar',
): Layer {
  const { w, h } = muatKeKotak(imgW, imgH, kanvasW * 0.6, kanvasH * 0.6);
  return {
    id, jenis: 'gambar', srcId, nama,
    x: Math.round((kanvasW - w) / 2), y: Math.round((kanvasH - h) / 2),
    w, h, opasitas: 1, terlihat: true,
  };
}

/** Salinan layer dengan id baru, digeser sedikit agar terlihat. */
export function duplikatLayer(layer: Layer, idBaru: string, geser = 24): Layer {
  return {
    ...layer, id: idBaru, nama: `${layer.nama} salinan`,
    x: layer.x + geser, y: layer.y + geser,
  };
}

/** Pindah urutan layer: arah +1 = ke atas (lebih depan, akhir array),
 *  -1 = ke bawah. Mengembalikan array baru; di ujung = tidak berubah. */
export function pindahLayer(layers: Layer[], id: string, arah: 1 | -1): Layer[] {
  const i = layers.findIndex((l) => l.id === id);
  const j = i + arah;
  if (i < 0 || j < 0 || j >= layers.length) return layers;
  const hasil = [...layers];
  [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  return hasil;
}

// --- Geometri / hit-test ---

export function titikDalamLayer(layer: Layer, px: number, py: number): boolean {
  if (layer.jenis === 'bentuk' && layer.bentuk === 'elips') {
    const rx = layer.w / 2, ry = layer.h / 2;
    if (rx <= 0 || ry <= 0) return false;
    const dx = (px - (layer.x + rx)) / rx;
    const dy = (py - (layer.y + ry)) / ry;
    return dx * dx + dy * dy <= 1;
  }
  if (layer.jenis === 'bentuk' && layer.bentuk === 'garis') {
    // Jarak titik ke segmen diagonal kotak, toleransi = setengah
    // ketebalan + margin sentuh minimum.
    const x1 = layer.x, y1 = layer.y + layer.h;
    const x2 = layer.x + layer.w, y2 = layer.y;
    const dx = x2 - x1, dy = y2 - y1;
    const panjang2 = dx * dx + dy * dy;
    const t = panjang2 === 0 ? 0
      : jepit(((px - x1) * dx + (py - y1) * dy) / panjang2, 0, 1);
    const jarak = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    return jarak <= Math.max(14, (layer.ketebalan ?? 6) / 2 + 8);
  }
  return px >= layer.x && px <= layer.x + layer.w
    && py >= layer.y && py <= layer.y + layer.h;
}

/** Layer teratas yang terlihat di titik itu (akhir array = terdepan),
 *  atau null. Layer tersembunyi tidak pernah terpilih lewat kanvas. */
export function layerDiTitik(layers: Layer[], px: number, py: number): Layer | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    if (layers[i].terlihat && titikDalamLayer(layers[i], px, py)) return layers[i];
  }
  return null;
}

export type Sudut = 'se' | 'sw' | 'ne' | 'nw';

/** Titik pegangan resize di sudut kotak layer. */
export function titikSudut(layer: Layer, sudut: Sudut): { x: number; y: number } {
  return {
    x: sudut === 'se' || sudut === 'ne' ? layer.x + layer.w : layer.x,
    y: sudut === 'se' || sudut === 'sw' ? layer.y + layer.h : layer.y,
  };
}

/** Resize dengan menyeret sudut ke (px,py); sudut berlawanan tetap.
 *  Layer gambar & teks menjaga rasio (teks: ukuranFont ikut skala).
 *  Ukuran minimum dijaga agar layer tidak hilang/runtuh. */
export function resizeDariSudut(
  layer: Layer, sudut: Sudut, px: number, py: number, minSisi = 24,
): Layer {
  const jangkar = titikSudut(layer,
    sudut === 'se' ? 'nw' : sudut === 'nw' ? 'se' : sudut === 'sw' ? 'ne' : 'sw');
  let w = Math.max(minSisi, Math.abs(px - jangkar.x));
  let h = Math.max(minSisi, Math.abs(py - jangkar.y));
  const jagaRasio = layer.jenis === 'gambar' || layer.jenis === 'teks';
  if (jagaRasio && layer.w > 0 && layer.h > 0) {
    const rasio = layer.w / layer.h;
    if (w / h > rasio) w = h * rasio; else h = w / rasio;
    w = Math.max(minSisi, w); h = Math.max(minSisi, h);
  }
  const hasil: Layer = {
    ...layer, w: Math.round(w), h: Math.round(h),
    x: Math.round(px >= jangkar.x ? jangkar.x : jangkar.x - w),
    y: Math.round(py >= jangkar.y ? jangkar.y : jangkar.y - h),
  };
  if (layer.jenis === 'teks' && layer.ukuranFont && layer.h > 0) {
    hasil.ukuranFont = Math.max(8, Math.round(layer.ukuranFont * (h / layer.h)));
  }
  return hasil;
}

/** Skala layer dari tengahnya (slider ukuran), faktor terhadap
 *  ukuran sekarang. Teks: ukuranFont ikut. */
export function skalaLayer(layer: Layer, faktor: number): Layer {
  const f = jepit(faktor, 0.05, 20);
  const w = Math.max(16, Math.round(layer.w * f));
  const h = Math.max(16, Math.round(layer.h * f));
  const hasil: Layer = {
    ...layer, w, h,
    x: Math.round(layer.x + (layer.w - w) / 2),
    y: Math.round(layer.y + (layer.h - h) / 2),
  };
  if (layer.jenis === 'teks' && layer.ukuranFont) {
    hasil.ukuranFont = Math.max(8, Math.round(layer.ukuranFont * f));
  }
  if (layer.jenis === 'bentuk' && layer.ketebalan) {
    hasil.ketebalan = Math.max(1, Math.round(layer.ketebalan * f));
  }
  return hasil;
}

/** Jepit posisi agar tengah layer tetap di dalam kanvas (layer boleh
 *  meluber sebagian, tidak boleh hilang seluruhnya). */
export function jepitKeKanvas(layer: Layer, kanvasW: number, kanvasH: number): Layer {
  return {
    ...layer,
    x: Math.round(jepit(layer.x, -layer.w / 2, kanvasW - layer.w / 2)),
    y: Math.round(jepit(layer.y, -layer.h / 2, kanvasH - layer.h / 2)),
  };
}

/** Transformasi koordinat layer saat seluruh keluaran diputar 90°
 *  searah jarum jam (kanvas lama w×h menjadi h×w) agar layer tetap
 *  menempel pada isi foto: titik (x,y) -> (h-y, x). Ukuran
 *  font/ketebalan tidak berubah. */
export function putarLayers90(layers: Layer[], kanvasH: number): Layer[] {
  return layers.map((l) => ({
    ...l,
    x: kanvasH - l.y - l.h,
    y: l.x,
    w: l.h,
    h: l.w,
  }));
}

/** Cerminkan layer horizontal/vertikal mengikuti flip foto. */
export function cerminkanLayers(
  layers: Layer[], kanvasW: number, kanvasH: number, sumbu: 'h' | 'v',
): Layer[] {
  return layers.map((l) => sumbu === 'h'
    ? { ...l, x: kanvasW - l.x - l.w }
    : { ...l, y: kanvasH - l.y - l.h });
}

// --- Riwayat undo/redo (snapshot keadaan) ---

export function salinKeadaan(k: KeadaanEditor): KeadaanEditor {
  return {
    penyesuaian: { ...k.penyesuaian },
    rotasi: k.rotasi, balikH: k.balikH, balikV: k.balikV,
    layers: k.layers.map((l) => ({ ...l })),
    terpilihId: k.terpilihId,
  };
}

export class Riwayat {
  private tumpukan: KeadaanEditor[] = [];
  private indeks = -1;
  private maks: number;

  constructor(maks = MAKS_RIWAYAT) {
    this.maks = Math.max(2, maks);
  }

  /** Catat keadaan baru; cabang redo lama dibuang. Snapshot disalin
   *  dalam agar mutasi berikutnya tidak mengubah riwayat. */
  catat(keadaan: KeadaanEditor): void {
    this.tumpukan.length = this.indeks + 1;
    this.tumpukan.push(salinKeadaan(keadaan));
    if (this.tumpukan.length > this.maks) this.tumpukan.shift();
    this.indeks = this.tumpukan.length - 1;
  }

  get bisaUndo(): boolean { return this.indeks > 0; }
  get bisaRedo(): boolean { return this.indeks < this.tumpukan.length - 1; }

  undo(): KeadaanEditor | null {
    if (!this.bisaUndo) return null;
    this.indeks--;
    return salinKeadaan(this.tumpukan[this.indeks]);
  }

  redo(): KeadaanEditor | null {
    if (!this.bisaRedo) return null;
    this.indeks++;
    return salinKeadaan(this.tumpukan[this.indeks]);
  }

  reset(keadaan: KeadaanEditor): void {
    this.tumpukan = [salinKeadaan(keadaan)];
    this.indeks = 0;
  }
}
