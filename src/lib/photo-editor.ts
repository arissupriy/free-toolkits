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
}

export const PENYESUAIAN_NOL: Penyesuaian = {
  kecerahan: 0, kontras: 0, saturasi: 0, rona: 0,
  blur: 0, grayscale: 0, sepia: 0,
};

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
  return stringFilter(p) !== 'none';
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
