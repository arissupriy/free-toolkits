// Logika murni Studio 3D (create → edit → render).
// Tanpa three.js/Sculta di sini: dokumen scene serializable adalah
// sumber kebenaran studio — primitif parametrik, impor/boolean sebagai
// GLB ArrayBuffer, transform, bahan, grup, riwayat undo, template,
// validasi payload proyek, dan pembuatan kode Sculta-Pipe boolean.
// Mesin render ada di studio-3d-engine.ts (chunk lazy three.js),
// boolean Wasm di workers/sculta-worker.ts. Teruji tests/studio-3d.test.mjs.

export type PrimitiveKind =
  | 'kubus' | 'bola' | 'silinder' | 'kerucut' | 'torus' | 'kapsul' | 'piramida' | 'bidang'
  // Fase 4: primitif parametrik (generator kecil, parameter di ObjectDoc.params).
  | 'teks-3d' | 'lathe' | 'tube' | 'kubus-bevel' | 'tangga' | 'atap' | 'plakat';

export type StudioLocale = 'id' | 'en';

export const PRIMITIVES: { kind: PrimitiveKind; label: string; icon: string }[] = [
  { kind: 'kubus', label: 'Kubus', icon: '▣' },
  { kind: 'bola', label: 'Bola', icon: '●' },
  { kind: 'silinder', label: 'Silinder', icon: '⬭' },
  { kind: 'kerucut', label: 'Kerucut', icon: '▲' },
  { kind: 'torus', label: 'Torus', icon: '◎' },
  { kind: 'kapsul', label: 'Kapsul', icon: '⬮' },
  { kind: 'piramida', label: 'Piramida', icon: '△' },
  { kind: 'bidang', label: 'Bidang', icon: '▭' },
];

/** Label primitif Inggris (kunci kind tetap Indonesia). */
export const PRIMITIVE_LABEL_EN: Record<PrimitiveKind, string> = {
  kubus: 'Cube', bola: 'Sphere', silinder: 'Cylinder', kerucut: 'Cone',
  torus: 'Torus', kapsul: 'Capsule', piramida: 'Pyramid', bidang: 'Plane',
  'teks-3d': '3D Text', lathe: 'Lathe', tube: 'Tube', 'kubus-bevel': 'Beveled Cube',
  tangga: 'Stairs', atap: 'Roof', plakat: 'Plaque with Hole',
};
export const primitiveLabel = (kind: PrimitiveKind, locale: StudioLocale = 'id'): string => {
  const param = parametricPrimitiveById(kind);
  if (param) return locale === 'en' ? param.labelEn : param.label;
  return locale === 'en'
    ? PRIMITIVE_LABEL_EN[kind]
    : (PRIMITIVES.find((p) => p.kind === kind)?.label ?? kind);
};

export interface MaterialDoc {
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  emissive: string;
  emissiveIntensity: number;
  /** Tekstur lokal pengguna (Blob) — structured-cloneable di proyek. */
  texture?: Blob | null;
  textureName?: string;
  /** false = bahan bawaan model impor dipertahankan apa adanya. */
  custom?: boolean;
  /** Preset katalog Fase 2; tekstur prosedural dibangkitkan mesin dari id ini. */
  presetId?: string;
}

export interface ObjectDoc {
  id: string;
  name: string;
  kind: 'primitive' | 'imported' | 'boolean' | 'group' | 'splat' | 'mesh';
  primitive?: PrimitiveKind;
  /** GLB untuk impor/hasil boolean. */
  glb?: ArrayBuffer;
  parentId: string | null;
  position: [number, number, number];
  /** Derajat XYZ. */
  rotation: [number, number, number];
  scale: [number, number, number];
  material: MaterialDoc;
  visible: boolean;
  locked: boolean;
  role: 'padat' | 'lubang';
  /** Objek hasil generator template: diganti saat parameter digeser. */
  templateOwned?: boolean;
  /** Teks papan/label; tekstur canvas dibangkitkan UI dari teks ini. */
  signText?: string;
  /** Parameter primitif parametrik Fase 4 (teks-3d/lathe/tube/dll). */
  params?: Record<string, number | string | boolean>;
  /** Clip animasi bawaan model impor (Fase 5); nama+durasi saja di dokumen,
      track-nya hidup di glb objek ini dan dimainkan mesin. */
  /** Splat Gaussian Fase 8 (latar/konteks, hanya ditampilkan+transform). */
  splat?: SplatDoc;
  /** Mesh hasil sculpt/cat Fase 9: geometri+warna verteks di glb objek;
      kasar/logam per-verteks di sini (glTF tak punya padanannya). */
  sculpt?: SculptDoc;
  clips?: { name: string; duration: number }[];
  /** Nama clip impor yang dipilih untuk dimainkan (null = diam). */
  clip?: string | null;
}

/** Format splat yang benar-benar dibaca Spark 2.4.0 (SplatFileType). */
export type SplatFormat = 'ply' | 'spz' | 'splat' | 'ksplat' | 'sog';
export const SPLAT_FORMATS: readonly SplatFormat[] = ['ply', 'spz', 'splat', 'ksplat', 'sog'];
/** Batas keras satu berkas splat; di atas WARN beri peringatan jujur. */
export const MAX_SPLAT_BYTES = 250 * 1024 * 1024;
export const WARN_SPLAT_BYTES = 50 * 1024 * 1024;

export interface SculptDoc {
  triangles: number;
  /** Ada warna verteks hasil cat (COLOR_0 di glb). */
  painted: boolean;
  /** Warna dasar cat RGB linear (acuan hitungan verteks dicat). */
  base?: [number, number, number];
  /** Kekasaran per-verteks 0..1 (ikut proyek/render, tidak ikut GLB). */
  rough?: Float32Array;
  /** Logam per-verteks 0..1 (ikut proyek/render, tidak ikut GLB). */
  metal?: Float32Array;
}

export interface SplatDoc {
  format: SplatFormat;
  fileName: string;
  bytes: number;
  /** 0..1, diteruskan ke SplatMesh.opacity Spark. */
  opacity: number;
  /** Jumlah splat terukur sesudah dimuat (null = belum terukur). */
  count?: number | null;
  /** Berkas asli pengguna (Blob lokal, ikut proyek IndexedDB). */
  blob?: Blob | null;
}

export function splatFormatOf(fileName: string): SplatFormat | null {
  const ext = fileName.toLowerCase().split('.').pop() ?? '';
  return (SPLAT_FORMATS as readonly string[]).includes(ext) ? ext as SplatFormat : null;
}

/** Objek splat baru: latar di lantai, skala 1 (pengguna menyesuaikan). */
export function makeSplatObject(fileName: string, format: SplatFormat,
  blob: Blob, locale: StudioLocale = 'id'): ObjectDoc {
  const base = fileName.replace(/\.[a-z0-9]+$/i, '').slice(0, 60)
    || (locale === 'en' ? 'Splat backdrop' : 'Latar splat');
  return {
    id: newId('splat'), name: base, kind: 'splat', parentId: null,
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    material: defaultMaterial('#9ca3af'),
    visible: true, locked: false, role: 'padat',
    splat: { format, fileName, bytes: blob.size, opacity: 1, count: null, blob },
  };
}

export const splatObjects = (doc: SceneDoc): ObjectDoc[] =>
  doc.objects.filter((o) => o.kind === 'splat');

/**
 * Kejujuran ekspor splat Fase 8: ikut render gambar/poster/video
 * (piksel panggung), TIDAK ikut GLB/STL/paket presentasi (geometri mesh
 * saja) — splat bukan mesh dan tidak diklaim jadi mesh.
 */
export function splatExportNote(doc: SceneDoc, locale: StudioLocale = 'id'): string | null {
  const n = splatObjects(doc).filter((o) => o.visible).length;
  if (!n) return null;
  return locale === 'en'
    ? `${n} visible splat backdrop(s): included in PNG/WebP renders, posters, and WebM video; NOT included in GLB, STL, or the presentation package (mesh geometry only).`
    : `${n} latar splat tampil: ikut render PNG/WebP, poster, dan video WebM; TIDAK ikut GLB, STL, atau paket presentasi (geometri mesh saja).`;
}

export interface SceneDoc {
  versi: 1;
  objects: ObjectDoc[];
  background: string;
  transparentBg: boolean;
  exposure: number;
  sunIntensity: number;
  hemiIntensity: number;
  grid: boolean;
  shadows: boolean;
  fov: number;
  /** Tujuan pengguna (Fase 1 Advanced); proyek lama tanpa bidang ini tetap sah. */
  tujuan?: GoalId;
  /** Template aktif + parameter sebagai data serializable. */
  template?: {
    id: string;
    preset?: string;
    values: Record<string, number | string | boolean>;
  };
  /** Paket rasa Fase 2; proyek lama tanpa bidang ini memakai default lama. */
  environment?: EnvironmentDoc;
  style?: StyleId;
  view?: ViewDoc;
  /** Berkas .hdr milik pengguna (Blob lokal, ikut proyek IndexedDB). */
  hdr?: Blob | null;
  /** Pin parameter Fase 3 (id 'param:<id>' / 'env:<id>'), ikut proyek. */
  pins?: string[];
  /** Gerak state A→B Fase 5; proyek lama tanpa bidang ini tetap sah. */
  states?: MotionState[];
  /** Hotspot presentasi Fase 7 (titik permukaan berlabel ID+EN). */
  hotspots?: HotspotDoc[];
  /** Varian warna/bahan katalog Fase 7; beralih satu ketuk. */
  variants?: VariantDoc[];
  activeVariantId?: string | null;
}

export const MATERIAL_PRESETS: Record<string, Partial<MaterialDoc>> = {
  plastik: { roughness: 0.35, metalness: 0, opacity: 1, emissiveIntensity: 0 },
  kayu: { color: '#a4713b', roughness: 0.8, metalness: 0, opacity: 1, emissiveIntensity: 0 },
  logam: { color: '#c8ccd4', roughness: 0.25, metalness: 0.95, opacity: 1, emissiveIntensity: 0 },
  kaca: { color: '#bfe3ff', roughness: 0.08, metalness: 0, opacity: 0.35, emissiveIntensity: 0 },
  karet: { color: '#2b2b30', roughness: 0.95, metalness: 0, opacity: 1, emissiveIntensity: 0 },
  bercahaya: { roughness: 0.4, metalness: 0, opacity: 1, emissiveIntensity: 1.6 },
};

let counter = 0;
export function newId(prefix = 'obj'): string {
  counter += 1;
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? `${prefix}-${crypto.randomUUID().slice(0, 8)}`
    : `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function defaultMaterial(color = '#3b82f6'): MaterialDoc {
  return {
    color, roughness: 0.45, metalness: 0.05, opacity: 1,
    emissive: color, emissiveIntensity: 0, texture: null, textureName: '', custom: true,
  };
}

export function emptyScene(): SceneDoc {
  return {
    versi: 1, objects: [], background: '#11151c', transparentBg: false,
    exposure: 1, sunIntensity: 2.2, hemiIntensity: 0.9,
    grid: true, shadows: true, fov: 45,
  };
}

const PALETTE = ['#3b82f6', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const PARAMETRIC_PLACEMENT: Partial<Record<PrimitiveKind,
  { y: number; scale: [number, number, number] }>> = {
  'teks-3d': { y: 0.56, scale: [0.16, 0.16, 1] },
  lathe: { y: 0, scale: [1, 1.25, 1] },
  tube: { y: 0.55, scale: [1, 1, 1] },
  'kubus-bevel': { y: 0.5, scale: [1, 1, 1] },
  tangga: { y: 0, scale: [1, 1, 1] },
  atap: { y: 0.45, scale: [1, 1, 1] },
  plakat: { y: 0.85, scale: [1, 1, 1] },
};

export function makePrimitive(kind: PrimitiveKind, index = 0, locale: StudioLocale = 'id'): ObjectDoc {
  const label = primitiveLabel(kind, locale);
  const place = PARAMETRIC_PLACEMENT[kind];
  const y = place?.y ?? (kind === 'bidang' ? 0.02 : kind === 'torus' ? 0.55 : 0.5);
  return {
    id: newId(), name: label, kind: 'primitive', primitive: kind, parentId: null,
    position: place
      ? [((index % 3) - 1) * 1.15, y, ((Math.floor(index / 3) % 3) - 1) * 0.95]
      : [((index % 3) - 1) * 0.3, y, ((Math.floor(index / 3) % 3) - 1) * 0.3],
    rotation: kind === 'torus' ? [90, 0, 0] : [0, 0, 0],
    scale: place?.scale ?? (kind === 'bidang' ? [2.4, 0.04, 2.4] : [1, 1, 1]),
    material: defaultMaterial(PALETTE[index % PALETTE.length]),
    visible: true, locked: false, role: 'padat',
    ...(place ? { params: clampPrimitiveParams(kind, {}) } : {}),
  };
}

function prim(
  kind: PrimitiveKind, name: string, pos: [number, number, number],
  scale: [number, number, number], color: string,
  rotation: [number, number, number] = [0, 0, 0], preset?: string,
): ObjectDoc {
  return {
    id: newId(), name, kind: 'primitive', primitive: kind, parentId: null,
    position: pos, rotation, scale,
    material: { ...defaultMaterial(color), ...(preset ? MATERIAL_PRESETS[preset] : {}), color,
      ...(preset ? { presetId: ({ kayu: 'kayu-jati', plastik: 'plastik-produk', logam: 'logam-poles', kaca: 'kaca-bening' } as Record<string, string>)[preset] ?? preset } : {}) },
    visible: true, locked: false, role: 'padat',
  };
}

export type TemplateKind = 'meja-kursi' | 'rumah' | 'produk' | 'kosong';

// Nama objek template Inggris (nama Indonesia = kunci).
const TEMPLATE_NAME_EN: Record<string, string> = {
  'Lantai': 'Floor', 'Daun Meja': 'Table Top',
  'Kaki Meja 1': 'Table Leg 1', 'Kaki Meja 2': 'Table Leg 2',
  'Kaki Meja 3': 'Table Leg 3', 'Kaki Meja 4': 'Table Leg 4',
  'Dudukan Kursi': 'Chair Seat', 'Sandaran Kursi': 'Chair Back',
  'Vas di Meja': 'Vase on Table',
  'Tanah': 'Ground', 'Dinding Rumah': 'House Walls', 'Atap': 'Roof',
  'Pintu': 'Door', 'Jendela Kiri': 'Left Window', 'Jendela Kanan': 'Right Window',
  'Batang Pohon': 'Tree Trunk', 'Daun Pohon': 'Tree Canopy', 'Matahari': 'Sun',
  'Podium': 'Podium', 'Cincin Produk': 'Product Ring', 'Inti Produk': 'Product Core',
  'Aksen Kiri': 'Left Accent', 'Aksen Kanan': 'Right Accent',
};

export function makeTemplate(kind: TemplateKind, locale: StudioLocale = 'id'): SceneDoc {
  const doc = emptyScene();
  if (kind === 'kosong') return doc;
  if (kind === 'meja-kursi') {
    doc.objects = [
      prim('bidang', 'Lantai', [0, 0.02, 0], [5, 0.04, 5], '#334155'),
      prim('kubus', 'Daun Meja', [0, 1.05, 0], [2.2, 0.12, 1.2], '#a4713b', [0, 0, 0], 'kayu'),
      prim('silinder', 'Kaki Meja 1', [-0.95, 0.5, -0.45], [0.09, 1, 0.09], '#6b4423', [0, 0, 0], 'kayu'),
      prim('silinder', 'Kaki Meja 2', [0.95, 0.5, -0.45], [0.09, 1, 0.09], '#6b4423', [0, 0, 0], 'kayu'),
      prim('silinder', 'Kaki Meja 3', [-0.95, 0.5, 0.45], [0.09, 1, 0.09], '#6b4423', [0, 0, 0], 'kayu'),
      prim('silinder', 'Kaki Meja 4', [0.95, 0.5, 0.45], [0.09, 1, 0.09], '#6b4423', [0, 0, 0], 'kayu'),
      prim('kubus', 'Dudukan Kursi', [0, 0.55, 1.15], [0.85, 0.1, 0.85], '#3b82f6', [0, 0, 0], 'plastik'),
      prim('kubus', 'Sandaran Kursi', [0, 1.05, 1.52], [0.85, 1, 0.1], '#2563eb', [0, 0, 0], 'plastik'),
      prim('bola', 'Vas di Meja', [0.55, 1.35, 0], [0.42, 0.5, 0.42], '#10b981', [0, 0, 0], 'plastik'),
    ];
  } else if (kind === 'rumah') {
    doc.objects = [
      prim('bidang', 'Tanah', [0, 0.02, 0], [6, 0.04, 6], '#14532d'),
      prim('kubus', 'Dinding Rumah', [0, 0.9, 0], [2.6, 1.8, 2.2], '#f5e6c8'),
      prim('piramida', 'Atap', [0, 2.35, 0], [3.2, 1.1, 2.8], '#b91c1c', [0, 45, 0]),
      prim('kubus', 'Pintu', [0, 0.65, 1.12], [0.62, 1.3, 0.06], '#6b4423', [0, 0, 0], 'kayu'),
      prim('kubus', 'Jendela Kiri', [-0.8, 1.1, 1.12], [0.55, 0.55, 0.06], '#7dd3fc', [0, 0, 0], 'kaca'),
      prim('kubus', 'Jendela Kanan', [0.8, 1.1, 1.12], [0.55, 0.55, 0.06], '#7dd3fc', [0, 0, 0], 'kaca'),
      prim('silinder', 'Batang Pohon', [2.1, 0.55, 0.6], [0.16, 1.1, 0.16], '#6b4423', [0, 0, 0], 'kayu'),
      prim('bola', 'Daun Pohon', [2.1, 1.65, 0.6], [1.15, 1.15, 1.15], '#22c55e'),
      prim('bola', 'Matahari', [-2.4, 2.8, -1.4], [0.55, 0.55, 0.55], '#fbbf24', [0, 0, 0], 'bercahaya'),
    ];
    doc.background = '#1e3a5f';
  } else {
    doc.objects = [
      prim('silinder', 'Podium', [0, 0.18, 0], [2.4, 0.36, 2.4], '#1f2937', [0, 0, 0], 'logam'),
      prim('torus', 'Cincin Produk', [0, 1.35, 0], [1.5, 1.5, 1.5], '#8b5cf6', [0, 0, 0], 'logam'),
      prim('bola', 'Inti Produk', [0, 1.35, 0], [0.85, 0.85, 0.85], '#ec4899', [0, 0, 0], 'bercahaya'),
      prim('kapsul', 'Aksen Kiri', [-1.35, 0.95, 0.3], [0.45, 0.9, 0.45], '#14b8a6', [0, 0, 18], 'plastik'),
      prim('kapsul', 'Aksen Kanan', [1.35, 0.95, 0.3], [0.45, 0.9, 0.45], '#f59e0b', [0, 0, -18], 'plastik'),
    ];
  }
  if (locale === 'en') {
    for (const o of doc.objects) o.name = TEMPLATE_NAME_EN[o.name] ?? o.name;
  }
  return doc;
}

/** Nama unik di scene: "Kubus", "Kubus 2", … */
export function uniqueName(doc: SceneDoc, base: string): string {
  const used = new Set(doc.objects.map((o) => o.name.toLocaleLowerCase('id-ID')));
  if (!used.has(base.toLocaleLowerCase('id-ID'))) return base;
  for (let i = 2; ; i++) {
    const name = `${base} ${i}`;
    if (!used.has(name.toLocaleLowerCase('id-ID'))) return name;
  }
}

export function descendants(doc: SceneDoc, id: string): string[] {
  const out: string[] = [];
  const walk = (parent: string) => {
    for (const o of doc.objects) if (o.parentId === parent) { out.push(o.id); walk(o.id); }
  };
  walk(id);
  return out;
}

/** Riwayat undo/redo snapshot dokumen, terbatas. */
export class SceneHistory {
  private past: SceneDoc[] = [];
  private future: SceneDoc[] = [];
  private limit: number;
  constructor(limit = 40) { this.limit = limit; }
  push(doc: SceneDoc): void {
    this.past.push(structuredClone(doc));
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }
  undo(current: SceneDoc): SceneDoc | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(structuredClone(current));
    return prev;
  }
  redo(current: SceneDoc): SceneDoc | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(structuredClone(current));
    return next;
  }
  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }
  clear(): void { this.past = []; this.future = []; }
}

export type BooleanOp = 'gabung' | 'potong' | 'iris';

/**
 * Kode Sculta-Pipe untuk boolean dua GLB bernama a.glb/b.glb.
 * Nama berkas tetap dari kita — tidak ada input pengguna yang masuk
 * ke kode, jadi tidak ada permukaan injeksi skrip.
 */
export function booleanPipe(op: BooleanOp): string {
  if (op === 'gabung') return 'hasil = load("a.glb") | add(load("b.glb"))';
  if (op === 'potong') return 'hasil = load("a.glb") | cut(load("b.glb"))';
  return 'hasil = load("a.glb") | intersect(load("b.glb"))';
}

export const BOOLEAN_LABEL: Record<BooleanOp, string> = {
  gabung: 'Gabung (union)', potong: 'Potong (subtract)', iris: 'Iris (intersect)',
};

/** Deteksi Wasm SIMD (syarat Sculta) tanpa menjalankan modul asing. */
export function wasmSimdSupported(): boolean {
  try {
    // Modul minimal: (func (result v128) v128.const i32x4 0 0 0 0)
    return WebAssembly.validate(new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0,
      10, 22, 1, 20, 0, 253, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11,
    ]));
  } catch {
    return false;
  }
}

const isNum3 = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Validasi payload proyek Studio 3D; lempar Error berpesan Indonesia. */
export function validateSceneDoc(data: unknown, locale: StudioLocale = 'id'): SceneDoc {
  const en = locale === 'en';
  const d = data as SceneDoc;
  if (!d || typeof d !== 'object' || d.versi !== 1 || !Array.isArray(d.objects)) {
    throw new Error(en ? 'This project file is not a Studio 3D version 1 project.' : 'Berkas proyek ini bukan proyek Studio 3D versi 1.');
  }
  if (d.objects.length > 500) throw new Error(en ? 'The project holds more than 500 objects — too large to open safely.' : 'Proyek memuat lebih dari 500 objek — terlalu besar untuk dibuka aman.');
  const ids = new Set<string>();
  for (const o of d.objects) {
    if (!o || typeof o.id !== 'string' || typeof o.name !== 'string'
      || !['primitive', 'imported', 'boolean', 'group', 'splat', 'mesh'].includes(o.kind)
      || !isNum3(o.position) || !isNum3(o.rotation) || !isNum3(o.scale)
      || !o.material || typeof o.material.color !== 'string') {
      throw new Error(en ? 'A project object is damaged or unrecognized.' : 'Ada objek proyek yang rusak atau tidak dikenal.');
    }
    if (ids.has(o.id)) throw new Error(en ? 'The project contains duplicate object ids.' : 'Proyek memuat id objek ganda.');
    ids.add(o.id);
    if (o.kind === 'splat') {
      const sp = o.splat;
      if (!sp || !SPLAT_FORMATS.includes(sp.format)
        || typeof sp.fileName !== 'string' || !(sp.blob instanceof Blob)) {
        throw new Error(en ? `Splat backdrop “${o.name}” is missing its file data.` : `Latar splat “${o.name}” kehilangan data berkasnya.`);
      }
      sp.opacity = Math.min(1, Math.max(0, Number(sp.opacity) || 0));
      sp.bytes = sp.blob.size;
      if (sp.count !== null && sp.count !== undefined
        && !(Number.isFinite(sp.count) && sp.count >= 0)) sp.count = null;
    }
    if ((o.kind === 'imported' || o.kind === 'boolean' || o.kind === 'mesh')
      && !(o.glb instanceof ArrayBuffer)) {
      throw new Error(en ? `Object “${o.name}” is missing its model data.` : `Objek “${o.name}” kehilangan data modelnya.`);
    }
  }
  for (const o of d.objects) {
    if (o.parentId !== null && !ids.has(o.parentId)) o.parentId = null;
    // Parameter primitif Fase 4 dijepit ke registry; bentuk lain dibuang.
    if (o.kind === 'primitive' && o.primitive && parametricPrimitiveById(o.primitive)) {
      o.params = clampPrimitiveParams(o.primitive, o.params ?? {});
    } else if (o.params !== undefined) {
      delete o.params;
    }
  }
  // Bidang Fase 1 opsional: proyek lama tanpa tujuan/template tetap sah;
  // nilai asing dibuang, parameter dijepit ke definisi registry.
  if (d.tujuan !== undefined && !GOALS.some((g) => g.id === d.tujuan)) delete d.tujuan;
  if (d.template !== undefined) {
    const def = typeof d.template?.id === 'string' ? templateById(d.template.id) : undefined;
    if (!def || !d.template.values || typeof d.template.values !== 'object') {
      delete d.template;
    } else {
      d.template = {
        id: def.id,
        ...(def.presets.some((p) => p.id === d.template!.preset)
          ? { preset: d.template!.preset } : {}),
        values: clampTemplateValues(def, d.template.values),
      };
    }
  }
  // Bidang Fase 2 opsional: nilai asing dibuang/dijepit, proyek lama sah.
  if (d.environment !== undefined) d.environment = normalizeEnvironment(d.environment);
  if (d.style !== undefined && !STYLE_PRESETS.some((x) => x.id === d.style)) delete d.style;
  if (d.view !== undefined) d.view = normalizeView(d.view);
  if (d.hdr !== undefined && !(d.hdr instanceof Blob)) d.hdr = null;
  // Pin Fase 3 opsional: hanya pin sah untuk template proyek ini yang tinggal.
  if (d.pins !== undefined) d.pins = normalizePins(d.pins, d);
  // Gerak Fase 5 opsional: state rusak/target hilang dibuang, lama utuh.
  if (d.states !== undefined) d.states = normalizeMotionStates(d.states, d);
  // Presentasi Fase 7 opsional: hotspot yatim & varian rusak dibuang.
  if (d.hotspots !== undefined) d.hotspots = normalizeHotspots(d.hotspots, d);
  if (d.variants !== undefined) d.variants = normalizeVariants(d.variants, d);
  if (d.activeVariantId !== undefined
    && !d.variants?.some((v) => v.id === d.activeVariantId)) d.activeVariantId = null;
  for (const o of d.objects) {
    if (o.clips !== undefined) {
      o.clips = Array.isArray(o.clips)
        ? o.clips.filter((c) => c && typeof c.name === 'string'
          && Number.isFinite(c.duration)).slice(0, 32)
          .map((c) => ({ name: c.name.slice(0, 80), duration: Math.max(0, c.duration) }))
        : undefined;
      if (!o.clips?.length) delete o.clips;
    }
    if (o.clip !== undefined && o.clip !== null
      && !o.clips?.some((c) => c.name === o.clip)) o.clip = null;
    // Sculpt Fase 9 opsional: array rusak dibuang, nilai dijepit 0..1.
    if (o.sculpt !== undefined) {
      const sc = normalizeSculptDoc(o.sculpt);
      if (sc && o.kind === 'mesh') o.sculpt = sc; else delete o.sculpt;
    }
  }
  return d;
}

export function clampRenderWidth(width: number): number {
  return Math.min(2560, Math.max(320, Math.round(width) || 1280));
}

export function renderFileName(sceneName: string, ext: string): string {
  const base = sceneName.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase();
  return `${base || 'studio-3d'}-render.${ext}`;
}

// ---------------------------------------------------------------------------
// Fase 1 Advanced: fondasi tujuan + registry template parametrik.
// Template adalah generator prosedural kode sendiri (primitif saja, mesin
// three.js tidak berubah); parameter = data di SceneDoc.template.values.
// Template klasik (meja-kursi/rumah/produk) terpetakan di registry yang
// sama tanpa parameter agar tidak regresi.
// ---------------------------------------------------------------------------

export type GoalId =
  | 'produk-umkm' | 'ruang-rumah' | 'karakter' | 'cetak-3d'
  | 'presentasi' | 'lab-belajar' | 'impor';

export interface GoalDef {
  id: GoalId; icon: string; label: string; labelEn: string;
  desc: string; descEn: string;
}

export const GOALS: GoalDef[] = [
  { id: 'produk-umkm', icon: '🛍', label: 'Produk UMKM', labelEn: 'SME Product',
    desc: 'Warung, gerobak, booth pameran, dan kemasan produk siap foto katalog.',
    descEn: 'Stalls, carts, exhibition booths, and product packaging ready for catalog photos.' },
  { id: 'ruang-rumah', icon: '🏠', label: 'Ruang & Rumah', labelEn: 'Space & Home',
    desc: 'Rumah, pekarangan, masjid/musala, dan furnitur untuk membayangkan ruang.',
    descEn: 'Houses, yards, mosques, and furniture to imagine a space.' },
  { id: 'karakter', icon: '🧍', label: 'Karakter Low-poly', labelEn: 'Low-poly Character',
    desc: 'Karakter low-poly prosedural berpose dasar dan panggung hajatan untuk properti adegan.',
    descEn: 'A procedural low-poly character with basic poses and a celebration stage for scene props.' },
  { id: 'cetak-3d', icon: '🖨', label: 'Cetak 3D', labelEn: '3D Printing',
    desc: 'Gantungan kunci nama berlubang dan benda padat lain, ekspor STL siap slicer.',
    descEn: 'A name keychain with a real hole and other solids, exported as slicer-ready STL.' },
  { id: 'presentasi', icon: '🎞', label: 'Presentasi/Katalog', labelEn: 'Presentation/Catalog',
    desc: 'Podium produk, booth, panggung, dan render bersih untuk katalog dan presentasi.',
    descEn: 'Product podium, booth, stage, and clean renders for catalogs and presentations.' },
  { id: 'lab-belajar', icon: '🧪', label: 'Lab Belajar', labelEn: 'Learning Lab',
    desc: 'Template untuk berlatih parameter, bahan, cahaya, dan boolean.',
    descEn: 'Templates to practice parameters, materials, light, and booleans.' },
  { id: 'impor', icon: '⬆', label: 'Impor Modelku', labelEn: 'Import My Model',
    desc: 'Buka GLB/glTF/STL/OBJ milikmu, lalu edit dan render lokal.',
    descEn: 'Open your own GLB/glTF/STL/OBJ, then edit and render locally.' },
];

export type TemplateValue = number | string | boolean;
export type TemplateValues = Record<string, TemplateValue>;

export interface TemplateParamDef {
  id: string;
  type: 'range' | 'color' | 'select' | 'text' | 'toggle';
  label: string; labelEn: string;
  min?: number; max?: number; step?: number; unit?: string;
  options?: { value: string; label: string; labelEn: string }[];
  default: TemplateValue;
}

export interface TemplatePresetDef {
  id: string; label: string; labelEn: string;
  values: TemplateValues; background?: string;
}

export interface TemplateDef {
  id: string; icon: string; label: string; labelEn: string;
  desc: string; descEn: string;
  goals: GoalId[]; parametric: boolean;
  params: TemplateParamDef[]; presets: TemplatePresetDef[];
  background?: string;
}

const range = (
  id: string, label: string, labelEn: string,
  min: number, max: number, step: number, def: number, unit = '',
): TemplateParamDef => ({ id, type: 'range', label, labelEn, min, max, step, unit, default: def });
const colorP = (id: string, label: string, labelEn: string, def: string): TemplateParamDef =>
  ({ id, type: 'color', label, labelEn, default: def });
const textP = (id: string, label: string, labelEn: string, def: string): TemplateParamDef =>
  ({ id, type: 'text', label, labelEn, default: def });
const toggleP = (id: string, label: string, labelEn: string, def: boolean): TemplateParamDef =>
  ({ id, type: 'toggle', label, labelEn, default: def });

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'warung-kopi', icon: '☕', label: 'Warung Kopi', labelEn: 'Coffee Stall',
    desc: 'Warung kopi kaki lima: tenda, counter, etalase, meja-kursi, papan nama.',
    descEn: 'Street coffee stall: awning, counter, display case, tables, sign board.',
    goals: ['produk-umkm', 'ruang-rumah', 'presentasi', 'lab-belajar'],
    parametric: true, background: '#1c2733',
    params: [
      range('lebar', 'Lebar warung', 'Stall width', 2.4, 6, 0.2, 3.6, ' m'),
      range('meja', 'Jumlah meja', 'Tables', 0, 6, 1, 3),
      range('kursi', 'Jumlah kursi', 'Chairs', 0, 12, 1, 6),
      colorP('warnaTenda', 'Warna tenda', 'Awning color', '#b45309'),
      textP('papanNama', 'Papan nama', 'Sign board', 'WARUNG KOPI'),
      toggleP('lampu', 'Lampu gantung', 'String lights', true),
    ],
    presets: [
      { id: 'klasik', label: 'Klasik', labelEn: 'Classic', background: '#1c2733',
        values: { lebar: 3.6, meja: 3, kursi: 6, warnaTenda: '#b45309', papanNama: 'WARUNG KOPI', lampu: true } },
      { id: 'modern', label: 'Modern', labelEn: 'Modern', background: '#14201e',
        values: { lebar: 4.8, meja: 4, kursi: 8, warnaTenda: '#0f766e', papanNama: 'KOPI SENJA', lampu: true } },
      { id: 'malam', label: 'Malam Hangat', labelEn: 'Warm Night', background: '#0b1020',
        values: { lebar: 3.2, meja: 2, kursi: 4, warnaTenda: '#7c2d12', papanNama: 'KOPI MALAM', lampu: true } },
      { id: 'lesehan', label: 'Lesehan', labelEn: 'Floor Seating', background: '#1a2416',
        values: { lebar: 5.2, meja: 6, kursi: 0, warnaTenda: '#15803d', papanNama: 'LESEHAN KOPI', lampu: false } },
    ],
  },
  {
    id: 'gerobak-bakso', icon: '🍜', label: 'Gerobak Bakso/Kaki Lima', labelEn: 'Meatball Street Cart',
    desc: 'Gerobak dorong: etalase kaca, panci, payung, roda, bangku pelanggan.',
    descEn: 'Push cart: glass display, stock pot, umbrella, wheels, customer stools.',
    goals: ['produk-umkm', 'presentasi', 'cetak-3d', 'lab-belajar'],
    parametric: true, background: '#20242c',
    params: [
      range('panjang', 'Panjang gerobak', 'Cart length', 1.6, 3, 0.1, 2.2, ' m'),
      range('etalase', 'Tinggi etalase kaca', 'Glass display height', 0.4, 1.1, 0.05, 0.75, ' m'),
      range('roda', 'Diameter roda', 'Wheel diameter', 0.35, 0.8, 0.05, 0.55, ' m'),
      toggleP('payung', 'Payung', 'Umbrella', true),
      colorP('warnaPayung', 'Warna payung', 'Umbrella color', '#dc2626'),
      textP('papanNama', 'Papan nama', 'Sign board', 'BAKSO SAPI'),
      range('bangku', 'Bangku pelanggan', 'Customer stools', 0, 6, 1, 3),
    ],
    presets: [
      { id: 'bakso-klasik', label: 'Bakso Klasik', labelEn: 'Classic Meatball', background: '#20242c',
        values: { panjang: 2.2, etalase: 0.75, roda: 0.55, payung: true, warnaPayung: '#dc2626', papanNama: 'BAKSO SAPI', bangku: 3 } },
      { id: 'mie-ayam', label: 'Mie Ayam', labelEn: 'Chicken Noodle', background: '#1b2430',
        values: { panjang: 2.4, etalase: 0.85, roda: 0.5, payung: true, warnaPayung: '#2563eb', papanNama: 'MIE AYAM', bangku: 4 } },
      { id: 'kopi-keliling', label: 'Kopi Keliling', labelEn: 'Mobile Coffee', background: '#241c14',
        values: { panjang: 1.8, etalase: 0.5, roda: 0.65, payung: true, warnaPayung: '#92400e', papanNama: 'KOPI KELILING', bangku: 0 } },
      { id: 'sore', label: 'Sore Hari', labelEn: 'Late Afternoon', background: '#3b2314',
        values: { panjang: 2.6, etalase: 0.7, roda: 0.6, payung: true, warnaPayung: '#ea580c', papanNama: 'BAKSO & MIE', bangku: 5 } },
    ],
  },
  {
    id: 'produk-podium', icon: '🧴', label: 'Produk UMKM di Podium', labelEn: 'SME Product on Podium',
    desc: 'Kemasan botol/kotak/kantong berlabel di podium studio, siap katalog.',
    descEn: 'Labelled bottle/box/pouch packaging on a studio podium, catalog-ready.',
    goals: ['produk-umkm', 'presentasi', 'karakter', 'cetak-3d', 'lab-belajar'],
    parametric: true, background: '#11151c',
    params: [
      { id: 'bentuk', type: 'select', label: 'Bentuk kemasan', labelEn: 'Packaging shape', default: 'kantong',
        options: [
          { value: 'botol', label: 'Botol', labelEn: 'Bottle' },
          { value: 'kotak', label: 'Kotak', labelEn: 'Box' },
          { value: 'kantong', label: 'Kantong', labelEn: 'Pouch' },
        ] },
      range('tinggi', 'Tinggi produk', 'Product height', 0.8, 2.2, 0.1, 1.4, ' m'),
      range('podium', 'Diameter podium', 'Podium diameter', 1.2, 3, 0.1, 2, ' m'),
      colorP('warnaKemasan', 'Warna kemasan', 'Packaging color', '#92400e'),
      textP('labelTeks', 'Teks label', 'Label text', 'KOPI ARABIKA'),
      toggleP('cincin', 'Cincin aksen', 'Accent ring', true),
    ],
    presets: [
      { id: 'kopi', label: 'Kopi Kemasan', labelEn: 'Packaged Coffee', background: '#11151c',
        values: { bentuk: 'kantong', tinggi: 1.4, podium: 2, warnaKemasan: '#92400e', labelTeks: 'KOPI ARABIKA', cincin: true } },
      { id: 'skincare', label: 'Skincare Premium', labelEn: 'Premium Skincare', background: '#263238',
        values: { bentuk: 'botol', tinggi: 1.6, podium: 1.6, warnaKemasan: '#0f766e', labelTeks: 'SERUM WAJAH', cincin: true } },
      { id: 'sambal', label: 'Sambal UMKM', labelEn: 'SME Chili Sauce', background: '#1c1214',
        values: { bentuk: 'botol', tinggi: 1.1, podium: 1.8, warnaKemasan: '#b91c1c', labelTeks: 'SAMBAL BAWANG', cincin: false } },
      { id: 'teh', label: 'Teh Kotak', labelEn: 'Boxed Tea', background: '#12211a',
        values: { bentuk: 'kotak', tinggi: 1.5, podium: 2.2, warnaKemasan: '#15803d', labelTeks: 'TEH MELATI', cincin: true } },
    ],
  },
  {
    id: 'rumah-pekarangan', icon: '🏡', label: 'Rumah + Pekarangan', labelEn: 'House + Yard',
    desc: 'Rumah sederhana berteras dengan atap pilihan, pohon, dan pagar pekarangan.',
    descEn: 'Simple house with porch, roof choices, trees, and a yard fence.',
    goals: ['ruang-rumah', 'lab-belajar', 'presentasi'],
    parametric: true, background: '#1e3a5f',
    params: [
      range('lebar', 'Lebar rumah', 'House width', 2.6, 5.2, 0.2, 3.6, ' m'),
      range('tinggiDinding', 'Tinggi dinding', 'Wall height', 1.6, 3, 0.1, 2.2, ' m'),
      { id: 'atap', type: 'select', label: 'Bentuk atap', labelEn: 'Roof shape', default: 'genteng',
        options: [
          { value: 'genteng', label: 'Genteng limas', labelEn: 'Hip tile roof' },
          { value: 'joglo', label: 'Joglo sederhana', labelEn: 'Simple joglo' },
          { value: 'datar', label: 'Datar minimalis', labelEn: 'Flat minimalist' },
        ] },
      range('jendela', 'Jumlah jendela', 'Windows', 0, 4, 1, 2),
      range('pohon', 'Jumlah pohon', 'Trees', 0, 5, 1, 2),
      toggleP('pagar', 'Pagar pekarangan', 'Yard fence', true),
      colorP('warnaDinding', 'Warna dinding', 'Wall color', '#f5e6c8'),
      colorP('warnaAtap', 'Warna atap', 'Roof color', '#b91c1c'),
    ],
    presets: [
      { id: 'asri', label: 'Asri', labelEn: 'Leafy', background: '#1e3a5f',
        values: { lebar: 3.6, tinggiDinding: 2.2, atap: 'genteng', jendela: 2, pohon: 3, pagar: true, warnaDinding: '#f5e6c8', warnaAtap: '#b91c1c' } },
      { id: 'minimalis', label: 'Minimalis Putih', labelEn: 'White Minimalist', background: '#263238',
        values: { lebar: 4.4, tinggiDinding: 2.6, atap: 'datar', jendela: 3, pohon: 1, pagar: false, warnaDinding: '#f8fafc', warnaAtap: '#475569' } },
      { id: 'joglo', label: 'Joglo Sederhana', labelEn: 'Simple Joglo', background: '#2a2118',
        values: { lebar: 4.2, tinggiDinding: 2.4, atap: 'joglo', jendela: 2, pohon: 2, pagar: true, warnaDinding: '#e7d3ae', warnaAtap: '#713f12' } },
      { id: 'sore-desa', label: 'Sore di Desa', labelEn: 'Village Evening', background: '#4a2c17',
        values: { lebar: 3.2, tinggiDinding: 2, atap: 'genteng', jendela: 2, pohon: 4, pagar: true, warnaDinding: '#fde68a', warnaAtap: '#9a3412' } },
    ],
  },
  {
    id: 'booth-pameran', icon: '🎪', label: 'Booth Pameran/Bazar', labelEn: 'Exhibition/Bazaar Booth',
    desc: 'Booth pameran UMKM: backdrop berteks, sayap samping, meja display, lampu sorot, karpet.',
    descEn: 'SME exhibition booth: text backdrop, side wings, display tables, spotlights, carpet.',
    goals: ['produk-umkm', 'presentasi', 'lab-belajar'],
    parametric: true, background: '#1c2733',
    params: [
      range('lebar', 'Lebar booth', 'Booth width', 2.4, 6, 0.2, 3.6, ' m'),
      range('tinggiBackdrop', 'Tinggi backdrop', 'Backdrop height', 2, 3.4, 0.1, 2.6, ' m'),
      colorP('warnaUtama', 'Warna utama', 'Main color', '#0f766e'),
      textP('teksBackdrop', 'Teks backdrop', 'Backdrop text', 'BOOTH UMKM'),
      range('mejaDisplay', 'Meja display', 'Display tables', 0, 4, 1, 2),
      toggleP('lampu', 'Lampu sorot', 'Spotlights', true),
    ],
    presets: [
      { id: 'umkm', label: 'UMKM Kreatif', labelEn: 'Creative SME', background: '#1c2733',
        values: { lebar: 3.6, tinggiBackdrop: 2.6, warnaUtama: '#0f766e', teksBackdrop: 'BOOTH UMKM', mejaDisplay: 2, lampu: true } },
      { id: 'teknologi', label: 'Teknologi', labelEn: 'Technology', background: '#0d1526',
        values: { lebar: 4.8, tinggiBackdrop: 3.1, warnaUtama: '#2563eb', teksBackdrop: 'TEKNOLOGI', mejaDisplay: 3, lampu: true } },
      { id: 'kuliner', label: 'Kuliner', labelEn: 'Culinary', background: '#2a1a12',
        values: { lebar: 3, tinggiBackdrop: 2.4, warnaUtama: '#ea580c', teksBackdrop: 'KULINER', mejaDisplay: 2, lampu: true } },
      { id: 'fashion', label: 'Fashion', labelEn: 'Fashion', background: '#241423',
        values: { lebar: 4.2, tinggiBackdrop: 2.9, warnaUtama: '#db2777', teksBackdrop: 'FASHION', mejaDisplay: 4, lampu: false } },
    ],
  },
  {
    id: 'panggung-hajatan', icon: '🎤', label: 'Panggung Hajatan', labelEn: 'Celebration Stage',
    desc: 'Panggung acara: backdrop tirai, header teks, truss lampu sorot, tangga, kursi tamu, karpet merah.',
    descEn: 'Event stage: curtained backdrop, text header, spotlight truss, stairs, guest chairs, red carpet.',
    goals: ['presentasi', 'karakter', 'lab-belajar'],
    parametric: true, background: '#201826',
    params: [
      range('lebar', 'Lebar panggung', 'Stage width', 4, 9, 0.5, 6, ' m'),
      range('tinggiPanggung', 'Tinggi panggung', 'Stage height', 0.3, 1, 0.05, 0.55, ' m'),
      colorP('warnaBackdrop', 'Warna backdrop', 'Backdrop color', '#7c2d52'),
      textP('teksBackdrop', 'Teks header', 'Header text', 'HAJATAN'),
      range('lampuSorot', 'Lampu sorot', 'Spotlights', 0, 6, 1, 4),
      range('kursiTamu', 'Kursi tamu', 'Guest chairs', 0, 24, 2, 12),
      toggleP('tangga', 'Tangga samping', 'Side stairs', true),
    ],
    presets: [
      { id: 'resepsi', label: 'Resepsi Elegan', labelEn: 'Elegant Reception', background: '#201826',
        values: { lebar: 6, tinggiPanggung: 0.55, warnaBackdrop: '#7c2d52', teksBackdrop: 'RESEPSI', lampuSorot: 4, kursiTamu: 12, tangga: true } },
      { id: 'meriah', label: 'Pesta Meriah', labelEn: 'Festive Party', background: '#141126',
        values: { lebar: 8, tinggiPanggung: 0.8, warnaBackdrop: '#4c1d95', teksBackdrop: 'PESTA RAKYAT', lampuSorot: 6, kursiTamu: 24, tangga: true } },
      { id: 'wisuda', label: 'Wisuda', labelEn: 'Graduation', background: '#12202e',
        values: { lebar: 7, tinggiPanggung: 0.6, warnaBackdrop: '#1e3a5f', teksBackdrop: 'WISUDA', lampuSorot: 4, kursiTamu: 18, tangga: true } },
      { id: 'ulang-tahun', label: 'Ulang Tahun', labelEn: 'Birthday', background: '#2e1a24',
        values: { lebar: 4.5, tinggiPanggung: 0.4, warnaBackdrop: '#db2777', teksBackdrop: 'ULANG TAHUN', lampuSorot: 3, kursiTamu: 8, tangga: false } },
    ],
  },
  {
    id: 'karakter-lowpoly', icon: '🧍', label: 'Karakter Low-poly', labelEn: 'Low-poly Character',
    desc: 'Karakter prosedural kode sendiri: proporsi, warna kulit/pakaian, gaya rambut, pose dasar statis — bukan rig, bukan animasi.',
    descEn: 'Our own procedural character: proportions, skin/clothing colors, hairstyle, static basic poses — not a rig, not animation.',
    goals: ['karakter', 'presentasi', 'lab-belajar'],
    parametric: true, background: '#1e2a33',
    params: [
      range('tinggi', 'Tinggi karakter', 'Character height', 1.2, 2, 0.05, 1.65, ' m'),
      range('proporsiKepala', 'Proporsi kepala', 'Head proportion', 0.7, 1.5, 0.05, 1),
      { id: 'pose', type: 'select', label: 'Pose dasar', labelEn: 'Basic pose', default: 'berdiri',
        options: [
          { value: 'berdiri', label: 'Berdiri', labelEn: 'Standing' },
          { value: 'melambai', label: 'Melambai', labelEn: 'Waving' },
          { value: 'duduk', label: 'Duduk', labelEn: 'Sitting' },
          { value: 'berjalan', label: 'Berjalan', labelEn: 'Walking' },
        ] },
      { id: 'rambut', type: 'select', label: 'Gaya rambut', labelEn: 'Hairstyle', default: 'pendek',
        options: [
          { value: 'pendek', label: 'Rambut pendek', labelEn: 'Short hair' },
          { value: 'hijab', label: 'Hijab', labelEn: 'Hijab' },
          { value: 'topi', label: 'Topi', labelEn: 'Cap' },
          { value: 'botak', label: 'Tanpa rambut', labelEn: 'No hair' },
        ] },
      colorP('warnaKulit', 'Warna kulit', 'Skin color', '#c68863'),
      colorP('warnaBaju', 'Warna baju', 'Shirt color', '#2563eb'),
      colorP('warnaCelana', 'Warna celana', 'Pants color', '#334155'),
      colorP('warnaRambut', 'Warna rambut/hijab/topi', 'Hair/hijab/cap color', '#1f2937'),
      toggleP('kacamata', 'Kacamata', 'Glasses', false),
    ],
    presets: [
      { id: 'santai', label: 'Santai', labelEn: 'Casual', background: '#1e2a33',
        values: { tinggi: 1.65, proporsiKepala: 1, pose: 'berdiri', rambut: 'pendek', warnaKulit: '#c68863', warnaBaju: '#2563eb', warnaCelana: '#334155', warnaRambut: '#1f2937', kacamata: false } },
      { id: 'hijab-ceria', label: 'Hijab Ceria Melambai', labelEn: 'Cheerful Hijab Wave', background: '#2a1f2e',
        values: { tinggi: 1.6, proporsiKepala: 1.05, pose: 'melambai', rambut: 'hijab', warnaKulit: '#d9a066', warnaBaju: '#db2777', warnaCelana: '#7c2d52', warnaRambut: '#f59e0b', kacamata: true } },
      { id: 'formal', label: 'Formal Berkacamata', labelEn: 'Formal with Glasses', background: '#1a2430',
        values: { tinggi: 1.78, proporsiKepala: 0.9, pose: 'berdiri', rambut: 'pendek', warnaKulit: '#a9714b', warnaBaju: '#f8fafc', warnaCelana: '#111827', warnaRambut: '#111827', kacamata: true } },
      { id: 'anak', label: 'Anak Bertopi', labelEn: 'Kid with Cap', background: '#17301f',
        values: { tinggi: 1.25, proporsiKepala: 1.4, pose: 'berjalan', rambut: 'topi', warnaKulit: '#e0ac69', warnaBaju: '#f59e0b', warnaCelana: '#15803d', warnaRambut: '#dc2626', kacamata: false } },
    ],
  },
  {
    id: 'gantungan-kunci', icon: '🔑', label: 'Gantungan Kunci Nama', labelEn: 'Name Keychain',
    desc: 'Plakat nama huruf ekstrusi dengan lubang geometri asli dan cincin — siap ekspor STL cetak.',
    descEn: 'Name plaque with extruded letters, a real geometric hole, and a ring — ready for STL print export.',
    goals: ['cetak-3d', 'produk-umkm', 'lab-belajar'],
    parametric: true, background: '#23272f',
    params: [
      textP('teksNama', 'Teks nama', 'Name text', 'ARIS'),
      colorP('warnaPlakat', 'Warna plakat', 'Plaque color', '#0f766e'),
      colorP('warnaHuruf', 'Warna huruf', 'Letter color', '#ffffff'),
      range('lubang', 'Diameter lubang', 'Hole diameter', 0.12, 0.36, 0.02, 0.22),
      range('ketebalan', 'Ketebalan plakat', 'Plaque thickness', 0.08, 0.3, 0.02, 0.16),
      toggleP('cincin', 'Cincin gantungan', 'Key ring', true),
    ],
    presets: [
      { id: 'klasik', label: 'Klasik Toska', labelEn: 'Classic Teal', background: '#23272f',
        values: { teksNama: 'ARIS', warnaPlakat: '#0f766e', warnaHuruf: '#ffffff', lubang: 0.22, ketebalan: 0.16, cincin: true } },
      { id: 'pastel', label: 'Pastel', labelEn: 'Pastel', background: '#2e2a33',
        values: { teksNama: 'SARI', warnaPlakat: '#f9a8d4', warnaHuruf: '#7c2d52', lubang: 0.2, ketebalan: 0.14, cincin: true } },
      { id: 'neon', label: 'Neon Malam', labelEn: 'Neon Night', background: '#0b1020',
        values: { teksNama: 'BUDI', warnaPlakat: '#111827', warnaHuruf: '#22d3ee', lubang: 0.24, ketebalan: 0.18, cincin: true } },
      { id: 'kayu', label: 'Kayu Hangat', labelEn: 'Warm Wood', background: '#2a2118',
        values: { teksNama: 'DEWI', warnaPlakat: '#92400e', warnaHuruf: '#fde68a', lubang: 0.22, ketebalan: 0.2, cincin: false } },
    ],
  },
  {
    id: 'masjid-musala', icon: '🕌', label: 'Masjid/Musala Sederhana', labelEn: 'Simple Mosque',
    desc: 'Masjid sederhana sopan: kubah, menara, serambi, jendela lengkung, pekarangan hijau.',
    descEn: 'A respectful simple mosque: dome, minaret, porch, arched windows, green yard.',
    goals: ['ruang-rumah', 'presentasi', 'lab-belajar'],
    parametric: true, background: '#1e3a5f',
    params: [
      range('lebar', 'Lebar bangunan', 'Building width', 3, 6.5, 0.25, 4.4, ' m'),
      range('menara', 'Jumlah menara', 'Minarets', 0, 2, 1, 1),
      range('tinggiMenara', 'Tinggi menara', 'Minaret height', 2.5, 6, 0.25, 4.2, ' m'),
      colorP('warnaKubah', 'Warna kubah', 'Dome color', '#0f766e'),
      colorP('warnaDinding', 'Warna dinding', 'Wall color', '#f8f5ec'),
      range('jendela', 'Jendela lengkung', 'Arched windows', 2, 8, 1, 4),
      toggleP('puncak', 'Puncak kubah', 'Dome finial', true),
    ],
    presets: [
      { id: 'putih', label: 'Putih Bersih', labelEn: 'Clean White', background: '#1e3a5f',
        values: { lebar: 4.4, menara: 1, tinggiMenara: 4.2, warnaKubah: '#0f766e', warnaDinding: '#f8f5ec', jendela: 4, puncak: true } },
      { id: 'dua-menara', label: 'Dua Menara', labelEn: 'Twin Minarets', background: '#274b73',
        values: { lebar: 6, menara: 2, tinggiMenara: 5.5, warnaKubah: '#15803d', warnaDinding: '#ffffff', jendela: 6, puncak: true } },
      { id: 'senja', label: 'Senja Hangat', labelEn: 'Warm Dusk', background: '#4a2c17',
        values: { lebar: 4.8, menara: 1, tinggiMenara: 4.8, warnaKubah: '#b45309', warnaDinding: '#fde68a', jendela: 4, puncak: true } },
      { id: 'musala', label: 'Musala Kecil', labelEn: 'Small Prayer Hall', background: '#1d3325',
        values: { lebar: 3.2, menara: 0, tinggiMenara: 3, warnaKubah: '#2563eb', warnaDinding: '#e7f0e4', jendela: 2, puncak: false } },
    ],
  },
  {
    id: 'meja-belajar-rak', icon: '📚', label: 'Meja Belajar + Rak', labelEn: 'Study Desk + Shelf',
    desc: 'Sudut belajar: meja, rak buku bertingkat, laptop, lampu belajar, kursi.',
    descEn: 'Study corner: desk, tiered bookshelf, laptop, desk lamp, chair.',
    goals: ['ruang-rumah', 'cetak-3d', 'lab-belajar'],
    parametric: true, background: '#26221c',
    params: [
      range('lebarMeja', 'Lebar meja', 'Desk width', 1.6, 3.2, 0.2, 2.2, ' m'),
      range('rak', 'Tingkat rak', 'Shelf tiers', 1, 5, 1, 3),
      range('tinggiRak', 'Tinggi rak', 'Shelf height', 1.4, 2.6, 0.2, 2, ' m'),
      colorP('warnaKayu', 'Warna kayu', 'Wood color', '#a4713b'),
      range('buku', 'Jumlah buku', 'Books', 0, 18, 1, 10),
      toggleP('lampuBelajar', 'Lampu belajar', 'Desk lamp', true),
      toggleP('kursi', 'Kursi belajar', 'Study chair', true),
    ],
    presets: [
      { id: 'sekolah', label: 'Anak Sekolah', labelEn: 'School Kid', background: '#26221c',
        values: { lebarMeja: 2.2, rak: 3, tinggiRak: 2, warnaKayu: '#a4713b', buku: 10, lampuBelajar: true, kursi: true } },
      { id: 'mahasiswa', label: 'Mahasiswa', labelEn: 'Student', background: '#1c2733',
        values: { lebarMeja: 2.8, rak: 4, tinggiRak: 2.4, warnaKayu: '#6b4423', buku: 16, lampuBelajar: true, kursi: true } },
      { id: 'minimalis', label: 'Minimalis Putih', labelEn: 'White Minimalist', background: '#2b3138',
        values: { lebarMeja: 2, rak: 2, tinggiRak: 1.6, warnaKayu: '#e8e2d4', buku: 5, lampuBelajar: false, kursi: true } },
      { id: 'warna-warni', label: 'Warna-warni', labelEn: 'Colorful', background: '#2e1a24',
        values: { lebarMeja: 2.4, rak: 5, tinggiRak: 2.6, warnaKayu: '#db2777', buku: 18, lampuBelajar: true, kursi: false } },
    ],
  },
  {
    id: 'meja-kursi', icon: '🪑', label: 'Meja & Kursi', labelEn: 'Table & Chairs',
    desc: 'Template klasik meja, kursi, dan vas.',
    descEn: 'Classic table, chair, and vase template.',
    goals: ['ruang-rumah', 'karakter', 'cetak-3d', 'lab-belajar', 'impor'],
    parametric: false, params: [], presets: [],
  },
  {
    id: 'rumah', icon: '🏠', label: 'Rumah Sederhana', labelEn: 'Simple House',
    desc: 'Template klasik rumah, pohon, dan matahari.',
    descEn: 'Classic house, tree, and sun template.',
    goals: ['ruang-rumah', 'lab-belajar'],
    parametric: false, params: [], presets: [],
  },
  {
    id: 'produk', icon: '✦', label: 'Produk', labelEn: 'Product',
    desc: 'Template klasik podium cincin dan inti bercahaya.',
    descEn: 'Classic ring podium and glowing core template.',
    goals: ['presentasi', 'karakter', 'impor', 'lab-belajar'],
    parametric: false, params: [], presets: [],
  },
];

export const templateById = (id: string): TemplateDef | undefined =>
  TEMPLATES.find((t) => t.id === id);

export const templatesForGoal = (goal: GoalId): TemplateDef[] =>
  TEMPLATES.filter((t) => t.goals.includes(goal));

export function defaultTemplateValues(def: TemplateDef): TemplateValues {
  const out: TemplateValues = {};
  for (const p of def.params) out[p.id] = p.default;
  return out;
}

/** Jepit nilai parameter ke definisi: batas slider, langkah, opsi, warna, teks. */
export function clampTemplateValues(
  def: TemplateDef, values: Partial<TemplateValues> | null | undefined,
): TemplateValues {
  const out: TemplateValues = {};
  for (const p of def.params) {
    const raw = values?.[p.id];
    if (p.type === 'range') {
      const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : Number(p.default);
      const min = p.min ?? 0; const max = p.max ?? 1; const step = p.step ?? 1;
      const snapped = min + Math.round((Math.min(max, Math.max(min, n)) - min) / step) * step;
      out[p.id] = Math.round(Math.min(max, Math.max(min, snapped)) * 10000) / 10000;
    } else if (p.type === 'select') {
      out[p.id] = p.options?.some((o) => o.value === raw) ? String(raw) : String(p.default);
    } else if (p.type === 'color') {
      out[p.id] = typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)
        ? raw.toLowerCase() : String(p.default);
    } else if (p.type === 'text') {
      out[p.id] = typeof raw === 'string' ? raw.slice(0, 28) : String(p.default);
    } else {
      out[p.id] = typeof raw === 'boolean' ? raw : Boolean(p.default);
    }
  }
  return out;
}

/** Id parameter yang menyimpang dari preset (pola override PlayCanvas). */
export function templateOverrides(
  def: TemplateDef, presetId: string | undefined, values: TemplateValues,
): string[] {
  const preset = def.presets.find((p) => p.id === presetId);
  const base = clampTemplateValues(def, { ...defaultTemplateValues(def), ...preset?.values });
  const current = clampTemplateValues(def, values);
  return def.params
    .filter((p) => {
      const a = base[p.id]; const b = current[p.id];
      return typeof a === 'number' && typeof b === 'number'
        ? Math.abs(a - b) > 1e-9
        : String(a).toLowerCase() !== String(b).toLowerCase();
    })
    .map((p) => p.id);
}

const RANDOM_PALETTE = [
  '#b45309', '#0f766e', '#dc2626', '#2563eb', '#15803d',
  '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#713f12',
];

/** Varian acak deterministik ber-seed (mulberry32); teks tidak diacak. */
export function randomTemplateValues(def: TemplateDef, seed: number): TemplateValues {
  let state = (seed >>> 0) || 1;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: TemplateValues = {};
  for (const p of def.params) {
    if (p.type === 'range') {
      const steps = Math.round(((p.max ?? 1) - (p.min ?? 0)) / (p.step ?? 1));
      out[p.id] = (p.min ?? 0) + Math.floor(rand() * (steps + 1)) * (p.step ?? 1);
    } else if (p.type === 'select' && p.options?.length) {
      out[p.id] = p.options[Math.floor(rand() * p.options.length)].value;
    } else if (p.type === 'color') {
      out[p.id] = RANDOM_PALETTE[Math.floor(rand() * RANDOM_PALETTE.length)];
    } else if (p.type === 'toggle') {
      out[p.id] = rand() > 0.35;
    } else {
      out[p.id] = p.default;
    }
  }
  return clampTemplateValues(def, out);
}

// --- Generator prosedural ---------------------------------------------------

type Vec3 = [number, number, number];

function makeBuilder(locale: StudioLocale) {
  const objects: ObjectDoc[] = [];
  const counts = new Map<string, number>();
  const add = (
    kind: PrimitiveKind, nameId: string, nameEn: string,
    pos: Vec3, scale: Vec3, color: string,
    rotation: Vec3 = [0, 0, 0], preset?: string, signText?: string,
    params?: TemplateValues,
  ): ObjectDoc => {
    const base = locale === 'en' ? nameEn : nameId;
    const n = (counts.get(base) ?? 0) + 1;
    counts.set(base, n);
    const obj = prim(kind, n === 1 ? base : `${base} ${n}`, pos, scale, color, rotation, preset);
    obj.templateOwned = true;
    if (signText !== undefined) obj.signText = signText;
    if (params !== undefined) obj.params = clampPrimitiveParams(kind, params);
    objects.push(obj);
    return obj;
  };
  return { objects, add };
}

const num = (v: TemplateValues, id: string) => Number(v[id]);
const str = (v: TemplateValues, id: string) => String(v[id]);
const bool = (v: TemplateValues, id: string) => Boolean(v[id]);
const signWidth = (text: string, max: number) =>
  Math.min(max, Math.max(1.1, text.trim().length * 0.17));

function buildWarung(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebar'); const meja = num(v, 'meja'); const kursi = num(v, 'kursi');
  const tenda = str(v, 'warnaTenda'); const papan = str(v, 'papanNama');
  add('bidang', 'Lantai Warung', 'Stall Floor', [0, 0.02, 0.7], [lebar + 2.6, 0.04, 5.6], '#57534e');
  add('kubus', 'Dinding Belakang', 'Back Wall', [0, 1.35, -1.55], [lebar, 2.7, 0.18], '#f5e6c8');
  add('kubus', 'Dinding Kiri', 'Left Wall', [-lebar / 2, 1.1, -0.75], [0.16, 2.2, 1.75], '#ecd9b0');
  add('kubus', 'Dinding Kanan', 'Right Wall', [lebar / 2, 1.1, -0.75], [0.16, 2.2, 1.75], '#ecd9b0');
  add('silinder', 'Tiang Depan', 'Front Post', [-lebar / 2 + 0.15, 1.35, 0.95], [0.1, 2.7, 0.1], '#6b4423', [0, 0, 0], 'kayu');
  add('silinder', 'Tiang Depan', 'Front Post', [lebar / 2 - 0.15, 1.35, 0.95], [0.1, 2.7, 0.1], '#6b4423', [0, 0, 0], 'kayu');
  add('kubus', 'Tenda', 'Awning', [0, 2.92, -0.3], [lebar + 0.8, 0.12, 3.2], tenda, [-11, 0, 0], 'plastik');
  add('kubus', 'Lis Tenda', 'Awning Trim', [0, 2.6, 1.22], [lebar + 0.8, 0.3, 0.08], tenda, [0, 0, 0], 'plastik');
  add('kubus', 'Papan Nama', 'Sign Board', [0, 3.42, 0.35],
    [signWidth(papan, lebar + 0.4), 0.54, 0.1], '#3f2d20', [0, 0, 0], 'kayu', papan);
  add('kubus', 'Counter', 'Counter', [0, 0.55, -0.55], [lebar * 0.84, 1.1, 0.82], '#a4713b', [0, 0, 0], 'kayu');
  add('kubus', 'Meja Counter', 'Counter Top', [0, 1.14, -0.55], [lebar * 0.88, 0.08, 0.94], '#5b3a1e', [0, 0, 0], 'kayu');
  add('kubus', 'Etalase Kaca', 'Glass Display', [-lebar * 0.22, 1.46, -0.55],
    [lebar * 0.34, 0.56, 0.62], '#7dd3fc', [0, 0, 0], 'kaca');
  add('kubus', 'Mesin Kopi', 'Coffee Machine', [lebar * 0.28, 1.48, -0.72], [0.58, 0.6, 0.5], '#c8ccd4', [0, 0, 0], 'logam');
  add('kubus', 'Papan Menu', 'Menu Board', [lebar * 0.3, 2.05, -1.43], [1, 0.72, 0.06],
    '#1f2937', [0, 0, 0], 'plastik', locale === 'en' ? 'COFFEE · TEA · SNACKS' : 'KOPI · TEH · ROTI');
  for (let i = 0; i < 3; i++) {
    add('silinder', 'Cangkir', 'Cup', [-0.3 + i * 0.32, 1.26, -0.28], [0.16, 0.16, 0.16],
      ['#ffffff', '#f59e0b', '#10b981'][i], [0, 0, 0], 'plastik');
  }
  const mejaPos: [number, number][] = [];
  for (let i = 0; i < meja; i++) {
    const row = Math.floor(i / 3); const col = i % 3;
    const x = meja === 1 ? 0 : (col - 1) * Math.max(1.35, lebar / 2.4);
    const z = 2.1 + row * 1.5;
    mejaPos.push([x, z]);
    add('silinder', 'Meja', 'Table', [x, 0.74, z], [0.92, 0.07, 0.92], '#a4713b', [0, 0, 0], 'kayu');
    add('silinder', 'Kaki Meja', 'Table Leg', [x, 0.37, z], [0.09, 0.74, 0.09], '#5b3a1e', [0, 0, 0], 'kayu');
  }
  for (let i = 0; i < kursi; i++) {
    const [mx, mz] = mejaPos.length ? mejaPos[i % mejaPos.length] : [0, 2.1];
    const angle = (Math.floor(i / Math.max(1, mejaPos.length)) % 4) * (Math.PI / 2) + Math.PI / 4;
    const x = mx + Math.cos(angle) * 0.78; const z = mz + Math.sin(angle) * 0.78;
    add('kubus', 'Kursi', 'Chair', [x, 0.46, z], [0.44, 0.08, 0.44], '#2563eb', [0, -angle * 180 / Math.PI, 0], 'plastik');
    add('kubus', 'Sandaran Kursi', 'Chair Back',
      [x + Math.cos(angle) * 0.22, 0.78, z + Math.sin(angle) * 0.22],
      [0.44, 0.62, 0.07], '#1d4ed8', [0, -angle * 180 / Math.PI + 90, 0], 'plastik');
    add('kubus', 'Kaki Kursi', 'Chair Legs', [x, 0.22, z], [0.17, 0.44, 0.17], '#1e3a8a', [0, 0, 0], 'plastik');
  }
  if (bool(v, 'lampu')) {
    const n = Math.max(3, Math.round(lebar));
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : -lebar / 2 + 0.4 + (i * (lebar - 0.8)) / (n - 1);
      add('bola', 'Lampu Gantung', 'String Light', [x, 2.32, 1.05], [0.17, 0.17, 0.17], '#fbbf24', [0, 0, 0], 'bercahaya');
    }
  }
  for (const sx of [-1, 1]) {
    add('silinder', 'Pot Tanaman', 'Plant Pot', [sx * (lebar / 2 + 0.55), 0.28, 1.3], [0.5, 0.56, 0.5], '#9a3412', [0, 0, 0], 'plastik');
    add('bola', 'Tanaman', 'Plant', [sx * (lebar / 2 + 0.55), 0.92, 1.3], [0.78, 0.78, 0.78], '#22c55e');
  }
  return objects;
}

function buildGerobak(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const panjang = num(v, 'panjang'); const etalase = num(v, 'etalase'); const roda = num(v, 'roda');
  const papan = str(v, 'papanNama'); const bangku = num(v, 'bangku');
  add('bidang', 'Tanah', 'Ground', [0, 0.02, 0.4], [panjang + 3, 0.04, 4.6], '#44403c');
  add('kubus', 'Badan Gerobak', 'Cart Body', [0, 0.98, 0], [panjang, 0.88, 0.95], '#c98f4e', [0, 0, 0], 'kayu');
  add('kubus', 'Panel Depan', 'Front Panel', [0, 0.98, 0.5], [panjang * 0.96, 0.72, 0.06], '#a4713b', [0, 0, 0], 'kayu');
  add('kubus', 'Meja Gerobak', 'Cart Counter', [0, 1.46, 0], [panjang + 0.12, 0.08, 1.06], '#5b3a1e', [0, 0, 0], 'kayu');
  add('kubus', 'Papan Nama', 'Sign Board', [0, 1.02, 0.56],
    [signWidth(papan, panjang), 0.44, 0.06], '#7c2d12', [0, 0, 0], 'plastik', papan);
  add('kubus', 'Etalase Kaca', 'Glass Display', [-panjang * 0.24, 1.5 + etalase / 2, 0],
    [panjang * 0.44, etalase, 0.82], '#7dd3fc', [0, 0, 0], 'kaca');
  add('kubus', 'Rangka Etalase', 'Display Frame', [-panjang * 0.24, 1.54 + etalase, 0],
    [panjang * 0.48, 0.08, 0.88], '#6b4423', [0, 0, 0], 'kayu');
  for (let i = 0; i < 3; i++) {
    add('bola', 'Isi Etalase', 'Display Item',
      [-panjang * 0.38 + i * panjang * 0.14, 1.68, 0.12], [0.24, 0.24, 0.24],
      ['#f59e0b', '#ef4444', '#10b981'][i], [0, 0, 0], 'plastik');
  }
  add('silinder', 'Panci Kuah', 'Stock Pot', [panjang * 0.3, 1.74, 0], [0.66, 0.48, 0.66], '#c8ccd4', [0, 0, 0], 'logam');
  add('kerucut', 'Tutup Panci', 'Pot Lid', [panjang * 0.3, 2.08, 0], [0.62, 0.22, 0.62], '#9ca3af', [0, 0, 0], 'logam');
  add('bola', 'Pegangan Tutup', 'Lid Handle', [panjang * 0.3, 2.24, 0], [0.14, 0.14, 0.14], '#1f2937', [0, 0, 0], 'karet');
  for (const sz of [-1, 1]) {
    add('silinder', 'Roda', 'Wheel', [panjang * 0.18, roda / 2, sz * 0.56],
      [roda, 0.08, roda], '#1f2937', [90, 0, 0], 'karet');
    add('silinder', 'Pelek Roda', 'Wheel Rim', [panjang * 0.18, roda / 2, sz * 0.61],
      [roda * 0.45, 0.05, roda * 0.45], '#c8ccd4', [90, 0, 0], 'logam');
    add('silinder', 'Pegangan Dorong', 'Push Handle', [-panjang / 2 - 0.34, 1.02, sz * 0.34],
      [0.06, 0.85, 0.06], '#6b4423', [0, 0, 62], 'kayu');
  }
  add('silinder', 'Kaki Penyangga', 'Support Leg', [-panjang * 0.38, 0.3, 0.36], [0.07, 0.6, 0.07], '#6b4423', [0, 0, 0], 'kayu');
  add('silinder', 'Kaki Penyangga', 'Support Leg', [-panjang * 0.38, 0.3, -0.36], [0.07, 0.6, 0.07], '#6b4423', [0, 0, 0], 'kayu');
  if (bool(v, 'payung')) {
    add('silinder', 'Tiang Payung', 'Umbrella Pole', [panjang * 0.42, 1.85, -0.34], [0.06, 2.5, 0.06], '#6b4423', [0, 0, 0], 'kayu');
    add('kerucut', 'Payung', 'Umbrella', [panjang * 0.42, 3.12, -0.34], [2.5, 0.62, 2.5], str(v, 'warnaPayung'), [0, 0, 0], 'plastik');
    add('bola', 'Ujung Payung', 'Umbrella Tip', [panjang * 0.42, 3.5, -0.34], [0.13, 0.13, 0.13], '#fbbf24', [0, 0, 0], 'plastik');
  }
  for (let i = 0; i < 3; i++) {
    add('kapsul', 'Botol Saus', 'Sauce Bottle', [panjang * 0.05 + i * 0.2, 1.68, 0.38],
      [0.15, 0.34, 0.15], ['#dc2626', '#f59e0b', '#78350f'][i], [0, 0, 0], 'plastik');
  }
  for (let i = 0; i < bangku; i++) {
    const x = bangku === 1 ? 0 : -panjang / 2 + 0.3 + (i * (panjang - 0.6)) / (bangku - 1);
    add('silinder', 'Bangku', 'Stool', [x, 0.52, 1.35], [0.46, 0.08, 0.46], '#2563eb', [0, 0, 0], 'plastik');
    add('silinder', 'Kaki Bangku', 'Stool Leg', [x, 0.26, 1.35], [0.08, 0.52, 0.08], '#1e3a8a', [0, 0, 0], 'plastik');
  }
  return objects;
}

function buildProdukPodium(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const bentuk = str(v, 'bentuk'); const tinggi = num(v, 'tinggi'); const podium = num(v, 'podium');
  const warna = str(v, 'warnaKemasan'); const label = str(v, 'labelTeks');
  add('bidang', 'Lantai Studio', 'Studio Floor', [0, 0.02, 0], [podium + 3.4, 0.04, podium + 3.4], '#1f2937');
  add('silinder', 'Podium', 'Podium', [0, 0.19, 0], [podium, 0.38, podium], '#111827', [0, 0, 0], 'logam');
  add('silinder', 'Alas Podium', 'Podium Top', [0, 0.41, 0], [podium * 0.92, 0.06, podium * 0.92], '#374151', [0, 0, 0], 'logam');
  const base = 0.44;
  if (bentuk === 'botol') {
    const d = tinggi * 0.44;
    add('silinder', 'Badan Botol', 'Bottle Body', [0, base + tinggi * 0.33, 0], [d, tinggi * 0.66, d], warna, [0, 0, 0], 'plastik');
    add('kerucut', 'Bahu Botol', 'Bottle Shoulder', [0, base + tinggi * 0.74, 0], [d, tinggi * 0.18, d], warna, [0, 0, 0], 'plastik');
    add('silinder', 'Leher Botol', 'Bottle Neck', [0, base + tinggi * 0.87, 0], [d * 0.42, tinggi * 0.14, d * 0.42], warna, [0, 0, 0], 'plastik');
    add('silinder', 'Tutup Botol', 'Bottle Cap', [0, base + tinggi * 0.97, 0], [d * 0.5, tinggi * 0.08, d * 0.5], '#c8ccd4', [0, 0, 0], 'logam');
    add('silinder', 'Label Kemasan', 'Packaging Label', [0, base + tinggi * 0.33, 0],
      [d + 0.025, tinggi * 0.34, d + 0.025], '#ffffff', [0, 180, 0], 'plastik', label);
  } else if (bentuk === 'kotak') {
    add('kubus', 'Kotak Kemasan', 'Packaging Box', [0, base + tinggi / 2, 0],
      [tinggi * 0.64, tinggi, tinggi * 0.46], warna, [0, 0, 0], 'plastik');
    add('kubus', 'Tutup Kotak', 'Box Lid', [0, base + tinggi + 0.04, 0],
      [tinggi * 0.68, 0.09, tinggi * 0.5], warna, [0, 0, 0], 'plastik');
    add('kubus', 'Label Kemasan', 'Packaging Label', [0, base + tinggi * 0.52, tinggi * 0.24],
      [tinggi * 0.52, tinggi * 0.44, 0.03], '#ffffff', [0, 0, 0], 'plastik', label);
  } else {
    add('kubus', 'Kantong Kemasan', 'Packaging Pouch', [0, base + tinggi * 0.44, 0],
      [tinggi * 0.68, tinggi * 0.88, tinggi * 0.36], warna, [0, 0, 0], 'plastik');
    add('kubus', 'Lipatan Kantong', 'Pouch Fold', [0, base + tinggi * 0.93, 0],
      [tinggi * 0.7, tinggi * 0.12, tinggi * 0.3], warna, [0, 0, 2], 'plastik');
    add('kubus', 'Label Kemasan', 'Packaging Label', [0, base + tinggi * 0.46, tinggi * 0.2],
      [tinggi * 0.54, tinggi * 0.42, 0.03], '#ffffff', [0, 0, 0], 'plastik', label);
  }
  if (bool(v, 'cincin')) {
    add('torus', 'Cincin Aksen', 'Accent Ring', [0, base + tinggi * 0.62, -0.28],
      [tinggi * 1.02, tinggi * 1.02, tinggi * 1.02], '#f59e0b', [18, 0, 0], 'logam');
  }
  add('bola', 'Aksen Kiri', 'Left Accent', [-podium * 0.38, base + tinggi * 0.28, 0.3], [0.3, 0.3, 0.3], '#14b8a6', [0, 0, 0], 'plastik');
  add('bola', 'Aksen Kanan', 'Right Accent', [podium * 0.38, base + tinggi * 0.28, 0.3], [0.3, 0.3, 0.3], '#ec4899', [0, 0, 0], 'plastik');
  add('kerucut', 'Aksen Bintang', 'Star Accent', [podium * 0.34, base + tinggi * 0.95, -0.2], [0.34, 0.5, 0.34], '#fbbf24', [0, 0, 0], 'bercahaya');
  return objects;
}

function buildRumahPekarangan(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebar'); const tinggi = num(v, 'tinggiDinding');
  const atap = str(v, 'atap'); const jendela = num(v, 'jendela'); const pohon = num(v, 'pohon');
  const dinding = str(v, 'warnaDinding'); const warnaAtap = str(v, 'warnaAtap');
  add('bidang', 'Tanah Pekarangan', 'Yard Ground', [0, 0.02, 0.9], [lebar + 4.4, 0.04, 7.4], '#166534');
  add('kubus', 'Jalan Setapak', 'Path', [0, 0.06, 3.1], [0.9, 0.06, 2.6], '#a8a29e');
  add('kubus', 'Pondasi', 'Foundation', [0, 0.16, 0], [lebar + 0.3, 0.32, 2.9], '#78716c');
  add('kubus', 'Dinding Rumah', 'House Walls', [0, 0.32 + tinggi / 2, 0], [lebar, tinggi, 2.6], dinding);
  const atas = 0.32 + tinggi;
  if (atap === 'datar') {
    add('kubus', 'Atap Datar', 'Flat Roof', [0, atas + 0.14, 0], [lebar + 0.5, 0.28, 3.1], warnaAtap);
    add('kubus', 'Parapet Atap', 'Roof Parapet', [0, atas + 0.42, 1.42], [lebar + 0.5, 0.3, 0.16], warnaAtap);
  } else if (atap === 'joglo') {
    add('piramida', 'Atap Joglo Bawah', 'Lower Joglo Roof', [0, atas + 0.42, 0],
      [lebar + 1, 0.85, 3.7], warnaAtap, [0, 45, 0]);
    add('piramida', 'Atap Joglo Atas', 'Upper Joglo Roof', [0, atas + 1.12, 0],
      [lebar * 0.52, 0.85, 2], warnaAtap, [0, 45, 0]);
    add('kubus', 'Puncak Joglo', 'Joglo Peak', [0, atas + 1.62, 0], [0.34, 0.24, 0.34], '#f59e0b', [0, 0, 0], 'logam');
  } else {
    add('piramida', 'Atap Genteng', 'Tile Roof', [0, atas + 0.58, 0],
      [lebar + 0.9, 1.16, 3.6], warnaAtap, [0, 45, 0]);
  }
  add('kubus', 'Pintu', 'Door', [-lebar * 0.22, 0.32 + Math.min(1.5, tinggi * 0.68) / 2, 1.33],
    [0.72, Math.min(1.5, tinggi * 0.68), 0.08], '#6b4423', [0, 0, 0], 'kayu');
  add('bola', 'Gagang Pintu', 'Door Knob', [-lebar * 0.22 + 0.24, 1.05, 1.4], [0.09, 0.09, 0.09], '#f59e0b', [0, 0, 0], 'logam');
  for (let i = 0; i < jendela; i++) {
    const x = jendela === 1 ? lebar * 0.26
      : lebar * 0.08 + (i * lebar * 0.34) / Math.max(1, jendela - 1);
    add('kubus', 'Jendela', 'Window', [x, 0.32 + tinggi * 0.58, 1.33], [0.62, 0.72, 0.08], '#7dd3fc', [0, 0, 0], 'kaca');
    add('kubus', 'Kusen Jendela', 'Window Frame', [x, 0.32 + tinggi * 0.58 + 0.42, 1.34], [0.72, 0.09, 0.09], '#6b4423', [0, 0, 0], 'kayu');
  }
  add('kubus', 'Lantai Teras', 'Porch Floor', [0, 0.18, 1.95], [lebar * 0.86, 0.14, 1.1], '#a8a29e');
  add('kubus', 'Atap Teras', 'Porch Roof', [0, atas - 0.18, 1.95], [lebar * 0.9, 0.1, 1.25], warnaAtap, [-8, 0, 0]);
  for (const sx of [-1, 1]) {
    add('silinder', 'Tiang Teras', 'Porch Post', [sx * lebar * 0.4, (atas - 0.2) / 2 + 0.1, 2.42],
      [0.1, atas - 0.35, 0.1], '#6b4423', [0, 0, 0], 'kayu');
  }
  add('bola', 'Lampu Teras', 'Porch Light', [0, atas - 0.48, 2.1], [0.18, 0.18, 0.18], '#fbbf24', [0, 0, 0], 'bercahaya');
  const pohonPos: [number, number, number][] = [
    [-lebar / 2 - 1.2, 1.6, 1], [lebar / 2 + 1.2, 1.2, 0.85], [-lebar / 2 - 1, -0.8, 0.75],
    [lebar / 2 + 1.1, 3.2, 0.7], [-lebar / 2 - 1.4, 3.4, 0.65],
  ];
  for (let i = 0; i < pohon; i++) {
    const [x, z, s] = pohonPos[i % pohonPos.length];
    add('silinder', 'Batang Pohon', 'Tree Trunk', [x, 0.62 * s, z], [0.18 * s, 1.24 * s, 0.18 * s], '#6b4423', [0, 0, 0], 'kayu');
    add('bola', 'Daun Pohon', 'Tree Canopy', [x, 1.72 * s, z], [1.25 * s, 1.25 * s, 1.25 * s], '#22c55e');
    add('bola', 'Daun Pohon', 'Tree Canopy', [x + 0.38 * s, 1.35 * s, z + 0.2], [0.8 * s, 0.8 * s, 0.8 * s], '#16a34a');
  }
  for (const sx of [-1, 1]) {
    add('bola', 'Semak', 'Bush', [sx * (lebar / 2 + 0.35), 0.34, 2.6], [0.72, 0.62, 0.72], '#15803d');
  }
  if (bool(v, 'pagar')) {
    const pagarLebar = lebar + 3.2;
    const n = Math.max(5, Math.round(pagarLebar / 0.55));
    for (let i = 0; i <= n; i++) {
      const x = -pagarLebar / 2 + (i * pagarLebar) / n;
      if (Math.abs(x) < 0.62) continue;
      add('kubus', 'Tiang Pagar', 'Fence Post', [x, 0.42, 4.35], [0.1, 0.84, 0.1], '#f8fafc', [0, 0, 0], 'plastik');
    }
    for (const sx of [-1, 1]) {
      const seg = pagarLebar / 2 - 0.62;
      add('kubus', 'Palang Pagar', 'Fence Rail', [sx * (0.62 + seg / 2), 0.62, 4.35], [seg, 0.09, 0.07], '#e2e8f0', [0, 0, 0], 'plastik');
      add('kubus', 'Palang Pagar', 'Fence Rail', [sx * (0.62 + seg / 2), 0.3, 4.35], [seg, 0.09, 0.07], '#e2e8f0', [0, 0, 0], 'plastik');
    }
  }
  return objects;
}

function buildBooth(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebar'); const tinggi = num(v, 'tinggiBackdrop');
  const warna = str(v, 'warnaUtama'); const teks = str(v, 'teksBackdrop');
  const meja = num(v, 'mejaDisplay');
  add('bidang', 'Karpet Booth', 'Booth Carpet', [0, 0.02, 0.6], [lebar + 1.6, 0.04, 4.2], warna, [0, 0, 0], 'plastik');
  add('kubus', 'Backdrop', 'Backdrop', [0, tinggi / 2, -1.25], [lebar, tinggi, 0.14], '#f8fafc', [0, 0, 0], 'plastik');
  add('kubus', 'Panel Warna Backdrop', 'Backdrop Color Panel', [0, tinggi * 0.32, -1.16],
    [lebar * 0.92, tinggi * 0.52, 0.05], warna, [0, 0, 0], 'plastik');
  add('kubus', 'Header Booth', 'Booth Header', [0, tinggi + 0.28, -1.18],
    [signWidth(teks, lebar), 0.56, 0.12], warna, [0, 0, 0], 'plastik', teks);
  for (const sx of [-1, 1]) {
    add('kubus', 'Sayap Samping', 'Side Wing', [sx * (lebar / 2 + 0.28), tinggi * 0.42, -0.72],
      [0.1, tinggi * 0.84, 1.15], warna, [0, sx * -18, 0], 'plastik');
    add('silinder', 'Tiang Booth', 'Booth Post', [sx * lebar / 2, tinggi / 2, -1.18],
      [0.09, tinggi, 0.09], '#c8ccd4', [0, 0, 0], 'logam');
  }
  add('kubus', 'Counter Booth', 'Booth Counter', [0, 0.52, 0.55], [lebar * 0.72, 1.04, 0.7], '#ffffff', [0, 0, 0], 'plastik');
  add('kubus', 'Panel Counter', 'Counter Panel', [0, 0.52, 0.93], [lebar * 0.66, 0.78, 0.05],
    warna, [0, 0, 0], 'plastik', teks);
  for (let i = 0; i < meja; i++) {
    const x = meja === 1 ? lebar * 0.32 : -lebar * 0.36 + (i * lebar * 0.72) / (meja - 1);
    add('kubus-bevel', 'Meja Display', 'Display Table', [x, 0.45, -0.45], [0.72, 0.9, 0.72],
      '#f1f5f9', [0, 0, 0], 'plastik', undefined, { radius: 0.08 });
    add('lathe', 'Produk Display', 'Display Product', [x, 0.9, -0.45], [0.55, 0.62, 0.55],
      ['#f59e0b', '#10b981', '#ec4899', '#3b82f6'][i % 4], [0, 0, 0], 'plastik', undefined,
      { profil: ['vas', 'botol', 'mangkuk'][i % 3], lengkung: 0.6 });
  }
  if (bool(v, 'lampu')) {
    for (const sx of [-1, 1]) {
      add('silinder', 'Tiang Lampu', 'Light Stand', [sx * (lebar / 2 + 0.55), 1.15, 0.9],
        [0.06, 2.3, 0.06], '#1f2937', [0, 0, 0], 'logam');
      add('kerucut', 'Lampu Sorot', 'Spotlight', [sx * (lebar / 2 + 0.55), 2.42, 0.78],
        [0.42, 0.5, 0.42], '#fbbf24', [55, 0, sx * 18], 'bercahaya');
    }
  }
  for (const sx of [-1, 1]) {
    add('silinder', 'Pot Tanaman', 'Plant Pot', [sx * (lebar / 2 + 0.5), 0.24, -0.9], [0.44, 0.48, 0.44], '#9a3412', [0, 0, 0], 'plastik');
    add('bola', 'Tanaman', 'Plant', [sx * (lebar / 2 + 0.5), 0.82, -0.9], [0.68, 0.68, 0.68], '#22c55e');
  }
  return objects;
}

function buildPanggung(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebar'); const tinggi = num(v, 'tinggiPanggung');
  const warna = str(v, 'warnaBackdrop'); const teks = str(v, 'teksBackdrop');
  const lampu = num(v, 'lampuSorot'); const kursi = num(v, 'kursiTamu');
  add('bidang', 'Tanah Acara', 'Event Ground', [0, 0.02, 1.6], [lebar + 4, 0.04, 9], '#3f3a36');
  add('kubus', 'Karpet Merah', 'Red Carpet', [0, 0.06, 3.4], [1.5, 0.05, 4.6], '#b91c1c', [0, 0, 0], 'plastik');
  add('kubus', 'Panggung', 'Stage', [0, tinggi / 2, -0.7], [lebar, tinggi, 2.9], '#5b3a1e', [0, 0, 0], 'kayu');
  add('kubus', 'Lantai Panggung', 'Stage Floor', [0, tinggi + 0.04, -0.7], [lebar + 0.15, 0.08, 3.05], '#a4713b', [0, 0, 0], 'kayu');
  const backdropTinggi = 3.1;
  add('kubus', 'Backdrop', 'Backdrop', [0, tinggi + backdropTinggi / 2, -2.05],
    [lebar, backdropTinggi, 0.14], warna, [0, 0, 0], 'plastik');
  const tirai = Math.max(5, Math.round(lebar));
  for (let i = 0; i < tirai; i++) {
    const x = -lebar / 2 + 0.3 + (i * (lebar - 0.6)) / (tirai - 1);
    add('kubus', 'Lipatan Tirai', 'Curtain Fold', [x, tinggi + backdropTinggi / 2, -1.94],
      [0.16, backdropTinggi * 0.94, 0.06], i % 2 ? warna : '#f5e6c8', [0, 0, 0], 'plastik');
  }
  add('kubus', 'Header Acara', 'Event Header', [0, tinggi + backdropTinggi + 0.34, -1.95],
    [signWidth(teks, lebar), 0.62, 0.12], '#fbbf24', [0, 0, 0], 'plastik', teks);
  for (const sx of [-1, 1]) {
    add('silinder', 'Tiang Truss', 'Truss Post', [sx * (lebar / 2 + 0.35), (tinggi + 3.5) / 2, -0.2],
      [0.1, tinggi + 3.5, 0.1], '#9ca3af', [0, 0, 0], 'logam');
    add('kubus', 'Speaker', 'Speaker', [sx * (lebar / 2 - 0.45), tinggi + 0.55, 0.55],
      [0.62, 1.1, 0.55], '#111827', [0, sx * -12, 0], 'plastik');
    add('silinder', 'Kerucut Speaker', 'Speaker Cone', [sx * (lebar / 2 - 0.45), tinggi + 0.62, 0.86],
      [0.42, 0.08, 0.42], '#374151', [90, 0, 0], 'karet');
  }
  add('silinder', 'Palang Truss', 'Truss Bar', [0, tinggi + 3.5, -0.2],
    [0.09, lebar + 0.8, 0.09], '#9ca3af', [0, 0, 90], 'logam');
  for (let i = 0; i < lampu; i++) {
    const x = lampu === 1 ? 0 : -lebar / 2 + 0.6 + (i * (lebar - 1.2)) / (lampu - 1);
    add('kerucut', 'Lampu Sorot', 'Spotlight', [x, tinggi + 3.28, -0.05], [0.4, 0.48, 0.4],
      ['#fbbf24', '#38bdf8', '#f472b6', '#a3e635'][i % 4], [48, 0, 0], 'bercahaya');
  }
  if (bool(v, 'tangga')) {
    add('tangga', 'Tangga Panggung', 'Stage Stairs',
      [lebar / 2 + 0.85, 0, 0.35], [1, Math.max(0.3, tinggi), 1.6], '#a4713b',
      [0, 90, 0], 'kayu', undefined, { anak: 4 });
  }
  const perBaris = 6;
  for (let i = 0; i < kursi; i++) {
    const row = Math.floor(i / perBaris); const col = i % perBaris;
    const x = (col - (perBaris - 1) / 2) * 0.95 + (col >= 3 ? 0.55 : -0.55);
    const z = 2.6 + row * 1.05;
    add('kubus', 'Kursi Tamu', 'Guest Chair', [x, 0.46, z], [0.5, 0.08, 0.5], '#f8fafc', [0, 0, 0], 'plastik');
    add('kubus', 'Sandaran Kursi Tamu', 'Guest Chair Back', [x, 0.82, z + 0.26], [0.5, 0.68, 0.07], '#e2e8f0', [0, 0, 0], 'plastik');
    add('kubus', 'Kaki Kursi Tamu', 'Guest Chair Legs', [x, 0.22, z], [0.16, 0.44, 0.16], '#94a3b8', [0, 0, 0], 'logam');
  }
  for (const sx of [-1, 1]) {
    add('silinder', 'Pot Bunga', 'Flower Pot', [sx * (lebar / 2 - 0.4), tinggi + 0.3, 0.72],
      [0.5, 0.44, 0.5], '#ffffff', [0, 0, 0], 'plastik');
    add('bola', 'Bunga', 'Flowers', [sx * (lebar / 2 - 0.4), tinggi + 0.78, 0.72], [0.62, 0.5, 0.62], '#ec4899');
  }
  return objects;
}

function buildKarakter(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const s = num(v, 'tinggi') / 1.65;
  const kepalaK = num(v, 'proporsiKepala');
  const pose = str(v, 'pose'); const rambut = str(v, 'rambut');
  const kulit = str(v, 'warnaKulit'); const baju = str(v, 'warnaBaju');
  const celana = str(v, 'warnaCelana'); const warnaRambut = str(v, 'warnaRambut');
  const duduk = pose === 'duduk';
  const pinggulY = (duduk ? 0.78 : 0.92) * s;
  add('bidang', 'Lantai Karakter', 'Character Floor', [0, 0.02, 0], [3.2, 0.04, 3.2], '#334155');
  add('silinder', 'Podium Karakter', 'Character Podium', [0, 0.07, 0], [1.5, 0.14, 1.5], '#1f2937', [0, 0, 0], 'logam');
  if (duduk) {
    add('kubus-bevel', 'Bangku Duduk', 'Sitting Bench', [0, 0.42 * s, -0.18 * s],
      [0.78 * s, 0.84 * s, 0.72 * s], '#a4713b', [0, 0, 0], 'kayu', undefined, { radius: 0.1 });
  }
  // Kaki + sepatu per pose.
  for (const sx of [-1, 1]) {
    const nama = sx < 0 ? 'Kaki Kiri' : 'Kaki Kanan';
    const namaEn = sx < 0 ? 'Left Leg' : 'Right Leg';
    if (duduk) {
      add('kapsul', nama, namaEn, [sx * 0.17 * s, pinggulY - 0.08 * s, 0.3 * s],
        [0.34 * s, 0.72 * s, 0.34 * s], celana, [82, 0, 0], 'plastik');
      add('kapsul', 'Betis', 'Shin', [sx * 0.17 * s, 0.42 * s, 0.58 * s],
        [0.3 * s, 0.72 * s, 0.3 * s], celana, [0, 0, 0], 'plastik');
      add('kubus-bevel', 'Sepatu', 'Shoe', [sx * 0.17 * s, 0.12 * s, 0.72 * s],
        [0.3 * s, 0.16 * s, 0.52 * s], '#111827', [0, 0, 0], 'plastik', undefined, { radius: 0.12 });
    } else {
      const ayun = pose === 'berjalan' ? sx * 24 : 0;
      add('kapsul', nama, namaEn, [sx * 0.17 * s, 0.52 * s, pose === 'berjalan' ? sx * 0.14 * s : 0],
        [0.34 * s, 0.95 * s, 0.34 * s], celana, [ayun, 0, 0], 'plastik');
      add('kubus-bevel', 'Sepatu', 'Shoe',
        [sx * 0.17 * s, 0.12 * s, (pose === 'berjalan' ? sx * 0.3 : 0.1) * s],
        [0.3 * s, 0.16 * s, 0.52 * s], '#111827', [0, 0, 0], 'plastik', undefined, { radius: 0.12 });
    }
  }
  add('kubus-bevel', 'Badan', 'Torso', [0, pinggulY + 0.34 * s, 0],
    [0.72 * s, 0.78 * s, 0.44 * s], baju, [0, 0, 0], 'plastik', undefined, { radius: 0.16 });
  add('kubus', 'Sabuk', 'Belt', [0, pinggulY - 0.02 * s, 0], [0.66 * s, 0.12 * s, 0.46 * s], '#111827', [0, 0, 0], 'karet');
  // Lengan: melambai = kanan ke atas; berjalan = ayun berlawanan kaki.
  for (const sx of [-1, 1]) {
    const nama = sx < 0 ? 'Lengan Kiri' : 'Lengan Kanan';
    const namaEn = sx < 0 ? 'Left Arm' : 'Right Arm';
    if (pose === 'melambai' && sx > 0) {
      add('kapsul', nama, namaEn, [0.52 * s, pinggulY + 0.82 * s, 0],
        [0.28 * s, 0.85 * s, 0.28 * s], baju, [0, 0, -32], 'plastik');
      add('bola', 'Tangan Kanan', 'Right Hand', [0.74 * s, pinggulY + 1.22 * s, 0],
        [0.24 * s, 0.24 * s, 0.24 * s], kulit, [0, 0, 0], 'plastik');
    } else {
      const ayun = pose === 'berjalan' ? -sx * 26 : sx * 7;
      add('kapsul', nama, namaEn, [sx * 0.47 * s, pinggulY + 0.3 * s, 0],
        [0.28 * s, 0.8 * s, 0.28 * s], baju, [ayun, 0, sx * 9], 'plastik');
      add('bola', sx < 0 ? 'Tangan Kiri' : 'Tangan Kanan',
        sx < 0 ? 'Left Hand' : 'Right Hand',
        [sx * 0.55 * s, pinggulY - 0.08 * s, (pose === 'berjalan' ? -sx * 0.18 : 0) * s],
        [0.24 * s, 0.24 * s, 0.24 * s], kulit, [0, 0, 0], 'plastik');
    }
  }
  const kepalaR = 0.24 * s * kepalaK;
  const kepalaY = pinggulY + 0.78 * s + kepalaR * 0.92;
  add('silinder', 'Leher', 'Neck', [0, pinggulY + 0.76 * s, 0], [0.2 * s, 0.18 * s, 0.2 * s], kulit, [0, 0, 0], 'plastik');
  add('bola', 'Kepala', 'Head', [0, kepalaY, 0], [kepalaR * 2, kepalaR * 2.15, kepalaR * 1.95], kulit, [0, 0, 0], 'plastik');
  for (const sx of [-1, 1]) {
    add('bola', 'Mata', 'Eye', [sx * kepalaR * 0.38, kepalaY + kepalaR * 0.12, kepalaR * 0.92],
      [kepalaR * 0.22, kepalaR * 0.3, kepalaR * 0.14], '#111827', [0, 0, 0], 'plastik');
  }
  add('kubus', 'Senyum', 'Smile', [0, kepalaY - kepalaR * 0.42, kepalaR * 0.94],
    [kepalaR * 0.55, kepalaR * 0.1, kepalaR * 0.08], '#9a3412', [0, 0, 0], 'plastik');
  if (bool(v, 'kacamata')) {
    for (const sx of [-1, 1]) {
      add('torus', 'Lensa Kacamata', 'Glasses Lens',
        [sx * kepalaR * 0.42, kepalaY + kepalaR * 0.12, kepalaR * 0.98],
        [kepalaR * 0.82, kepalaR * 0.82, kepalaR * 0.82], '#111827', [0, 0, 0], 'plastik');
    }
    add('kubus', 'Jembatan Kacamata', 'Glasses Bridge', [0, kepalaY + kepalaR * 0.16, kepalaR],
      [kepalaR * 0.4, kepalaR * 0.08, kepalaR * 0.08], '#111827', [0, 0, 0], 'plastik');
  }
  if (rambut === 'pendek') {
    add('bola', 'Rambut', 'Hair', [0, kepalaY + kepalaR * 0.42, -kepalaR * 0.14],
      [kepalaR * 2.08, kepalaR * 1.55, kepalaR * 2.02], warnaRambut, [0, 0, 0], 'plastik');
  } else if (rambut === 'hijab') {
    add('bola', 'Hijab', 'Hijab', [0, kepalaY + kepalaR * 0.18, -kepalaR * 0.3],
      [kepalaR * 2.35, kepalaR * 2.5, kepalaR * 2.3], warnaRambut, [0, 0, 0], 'plastik');
    add('kerucut', 'Juntai Hijab', 'Hijab Drape', [0, pinggulY + 0.6 * s, -0.2 * s],
      [1.02 * s, 0.9 * s, 0.62 * s], warnaRambut, [0, 0, 0], 'plastik');
    // Wajah tetap terlihat: bola kulit sedikit di depan hijab.
    add('bola', 'Wajah', 'Face', [0, kepalaY, kepalaR * 0.34],
      [kepalaR * 1.72, kepalaR * 1.9, kepalaR * 1.5], kulit, [0, 0, 0], 'plastik');
  } else if (rambut === 'topi') {
    add('silinder', 'Topi', 'Cap', [0, kepalaY + kepalaR * 0.82, 0],
      [kepalaR * 2.1, kepalaR * 0.72, kepalaR * 2.1], warnaRambut, [0, 0, 0], 'plastik');
    add('silinder', 'Lidah Topi', 'Cap Brim', [0, kepalaY + kepalaR * 0.52, kepalaR * 1.05],
      [kepalaR * 1.7, kepalaR * 0.1, kepalaR * 1.25], warnaRambut, [0, 0, 0], 'plastik');
  }
  return objects;
}

function buildGantungan(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const teks = str(v, 'teksNama') || 'ARIS';
  const warna = str(v, 'warnaPlakat'); const huruf = str(v, 'warnaHuruf');
  const lubang = num(v, 'lubang'); const tebal = num(v, 'ketebalan');
  add('bidang', 'Alas Foto', 'Photo Base', [0, 0.02, 0], [6.4, 0.04, 4.2], '#1f2937');
  add('silinder', 'Podium Plakat', 'Plaque Podium', [0.2, 0.16, -0.3], [4.6, 0.28, 2.4], '#111827', [0, 0, 0], 'logam');
  const skala = 1.55;
  const plakatY = 1.25;
  add('plakat', 'Plakat Nama', 'Name Plaque', [0.2, plakatY, 0],
    [skala, skala, 1], warna, [0, 0, 0], 'plastik', undefined,
    { lubang, ketebalan: tebal, sudut: 0.22 });
  const { width } = glyphRuns(teks);
  const hurufSkala = Math.min(2.55 / Math.max(1, width), 0.115);
  add('teks-3d', 'Huruf Nama', 'Name Letters',
    [0.2 + 0.42, plakatY, tebal / 2 + 0.14],
    [hurufSkala, hurufSkala, 1], huruf, [0, 0, 0], 'plastik', undefined,
    { teks, kedalaman: 0.28 });
  if (bool(v, 'cincin')) {
    const lubangX = 0.2 + (-1.1 + 0.32) * skala;
    add('torus', 'Cincin Gantungan', 'Key Ring', [lubangX, plakatY + 0.62, 0],
      [1.5, 1.5, 1.5], '#c8ccd4', [0, 24, 0], 'logam');
    add('torus', 'Rantai Kecil', 'Small Chain Link', [lubangX + 0.08, plakatY + 1.28, 0],
      [0.72, 0.72, 0.72], '#9ca3af', [0, 70, 0], 'logam');
  }
  add('kubus-bevel', 'Kunci Cadangan', 'Spare Key Blank', [1.85, 0.52, 0.95],
    [0.34, 1.05, 0.12], '#d4af37', [0, 0, 18], 'logam', undefined, { radius: 0.1 });
  add('bola', 'Aksen Warna', 'Color Accent', [-2.15, 0.55, 0.85], [0.5, 0.5, 0.5], huruf, [0, 0, 0], 'plastik');
  for (const sx of [-1, 1]) {
    add('kubus', 'Penyangga Plakat', 'Plaque Stand', [0.2 + sx * 1.15, 0.48, -0.42],
      [0.14, 0.62, 0.14], '#374151', [18, 0, 0], 'logam');
  }
  add('lathe', 'Vas Kecil', 'Small Vase', [-2.3, 0.3, -0.7], [0.6, 0.85, 0.6],
    warna, [0, 0, 0], 'plastik', undefined, { profil: 'vas', lengkung: 0.7 });
  add('kubus-bevel', 'Kotak Kemasan', 'Packaging Box', [2.35, 0.55, -0.75],
    [0.95, 0.95, 0.95], huruf, [0, 24, 0], 'plastik', undefined, { radius: 0.12 });
  return objects;
}

function buildMasjid(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebar'); const menara = num(v, 'menara');
  const tinggiMenara = num(v, 'tinggiMenara');
  const kubah = str(v, 'warnaKubah'); const dinding = str(v, 'warnaDinding');
  const jendela = num(v, 'jendela');
  const kedalaman = lebar * 0.72;
  add('bidang', 'Tanah Pekarangan', 'Yard Ground', [0, 0.02, 0.8], [lebar + 5, 0.04, 8], '#166534');
  add('kubus', 'Jalan Setapak', 'Path', [0, 0.06, 3.3], [1.1, 0.06, 3], '#d6d3cd');
  add('kubus', 'Pondasi', 'Foundation', [0, 0.18, 0], [lebar + 0.35, 0.36, kedalaman + 0.35], '#a8a29e');
  const tinggiDinding = 2.15;
  add('kubus', 'Dinding Masjid', 'Mosque Walls', [0, 0.36 + tinggiDinding / 2, 0],
    [lebar, tinggiDinding, kedalaman], dinding, [0, 0, 0], 'plastik');
  const atas = 0.36 + tinggiDinding;
  add('kubus', 'Lis Atap', 'Roof Trim', [0, atas + 0.09, 0], [lebar + 0.4, 0.18, kedalaman + 0.4], kubah, [0, 0, 0], 'plastik');
  add('piramida', 'Atap Limas', 'Hip Roof', [0, atas + 0.62, 0],
    [lebar * 0.92, 0.9, kedalaman * 0.92], kubah, [0, 45, 0], 'plastik');
  const kubahR = Math.min(lebar, kedalaman) * 0.34;
  add('silinder', 'Leher Kubah', 'Dome Drum', [0, atas + 1.02, 0],
    [kubahR * 2, 0.34, kubahR * 2], dinding, [0, 0, 0], 'plastik');
  add('bola', 'Kubah', 'Dome', [0, atas + 1.18 + kubahR * 0.55, 0],
    [kubahR * 2.15, kubahR * 1.9, kubahR * 2.15], kubah, [0, 0, 0], 'plastik');
  if (bool(v, 'puncak')) {
    add('kerucut', 'Puncak Kubah', 'Dome Finial', [0, atas + 1.35 + kubahR * 1.62, 0],
      [0.2, 0.55, 0.2], '#d4af37', [0, 0, 0], 'logam');
    add('bola', 'Bola Puncak', 'Finial Ball', [0, atas + 1.72 + kubahR * 1.62, 0],
      [0.17, 0.17, 0.17], '#d4af37', [0, 0, 0], 'logam');
  }
  // Serambi depan.
  add('kubus', 'Atap Serambi', 'Porch Roof', [0, atas - 0.22, kedalaman / 2 + 0.55],
    [lebar * 0.86, 0.12, 1.25], kubah, [-7, 0, 0], 'plastik');
  for (const fx of [-0.38, -0.13, 0.13, 0.38]) {
    add('silinder', 'Tiang Serambi', 'Porch Post', [fx * lebar, (atas - 0.3) / 2 + 0.18, kedalaman / 2 + 1.05],
      [0.13, atas - 0.45, 0.13], dinding, [0, 0, 0], 'plastik');
  }
  add('kapsul', 'Pintu Lengkung', 'Arched Door', [0, 1.18, kedalaman / 2 + 0.04],
    [0.78, 1.72, 0.14], '#6b4423', [0, 0, 0], 'kayu');
  for (let i = 0; i < jendela; i++) {
    const sisi = i % 2 === 0 ? -1 : 1;
    const urutan = Math.floor(i / 2);
    const x = sisi * (lebar * 0.22 + urutan * lebar * 0.17);
    if (Math.abs(x) > lebar / 2 - 0.35) continue;
    add('kapsul', 'Jendela Lengkung', 'Arched Window', [x, 1.55, kedalaman / 2 + 0.04],
      [0.46, 1.05, 0.12], '#7dd3fc', [0, 0, 0], 'kaca');
  }
  const menaraPos = menara === 2
    ? [-lebar / 2 - 0.85, lebar / 2 + 0.85]
    : menara === 1 ? [lebar / 2 + 0.85] : [];
  for (const x of menaraPos) {
    add('kubus', 'Kaki Menara', 'Minaret Base', [x, 0.55, -kedalaman / 2 + 0.4],
      [0.85, 1.1, 0.85], dinding, [0, 0, 0], 'plastik');
    add('silinder', 'Badan Menara', 'Minaret Body', [x, 1.1 + tinggiMenara / 2, -kedalaman / 2 + 0.4],
      [0.58, tinggiMenara, 0.58], dinding, [0, 0, 0], 'plastik');
    add('silinder', 'Balkon Menara', 'Minaret Balcony', [x, 1.1 + tinggiMenara * 0.78, -kedalaman / 2 + 0.4],
      [0.92, 0.16, 0.92], kubah, [0, 0, 0], 'plastik');
    add('bola', 'Kubah Menara', 'Minaret Dome', [x, 1.32 + tinggiMenara, -kedalaman / 2 + 0.4],
      [0.78, 0.85, 0.78], kubah, [0, 0, 0], 'plastik');
    add('kerucut', 'Puncak Menara', 'Minaret Finial', [x, 1.85 + tinggiMenara, -kedalaman / 2 + 0.4],
      [0.16, 0.5, 0.16], '#d4af37', [0, 0, 0], 'logam');
  }
  for (const sx of [-1, 1]) {
    add('silinder', 'Batang Pohon', 'Tree Trunk', [sx * (lebar / 2 + 0.7), 0.62, 2.5],
      [0.18, 1.24, 0.18], '#6b4423', [0, 0, sx * 5], 'kayu');
    add('bola', 'Daun Pohon', 'Tree Canopy', [sx * (lebar / 2 + 0.62), 1.78, 2.5],
      [1.3, 1.1, 1.3], '#22c55e');
    add('bola', 'Semak', 'Bush', [sx * (lebar / 2 - 0.3), 0.36, kedalaman / 2 + 1.35],
      [0.75, 0.62, 0.75], '#15803d');
  }
  return objects;
}

function buildMejaBelajar(v: TemplateValues, locale: StudioLocale): ObjectDoc[] {
  const { objects, add } = makeBuilder(locale);
  const lebar = num(v, 'lebarMeja'); const rak = num(v, 'rak');
  const tinggiRak = num(v, 'tinggiRak'); const kayu = str(v, 'warnaKayu');
  const buku = num(v, 'buku');
  add('bidang', 'Lantai Ruang', 'Room Floor', [0, 0.02, 0.5], [lebar + 3.4, 0.04, 4.6], '#57534e');
  add('kubus', 'Dinding Ruang', 'Room Wall', [0, 1.7, -1.55], [lebar + 3.2, 3.4, 0.14], '#e7e0d0');
  add('kubus', 'Papan Tulis Kecil', 'Small Board', [-lebar * 0.28, 2.15, -1.45], [1.25, 0.85, 0.06],
    '#14532d', [0, 0, 0], 'plastik', locale === 'en' ? 'STUDY · READ · WRITE' : 'BELAJAR · BACA · TULIS');
  add('silinder', 'Jam Dinding', 'Wall Clock', [lebar * 0.38, 2.55, -1.44], [0.62, 0.08, 0.62],
    '#ffffff', [90, 0, 0], 'plastik');
  // Meja.
  add('kubus', 'Daun Meja', 'Desk Top', [-0.35, 1.02, 0], [lebar, 0.1, 1.15], kayu, [0, 0, 0], 'kayu');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add('silinder', 'Kaki Meja', 'Desk Leg', [-0.35 + sx * (lebar / 2 - 0.14), 0.5, sz * 0.46],
      [0.09, 1, 0.09], kayu, [0, 0, 0], 'kayu');
  }
  add('kubus', 'Laci Meja', 'Desk Drawer', [-0.35 + lebar / 2 - 0.42, 0.72, 0],
    [0.72, 0.52, 0.95], kayu, [0, 0, 0], 'kayu');
  add('bola', 'Gagang Laci', 'Drawer Knob', [-0.35 + lebar / 2 - 0.42, 0.72, 0.52],
    [0.09, 0.09, 0.09], '#d4af37', [0, 0, 0], 'logam');
  // Laptop + buku tulis + alat tulis.
  add('kubus', 'Laptop', 'Laptop', [-0.55, 1.1, 0.12], [0.82, 0.05, 0.58], '#374151', [0, 0, 0], 'logam');
  add('kubus', 'Layar Laptop', 'Laptop Screen', [-0.55, 1.42, -0.18], [0.82, 0.62, 0.045],
    '#38bdf8', [-12, 0, 0], 'bercahaya');
  add('kubus', 'Buku Tulis', 'Notebook', [0.28, 1.1, 0.28], [0.55, 0.045, 0.72], '#ffffff', [0, 14, 0], 'plastik');
  add('silinder', 'Tempat Pensil', 'Pencil Holder', [0.72, 1.22, -0.28], [0.24, 0.3, 0.24], '#db2777', [0, 0, 0], 'plastik');
  for (let i = 0; i < 3; i++) {
    add('silinder', 'Pensil', 'Pencil', [0.66 + i * 0.07, 1.48, -0.28], [0.035, 0.42, 0.035],
      ['#f59e0b', '#2563eb', '#10b981'][i], [0, 0, (i - 1) * 9], 'plastik');
  }
  if (bool(v, 'lampuBelajar')) {
    add('silinder', 'Alas Lampu', 'Lamp Base', [-0.35 - lebar / 2 + 0.32, 1.12, -0.34],
      [0.34, 0.07, 0.34], '#111827', [0, 0, 0], 'logam');
    add('tube', 'Leher Lampu', 'Lamp Neck', [-0.35 - lebar / 2 + 0.55, 1.62, -0.34],
      [0.55, 0.75, 0.55], '#111827', [0, 0, 0], 'logam', undefined,
      { bentuk: 'lengkung', radius: 0.05, lilitan: 1 });
    add('kerucut', 'Kap Lampu', 'Lamp Shade', [-0.35 - lebar / 2 + 0.95, 1.98, -0.34],
      [0.48, 0.42, 0.48], '#fbbf24', [0, 0, -38], 'bercahaya');
  }
  if (bool(v, 'kursi')) {
    add('kubus', 'Dudukan Kursi', 'Chair Seat', [-0.45, 0.58, 1.15], [0.78, 0.09, 0.78], '#2563eb', [0, 0, 0], 'plastik');
    add('kubus', 'Sandaran Kursi', 'Chair Back', [-0.45, 1.08, 1.5], [0.78, 0.95, 0.09], '#1d4ed8', [0, 0, 0], 'plastik');
    add('kubus', 'Kaki Kursi', 'Chair Legs', [-0.45, 0.28, 1.15], [0.16, 0.56, 0.16], '#1e3a8a', [0, 0, 0], 'plastik');
  }
  // Rak buku di kanan meja.
  const rakX = lebar / 2 + 0.75;
  const rakLebar = 1.35;
  for (const sx of [-1, 1]) {
    add('kubus', 'Tiang Rak', 'Shelf Post', [rakX + sx * rakLebar / 2, tinggiRak / 2, -0.55],
      [0.09, tinggiRak, 0.62], kayu, [0, 0, 0], 'kayu');
  }
  add('kubus', 'Papan Atas Rak', 'Shelf Top', [rakX, tinggiRak + 0.05, -0.55],
    [rakLebar + 0.14, 0.1, 0.68], kayu, [0, 0, 0], 'kayu');
  const warnaBuku = ['#dc2626', '#2563eb', '#15803d', '#f59e0b', '#7c3aed', '#db2777', '#0891b2'];
  let bukuKe = 0;
  for (let tingkat = 0; tingkat < rak; tingkat++) {
    const y = 0.32 + (tingkat * (tinggiRak - 0.45)) / Math.max(1, rak - 1 || 1);
    const papanY = rak === 1 ? 0.32 : y;
    add('kubus', 'Papan Rak', 'Shelf Board', [rakX, papanY, -0.55],
      [rakLebar + 0.1, 0.08, 0.66], kayu, [0, 0, 0], 'kayu');
    const perTingkat = Math.ceil(buku / rak);
    for (let i = 0; i < perTingkat && bukuKe < buku; i++, bukuKe++) {
      const bx = rakX - rakLebar / 2 + 0.18 + i * 0.17;
      if (bx > rakX + rakLebar / 2 - 0.12) break;
      add('kubus', 'Buku', 'Book', [bx, papanY + 0.3, -0.55],
        [0.13, 0.52, 0.42], warnaBuku[bukuKe % warnaBuku.length], [0, 0, 0], 'plastik');
    }
  }
  add('silinder', 'Pot di Rak', 'Shelf Plant Pot', [rakX + 0.38, tinggiRak + 0.3, -0.55],
    [0.36, 0.4, 0.36], '#9a3412', [0, 0, 0], 'plastik');
  add('bola', 'Tanaman Rak', 'Shelf Plant', [rakX + 0.38, tinggiRak + 0.78, -0.55],
    [0.55, 0.55, 0.55], '#22c55e');
  return objects;
}

const BUILDERS: Record<string, (v: TemplateValues, locale: StudioLocale) => ObjectDoc[]> = {
  'warung-kopi': buildWarung,
  'gerobak-bakso': buildGerobak,
  'produk-podium': buildProdukPodium,
  'rumah-pekarangan': buildRumahPekarangan,
  'booth-pameran': buildBooth,
  'panggung-hajatan': buildPanggung,
  'karakter-lowpoly': buildKarakter,
  'gantungan-kunci': buildGantungan,
  'masjid-musala': buildMasjid,
  'meja-belajar-rak': buildMejaBelajar,
};

/** Bangun SceneDoc dari template registry; klasik lewat makeTemplate lama. */
export function buildTemplateScene(
  id: string, values: Partial<TemplateValues> = {},
  locale: StudioLocale = 'id', presetId?: string,
): SceneDoc {
  const def = templateById(id);
  if (!def) throw new Error(locale === 'en' ? `Unknown template “${id}”.` : `Template “${id}” tidak dikenal.`);
  const clamped = clampTemplateValues(def, values);
  let doc: SceneDoc;
  if (def.parametric) {
    doc = emptyScene();
    doc.objects = BUILDERS[id](clamped, locale);
    const preset = def.presets.find((p) => p.id === presetId);
    doc.background = preset?.background ?? def.background ?? doc.background;
  } else {
    doc = makeTemplate(id as TemplateKind, locale);
    for (const o of doc.objects) o.templateOwned = true;
  }
  doc.template = {
    id,
    ...(def.presets.some((p) => p.id === presetId) ? { preset: presetId } : {}),
    values: clamped,
  };
  return doc;
}

// ---------------------------------------------------------------------------
// Fase 2 Advanced: paket rasa — environment prosedural, style preset,
// material berkategori, mode tampilan cepat. Semua data serializable di
// SceneDoc; mesin (studio-3d-engine.ts) melukis equirect canvas dari data
// ini lalu PMREM lokal — tanpa HDR unduhan, tanpa aset eksternal.
// ---------------------------------------------------------------------------

export type EnvPresetId =
  | 'studio-putih' | 'studio-produk' | 'warung-sore'
  | 'langit-tropis' | 'ruangan-hangat' | 'malam-kota' | 'hdr-pengguna';

export type ToneMappingId = 'standard' | 'aces' | 'pbr-neutral';

export interface EnvironmentDoc {
  preset: EnvPresetId;
  /** Kekuatan IBL (scene.environmentIntensity), 0–3. */
  intensity: number;
  /** Putaran environment+skybox+matahari, derajat 0–360. */
  rotation: number;
  /** Skybox terlihat terpisah dari pencahayaan IBL. */
  skybox: boolean;
  toneMapping: ToneMappingId;
  hdrName?: string;
}

export interface EnvGlow { u: number; v: number; r: number; color: string; alpha: number }
export interface EnvBox { u: number; v: number; w: number; h: number; color: string; alpha: number }

export interface EnvPresetDef {
  id: Exclude<EnvPresetId, 'hdr-pengguna'>;
  icon: string; label: string; labelEn: string; desc: string; descEn: string;
  /** Gradien equirect: [langit atas, horizon, lantai bawah]. */
  sky: [string, string, string];
  glow?: EnvGlow[];
  boxes?: EnvBox[];
  /** Titik lampu kota deterministik (seed) untuk malam-kota. */
  dots?: number;
  sun: { color: string; intensity: number; azimuth: number; elevation: number };
  hemiIntensity: number;
  exposure: number;
  background: string;
}

export const ENV_PRESETS: EnvPresetDef[] = [
  {
    id: 'studio-putih', icon: '⬜', label: 'Studio Putih', labelEn: 'White Studio',
    desc: 'Softbox putih besar untuk foto katalog bersih tanpa bayangan keras.',
    descEn: 'Large white softboxes for clean catalog photos without harsh shadows.',
    sky: ['#ffffff', '#e8ecf1', '#c9ced6'],
    boxes: [
      { u: 0.25, v: 0.3, w: 0.34, h: 0.3, color: '#ffffff', alpha: 1 },
      { u: 0.75, v: 0.34, w: 0.26, h: 0.24, color: '#f4f7fb', alpha: 0.9 },
      { u: 0.5, v: 0.12, w: 0.5, h: 0.12, color: '#ffffff', alpha: 0.95 },
    ],
    sun: { color: '#ffffff', intensity: 1.1, azimuth: 35, elevation: 55 },
    hemiIntensity: 1.1, exposure: 1, background: '#eef1f5',
  },
  {
    id: 'studio-produk', icon: '◉', label: 'Studio Produk', labelEn: 'Product Studio',
    desc: 'Ruang gelap dengan strip light — pantulan tegas di logam dan kaca.',
    descEn: 'Dark room with strip lights — crisp reflections on metal and glass.',
    sky: ['#2a3038', '#161a20', '#0b0e13'],
    boxes: [
      { u: 0.22, v: 0.32, w: 0.07, h: 0.52, color: '#ffffff', alpha: 1 },
      { u: 0.78, v: 0.32, w: 0.07, h: 0.52, color: '#cfe4ff', alpha: 0.95 },
      { u: 0.5, v: 0.1, w: 0.42, h: 0.07, color: '#ffffff', alpha: 0.9 },
    ],
    sun: { color: '#ffffff', intensity: 1.6, azimuth: 40, elevation: 50 },
    hemiIntensity: 0.5, exposure: 1.05, background: '#11151c',
  },
  {
    id: 'warung-sore', icon: '🌇', label: 'Warung Sore', labelEn: 'Stall at Dusk',
    desc: 'Matahari rendah oranye dan lampu gantung hangat, seperti warung jam lima.',
    descEn: 'Low orange sun and warm string lights, like a stall at five in the evening.',
    sky: ['#3b4a7a', '#e8843c', '#4a2c17'],
    glow: [
      { u: 0.72, v: 0.52, r: 0.16, color: '#ffb347', alpha: 1 },
      { u: 0.2, v: 0.44, r: 0.05, color: '#ffd28a', alpha: 0.9 },
      { u: 0.34, v: 0.4, r: 0.04, color: '#ffd28a', alpha: 0.85 },
      { u: 0.88, v: 0.42, r: 0.045, color: '#ffcf87', alpha: 0.85 },
    ],
    sun: { color: '#ffb066', intensity: 2.6, azimuth: 115, elevation: 14 },
    hemiIntensity: 0.55, exposure: 1.1, background: '#3b2314',
  },
  {
    id: 'langit-tropis', icon: '🌴', label: 'Langit Tropis', labelEn: 'Tropical Sky',
    desc: 'Langit biru cerah, matahari tinggi, pantulan hijau dari tanah.',
    descEn: 'Bright blue sky, high sun, green bounce from the ground.',
    sky: ['#2f7fd0', '#bfe6f7', '#3f7a3a'],
    glow: [{ u: 0.68, v: 0.22, r: 0.1, color: '#fff6d8', alpha: 1 }],
    sun: { color: '#fff3d6', intensity: 2.8, azimuth: 60, elevation: 65 },
    hemiIntensity: 0.9, exposure: 1, background: '#7ec3ea',
  },
  {
    id: 'ruangan-hangat', icon: '🛋', label: 'Ruangan Hangat', labelEn: 'Warm Room',
    desc: 'Jendela terang satu sisi dan lampu meja hangat sisi lain, rasa interior rumah.',
    descEn: 'A bright window on one side and a warm table lamp on the other — a home interior feel.',
    sky: ['#8a6f52', '#c9a877', '#5b4230'],
    boxes: [{ u: 0.18, v: 0.38, w: 0.2, h: 0.42, color: '#fff2d9', alpha: 1 }],
    glow: [{ u: 0.82, v: 0.46, r: 0.09, color: '#ffb45e', alpha: 1 }],
    sun: { color: '#ffe3b3', intensity: 1.4, azimuth: -50, elevation: 38 },
    hemiIntensity: 0.7, exposure: 1.05, background: '#4a3826',
  },
  {
    id: 'malam-kota', icon: '🌃', label: 'Malam Kota', labelEn: 'City Night',
    desc: 'Langit malam biru tua, lampu kota dan neon memantul di permukaan licin.',
    descEn: 'Deep blue night sky; city lights and neon reflect on glossy surfaces.',
    sky: ['#0a1230', '#1b2a52', '#0d0f16'],
    glow: [
      { u: 0.3, v: 0.5, r: 0.07, color: '#ff5e8a', alpha: 0.95 },
      { u: 0.62, v: 0.48, r: 0.06, color: '#38e1ff', alpha: 0.95 },
      { u: 0.85, v: 0.2, r: 0.035, color: '#f4f7ff', alpha: 1 },
    ],
    dots: 260,
    sun: { color: '#9db8ff', intensity: 0.5, azimuth: 150, elevation: 40 },
    hemiIntensity: 0.35, exposure: 1.15, background: '#0a1024',
  },
];

export const envPresetById = (id: string): EnvPresetDef | undefined =>
  ENV_PRESETS.find((e) => e.id === id);

export const TONE_MAPPINGS: { id: ToneMappingId; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { id: 'standard', label: 'Standard', labelEn: 'Standard',
    desc: 'Tanpa kurva filmik; warna apa adanya, mudah klip di area terang.',
    descEn: 'No filmic curve; colors as-is, highlights clip easily.' },
  { id: 'aces', label: 'ACES Filmic', labelEn: 'ACES Filmic',
    desc: 'Kurva film: highlight lembut, rasa sinematik.',
    descEn: 'Film curve: soft highlights, cinematic feel.' },
  { id: 'pbr-neutral', label: 'PBR Neutral', labelEn: 'PBR Neutral',
    desc: 'Netral Khronos: warna produk paling setia untuk katalog.',
    descEn: 'Khronos neutral: the most faithful product colors for catalogs.' },
];

/** Default = tampilan sebelum Fase 2 (RoomEnvironment terang + ACES). */
export function defaultEnvironment(): EnvironmentDoc {
  return {
    preset: 'studio-produk', intensity: 1, rotation: 0,
    skybox: false, toneMapping: 'aces',
  };
}

export function normalizeEnvironment(raw: unknown): EnvironmentDoc {
  const d = (raw ?? {}) as Partial<EnvironmentDoc>;
  const def = defaultEnvironment();
  const preset = d.preset === 'hdr-pengguna' || envPresetById(String(d.preset))
    ? d.preset as EnvPresetId : def.preset;
  const intensity = typeof d.intensity === 'number' && Number.isFinite(d.intensity)
    ? Math.min(3, Math.max(0, d.intensity)) : def.intensity;
  const rotation = typeof d.rotation === 'number' && Number.isFinite(d.rotation)
    ? ((d.rotation % 360) + 360) % 360 : def.rotation;
  return {
    preset, intensity, rotation,
    skybox: d.skybox === true,
    toneMapping: TONE_MAPPINGS.some((t) => t.id === d.toneMapping)
      ? d.toneMapping as ToneMappingId : def.toneMapping,
    ...(typeof d.hdrName === 'string' && d.hdrName ? { hdrName: d.hdrName.slice(0, 120) } : {}),
  };
}

export type ViewMode = 'pbr' | 'clay' | 'matcap';
export interface ViewDoc { mode: ViewMode; solo: boolean; xray: boolean }

export function normalizeView(raw: unknown): ViewDoc {
  const d = (raw ?? {}) as Partial<ViewDoc>;
  return {
    mode: d.mode === 'clay' || d.mode === 'matcap' ? d.mode : 'pbr',
    solo: d.solo === true,
    xray: d.xray === true,
  };
}

// --- Material berkategori ---------------------------------------------------

export type ProceduralTexture =
  | 'serat-kayu' | 'anyaman' | 'bambu' | 'batik' | 'beton' | 'kulit' | 'kain' | 'marmer';

export interface MaterialPresetDef {
  id: string; label: string; labelEn: string;
  material: Required<Pick<MaterialDoc, 'color' | 'roughness' | 'metalness' | 'opacity' | 'emissiveIntensity'>>;
  texture?: ProceduralTexture;
}

export interface MaterialCategoryDef {
  id: string; label: string; labelEn: string; presets: MaterialPresetDef[];
}

const mp = (
  id: string, label: string, labelEn: string, color: string,
  roughness: number, metalness: number,
  extra: Partial<MaterialPresetDef['material']> = {}, texture?: ProceduralTexture,
): MaterialPresetDef => ({
  id, label, labelEn, texture,
  material: { color, roughness, metalness, opacity: 1, emissiveIntensity: 0, ...extra },
});

export const MATERIAL_CATALOG: MaterialCategoryDef[] = [
  {
    id: 'kayu-serat', label: 'Kayu & Serat', labelEn: 'Wood & Fiber',
    presets: [
      mp('kayu-jati', 'Kayu Jati', 'Teak Wood', '#9a6a35', 0.62, 0, {}, 'serat-kayu'),
      mp('kayu-mahoni', 'Kayu Mahoni', 'Mahogany Wood', '#6e3524', 0.58, 0, {}, 'serat-kayu'),
      mp('rotan', 'Rotan Anyam', 'Woven Rattan', '#c9a15c', 0.85, 0, {}, 'anyaman'),
      mp('bambu', 'Bambu', 'Bamboo', '#d8c27a', 0.7, 0, {}, 'bambu'),
    ],
  },
  {
    id: 'plastik-produk', label: 'Plastik & Produk', labelEn: 'Plastic & Product',
    presets: [
      mp('plastik-produk', 'Plastik Produk Glossy', 'Glossy Product Plastic', '#2563eb', 0.22, 0),
      mp('plastik-dof', 'Plastik Dof', 'Matte Plastic', '#64748b', 0.72, 0),
      mp('karet', 'Karet', 'Rubber', '#2b2b30', 0.95, 0),
    ],
  },
  {
    id: 'logam', label: 'Logam', labelEn: 'Metal',
    presets: [
      mp('logam-poles', 'Logam Poles', 'Polished Metal', '#d7dbe2', 0.12, 1),
      mp('aluminium', 'Aluminium Sikat', 'Brushed Aluminium', '#b9bec7', 0.42, 0.95),
      mp('tembaga', 'Tembaga', 'Copper', '#b87333', 0.3, 1),
      mp('emas', 'Emas', 'Gold', '#d4af37', 0.22, 1),
    ],
  },
  {
    id: 'kaca-keramik', label: 'Kaca & Keramik', labelEn: 'Glass & Ceramic',
    presets: [
      mp('kaca-bening', 'Kaca Bening', 'Clear Glass', '#cfeaff', 0.06, 0, { opacity: 0.28 }),
      mp('kaca-buram', 'Kaca Buram', 'Frosted Glass', '#e6f2f7', 0.45, 0, { opacity: 0.55 }),
      mp('keramik-putih', 'Keramik Putih', 'White Ceramic', '#f7f5ef', 0.18, 0),
      mp('keramik-warna', 'Keramik Warna', 'Colored Ceramic', '#0f766e', 0.24, 0),
    ],
  },
  {
    id: 'kain-kulit', label: 'Kain & Kulit', labelEn: 'Fabric & Leather',
    presets: [
      mp('kain-batik', 'Kain Batik', 'Batik Fabric', '#ffffff', 0.88, 0, {}, 'batik'),
      mp('kain-linen', 'Kain Linen', 'Linen Fabric', '#e3d5bd', 0.94, 0, {}, 'kain'),
      mp('kulit', 'Kulit', 'Leather', '#7c4a2d', 0.66, 0, {}, 'kulit'),
    ],
  },
  {
    id: 'batu-beton', label: 'Batu & Beton', labelEn: 'Stone & Concrete',
    presets: [
      mp('beton', 'Beton', 'Concrete', '#9aa0a6', 0.92, 0, {}, 'beton'),
      mp('marmer', 'Marmer', 'Marble', '#f2f2f0', 0.16, 0, {}, 'marmer'),
    ],
  },
  {
    id: 'khusus', label: 'Khusus', labelEn: 'Special',
    presets: [
      mp('bercahaya', 'Bercahaya', 'Glowing', '#fbbf24', 0.4, 0, { emissiveIntensity: 1.6 }),
    ],
  },
];

export const materialPresetById = (id: string): MaterialPresetDef | undefined =>
  MATERIAL_CATALOG.flatMap((c) => c.presets).find((p) => p.id === id);

/** Terapkan preset katalog ke objek (warna preset ikut; tekstur pengguna dilepas). */
export function applyMaterialPreset(obj: ObjectDoc, presetId: string): boolean {
  const preset = materialPresetById(presetId);
  if (!preset) return false;
  obj.material = {
    ...obj.material, ...preset.material,
    emissive: preset.material.color,
    presetId, custom: true, texture: null, textureName: '',
  };
  return true;
}

// --- Style preset ------------------------------------------------------------

export type StyleId = 'katalog-putih' | 'produk-premium' | 'sore-hangat' | 'blueprint' | 'clay';

export interface StyleDef {
  id: StyleId; icon: string; label: string; labelEn: string; desc: string; descEn: string;
  environment: EnvironmentDoc;
  background: string; exposure: number;
  sunIntensity: number; hemiIntensity: number;
  grid: boolean; shadows: boolean;
  viewMode: ViewMode;
  /** Blueprint: bahan diratakan biru oleh mesin (bukan mengubah dokumen bahan). */
  blueprint?: boolean;
}

export const STYLE_PRESETS: StyleDef[] = [
  {
    id: 'katalog-putih', icon: '⬜', label: 'Katalog Putih', labelEn: 'White Catalog',
    desc: 'Latar putih, studio terang, warna setia — siap marketplace.',
    descEn: 'White background, bright studio, faithful colors — marketplace-ready.',
    environment: { preset: 'studio-putih', intensity: 1, rotation: 0, skybox: false, toneMapping: 'pbr-neutral' },
    background: '#f4f6f8', exposure: 1, sunIntensity: 1.1, hemiIntensity: 1.1,
    grid: false, shadows: true, viewMode: 'pbr',
  },
  {
    id: 'produk-premium', icon: '◆', label: 'Produk Premium', labelEn: 'Premium Product',
    desc: 'Gelap dramatis, strip light tegas, rasa iklan produk mahal.',
    descEn: 'Dramatic dark, crisp strip lights, high-end product ad feel.',
    environment: { preset: 'studio-produk', intensity: 1.25, rotation: 20, skybox: false, toneMapping: 'aces' },
    background: '#0d1017', exposure: 1.08, sunIntensity: 1.7, hemiIntensity: 0.45,
    grid: false, shadows: true, viewMode: 'pbr',
  },
  {
    id: 'sore-hangat', icon: '🌇', label: 'Sore Hangat', labelEn: 'Warm Evening',
    desc: 'Cahaya sore warung: oranye rendah, bayangan panjang, nostalgia.',
    descEn: 'Stall-evening light: low orange sun, long shadows, nostalgia.',
    environment: { preset: 'warung-sore', intensity: 1, rotation: 0, skybox: true, toneMapping: 'aces' },
    background: '#3b2314', exposure: 1.1, sunIntensity: 2.6, hemiIntensity: 0.55,
    grid: false, shadows: true, viewMode: 'pbr',
  },
  {
    id: 'blueprint', icon: '▦', label: 'Blueprint', labelEn: 'Blueprint',
    desc: 'Bahan diratakan biru di atas grid — membaca bentuk, bukan warna.',
    descEn: 'Materials flattened blue over a grid — read the form, not the colors.',
    environment: { preset: 'studio-putih', intensity: 0.7, rotation: 0, skybox: false, toneMapping: 'standard' },
    background: '#123a7d', exposure: 1, sunIntensity: 1.2, hemiIntensity: 0.9,
    grid: true, shadows: false, viewMode: 'pbr', blueprint: true,
  },
  {
    id: 'clay', icon: '◐', label: 'Clay', labelEn: 'Clay',
    desc: 'Tanah liat abu satu warna untuk menilai siluet dan proporsi.',
    descEn: 'Single-color gray clay to judge silhouette and proportions.',
    environment: { preset: 'studio-putih', intensity: 0.9, rotation: 0, skybox: false, toneMapping: 'pbr-neutral' },
    background: '#d8dce2', exposure: 1, sunIntensity: 1.1, hemiIntensity: 1,
    grid: false, shadows: true, viewMode: 'clay',
  },
];

export const styleById = (id: string): StyleDef | undefined =>
  STYLE_PRESETS.find((s) => s.id === id);

/** Satu klik style: mengikat environment+post+latar+mode bahan; objek utuh. */
export function applyStylePreset(doc: SceneDoc, styleId: StyleId): void {
  const style = styleById(styleId);
  if (!style) return;
  doc.style = style.id;
  doc.environment = { ...style.environment };
  doc.background = style.background;
  doc.transparentBg = false;
  doc.exposure = style.exposure;
  doc.sunIntensity = style.sunIntensity;
  doc.hemiIntensity = style.hemiIntensity;
  doc.grid = style.grid;
  doc.shadows = style.shadows;
  doc.view = { ...(doc.view ?? normalizeView(undefined)), mode: style.viewMode };
}

// ---------------------------------------------------------------------------
// Fase 3 Advanced: onboarding berpass + pin parameter + misi lab pertama.
// Pola: Humanoit (pass + pin), Tinkercad (tugas kecil di editor), lab kita
// (hint 3 tingkat, penilaian lokal). Semua state serializable; penyimpanan
// lokal (localStorage/proyek) dilakukan UI, logika murni di sini teruji Node.
// ---------------------------------------------------------------------------

export type OnboardingPassId = 'tujuan' | 'parameter' | 'bahan-cahaya' | 'gerak' | 'unduh';

export interface OnboardingPassDef {
  id: OnboardingPassId; icon: string;
  title: string; titleEn: string; body: string; bodyEn: string;
  hint: string; hintEn: string;
  /** Tab inspector yang dibuka pass ini ('stage' = tetap di panggung). */
  tab: string;
}

export const ONBOARDING_PASSES: OnboardingPassDef[] = [
  {
    id: 'tujuan', icon: '🎯', tab: 'template',
    title: 'Pilih tujuanmu', titleEn: 'Pick your goal',
    body: 'Tujuan menentukan template yang disarankan. Warung Kopi sudah terbingkai di panggung — kamu tidak mulai dari editor kosong.',
    bodyEn: 'Your goal decides the recommended templates. A Coffee Stall is already framed on stage — you never start from an empty editor.',
    hint: 'Ketuk tujuan lain di tab Template untuk melihat template yang disarankan berubah.',
    hintEn: 'Tap another goal in the Template tab to see the recommended templates change.',
  },
  {
    id: 'parameter', icon: '🎚', tab: 'template',
    title: 'Ubah parameter', titleEn: 'Change a parameter',
    body: 'Template ini hidup: geser slider lebar, jumlah meja, atau warna tenda dan bentuknya dibangkitkan ulang seketika. Sematkan slider favoritmu dengan tombol pin agar tetap di tepi panggung.',
    bodyEn: 'This template is alive: move the width, table-count, or awning-color slider and the shape regenerates instantly. Pin a favorite slider to keep it at the stage edge.',
    hint: 'Coba geser “Lebar warung” — objek tambahanmu sendiri tidak ikut berubah.',
    hintEn: 'Try the “Stall width” slider — objects you added yourself stay put.',
  },
  {
    id: 'bahan-cahaya', icon: '☀', tab: 'cahaya',
    title: 'Bahan & cahaya', titleEn: 'Material & light',
    body: 'Ketuk objek lalu beri bahan berkategori (kayu jati, batik, logam) di tab Bahan. Di tab Cahaya, satu klik paket rasa mengikat environment, latar, dan tone mapping.',
    bodyEn: 'Tap an object and give it a categorized material (teak, batik, metal) in the Material tab. In the Light tab, one look-package click binds environment, background, and tone mapping.',
    hint: 'Coba paket rasa “Sore Hangat”, lalu geser kekuatan environment.',
    hintEn: 'Try the “Warm Evening” look package, then move the environment intensity.',
  },
  {
    id: 'gerak', icon: '↻', tab: 'gerak',
    title: 'Gerak: beri animasi', titleEn: 'Motion: add animation',
    body: 'Di tab Gerak, satu ketuk preset membuat keadaan A→B yang terlihat dan bisa diedit: putar produk, kamera orbit, pintu membuka, ledakan komponen. Putar dan scrub dari bilah di bawah panggung.',
    bodyEn: 'In the Motion tab, one preset tap creates a visible, editable A→B state: product spin, camera orbit, opening door, exploded view. Play and scrub from the bar under the stage.',
    hint: 'Coba preset “Putar produk”, lalu tekan Putar di bilah gerak bawah panggung.',
    hintEn: 'Try the “Spin product” preset, then press Play on the motion bar under the stage.',
  },
  {
    id: 'unduh', icon: '⬇', tab: 'render',
    title: 'Unduh hasilmu', titleEn: 'Download your result',
    body: 'Render PNG/WebP untuk katalog, atau ekspor model GLB yang bisa dibuka di mana saja. Semuanya dihitung di perangkatmu — tanpa unggah, tanpa akun, tanpa watermark.',
    bodyEn: 'Render a PNG/WebP for your catalog, or export a GLB model that opens anywhere. Everything is computed on your device — no upload, no account, no watermark.',
    hint: 'Menu Render di kanan atas selalu terjangkau; tab Lab berisi misi berjenjang untuk berlatih.',
    hintEn: 'The Render menu at the top right is always reachable; the Lab tab holds graded missions to practice.',
  },
];

export interface OnboardingState {
  versi: 1;
  status: 'baru' | 'berjalan' | 'selesai' | 'dilewati';
  /** Indeks pass kini 0..4. */
  pass: number;
  selesaiPass: OnboardingPassId[];
}

export function normalizeOnboarding(raw: unknown): OnboardingState {
  const d = (raw ?? {}) as Partial<OnboardingState>;
  const status = ['baru', 'berjalan', 'selesai', 'dilewati'].includes(String(d.status))
    ? d.status as OnboardingState['status'] : 'baru';
  const pass = typeof d.pass === 'number' && Number.isFinite(d.pass)
    ? Math.min(ONBOARDING_PASSES.length - 1, Math.max(0, Math.floor(d.pass))) : 0;
  const selesaiPass = Array.isArray(d.selesaiPass)
    ? ONBOARDING_PASSES.map((p) => p.id).filter((id) => d.selesaiPass!.includes(id))
    : [];
  return { versi: 1, status, pass, selesaiPass };
}

/** Tampil hanya untuk pengguna baru / yang sedang berjalan / mengulang. */
export const shouldShowOnboarding = (s: OnboardingState): boolean =>
  s.status === 'baru' || s.status === 'berjalan';

export function onboardingAdvance(s: OnboardingState): OnboardingState {
  if (s.status === 'selesai' || s.status === 'dilewati') return s;
  const kini = ONBOARDING_PASSES[s.pass].id;
  const selesaiPass = s.selesaiPass.includes(kini)
    ? s.selesaiPass : [...s.selesaiPass, kini];
  if (s.pass >= ONBOARDING_PASSES.length - 1) {
    return { versi: 1, status: 'selesai', pass: s.pass, selesaiPass };
  }
  return { versi: 1, status: 'berjalan', pass: s.pass + 1, selesaiPass };
}

export const onboardingSkip = (s: OnboardingState): OnboardingState =>
  ({ ...s, status: 'dilewati' });

export const onboardingRestart = (_s?: OnboardingState): OnboardingState =>
  ({ versi: 1, status: 'berjalan', pass: 0, selesaiPass: [] });

export function onboardingProgress(s: OnboardingState): { done: number; total: number; pct: number } {
  const total = ONBOARDING_PASSES.length;
  const done = s.status === 'selesai' ? total : s.selesaiPass.length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

// --- Pin parameter ------------------------------------------------------------
// Id pin: 'param:<id parameter range template aktif>' atau
// 'env:intensity' / 'env:rotation'. Tersimpan di SceneDoc.pins (ikut
// proyek) dan dicerminkan UI ke localStorage agar sesi baru tetap favorit.

export const MAX_PINS = 4;
export const LIGHT_PINS = ['env:intensity', 'env:rotation'] as const;

function pinSah(id: unknown, doc: SceneDoc): id is string {
  if (typeof id !== 'string') return false;
  if ((LIGHT_PINS as readonly string[]).includes(id)) return true;
  if (!id.startsWith('param:') || !doc.template) return false;
  const def = templateById(doc.template.id);
  const param = def?.params.find((p) => p.id === id.slice(6));
  return param?.type === 'range';
}

export function normalizePins(raw: unknown, doc: SceneDoc): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) {
    if (pinSah(id, doc) && !out.includes(id)) out.push(id);
    if (out.length >= MAX_PINS) break;
  }
  return out;
}

export function togglePin(
  pins: string[], id: string, doc: SceneDoc,
): { pins: string[]; added: boolean; full: boolean } {
  const kini = normalizePins(pins, doc);
  if (kini.includes(id)) {
    return { pins: kini.filter((p) => p !== id), added: false, full: false };
  }
  if (!pinSah(id, doc)) return { pins: kini, added: false, full: false };
  if (kini.length >= MAX_PINS) return { pins: kini, added: false, full: true };
  return { pins: [...kini, id], added: true, full: false };
}

export interface PinDef {
  id: string; label: string; min: number; max: number; step: number;
  unit: string; value: number;
}

export function resolvePin(doc: SceneDoc, id: string, locale: StudioLocale = 'id'): PinDef | null {
  if (!pinSah(id, doc)) return null;
  const en = locale === 'en';
  if (id.startsWith('env:')) {
    const env = doc.environment ?? defaultEnvironment();
    return id === 'env:intensity'
      ? { id, label: en ? 'Environment intensity' : 'Kekuatan environment',
          min: 0, max: 3, step: 0.05, unit: '', value: env.intensity }
      : { id, label: en ? 'Environment rotation' : 'Putaran environment',
          min: 0, max: 360, step: 5, unit: '°', value: env.rotation };
  }
  const def = templateById(doc.template!.id)!;
  const param = def.params.find((p) => p.id === id.slice(6))!;
  return {
    id, label: en ? param.labelEn : param.label,
    min: param.min ?? 0, max: param.max ?? 1, step: param.step ?? 1,
    unit: param.unit ?? '', value: Number(doc.template!.values[param.id] ?? param.default),
  };
}

// --- Misi lab pertama ---------------------------------------------------------
// Target terukur dinilai lokal dari SceneDoc + konteks sesi (render/ekspor
// yang dilakukan selama misi aktif). Hint 3 tingkat pola lab pentest:
// arah → panel/kontrol → langkah persis.

export type MissionGoalCheck =
  | { kind: 'param'; param: string; op: 'eq' | 'gte' | 'lte'; value: number }
  | { kind: 'param-bool'; param: string; value: boolean }
  | { kind: 'param-select'; param: string; value: string }
  | { kind: 'param-text-changed'; param: string; bawaan: string }
  | { kind: 'style'; style: StyleId }
  | { kind: 'boolean-result' }
  | { kind: 'visible-count'; value: number }
  | { kind: 'exported' }
  | { kind: 'exported-stl' }
  | { kind: 'rendered-or-exported' };

export interface MissionGoalDef {
  id: string; label: string; labelEn: string; check: MissionGoalCheck;
}

export interface MissionDef {
  id: string; icon: string; level: number;
  title: string; titleEn: string; brief: string; briefEn: string;
  templateId: string;
  goals: MissionGoalDef[];
  hints: { id: string; en: string }[];
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'warung-4-meter', icon: '☕', level: 1, templateId: 'warung-kopi',
    title: 'Warung Selebar 4 Meter', titleEn: 'A 4-Metre Stall',
    brief: 'Atur warung kopi menjadi selebar tepat 4 m dengan 3 meja dan minimal 6 kursi.',
    briefEn: 'Set the coffee stall to exactly 4 m wide with 3 tables and at least 6 chairs.',
    goals: [
      { id: 'lebar', label: 'Lebar warung tepat 4 m', labelEn: 'Stall width exactly 4 m',
        check: { kind: 'param', param: 'lebar', op: 'eq', value: 4 } },
      { id: 'meja', label: 'Jumlah meja tepat 3', labelEn: 'Exactly 3 tables',
        check: { kind: 'param', param: 'meja', op: 'eq', value: 3 } },
      { id: 'kursi', label: 'Kursi minimal 6', labelEn: 'At least 6 chairs',
        check: { kind: 'param', param: 'kursi', op: 'gte', value: 6 } },
    ],
    hints: [
      { id: 'Semua target misi ini adalah slider parameter template Warung Kopi.',
        en: 'Every target in this mission is a Coffee Stall template parameter slider.' },
      { id: 'Buka tab Template, bagian Parameter template. Sematkan slider Lebar warung dengan tombol pin agar tetap di tepi panggung.',
        en: 'Open the Template tab, Template parameters section. Pin the Stall width slider so it stays at the stage edge.' },
      { id: 'Geser Lebar warung ke 4 m, Jumlah meja ke 3, dan Jumlah kursi ke 6 atau lebih. Checklist tercentang sendiri.',
        en: 'Move Stall width to 4 m, Tables to 3, and Chairs to 6 or more. The checklist ticks itself.' },
    ],
  },
  {
    id: 'produk-siap-katalog', icon: '🧴', level: 1, templateId: 'produk-podium',
    title: 'Produk Siap Katalog', titleEn: 'Catalog-Ready Product',
    brief: 'Produk di podium setinggi minimal 1,6 m, labelnya namamu sendiri, paket rasa Katalog Putih, lalu render atau ekspor.',
    briefEn: 'A podium product at least 1.6 m tall, labelled with your own name, White Catalog look, then render or export it.',
    goals: [
      { id: 'tinggi', label: 'Tinggi produk minimal 1,6 m', labelEn: 'Product height at least 1.6 m',
        check: { kind: 'param', param: 'tinggi', op: 'gte', value: 1.6 } },
      { id: 'label', label: 'Teks label diubah dari bawaan', labelEn: 'Label text changed from the default',
        check: { kind: 'param-text-changed', param: 'labelTeks', bawaan: 'KOPI ARABIKA' } },
      { id: 'style', label: 'Paket rasa Katalog Putih aktif', labelEn: 'White Catalog look package active',
        check: { kind: 'style', style: 'katalog-putih' } },
      { id: 'keluaran', label: 'Render PNG/WebP atau ekspor GLB', labelEn: 'Render PNG/WebP or export GLB',
        check: { kind: 'rendered-or-exported' } },
    ],
    hints: [
      { id: 'Misi ini menggabungkan parameter, paket rasa Fase 2, dan keluaran.',
        en: 'This mission combines parameters, the Phase 2 look packages, and an output.' },
      { id: 'Parameter ada di tab Template; paket rasa Katalog Putih ada di tab Cahaya; keluaran di menu Render.',
        en: 'Parameters live in the Template tab; the White Catalog look in the Light tab; outputs in the Render menu.' },
      { id: 'Tinggi produk ≥ 1,6 m, ganti Teks label, ketuk Katalog Putih di tab Cahaya, lalu Render PNG dari menu Render.',
        en: 'Product height ≥ 1.6 m, change the Label text, tap White Catalog in the Light tab, then Render PNG from the Render menu.' },
    ],
  },
  {
    id: 'booth-3-meter', icon: '🎪', level: 2, templateId: 'booth-pameran',
    title: 'Booth Bazar 3 Meter', titleEn: 'A 3-Metre Bazaar Booth',
    brief: 'Booth pameran selebar tepat 3 m, minimal 3 meja display, dan teks backdrop namamu sendiri.',
    briefEn: 'An exhibition booth exactly 3 m wide, at least 3 display tables, and your own backdrop text.',
    goals: [
      { id: 'lebar', label: 'Lebar booth tepat 3 m', labelEn: 'Booth width exactly 3 m',
        check: { kind: 'param', param: 'lebar', op: 'eq', value: 3 } },
      { id: 'meja', label: 'Meja display minimal 3', labelEn: 'At least 3 display tables',
        check: { kind: 'param', param: 'mejaDisplay', op: 'gte', value: 3 } },
      { id: 'teks', label: 'Teks backdrop diubah dari bawaan', labelEn: 'Backdrop text changed from the default',
        check: { kind: 'param-text-changed', param: 'teksBackdrop', bawaan: 'BOOTH UMKM' } },
    ],
    hints: [
      { id: 'Semua target adalah parameter template Booth Pameran/Bazar.',
        en: 'Every target is an Exhibition/Bazaar Booth template parameter.' },
      { id: 'Buka tab Template; lebar dan meja adalah slider, teks backdrop adalah kolom teks.',
        en: 'Open the Template tab; width and tables are sliders, the backdrop text is a text field.' },
      { id: 'Lebar booth 3 m, Meja display 3 atau lebih, lalu ganti Teks backdrop dengan nama usahamu.',
        en: 'Booth width 3 m, Display tables 3 or more, then replace the Backdrop text with your business name.' },
    ],
  },
  {
    id: 'meja-belajar-rapi', icon: '📚', level: 2, templateId: 'meja-belajar-rak',
    title: 'Sudut Belajar Rapi', titleEn: 'A Tidy Study Corner',
    brief: 'Meja belajar dengan minimal 4 tingkat rak, minimal 12 buku, dan lampu belajar menyala.',
    briefEn: 'A study desk with at least 4 shelf tiers, at least 12 books, and the desk lamp on.',
    goals: [
      { id: 'rak', label: 'Tingkat rak minimal 4', labelEn: 'At least 4 shelf tiers',
        check: { kind: 'param', param: 'rak', op: 'gte', value: 4 } },
      { id: 'buku', label: 'Buku minimal 12', labelEn: 'At least 12 books',
        check: { kind: 'param', param: 'buku', op: 'gte', value: 12 } },
      { id: 'lampu', label: 'Lampu belajar menyala', labelEn: 'Desk lamp switched on',
        check: { kind: 'param-bool', param: 'lampuBelajar', value: true } },
    ],
    hints: [
      { id: 'Preset Mahasiswa sudah dekat — periksa rak dan bukunya.',
        en: 'The Student preset is already close — check its tiers and books.' },
      { id: 'Parameter Tingkat rak, Jumlah buku, dan Lampu belajar ada di tab Template.',
        en: 'The Shelf tiers, Books, and Desk lamp parameters live in the Template tab.' },
      { id: 'Tingkat rak ≥ 4, Jumlah buku ≥ 12, dan nyalakan Lampu belajar.',
        en: 'Shelf tiers ≥ 4, Books ≥ 12, and switch the Desk lamp on.' },
    ],
  },
  {
    id: 'karakter-pose-melambai', icon: '🧍', level: 2, templateId: 'karakter-lowpoly',
    title: 'Karakter Melambai', titleEn: 'A Waving Character',
    brief: 'Karakter low-poly setinggi minimal 1,8 m, pose melambai, dan berkacamata.',
    briefEn: 'A low-poly character at least 1.8 m tall, waving pose, wearing glasses.',
    goals: [
      { id: 'tinggi', label: 'Tinggi karakter minimal 1,8 m', labelEn: 'Character height at least 1.8 m',
        check: { kind: 'param', param: 'tinggi', op: 'gte', value: 1.8 } },
      { id: 'pose', label: 'Pose dasar melambai', labelEn: 'Waving basic pose',
        check: { kind: 'param-select', param: 'pose', value: 'melambai' } },
      { id: 'kacamata', label: 'Kacamata menyala', labelEn: 'Glasses switched on',
        check: { kind: 'param-bool', param: 'kacamata', value: true } },
    ],
    hints: [
      { id: 'Pose dasar adalah pilihan, bukan animasi — karakter ini bukan rig.',
        en: 'The basic pose is a choice, not animation — this character is not a rig.' },
      { id: 'Di tab Template: slider Tinggi karakter, pilihan Pose dasar, dan sakelar Kacamata.',
        en: 'In the Template tab: the Character height slider, Basic pose choice, and Glasses switch.' },
      { id: 'Tinggi ≥ 1,8 m, Pose dasar = Melambai, dan nyalakan Kacamata.',
        en: 'Height ≥ 1.8 m, Basic pose = Waving, and switch Glasses on.' },
    ],
  },
  {
    id: 'rumah-pekarangan-asri', icon: '🏡', level: 2, templateId: 'rumah-pekarangan',
    title: 'Rumah Pekarangan Asri', titleEn: 'A Leafy Yard House',
    brief: 'Rumah selebar minimal 4,4 m dengan minimal 3 jendela, minimal 3 pohon, dan pagar pekarangan menyala.',
    briefEn: 'A house at least 4.4 m wide with at least 3 windows, at least 3 trees, and the yard fence on.',
    goals: [
      { id: 'lebar', label: 'Lebar rumah minimal 4,4 m', labelEn: 'House width at least 4.4 m',
        check: { kind: 'param', param: 'lebar', op: 'gte', value: 4.4 } },
      { id: 'jendela', label: 'Jendela minimal 3', labelEn: 'At least 3 windows',
        check: { kind: 'param', param: 'jendela', op: 'gte', value: 3 } },
      { id: 'pohon', label: 'Pohon minimal 3', labelEn: 'At least 3 trees',
        check: { kind: 'param', param: 'pohon', op: 'gte', value: 3 } },
      { id: 'pagar', label: 'Pagar pekarangan menyala', labelEn: 'Yard fence switched on',
        check: { kind: 'param-bool', param: 'pagar', value: true } },
    ],
    hints: [
      { id: 'Empat parameter template Rumah + Pekarangan menentukan misi ini.',
        en: 'Four House + Yard template parameters decide this mission.' },
      { id: 'Preset Minimalis Putih sudah lebar dan berjendela 3, tapi pagarnya mati dan pohonnya kurang.',
        en: 'The White Minimalist preset is already wide with 3 windows, but its fence is off and trees are short.' },
      { id: 'Lebar rumah ≥ 4,4 m, Jumlah jendela ≥ 3, Jumlah pohon ≥ 3, dan nyalakan Pagar pekarangan.',
        en: 'House width ≥ 4.4 m, Windows ≥ 3, Trees ≥ 3, and switch the Yard fence on.' },
    ],
  },
  {
    id: 'masjid-dua-menara', icon: '🕌', level: 3, templateId: 'masjid-musala',
    title: 'Masjid Dua Menara', titleEn: 'A Twin-Minaret Mosque',
    brief: 'Masjid dengan tepat 2 menara setinggi minimal 5 m dan minimal 6 jendela lengkung.',
    briefEn: 'A mosque with exactly 2 minarets at least 5 m tall and at least 6 arched windows.',
    goals: [
      { id: 'menara', label: 'Jumlah menara tepat 2', labelEn: 'Exactly 2 minarets',
        check: { kind: 'param', param: 'menara', op: 'eq', value: 2 } },
      { id: 'tinggi', label: 'Tinggi menara minimal 5 m', labelEn: 'Minaret height at least 5 m',
        check: { kind: 'param', param: 'tinggiMenara', op: 'gte', value: 5 } },
      { id: 'jendela', label: 'Jendela lengkung minimal 6', labelEn: 'At least 6 arched windows',
        check: { kind: 'param', param: 'jendela', op: 'gte', value: 6 } },
    ],
    hints: [
      { id: 'Preset Dua Menara adalah titik awal yang sopan dan dekat.',
        en: 'The Twin Minarets preset is a respectful, close starting point.' },
      { id: 'Slider Jumlah menara, Tinggi menara, dan Jendela lengkung ada di tab Template.',
        en: 'The Minarets, Minaret height, and Arched windows sliders live in the Template tab.' },
      { id: 'Jumlah menara 2, Tinggi menara ≥ 5 m, Jendela lengkung ≥ 6.',
        en: 'Minarets 2, Minaret height ≥ 5 m, Arched windows ≥ 6.' },
    ],
  },
  {
    id: 'panggung-meriah', icon: '🎤', level: 3, templateId: 'panggung-hajatan',
    title: 'Panggung Hajatan Meriah', titleEn: 'A Festive Celebration Stage',
    brief: 'Panggung selebar minimal 7 m dengan minimal 16 kursi tamu dan minimal 4 lampu sorot.',
    briefEn: 'A stage at least 7 m wide with at least 16 guest chairs and at least 4 spotlights.',
    goals: [
      { id: 'lebar', label: 'Lebar panggung minimal 7 m', labelEn: 'Stage width at least 7 m',
        check: { kind: 'param', param: 'lebar', op: 'gte', value: 7 } },
      { id: 'kursi', label: 'Kursi tamu minimal 16', labelEn: 'At least 16 guest chairs',
        check: { kind: 'param', param: 'kursiTamu', op: 'gte', value: 16 } },
      { id: 'lampu', label: 'Lampu sorot minimal 4', labelEn: 'At least 4 spotlights',
        check: { kind: 'param', param: 'lampuSorot', op: 'gte', value: 4 } },
    ],
    hints: [
      { id: 'Preset Pesta Meriah melampaui semua target — atau atur sendiri dari Resepsi.',
        en: 'The Festive Party preset exceeds every target — or tune it yourself from Reception.' },
      { id: 'Tiga slider di tab Template: Lebar panggung, Kursi tamu, Lampu sorot.',
        en: 'Three sliders in the Template tab: Stage width, Guest chairs, Spotlights.' },
      { id: 'Lebar ≥ 7 m, Kursi tamu ≥ 16, Lampu sorot ≥ 4.',
        en: 'Width ≥ 7 m, Guest chairs ≥ 16, Spotlights ≥ 4.' },
    ],
  },
  {
    id: 'gantungan-siap-cetak', icon: '🔑', level: 3, templateId: 'gantungan-kunci',
    title: 'Gantungan Kunci Siap Cetak', titleEn: 'Print-Ready Keychain',
    brief: 'Gantungan kunci dengan namamu sendiri, lubang minimal 0,24, lalu ekspor STL untuk slicer.',
    briefEn: 'A keychain with your own name, a hole of at least 0.24, then export the STL for your slicer.',
    goals: [
      { id: 'nama', label: 'Teks nama diubah dari bawaan', labelEn: 'Name text changed from the default',
        check: { kind: 'param-text-changed', param: 'teksNama', bawaan: 'ARIS' } },
      { id: 'lubang', label: 'Diameter lubang minimal 0,24', labelEn: 'Hole diameter at least 0.24',
        check: { kind: 'param', param: 'lubang', op: 'gte', value: 0.24 } },
      { id: 'stl', label: 'Ekspor STL selama misi aktif', labelEn: 'Export STL while the mission is active',
        check: { kind: 'exported-stl' } },
    ],
    hints: [
      { id: 'Lubang plakat adalah geometri asli — STL membawanya ke slicer apa adanya.',
        en: 'The plaque hole is real geometry — the STL carries it to your slicer as-is.' },
      { id: 'Teks nama dan Diameter lubang di tab Template; ekspor STL di menu Render.',
        en: 'Name text and Hole diameter in the Template tab; STL export in the Render menu.' },
      { id: 'Ganti Teks nama, Diameter lubang ≥ 0,24, sembunyikan properti foto di tab Objek bila hanya plakat yang dicetak, lalu menu Render → Ekspor STL Cetak 3D.',
        en: 'Change the Name text, Hole diameter ≥ 0.24, hide the photo props in the Objects tab if only the plaque should print, then Render menu → Export STL for 3D Printing.' },
    ],
  },
  {
    id: 'lubang-boolean', icon: '◐', level: 3, templateId: 'meja-kursi',
    title: 'Lubang Boolean Pertama', titleEn: 'Your First Boolean Hole',
    brief: 'Potong satu objek dengan objek lain memakai boolean Potong, lalu ekspor hasilnya sebagai GLB.',
    briefEn: 'Cut one object with another using the Subtract boolean, then export the result as GLB.',
    goals: [
      { id: 'boolean', label: 'Ada hasil boolean yang tampil', labelEn: 'A visible boolean result exists',
        check: { kind: 'boolean-result' } },
      { id: 'tampil', label: 'Minimal 2 objek tampil di scene', labelEn: 'At least 2 visible objects in the scene',
        check: { kind: 'visible-count', value: 2 } },
      { id: 'ekspor', label: 'Ekspor GLB selama misi aktif', labelEn: 'Export GLB while the mission is active',
        check: { kind: 'exported' } },
    ],
    hints: [
      { id: 'Boolean bekerja pada dua objek: yang terpilih adalah A, pasangannya B.',
        en: 'A boolean works on two objects: the selected one is A, its partner is B.' },
      { id: 'Tambah kubus di tab Tambah, tumpang-tindihkan dengan objek lain, pilih objek pertama, lalu buka bagian Boolean di tab Edit.',
        en: 'Add a cube in the Add tab, overlap it with another object, select the first object, then open the Boolean section in the Edit tab.' },
      { id: 'Pilih A, tentukan Objek B, ketuk Potong. Hasil baru tampil dan sumber disembunyikan; lalu menu Render → Ekspor Model GLB.',
        en: 'Select A, choose Object B, tap Subtract. The new result shows and sources hide; then Render menu → Export GLB Model.' },
    ],
  },
];

export const missionById = (id: string): MissionDef | undefined =>
  MISSIONS.find((m) => m.id === id);

export interface MissionContext { rendered?: boolean; exportedGlb?: boolean; exportedStl?: boolean }

export interface MissionGoalResult { id: string; done: boolean; current: string }
export interface MissionResult {
  goals: MissionGoalResult[]; doneCount: number; total: number; complete: boolean;
}

function goalCurrent(doc: SceneDoc, check: MissionGoalCheck): string {
  if (check.kind === 'param' || check.kind === 'param-bool'
    || check.kind === 'param-select' || check.kind === 'param-text-changed') {
    const v = doc.template?.values[check.param];
    return v === undefined ? '—' : String(v);
  }
  if (check.kind === 'style') return doc.style ?? '—';
  if (check.kind === 'boolean-result') {
    return String(doc.objects.filter((o) => o.kind === 'boolean' && o.visible).length);
  }
  if (check.kind === 'visible-count') {
    return String(doc.objects.filter((o) => o.visible && o.kind !== 'group').length);
  }
  return '';
}

function goalDone(mission: MissionDef, doc: SceneDoc, check: MissionGoalCheck, ctx: MissionContext): boolean {
  switch (check.kind) {
    case 'param': {
      if (doc.template?.id !== mission.templateId) return false;
      const v = Number(doc.template.values[check.param]);
      if (!Number.isFinite(v)) return false;
      return check.op === 'eq' ? Math.abs(v - check.value) < 1e-9
        : check.op === 'gte' ? v >= check.value - 1e-9 : v <= check.value + 1e-9;
    }
    case 'param-bool':
      return doc.template?.id === mission.templateId
        && doc.template.values[check.param] === check.value;
    case 'param-select':
      return doc.template?.id === mission.templateId
        && doc.template.values[check.param] === check.value;
    case 'param-text-changed': {
      if (doc.template?.id !== mission.templateId) return false;
      const v = String(doc.template.values[check.param] ?? '').trim();
      return v.length > 0 && v.toUpperCase() !== check.bawaan.toUpperCase();
    }
    case 'style': return doc.style === check.style;
    case 'boolean-result':
      return doc.objects.some((o) => o.kind === 'boolean' && o.visible);
    case 'visible-count':
      return doc.objects.filter((o) => o.visible && o.kind !== 'group').length >= check.value;
    case 'exported': return ctx.exportedGlb === true;
    case 'exported-stl': return ctx.exportedStl === true;
    case 'rendered-or-exported': return ctx.rendered === true || ctx.exportedGlb === true;
  }
}

/** Nilai misi dari dokumen kini; murni, tanpa efek samping. */
export function evaluateMission(
  mission: MissionDef, doc: SceneDoc, ctx: MissionContext = {},
): MissionResult {
  const goals = mission.goals.map((g) => ({
    id: g.id,
    done: goalDone(mission, doc, g.check, ctx),
    current: goalCurrent(doc, g.check),
  }));
  const doneCount = goals.filter((g) => g.done).length;
  return { goals, doneCount, total: goals.length, complete: doneCount === goals.length };
}

/** Skor 0–100: proporsi target selesai, tiap tingkat hint −5. */
export function missionScore(doneCount: number, total: number, hintLevel: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.round((doneCount / total) * 100) - Math.min(3, Math.max(0, hintLevel)) * 5);
}

export interface MissionProgress {
  versi: 1;
  selesai: Record<string, { skor: number; hint: number; tanggal?: string }>;
  aktif?: string;
  hintLevel: number;
}

export function normalizeMissionProgress(raw: unknown): MissionProgress {
  const d = (raw ?? {}) as Partial<MissionProgress>;
  const selesai: MissionProgress['selesai'] = {};
  if (d.selesai && typeof d.selesai === 'object') {
    for (const m of MISSIONS) {
      const rec = (d.selesai as Record<string, unknown>)[m.id] as
        { skor?: unknown; hint?: unknown; tanggal?: unknown } | undefined;
      if (!rec || typeof rec.skor !== 'number' || !Number.isFinite(rec.skor)) continue;
      selesai[m.id] = {
        skor: Math.min(100, Math.max(0, Math.round(rec.skor))),
        hint: typeof rec.hint === 'number' && Number.isFinite(rec.hint)
          ? Math.min(3, Math.max(0, Math.floor(rec.hint))) : 0,
        ...(typeof rec.tanggal === 'string' ? { tanggal: rec.tanggal.slice(0, 10) } : {}),
      };
    }
  }
  return {
    versi: 1, selesai,
    ...(typeof d.aktif === 'string' && missionById(d.aktif) ? { aktif: d.aktif } : {}),
    hintLevel: typeof d.hintLevel === 'number' && Number.isFinite(d.hintLevel)
      ? Math.min(3, Math.max(0, Math.floor(d.hintLevel))) : 0,
  };
}

/** Catat penyelesaian; skor terbaik dipertahankan. */
export function recordMissionComplete(
  progress: MissionProgress, missionId: string,
  skor: number, hint: number, tanggal?: string,
): MissionProgress {
  if (!missionById(missionId)) return progress;
  const lama = progress.selesai[missionId];
  if (lama && lama.skor >= skor) return progress;
  return {
    ...progress,
    selesai: {
      ...progress.selesai,
      [missionId]: { skor: Math.min(100, Math.max(0, Math.round(skor))), hint, tanggal },
    },
  };
}

/**
 * Dimensi kasar scene dari primitif tampil (skala = ukuran satuan):
 * lebar/tinggi/kedalaman kotak pembatas + volume kotak. Objek impor/boolean
 * tanpa ukuran primitif tidak dihitung — label jujur untuk misi/analyzer.
 */
export function sceneBounds(doc: SceneDoc): { width: number; height: number; depth: number; volume: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity, volume = 0;
  for (const o of doc.objects) {
    if (!o.visible || o.kind !== 'primitive') continue;
    const [sx, sy, sz] = o.scale.map((v) => Math.abs(v));
    minX = Math.min(minX, o.position[0] - sx / 2); maxX = Math.max(maxX, o.position[0] + sx / 2);
    minY = Math.min(minY, o.position[1] - sy / 2); maxY = Math.max(maxY, o.position[1] + sy / 2);
    minZ = Math.min(minZ, o.position[2] - sz / 2); maxZ = Math.max(maxZ, o.position[2] + sz / 2);
    volume += sx * sy * sz;
  }
  if (!Number.isFinite(minX)) return { width: 0, height: 0, depth: 0, volume: 0 };
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { width: r(maxX - minX), height: r(maxY - minY), depth: r(maxZ - minZ), volume: r(volume) };
}

// ---------------------------------------------------------------------------
// Fase 4 Advanced chunk A: primitif parametrik.
// Teks 3D: font lokal situs (woff2) tidak punya parser outline berlisensi
// bersih di bundle, jadi huruf dibangkitkan dari glif balok 5x7 KODE
// SENDIRI (tanpa aset font pihak ketiga) lalu diekstrusi mesin — jujur
// berlabel huruf balok prosedural, bukan font tipografi. Lathe/tube/
// bevel/tangga/atap/plakat berlubang adalah generator geometri kecil;
// parameter tersimpan di ObjectDoc.params dan dijepit registry ini.
// ---------------------------------------------------------------------------

export interface ParametricPrimitiveDef {
  kind: PrimitiveKind; icon: string;
  label: string; labelEn: string; desc: string; descEn: string;
  params: TemplateParamDef[];
}

const selectP = (
  id: string, label: string, labelEn: string, def: string,
  options: { value: string; label: string; labelEn: string }[],
): TemplateParamDef => ({ id, type: 'select', label, labelEn, default: def, options });

export const PARAMETRIC_PRIMITIVES: ParametricPrimitiveDef[] = [
  {
    kind: 'teks-3d', icon: 'Aa', label: 'Teks 3D', labelEn: '3D Text',
    desc: 'Huruf balok prosedural kode sendiri yang diekstrusi — untuk nama, plakat, dan signage. Bukan font tipografi.',
    descEn: 'Our own procedural block letters, extruded — for names, plaques, and signage. Not a typographic font.',
    params: [
      textP('teks', 'Teks (huruf balok A–Z, 0–9)', 'Text (block letters A–Z, 0–9)', 'ARIS'),
      range('kedalaman', 'Kedalaman ekstrusi', 'Extrusion depth', 0.1, 1, 0.05, 0.35),
    ],
  },
  {
    kind: 'lathe', icon: '🏺', label: 'Lathe (Vas/Botol)', labelEn: 'Lathe (Vase/Bottle)',
    desc: 'Profil diputar mengelilingi sumbu: vas, botol, atau mangkuk.',
    descEn: 'A profile spun around its axis: vase, bottle, or bowl.',
    params: [
      selectP('profil', 'Profil', 'Profile', 'vas', [
        { value: 'vas', label: 'Vas', labelEn: 'Vase' },
        { value: 'botol', label: 'Botol', labelEn: 'Bottle' },
        { value: 'mangkuk', label: 'Mangkuk', labelEn: 'Bowl' },
      ]),
      range('lengkung', 'Kelengkungan badan', 'Body curvature', 0, 1, 0.05, 0.5),
    ],
  },
  {
    kind: 'tube', icon: '〰', label: 'Tube Kurva Sapu', labelEn: 'Swept Curve Tube',
    desc: 'Tabung menyapu kurva lengkung, S, atau spiral — pipa, pegangan, ornamen.',
    descEn: 'A tube swept along an arc, S, or spiral curve — pipes, handles, ornaments.',
    params: [
      selectP('bentuk', 'Bentuk kurva', 'Curve shape', 'lengkung', [
        { value: 'lengkung', label: 'Lengkung', labelEn: 'Arc' },
        { value: 's', label: 'Kurva S', labelEn: 'S curve' },
        { value: 'spiral', label: 'Spiral', labelEn: 'Spiral' },
      ]),
      range('radius', 'Radius tabung', 'Tube radius', 0.03, 0.3, 0.01, 0.09),
      range('lilitan', 'Lilitan spiral', 'Spiral turns', 1, 6, 1, 3),
    ],
  },
  {
    kind: 'kubus-bevel', icon: '▢', label: 'Kubus Bevel', labelEn: 'Beveled Cube',
    desc: 'Kubus bersudut membulat — kemasan, tombol, dan benda produk yang ramah.',
    descEn: 'A cube with rounded corners — packaging, buttons, friendly product shapes.',
    params: [range('radius', 'Radius sudut', 'Corner radius', 0.02, 0.45, 0.01, 0.12)],
  },
  {
    kind: 'tangga', icon: '🪜', label: 'Tangga', labelEn: 'Stairs',
    desc: 'Anak tangga padat berjumlah pilihan, siap untuk panggung dan rumah.',
    descEn: 'Solid steps in your chosen count, ready for stages and houses.',
    params: [range('anak', 'Jumlah anak tangga', 'Steps', 2, 14, 1, 6)],
  },
  {
    kind: 'atap', icon: '⌂', label: 'Atap Pelana', labelEn: 'Gable Roof',
    desc: 'Prisma atap pelana dengan kemiringan pilihan.',
    descEn: 'A gable-roof prism with your chosen pitch.',
    params: [range('kemiringan', 'Kemiringan bubungan', 'Ridge pitch', 0, 1, 0.05, 0.55)],
  },
  {
    kind: 'plakat', icon: '🏷', label: 'Plakat Berlubang', labelEn: 'Plaque with Hole',
    desc: 'Papan bersudut membulat dengan lubang geometri asli — siap gantungan kunci dan cetak.',
    descEn: 'A rounded-corner board with a real geometric hole — ready for keychains and printing.',
    params: [
      range('lubang', 'Diameter lubang', 'Hole diameter', 0.08, 0.4, 0.02, 0.2),
      range('ketebalan', 'Ketebalan papan', 'Board thickness', 0.06, 0.4, 0.02, 0.16),
      range('sudut', 'Radius sudut', 'Corner radius', 0.05, 0.45, 0.01, 0.22),
    ],
  },
];

export function parametricPrimitiveById(
  kind: string,
): ParametricPrimitiveDef | undefined {
  return PARAMETRIC_PRIMITIVES.find((p) => p.kind === kind);
}

/** Jepit parameter primitif ke registry (teks maks 18 aksara balok). */
export function clampPrimitiveParams(
  kind: PrimitiveKind, values: Partial<TemplateValues> | null | undefined,
): TemplateValues {
  const def = parametricPrimitiveById(kind);
  if (!def) return {};
  const out = clampTemplateValues(
    def as unknown as TemplateDef, values);
  if (kind === 'teks-3d') out.teks = String(out.teks).slice(0, 18);
  return out;
}

// Glif balok 5x7 rancangan sendiri (baris atas ke bawah, '#' = sel padat).
const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['###..', '#..#.', '#...#', '#...#', '#...#', '#..#.', '###..'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
};

export interface GlyphRun { x: number; y: number; w: number }

/**
 * Run horizontal sel padat teks balok (satuan sel, y dari bawah).
 * Huruf kecil dinaikkan; aksara asing menjadi '?'. Mesin mengekstrusi
 * tiap run menjadi persegi panjang — geometri teks asli, bukan tekstur.
 */
export function glyphRuns(text: string): { runs: GlyphRun[]; width: number; height: number } {
  const clean = String(text ?? '').toUpperCase().slice(0, 18);
  const runs: GlyphRun[] = [];
  [...clean].forEach((ch, i) => {
    const glyph = GLYPHS[ch] ?? GLYPHS['?'];
    glyph.forEach((row, r) => {
      const y = 6 - r;
      let start = -1;
      for (let c = 0; c <= 5; c++) {
        const on = c < 5 && row[c] === '#';
        if (on && start < 0) start = c;
        if (!on && start >= 0) {
          runs.push({ x: i * 6 + start, y, w: c - start });
          start = -1;
        }
      }
    });
  });
  return { runs, width: clean.length ? clean.length * 6 - 1 : 0, height: 7 };
}

/** Profil lathe ternormalisasi [radius, y] y 0..1, radius maks ±0,5. */
export function latheProfile(profil: string, lengkung: number): [number, number][] {
  const k = Math.min(1, Math.max(0, lengkung));
  const belly = 0.34 + k * 0.16;
  if (profil === 'botol') {
    return [
      [0.02, 0], [0.3, 0], [0.34, 0.04], [belly * 0.92, 0.3], [belly * 0.92, 0.55],
      [0.2, 0.74], [0.13, 0.82], [0.13, 0.95], [0.16, 0.97], [0.16, 1], [0.02, 1],
    ];
  }
  if (profil === 'mangkuk') {
    return [
      [0.02, 0], [0.2, 0], [0.22, 0.05], [0.3 + k * 0.1, 0.22],
      [0.42 + k * 0.08, 0.45], [0.5, 0.62], [0.47, 0.62], [0.4, 0.44], [0.3, 0.28], [0.02, 0.2],
    ];
  }
  return [
    [0.02, 0], [0.26, 0], [0.3, 0.05], [belly, 0.32], [belly * 0.96, 0.55],
    [0.24, 0.78], [0.2, 0.9], [0.26, 1], [0.2, 1], [0.16, 0.9], [0.02, 0.86],
  ];
}

/** Titik kurva tube (satuan scene, berpusat kira-kira di asal). */
export function tubeCurvePoints(bentuk: string, lilitan: number): [number, number, number][] {
  const pts: [number, number, number][] = [];
  if (bentuk === 'spiral') {
    const turns = Math.min(6, Math.max(1, Math.round(lilitan)));
    const n = turns * 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = t * turns * Math.PI * 2;
      pts.push([Math.cos(a) * 0.42, -0.55 + t * 1.1, Math.sin(a) * 0.42]);
    }
    return pts;
  }
  if (bentuk === 's') {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([-0.85 + t * 1.7, Math.sin(t * Math.PI * 2) * 0.38, 0]);
    }
    return pts;
  }
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = Math.PI * (1 - t);
    pts.push([Math.cos(a) * 0.8, Math.sin(a) * 0.75 - 0.35, 0]);
  }
  return pts;
}

/** Kotak anak tangga padat: lebar 1,2, tinggi total 1, naik ke +Z. */
export function stairSteps(anak: number):
  { x: number; y: number; z: number; w: number; h: number; d: number }[] {
  const n = Math.min(14, Math.max(1, Math.round(anak)));
  const depth = 0.28;
  return Array.from({ length: n }, (_, i) => {
    const h = (i + 1) / n;
    return { x: 0, y: h / 2, z: i * depth - ((n - 1) * depth) / 2, w: 1.2, h, d: depth };
  });
}

/** Profil atap pelana [x, y]: eave ke bubungan ke eave. */
export function roofProfile(kemiringan: number): [number, number][] {
  const k = Math.min(1, Math.max(0, kemiringan));
  return [[-0.85, 0], [0, 0.3 + k * 0.6], [0.85, 0]];
}

// ---------------------------------------------------------------------------
// Fase 5 Advanced: Gerak state A→B bahasa pemula (pola Spline, mekanisme
// sendiri). State = transform awal (A) dan akhir (B) per objek/kamera +
// pemicu + kurva + durasi/delay, serializable di SceneDoc.states[].
// Bukan rigging/skeletal: yang bergerak transform objek utuh. Untuk target
// 'kamera', from/to.position = posisi kamera dan from/to.rotation = titik
// yang dilihat kamera (target orbit), scale diabaikan.
// ---------------------------------------------------------------------------

export type MotionTrigger = 'ketuk' | 'hover' | 'scroll' | 'otomatis' | 'loop';
export type MotionCurve = 'linear' | 'ease' | 'spring';
export const MOTION_CAMERA = 'kamera';
export const MAX_MOTION_STATES = 48;

export interface TransformState {
  position: [number, number, number];
  /** Derajat XYZ (target kamera: titik lihat). */
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface MotionState {
  id: string;
  name: string;
  /** Id objek, atau 'kamera'. */
  target: string;
  from: TransformState;
  to: TransformState;
  trigger: MotionTrigger;
  curve: MotionCurve;
  /** Detik 0,1..30. */
  duration: number;
  /** Detik 0..10 (pemicu otomatis/loop). */
  delay: number;
  /** Busur sumbu Y mengelilingi titik ini (orbit kamera, engsel pintu):
      posisi disampel melengkung, bukan garis lurus menembus model. */
  arc?: { center: [number, number, number]; deg: number };
}

export const MOTION_TRIGGERS: { id: MotionTrigger; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { id: 'otomatis', label: 'Otomatis', labelEn: 'Automatic', desc: 'Jalan sekali saat Putar ditekan', descEn: 'Runs once when Play is pressed' },
  { id: 'loop', label: 'Loop', labelEn: 'Loop', desc: 'Berulang terus saat Putar', descEn: 'Repeats while playing' },
  { id: 'ketuk', label: 'Ketuk objek', labelEn: 'Tap object', desc: 'Ketuk objeknya untuk membuka/menutup', descEn: 'Tap the object to toggle it' },
  { id: 'hover', label: 'Hover', labelEn: 'Hover', desc: 'Arahkan penunjuk ke objek', descEn: 'Point at the object' },
  { id: 'scroll', label: 'Scroll', labelEn: 'Scroll', desc: 'Roda mouse di atas panggung menggerakkan', descEn: 'Mouse wheel over the stage drives it' },
];

export const MOTION_CURVES: { id: MotionCurve; label: string; labelEn: string }[] = [
  { id: 'linear', label: 'Linear (tetap)', labelEn: 'Linear (steady)' },
  { id: 'ease', label: 'Ease (halus)', labelEn: 'Ease (smooth)' },
  { id: 'spring', label: 'Spring (memantul)', labelEn: 'Spring (bouncy)' },
];

/** Nilai kurva pada t 0..1; ujung tepat 0/1, spring overshoot di tengah. */
export function curveValue(curve: MotionCurve, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  if (x === 0 || x === 1) return x;
  if (curve === 'linear') return x;
  if (curve === 'spring') {
    // Pegas teredam: melewati 1 lalu menetap; ujung dipaksa tepat di atas.
    return 1 - Math.exp(-5.5 * x) * Math.cos(x * Math.PI * 2.2);
  }
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

const rotY = (p: [number, number, number], deg: number): [number, number, number] => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r); const s = Math.sin(r);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

const cloneTransform = (t: TransformState): TransformState => ({
  position: [...t.position] as [number, number, number],
  rotation: [...t.rotation] as [number, number, number],
  scale: [...t.scale] as [number, number, number],
});

export const objectTransform = (o: ObjectDoc): TransformState => ({
  position: [...o.position] as [number, number, number],
  rotation: [...o.rotation] as [number, number, number],
  scale: [...o.scale] as [number, number, number],
});

export function makeMotionState(
  obj: ObjectDoc,
  opts: Partial<Pick<MotionState, 'name' | 'trigger' | 'curve' | 'duration' | 'delay'>> = {},
  locale: StudioLocale = 'id',
): MotionState {
  const from = objectTransform(obj);
  return {
    id: newId('gerak'),
    name: opts.name ?? (locale === 'en' ? `Move ${obj.name}` : `Gerak ${obj.name}`),
    target: obj.id,
    from, to: cloneTransform(from),
    trigger: opts.trigger ?? 'otomatis',
    curve: opts.curve ?? 'ease',
    duration: opts.duration ?? 1.6,
    delay: opts.delay ?? 0,
  };
}

const isNum3v = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n));
const clampNum = (v: unknown, min: number, max: number, fallback: number): number =>
  Number.isFinite(v as number) ? Math.min(max, Math.max(min, v as number)) : fallback;

function normalizeTransform(raw: unknown): TransformState | null {
  const t = raw as TransformState;
  if (!t || !isNum3v(t.position) || !isNum3v(t.rotation) || !isNum3v(t.scale)) return null;
  const cap = (v: [number, number, number], m: number): [number, number, number] =>
    v.map((n) => Math.min(m, Math.max(-m, n))) as [number, number, number];
  return { position: cap(t.position, 200), rotation: cap(t.rotation, 1440), scale: cap(t.scale, 50) };
}

/** Jepit state dari proyek/JSON; target hilang & bentuk rusak dibuang. */
export function normalizeMotionStates(raw: unknown, doc: SceneDoc): MotionState[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(doc.objects.map((o) => o.id));
  const out: MotionState[] = [];
  for (const item of raw.slice(0, MAX_MOTION_STATES)) {
    const s = item as MotionState;
    if (!s || typeof s !== 'object') continue;
    if (typeof s.target !== 'string' || (s.target !== MOTION_CAMERA && !ids.has(s.target))) continue;
    const from = normalizeTransform(s.from);
    const to = normalizeTransform(s.to);
    if (!from || !to) continue;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id.slice(0, 64) : newId('gerak'),
      name: typeof s.name === 'string' && s.name ? s.name.slice(0, 80) : 'Gerak',
      target: s.target, from, to,
      trigger: MOTION_TRIGGERS.some((t) => t.id === s.trigger) ? s.trigger : 'otomatis',
      curve: MOTION_CURVES.some((c) => c.id === s.curve) ? s.curve : 'ease',
      duration: clampNum(s.duration, 0.1, 30, 1.6),
      delay: clampNum(s.delay, 0, 10, 0),
      ...(s.arc && isNum3v(s.arc.center) && Number.isFinite(s.arc.deg)
        ? { arc: { center: s.arc.center, deg: clampNum(s.arc.deg, -720, 720, 0) } } : {}),
    });
  }
  return out;
}

/** Durasi garis waktu scrub (state terpanjang delay+durasi). */
export function motionDuration(states: MotionState[]): number {
  return states.reduce((m, s) => Math.max(m, s.delay + s.duration), 0);
}

/**
 * Transform state pada waktu garis waktu `time` (detik). Pemicu manual
 * (ketuk/hover/scroll) memakai `manualProgress` 0..1 dari interaksi;
 * loop membungkus waktu; otomatis berhenti di B.
 */
export function sampleMotion(state: MotionState, time: number, manualProgress = 0): TransformState {
  let t: number;
  if (state.trigger === 'ketuk' || state.trigger === 'hover' || state.trigger === 'scroll') {
    t = Math.min(1, Math.max(0, manualProgress));
  } else if (state.trigger === 'loop') {
    const cycle = state.delay + state.duration;
    const local = cycle > 0 ? ((time % cycle) + cycle) % cycle : 0;
    t = (local - state.delay) / state.duration;
  } else {
    t = (time - state.delay) / state.duration;
  }
  const k = curveValue(state.curve, t);
  const lerp3 = (a: [number, number, number], b: [number, number, number]): [number, number, number] =>
    [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as [number, number, number];
  let position = lerp3(state.from.position, state.to.position);
  if (state.arc) {
    const rel: [number, number, number] = [
      state.from.position[0] - state.arc.center[0], 0,
      state.from.position[2] - state.arc.center[2]];
    const swung = rotY(rel, state.arc.deg * k);
    position = [state.arc.center[0] + swung[0], position[1], state.arc.center[2] + swung[2]];
  }
  return {
    position,
    rotation: lerp3(state.from.rotation, state.to.rotation),
    scale: lerp3(state.from.scale, state.to.scale),
  };
}

// --- Preset gerak satu ketuk -------------------------------------------------
// Menghasilkan state biasa yang terlihat/diedit di daftar — bukan animasi
// tersembunyi. Tanpa objek cocok hasilnya [] dan UI berkata jujur.

export type MotionPresetId =
  | 'turntable' | 'kamera-orbit' | 'kamera-dolly' | 'pintu'
  | 'ledakan' | 'warung-buka' | 'pose-melambai';

export interface MotionPresetDef {
  id: MotionPresetId; icon: string; label: string; labelEn: string;
  desc: string; descEn: string;
}

export const MOTION_PRESETS: MotionPresetDef[] = [
  { id: 'turntable', icon: '↻', label: 'Putar produk', labelEn: 'Spin product', desc: 'Objek terpilih berputar 360° berulang', descEn: 'Selected object spins 360° on loop' },
  { id: 'kamera-orbit', icon: '◎', label: 'Kamera orbit', labelEn: 'Camera orbit', desc: 'Kamera mengelilingi model', descEn: 'Camera circles the model' },
  { id: 'kamera-dolly', icon: '⇥', label: 'Kamera dolly', labelEn: 'Camera dolly', desc: 'Kamera mendekat perlahan', descEn: 'Camera slowly pushes in' },
  { id: 'pintu', icon: '🚪', label: 'Pintu membuka', labelEn: 'Door opens', desc: 'Objek terpilih berayun di engsel tepinya', descEn: 'Selected object swings on its edge hinge' },
  { id: 'ledakan', icon: '✦', label: 'Ledakan komponen', labelEn: 'Exploded view', desc: 'Komponen menyebar dari tengah', descEn: 'Parts spread out from the center' },
  { id: 'warung-buka', icon: '🏪', label: 'Warung buka-tutup', labelEn: 'Stall open-close', desc: 'Tenda/papan/etalase bergerak membuka', descEn: 'Awning/sign/case move open' },
  { id: 'pose-melambai', icon: '👋', label: 'Pose melambai', labelEn: 'Wave pose', desc: 'Lengan karakter terangkat melambai', descEn: 'Character arm raises and waves' },
];

export interface CameraSnapshot {
  position: [number, number, number];
  target: [number, number, number];
}

export function buildMotionPreset(
  preset: MotionPresetId, doc: SceneDoc, selectedId: string | null,
  locale: StudioLocale = 'id', camera?: CameraSnapshot,
): MotionState[] {
  const en = locale === 'en';
  const visible = doc.objects.filter((o) => o.visible && o.kind !== 'group');
  const selected = visible.find((o) => o.id === selectedId) ?? null;
  const stateFor = (obj: ObjectDoc, name: string, nameEn: string,
    mutate: (to: TransformState) => void,
    opts: Partial<Pick<MotionState, 'trigger' | 'curve' | 'duration' | 'delay'>> = {},
  ): MotionState => {
    const st = makeMotionState(obj, { name: en ? nameEn : name, ...opts }, locale);
    mutate(st.to);
    return st;
  };

  if (preset === 'turntable') {
    const obj = selected ?? visible.find((o) => !/lantai|floor|podium|tanah|ground/i.test(o.name)) ?? visible[0];
    if (!obj) return [];
    return [stateFor(obj, `Putar ${obj.name}`, `Spin ${obj.name}`,
      (to) => { to.rotation[1] += 360; },
      { trigger: 'loop', curve: 'linear', duration: 6 })];
  }
  if (preset === 'kamera-orbit' || preset === 'kamera-dolly') {
    const cam: CameraSnapshot = camera ?? { position: [4.6, 3.4, 6.2], target: [0, 0.8, 0] };
    const from: TransformState = {
      position: [...cam.position] as [number, number, number],
      rotation: [...cam.target] as [number, number, number], scale: [1, 1, 1],
    };
    const to = cloneTransform(from);
    if (preset === 'kamera-orbit') {
      const rel: [number, number, number] = [
        cam.position[0] - cam.target[0], cam.position[1] - cam.target[1],
        cam.position[2] - cam.target[2]];
      const spun = rotY(rel, 360);
      to.position = [cam.target[0] + spun[0], cam.target[1] + spun[1], cam.target[2] + spun[2]];
    } else {
      to.position = [0, 1, 2].map((i) =>
        cam.target[i] + (cam.position[i] - cam.target[i]) * 0.45) as [number, number, number];
    }
    return [{
      id: newId('gerak'),
      name: en ? (preset === 'kamera-orbit' ? 'Camera orbit' : 'Camera dolly')
        : (preset === 'kamera-orbit' ? 'Kamera orbit' : 'Kamera dolly'),
      target: MOTION_CAMERA, from, to,
      trigger: preset === 'kamera-orbit' ? 'loop' : 'otomatis',
      curve: preset === 'kamera-orbit' ? 'linear' : 'ease',
      duration: preset === 'kamera-orbit' ? 8 : 3, delay: 0,
      ...(preset === 'kamera-orbit'
        ? { arc: { center: [...cam.target] as [number, number, number], deg: 360 } } : {}),
    }];
  }
  if (preset === 'pintu') {
    const obj = selected ?? visible.find((o) => /pintu|door/i.test(o.name));
    if (!obj) return [];
    // Engsel di tepi kiri objek (sumbu lokal -X selebar scale.x/2):
    // posisi B = engsel + R(100°)·(posisi A - engsel).
    const hingeLocal = rotY([-Math.max(0.05, obj.scale[0]) / 2, 0, 0], obj.rotation[1]);
    const hinge: [number, number, number] = [
      obj.position[0] + hingeLocal[0], obj.position[1], obj.position[2] + hingeLocal[2]];
    const rel: [number, number, number] = [
      obj.position[0] - hinge[0], 0, obj.position[2] - hinge[2]];
    const swung = rotY(rel, 100);
    const st = stateFor(obj, `Buka ${obj.name}`, `Open ${obj.name}`, (to) => {
      to.rotation[1] += 100;
      to.position = [hinge[0] + swung[0], obj.position[1], hinge[2] + swung[2]];
    }, { trigger: 'ketuk', curve: 'ease', duration: 1.2 });
    st.arc = { center: hinge, deg: 100 };
    return [st];
  }
  if (preset === 'ledakan') {
    const parts = visible.filter((o) => o.parentId === null
      && !(o.primitive === 'bidang' && o.scale[0] > 2.5)).slice(0, 40);
    if (parts.length < 2) return [];
    const c = [0, 1, 2].map((i) =>
      parts.reduce((a, o) => a + o.position[i], 0) / parts.length);
    return parts.map((obj, i) => stateFor(obj, `Ledak ${obj.name}`, `Explode ${obj.name}`,
      (to) => {
        const d = [0, 1, 2].map((j) => obj.position[j] - c[j]);
        const len = Math.hypot(d[0], d[1], d[2]);
        const push = 0.55 + len * 0.7;
        const dir = len > 0.05 ? d.map((v) => v / len) : [0, 1, 0];
        to.position = [0, 1, 2].map((j) =>
          obj.position[j] + dir[j] * push) as [number, number, number];
      }, { trigger: 'otomatis', curve: 'ease', duration: 1.6, delay: Math.min(1, i * 0.05) }));
  }
  if (preset === 'warung-buka') {
    const cocok = visible.filter((o) =>
      /tenda|awning|papan nama|sign|etalase|display case|papan menu|menu board/i.test(o.name));
    if (!cocok.length) return [];
    return cocok.slice(0, 8).map((obj, i) => stateFor(obj,
      `Buka ${obj.name}`, `Open ${obj.name}`, (to) => {
        if (/tenda|awning/i.test(obj.name)) { to.rotation[0] -= 28; to.position[1] += 0.35; }
        else if (/etalase|display/i.test(obj.name)) { to.position[2] += 0.45; }
        else { to.rotation[1] += 24; to.position[1] += 0.18; }
      }, { trigger: 'ketuk', curve: 'spring', duration: 1.4, delay: i * 0.08 }));
  }
  // pose-melambai: lengan + tangan kanan karakter prosedural (bukan rig —
  // transform objek lengan utuh, berlabel jujur di UI).
  const lengan = visible.find((o) => /lengan kanan|right arm/i.test(o.name));
  if (!lengan) return [];
  const out = [stateFor(lengan, 'Lengan melambai', 'Arm waves', (to) => {
    to.rotation[2] -= 140;
    to.position[0] += 0.08; to.position[1] += 0.42;
  }, { trigger: 'loop', curve: 'ease', duration: 1.6 })];
  const tangan = visible.find((o) => /tangan kanan|right hand/i.test(o.name));
  if (tangan) {
    out.push(stateFor(tangan, 'Tangan melambai', 'Hand waves', (to) => {
      to.position[0] += 0.22; to.position[1] += 0.85;
    }, { trigger: 'loop', curve: 'ease', duration: 1.6 }));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Fase 10 Advanced: timeline thumb-first di atas state Fase 5. Bukan sistem
// animasi kedua — track/keyframe adalah tampilan lain dari MotionState yang
// sama: satu keyframe = satu state A→B, mulai di `delay`, selesai di
// delay+duration. Menggeser badan keyframe mengubah delay; menggeser ujung
// kanannya mengubah durasi. Pemicu manual (ketuk/hover/scroll) tetap tampil
// agar terlihat, tetapi delay-nya baru berlaku bila pemicu diganti
// otomatis/loop (dinyatakan di UI). Preset Fase 5 otomatis muncul di sini
// karena ia menghasilkan state biasa.
// ---------------------------------------------------------------------------

export interface TimelineKeyframe {
  stateId: string;
  name: string;
  target: string;
  trigger: MotionTrigger;
  /** Detik mulai (= delay) dan selesai (= delay + duration). */
  start: number;
  end: number;
  delay: number;
  duration: number;
}

export interface TimelineTrack {
  target: string;
  label: string;
  keyframes: TimelineKeyframe[];
}

/** Track per target (kamera di atas), keyframe urut waktu mulai. */
export function timelineTracks(
  states: MotionState[], doc: SceneDoc, locale: StudioLocale = 'id',
): TimelineTrack[] {
  const byTarget = new Map<string, TimelineTrack>();
  for (const st of states) {
    let track = byTarget.get(st.target);
    if (!track) {
      const obj = doc.objects.find((o) => o.id === st.target);
      track = {
        target: st.target,
        label: st.target === MOTION_CAMERA
          ? (locale === 'en' ? 'Camera' : 'Kamera')
          : (obj?.name ?? st.name),
        keyframes: [],
      };
      byTarget.set(st.target, track);
    }
    track.keyframes.push({
      stateId: st.id, name: st.name, target: st.target, trigger: st.trigger,
      start: st.delay, end: st.delay + st.duration,
      delay: st.delay, duration: st.duration,
    });
  }
  const tracks = [...byTarget.values()];
  for (const t of tracks) {
    t.keyframes.sort((a, b) => a.start - b.start || a.name.localeCompare(b.name));
  }
  tracks.sort((a, b) =>
    (a.target === MOTION_CAMERA ? 0 : 1) - (b.target === MOTION_CAMERA ? 0 : 1)
    || a.label.localeCompare(b.label));
  return tracks;
}

/** Rentang detik yang ditampilkan: ada ruang geser di kanan, maks 40. */
export function timelineSpan(states: MotionState[]): number {
  const total = motionDuration(states);
  if (!total) return 4;
  return Math.min(40, Math.max(4, Math.ceil(total * 1.2 * 2) / 2));
}

/** Tanda detik penggaris: langkah membesar mengikuti rentang. */
export function timelineTicks(span: number): number[] {
  const step = span <= 10 ? 1 : span <= 20 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= span + 1e-9; t += step) ticks.push(Math.round(t * 10) / 10);
  return ticks;
}

const snap01 = (v: number): number => Math.round(v * 10) / 10;

export type KeyframeDragMode = 'geser' | 'durasi';

/**
 * Hasil geseran jempol pada keyframe (salinan baru, asli utuh):
 * 'geser' mengubah delay 0..10, 'durasi' mengubah duration 0,1..30,
 * keduanya snap 0,1 detik — batas yang sama dengan kartu state Fase 5.
 */
export function dragKeyframe(
  state: MotionState, mode: KeyframeDragMode, deltaSec: number,
): MotionState {
  const next: MotionState = {
    ...state, from: cloneTransform(state.from), to: cloneTransform(state.to),
    ...(state.arc ? { arc: { center: [...state.arc.center] as [number, number, number], deg: state.arc.deg } } : {}),
  };
  if (mode === 'geser') next.delay = Math.min(10, Math.max(0, snap01(state.delay + deltaSec)));
  else next.duration = Math.min(30, Math.max(0.1, snap01(state.duration + deltaSec)));
  return next;
}

/** Waktu scrub dari fraksi lebar track (ketukan/geseran penggaris). */
export function scrubTimeAt(fraction: number, span: number): number {
  if (!Number.isFinite(fraction) || !Number.isFinite(span) || span <= 0) return 0;
  return Math.round(Math.min(1, Math.max(0, fraction)) * span * 100) / 100;
}

const cameraTransform = (camera: CameraSnapshot): TransformState => ({
  position: [...camera.position] as [number, number, number],
  rotation: [...camera.target] as [number, number, number],
  scale: [1, 1, 1],
});

/**
 * Keyframe kamera dari framing kini (pola Needle): A = B = framing saat
 * ini; pengguna lalu memutar kamera dan menangkap ulang B dari framing
 * baru (retargetCameraKeyframe), atau menggeser waktunya di timeline.
 */
export function makeCameraKeyframe(
  camera: CameraSnapshot,
  opts: Partial<Pick<MotionState, 'name' | 'duration' | 'delay'>> = {},
  locale: StudioLocale = 'id',
): MotionState {
  const from = cameraTransform(camera);
  return {
    id: newId('gerak'),
    name: opts.name ?? (locale === 'en' ? 'Camera keyframe' : 'Keyframe kamera'),
    target: MOTION_CAMERA,
    from, to: cloneTransform(from),
    trigger: 'otomatis', curve: 'ease',
    duration: Math.min(30, Math.max(0.1, opts.duration ?? 3)),
    delay: Math.min(10, Math.max(0, opts.delay ?? 0)),
  };
}

/** Tangkap ulang ujung A/B keyframe kamera dari framing kini. */
export function retargetCameraKeyframe(
  state: MotionState, camera: CameraSnapshot, which: 'from' | 'to',
): MotionState {
  const next: MotionState = {
    ...state, from: cloneTransform(state.from), to: cloneTransform(state.to),
  };
  delete next.arc;
  next[which] = cameraTransform(camera);
  return next;
}

// ---------------------------------------------------------------------------
// Fase 6 Advanced: analyzer kesehatan + perbaikan satu ketuk + laporan
// ekspor. Logika murni: mesin (studio-3d-engine.ts) mengukur mesh nyata
// (segitiga, tekstur, watertight via tepi manifold, normal, bounds) lalu
// menyerahkannya sebagai ObjectMeshInfo; di sini angka diterjemahkan jadi
// bahasa manusia ID+EN, vonis per tujuan, dan rencana perbaikan dengan
// pratinjau sebelum/sesudah. Perbaikan mengubah dokumen; UI mendorong
// riwayat dulu sehingga undo selalu bisa membatalkan.
// ---------------------------------------------------------------------------

export interface ObjectMeshInfo {
  id: string;
  triangles: number;
  vertices: number;
  meshes: number;
  /** Perkiraan draw call = jumlah mesh tampil (belum termasuk bayangan). */
  drawCalls: number;
  textureCount: number;
  /** Perkiraan memori GPU tekstur (lebar x tinggi x 4 per tekstur unik). */
  textureBytes: number;
  maxTextureDim: number;
  hasNormals: boolean;
  degenerateTriangles: number;
  /** 'tidak-terukur' = di atas batas ukur mesin; jujur, bukan dianggap baik. */
  watertight: 'ya' | 'tidak' | 'tidak-terukur';
  openEdges: number;
  bounds: { min: [number, number, number]; max: [number, number, number] } | null;
}

export type HealthSeverity = 'baik' | 'perhatian' | 'berat';
export type FixId =
  | 'normalisasi' | 'kompres-tekstur' | 'reduksi-segitiga'
  | 'hapus-tak-terpakai' | 'nama-duplikat';

export interface HealthIssue {
  id: string;
  severity: HealthSeverity;
  title: string; titleEn: string;
  detail: string; detailEn: string;
  fix?: FixId;
}

export interface FixPreview {
  id: FixId;
  /** Objek sasaran (reduksi segitiga), bila ada. */
  targetId?: string;
  title: string; titleEn: string;
  before: string; beforeEn: string;
  after: string; afterEn: string;
  warning?: string; warningEn?: string;
}

export interface HealthVerdict {
  id: 'ringan-hp' | 'berat' | 'siap-cetak' | 'siap-katalog';
  /** Klaim vonis ini benar. Untuk 'berat', ok=true berarti memang berat. */
  ok: boolean;
  label: string; labelEn: string;
  detail: string; detailEn: string;
}

export interface HealthReport {
  score: number;
  grade: 'ringan' | 'sedang' | 'berat';
  metrics: {
    objects: number; visibleObjects: number; hiddenObjects: number;
    triangles: number; vertices: number; meshes: number; drawCalls: number;
    textureCount: number; textureBytes: number; maxTextureDim: number;
    estGlbBytes: number; duplicateNames: number;
    watertightObjects: number; openObjects: number; unmeasuredObjects: number;
    degenerateTriangles: number;
    size: [number, number, number]; centerOffset: number; minY: number;
    motionStates: number; cameraStates: number; clips: number; selectedClips: number;
    goal: GoalId | null;
  };
  verdicts: HealthVerdict[];
  issues: HealthIssue[];
  fixes: FixPreview[];
}

export function formatBytes(bytes: number, locale: StudioLocale = 'id'): string {
  const dec = (v: number) => v.toFixed(1).replace('.', locale === 'en' ? '.' : ',');
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${dec(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${dec(bytes / (1024 * 1024))} MB`;
  return `${dec(bytes / (1024 * 1024 * 1024))} GB`;
}

const fmtNum = (n: number, locale: StudioLocale) =>
  Math.round(n).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID');
const fmtDec = (n: number, locale: StudioLocale, digits = 1) =>
  n.toFixed(digits).replace('.', locale === 'en' ? '.' : ',');

/** Nama duplikat (case-insensitive) di luar kemunculan pertama. */
export function duplicateNameCount(doc: SceneDoc): number {
  const seen = new Set<string>();
  let dup = 0;
  for (const o of doc.objects) {
    const key = o.name.trim().toLocaleLowerCase('id-ID');
    if (seen.has(key)) dup += 1;
    else seen.add(key);
  }
  return dup;
}

/** Perbaiki nama duplikat jadi unik ("Kubus", "Kubus 2", …). */
export function fixDuplicateNames(doc: SceneDoc): number {
  const seen = new Set<string>();
  let renamed = 0;
  for (const o of doc.objects) {
    const key = o.name.trim().toLocaleLowerCase('id-ID');
    if (!seen.has(key)) { seen.add(key); continue; }
    o.name = uniqueName(doc, o.name.trim() || 'Objek');
    seen.add(o.name.toLocaleLowerCase('id-ID'));
    renamed += 1;
  }
  return renamed;
}

export interface UnusedData { hidden: number; emptyGroups: number; orphanStates: number; total: number }

/** Data yang tidak ikut ekspor tampil: objek tersembunyi, grup kosong, state yatim. */
export function unusedData(doc: SceneDoc): UnusedData {
  const ids = new Set(doc.objects.map((o) => o.id));
  const hidden = doc.objects.filter((o) => !o.visible).length;
  const emptyGroups = doc.objects.filter(
    (o) => o.kind === 'group' && descendants(doc, o.id).length === 0).length;
  const orphanStates = (doc.states ?? []).filter(
    (s) => s.target !== MOTION_CAMERA && !ids.has(s.target)).length;
  return { hidden, emptyGroups, orphanStates, total: hidden + emptyGroups + orphanStates };
}

/**
 * Hapus data tak terpakai. Objek tersembunyi ikut terhapus beserta
 * keturunannya (sumber boolean lama termasuk) — pratinjau menyebut
 * jumlahnya dan undo memulihkan. State ke objek terhapus ikut dibuang.
 */
export function fixRemoveUnused(doc: SceneDoc): UnusedData {
  const before = unusedData(doc);
  const remove = new Set<string>();
  for (const o of doc.objects) {
    if (!o.visible) { remove.add(o.id); for (const d of descendants(doc, o.id)) remove.add(d); }
  }
  doc.objects = doc.objects.filter((o) => !remove.has(o.id));
  // Grup kosong sesudah penghapusan tersembunyi (berulang sampai stabil).
  let changed = true;
  while (changed) {
    changed = false;
    const empty = doc.objects.filter(
      (o) => o.kind === 'group' && descendants(doc, o.id).length === 0);
    if (empty.length) {
      const emptyIds = new Set(empty.map((o) => o.id));
      doc.objects = doc.objects.filter((o) => !emptyIds.has(o.id));
      changed = true;
    }
  }
  const ids = new Set(doc.objects.map((o) => o.id));
  if (doc.states) {
    doc.states = doc.states.filter((s) => s.target === MOTION_CAMERA || ids.has(s.target));
  }
  return before;
}

export interface NormalizePlan {
  factor: number;
  center: [number, number, number];
  sizeBefore: [number, number, number];
  sizeAfter: [number, number, number];
}

function visibleBounds(doc: SceneDoc, infos: ObjectMeshInfo[]) {
  const byId = new Map(infos.map((i) => [i.id, i]));
  let min: [number, number, number] | null = null;
  let max: [number, number, number] | null = null;
  for (const o of doc.objects) {
    if (!o.visible || o.kind === 'group') continue;
    const b = byId.get(o.id)?.bounds;
    if (!b) continue;
    if (!min || !max) { min = [...b.min]; max = [...b.max]; continue; }
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], b.min[i]);
      max[i] = Math.max(max[i], b.max[i]);
    }
  }
  return min && max ? { min, max } : null;
}

/**
 * Rencana normalisasi skala/pivot: pusatkan XZ ke titik asal, dasar ke
 * lantai y=0, dan bila raksasa/mungil skalakan ke ukuran kerja studio.
 * null bila scene sudah rapi (tidak ada yang perlu diperbaiki).
 */
export function normalizePlan(doc: SceneDoc, infos: ObjectMeshInfo[]): NormalizePlan | null {
  const b = visibleBounds(doc, infos);
  if (!b) return null;
  const size: [number, number, number] = [
    b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  const maxDim = Math.max(...size);
  if (!(maxDim > 0)) return null;
  const center: [number, number, number] = [
    (b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
  let factor = 1;
  if (maxDim > 9) factor = 6 / maxDim;
  else if (maxDim < 0.5) factor = 2 / maxDim;
  const pivotOff = Math.abs(center[0]) > Math.max(1.5, size[0] * 0.75)
    || Math.abs(center[2]) > Math.max(1.5, size[2] * 0.75)
    || b.min[1] < -0.05 || b.min[1] > 1.2;
  if (factor === 1 && !pivotOff) return null;
  return {
    factor, center, sizeBefore: size,
    sizeAfter: size.map((v) => v * factor) as [number, number, number],
  };
}

/** Terapkan normalisasi ke objek akar + state gerak objek (kamera utuh). */
export function fixNormalizeScalePivot(doc: SceneDoc, infos: ObjectMeshInfo[]): boolean {
  const plan = normalizePlan(doc, infos);
  if (!plan) return false;
  const { factor, center } = plan;
  const move = (p: [number, number, number]): [number, number, number] => [
    (p[0] - center[0]) * factor, (p[1] - center[1]) * factor, (p[2] - center[2]) * factor];
  for (const o of doc.objects) {
    if (o.parentId !== null) continue;
    o.position = move(o.position);
    o.scale = o.scale.map((v) => v * factor) as [number, number, number];
  }
  for (const s of doc.states ?? []) {
    if (s.target === MOTION_CAMERA) continue;
    s.from.position = move(s.from.position);
    s.to.position = move(s.to.position);
    s.from.scale = s.from.scale.map((v) => v * factor) as [number, number, number];
    s.to.scale = s.to.scale.map((v) => v * factor) as [number, number, number];
    if (s.arc) s.arc.center = move(s.arc.center);
  }
  return true;
}

export interface TextureCompressPlan {
  count: number; bytesBefore: number; estAfter: number; maxDim: number;
}

/** Tekstur Blob pengguna yang layak dikompres (di atas 256 KB). */
export function textureCompressPlan(doc: SceneDoc): TextureCompressPlan | null {
  const big = doc.objects.filter(
    (o) => o.material.texture && o.material.texture.size > 256 * 1024);
  if (!big.length) return null;
  const bytesBefore = big.reduce((a, o) => a + (o.material.texture?.size ?? 0), 0);
  // Perkiraan jujur: turun ke maks 1024px + WebP biasanya memangkas besar;
  // angka sesudah nyata ditampilkan UI sesudah kompres berjalan.
  return { count: big.length, bytesBefore, estAfter: Math.round(bytesBefore * 0.35), maxDim: 1024 };
}

/**
 * Reduksi segitiga ringan: clustering verteks ke sel grid (deterministik,
 * tanpa library). Ukuran sel dicoba bertahap mengejar targetRatio; hasil
 * terbaik yang masih di bawah jumlah awal dipakai. UV tidak dipertahankan
 * (pemanggil wajib memberi label); normal dihitung ulang pemanggil.
 */
export function decimateTriangles(
  positions: ArrayLike<number>,
  index: ArrayLike<number> | null,
  targetRatio = 0.5,
): { positions: Float32Array; index: Uint32Array; before: number; after: number } {
  const vertCount = Math.floor(positions.length / 3);
  const triCount = index ? Math.floor(index.length / 3) : Math.floor(vertCount / 3);
  const at = (tri: number, corner: number) =>
    index ? index[tri * 3 + corner] : tri * 3 + corner;
  if (triCount < 24 || vertCount < 12) {
    const idx = new Uint32Array(triCount * 3);
    for (let t = 0; t < triCount; t++) for (let c = 0; c < 3; c++) idx[t * 3 + c] = at(t, c);
    return { positions: Float32Array.from(positions as ArrayLike<number>), index: idx, before: triCount, after: triCount };
  }
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < vertCount; v++) {
    for (let i = 0; i < 3; i++) {
      const x = positions[v * 3 + i];
      if (x < min[i]) min[i] = x;
      if (x > max[i]) max[i] = x;
    }
  }
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const target = Math.max(12, Math.floor(triCount * Math.min(0.9, Math.max(0.1, targetRatio))));
  let best: { positions: Float32Array; index: Uint32Array; after: number } | null = null;
  // Resolusi grid menurun = sel membesar = segitiga berkurang.
  for (const res of [160, 120, 90, 68, 52, 40, 30, 22, 16, 12]) {
    const cell = diag / res;
    const remap = new Int32Array(vertCount);
    const cellId = new Map<string, number>();
    const sums: number[] = [];
    const counts: number[] = [];
    for (let v = 0; v < vertCount; v++) {
      const key = [0, 1, 2].map((i) =>
        Math.floor((positions[v * 3 + i] - min[i]) / cell)).join(',');
      let id = cellId.get(key);
      if (id === undefined) {
        id = counts.length;
        cellId.set(key, id);
        sums.push(0, 0, 0);
        counts.push(0);
      }
      remap[v] = id;
      counts[id] += 1;
      for (let i = 0; i < 3; i++) sums[id * 3 + i] += positions[v * 3 + i];
    }
    const outPos = new Float32Array(counts.length * 3);
    for (let id = 0; id < counts.length; id++) {
      for (let i = 0; i < 3; i++) outPos[id * 3 + i] = sums[id * 3 + i] / counts[id];
    }
    const outIdx: number[] = [];
    const seenTri = new Set<string>();
    for (let t = 0; t < triCount; t++) {
      const a = remap[at(t, 0)]; const b = remap[at(t, 1)]; const c = remap[at(t, 2)];
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join(',');
      if (seenTri.has(key)) continue;
      seenTri.add(key);
      outIdx.push(a, b, c);
    }
    const after = outIdx.length / 3;
    if (after > 0 && after < triCount
      && (!best || Math.abs(after - target) < Math.abs(best.after - target))) {
      best = { positions: outPos, index: new Uint32Array(outIdx), after };
    }
    if (after <= target) break;
  }
  if (!best) {
    const idx = new Uint32Array(triCount * 3);
    for (let t = 0; t < triCount; t++) for (let c = 0; c < 3; c++) idx[t * 3 + c] = at(t, c);
    return { positions: Float32Array.from(positions as ArrayLike<number>), index: idx, before: triCount, after: triCount };
  }
  return { ...best, before: triCount };
}

/** Analyzer kesehatan scene: angka terukur -> vonis bahasa manusia. */
export function analyzeScene(
  doc: SceneDoc, infos: ObjectMeshInfo[], locale: StudioLocale = 'id',
): HealthReport {
  const infoById = new Map(infos.map((i) => [i.id, i]));
  // Splat bukan mesh: tidak masuk hitungan segitiga/GLB kesehatan.
  const visible = doc.objects.filter((o) => o.visible && o.kind !== 'group' && o.kind !== 'splat');
  const sum = (pick: (i: ObjectMeshInfo) => number) =>
    visible.reduce((a, o) => a + (infoById.get(o.id) ? pick(infoById.get(o.id)!) : 0), 0);
  const triangles = sum((i) => i.triangles);
  const vertices = sum((i) => i.vertices);
  const meshes = sum((i) => i.meshes);
  const drawCalls = sum((i) => i.drawCalls);
  const textureCount = sum((i) => i.textureCount);
  const textureBytes = sum((i) => i.textureBytes);
  const maxTextureDim = Math.max(0, ...visible.map((o) => infoById.get(o.id)?.maxTextureDim ?? 0));
  const blobTextureBytes = doc.objects.reduce(
    (a, o) => a + (o.visible ? o.material.texture?.size ?? 0 : 0), 0);
  // Perkiraan GLB: posisi+normal+UV 32 B/verteks, indeks 12 B/segitiga,
  // tekstur terkompresi kira-kira 1/8 memori GPU atau ukuran Blob nyata.
  const estGlbBytes = Math.round(vertices * 32 + triangles * 12
    + Math.max(blobTextureBytes, textureBytes / 8) + visible.length * 1024);
  const watertightObjects = visible.filter((o) => infoById.get(o.id)?.watertight === 'ya').length;
  const openObjects = visible.filter((o) => infoById.get(o.id)?.watertight === 'tidak').length;
  const unmeasuredObjects = visible.filter(
    (o) => !infoById.get(o.id) || infoById.get(o.id)?.watertight === 'tidak-terukur').length;
  const degenerateTriangles = sum((i) => i.degenerateTriangles);
  const noNormals = visible.filter((o) => infoById.get(o.id) && !infoById.get(o.id)!.hasNormals);
  const b = visibleBounds(doc, infos);
  const size: [number, number, number] = b
    ? [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] : [0, 0, 0];
  const centerOffset = b ? Math.hypot((b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2) : 0;
  const minY = b ? b.min[1] : 0;
  const duplicateNames = duplicateNameCount(doc);
  const states = doc.states ?? [];
  const goal = doc.tujuan ?? null;
  const metrics: HealthReport['metrics'] = {
    objects: doc.objects.length,
    visibleObjects: visible.length,
    hiddenObjects: doc.objects.filter((o) => !o.visible).length,
    triangles, vertices, meshes, drawCalls,
    textureCount, textureBytes, maxTextureDim, estGlbBytes, duplicateNames,
    watertightObjects, openObjects, unmeasuredObjects, degenerateTriangles,
    size, centerOffset, minY,
    motionStates: states.filter((s) => s.target !== MOTION_CAMERA).length,
    cameraStates: states.filter((s) => s.target === MOTION_CAMERA).length,
    clips: doc.objects.reduce((a, o) => a + (o.clips?.length ?? 0), 0),
    selectedClips: doc.objects.filter((o) => o.clip).length,
    goal,
  };

  const issues: HealthIssue[] = [];
  const add = (issue: HealthIssue) => issues.push(issue);
  if (!visible.length && !splatObjects(doc).some((o) => o.visible)) {
    add({ id: 'kosong', severity: 'berat',
      title: 'Scene kosong', titleEn: 'Empty scene',
      detail: 'Belum ada objek tampil untuk diperiksa atau diekspor.',
      detailEn: 'There is no visible object to check or export yet.' });
  }
  if (triangles > 500000) {
    add({ id: 'segitiga-berat', severity: 'berat', fix: 'reduksi-segitiga',
      title: `${fmtNum(triangles, locale)} segitiga — berat untuk HP`,
      titleEn: `${fmtNum(triangles, locale)} triangles — heavy for phones`,
      detail: 'Di atas 500 ribu segitiga, HP kelas menengah mulai patah-patah. Reduksi segitiga objek terberat atau pakai model lebih ringan.',
      detailEn: 'Above 500k triangles, mid-range phones start to stutter. Reduce the heaviest object or use a lighter model.' });
  } else if (triangles > 150000) {
    add({ id: 'segitiga-sedang', severity: 'perhatian', fix: 'reduksi-segitiga',
      title: `${fmtNum(triangles, locale)} segitiga — sedang`,
      titleEn: `${fmtNum(triangles, locale)} triangles — moderate`,
      detail: 'Masih jalan di kebanyakan HP, tapi katalog/web akan lebih ringan di bawah 150 ribu segitiga.',
      detailEn: 'Fine on most phones, but catalog/web use is lighter under 150k triangles.' });
  } else if (visible.length) {
    add({ id: 'segitiga-ringan', severity: 'baik',
      title: `${fmtNum(triangles, locale)} segitiga — ringan`,
      titleEn: `${fmtNum(triangles, locale)} triangles — light`,
      detail: 'Di bawah 150 ribu segitiga: nyaman dibuka di HP kentang sekalipun.',
      detailEn: 'Under 150k triangles: comfortable even on low-end phones.' });
  }
  if (drawCalls > 150) {
    add({ id: 'drawcall-berat', severity: 'berat',
      title: `±${fmtNum(drawCalls, locale)} draw call perkiraan`,
      titleEn: `≈${fmtNum(drawCalls, locale)} estimated draw calls`,
      detail: 'Tiap mesh digambar terpisah (belum termasuk bayangan). Gabungkan objek kecil sewarna lewat boolean Gabung agar lebih ringan.',
      detailEn: 'Each mesh is drawn separately (shadows not included). Merge small same-color objects with the Join boolean to lighten it.' });
  } else if (drawCalls > 60) {
    add({ id: 'drawcall-sedang', severity: 'perhatian',
      title: `±${fmtNum(drawCalls, locale)} draw call perkiraan`,
      titleEn: `≈${fmtNum(drawCalls, locale)} estimated draw calls`,
      detail: 'Perkiraan dari jumlah mesh tampil, belum termasuk bayangan. Di bawah 60 terasa paling mulus di HP.',
      detailEn: 'Estimated from visible mesh count, shadows not included. Under 60 feels smoothest on phones.' });
  }
  if (textureBytes > 64 * 1024 * 1024 || maxTextureDim > 4096) {
    add({ id: 'tekstur-berat', severity: 'berat', fix: 'kompres-tekstur',
      title: `Tekstur ±${formatBytes(textureBytes, locale)} di GPU (maks ${fmtNum(maxTextureDim, locale)}px)`,
      titleEn: `Textures ≈${formatBytes(textureBytes, locale)} on GPU (max ${fmtNum(maxTextureDim, locale)}px)`,
      detail: 'Tekstur raksasa memakan memori HP dan memperlambat muat. Kompres ke maks 1024px biasanya tidak terlihat bedanya di layar HP.',
      detailEn: 'Huge textures eat phone memory and slow loading. Compressing to max 1024px usually looks identical on a phone screen.' });
  } else if (textureBytes > 16 * 1024 * 1024 || maxTextureDim > 2048) {
    add({ id: 'tekstur-sedang', severity: 'perhatian', fix: 'kompres-tekstur',
      title: `Tekstur ±${formatBytes(textureBytes, locale)} di GPU (maks ${fmtNum(maxTextureDim, locale)}px)`,
      titleEn: `Textures ≈${formatBytes(textureBytes, locale)} on GPU (max ${fmtNum(maxTextureDim, locale)}px)`,
      detail: 'Masih wajar, tapi kompres tekstur membuat berkas ekspor dan muat di HP lebih ringan.',
      detailEn: 'Still reasonable, but texture compression makes exports and phone loading lighter.' });
  }
  if (openObjects > 0) {
    add({ id: 'terbuka', severity: goal === 'cetak-3d' ? 'berat' : 'perhatian',
      title: `${openObjects} objek tidak watertight (permukaan terbuka)`,
      titleEn: `${openObjects} object(s) not watertight (open surface)`,
      detail: 'Ada tepi terbuka terukur di mesh-nya. Untuk cetak 3D slicer bisa gagal; untuk tampilan biasa biasanya aman. Boolean Gabung/Potong menghasilkan padatan tertutup.',
      detailEn: 'Measured open edges in the mesh. A 3D-print slicer may fail; normal display is usually fine. Join/Cut booleans produce closed solids.' });
  } else if (unmeasuredObjects > 0 && visible.length) {
    add({ id: 'watertight-tak-terukur', severity: 'perhatian',
      title: 'Watertight tidak terukur untuk sebagian objek',
      titleEn: 'Watertight not measurable for some objects',
      detail: 'Mesh terlalu besar untuk diukur tepinya di perangkat ini secara wajar, jadi status tertutupnya tidak diklaim. Periksa di slicer sebelum cetak.',
      detailEn: 'The mesh is too large to measure its edges reasonably on this device, so closedness is not claimed. Check in your slicer before printing.' });
  } else if (visible.length) {
    add({ id: 'watertight-baik', severity: 'baik',
      title: 'Semua objek tampil watertight terukur',
      titleEn: 'All visible objects measured watertight',
      detail: 'Tidak ada tepi terbuka terukur — modal bagus untuk cetak 3D (ketebalan dinding tetap periksa di slicer).',
      detailEn: 'No measured open edges — a good start for 3D printing (still check wall thickness in your slicer).' });
  }
  if (noNormals.length) {
    add({ id: 'normal-hilang', severity: 'berat',
      title: `${noNormals.length} objek tanpa normal permukaan`,
      titleEn: `${noNormals.length} object(s) without surface normals`,
      detail: 'Tanpa normal, cahaya tidak bisa dihitung benar dan permukaan tampak datar/aneh. Impor ulang modelnya atau ganti objeknya.',
      detailEn: 'Without normals, lighting cannot be computed correctly and surfaces look flat or wrong. Re-import or replace the object.' });
  }
  if (degenerateTriangles > 0) {
    const ratio = triangles ? degenerateTriangles / triangles : 0;
    add({ id: 'degenerate', severity: ratio > 0.01 ? 'berat' : 'perhatian',
      title: `${fmtNum(degenerateTriangles, locale)} segitiga degenerate (luas nol)`,
      titleEn: `${fmtNum(degenerateTriangles, locale)} degenerate triangles (zero area)`,
      detail: 'Segitiga tanpa luas tidak terlihat tapi membebani dan bisa mengacaukan slicer. Reduksi segitiga biasanya membersihkannya.',
      detailEn: 'Zero-area triangles are invisible but add load and can confuse slicers. Triangle reduction usually cleans them up.' });
  }
  const plan = normalizePlan(doc, infos);
  if (plan) {
    add({ id: 'pivot-skala', severity: 'perhatian', fix: 'normalisasi',
      title: 'Skala/pivot belum rapi',
      titleEn: 'Scale/pivot not tidy yet',
      detail: `Ukuran scene ${plan.sizeBefore.map((v) => fmtDec(v, locale)).join(' × ')} satuan, dasar di y=${fmtDec(minY, locale)}, pusat bergeser ${fmtDec(centerOffset, locale)} dari titik asal. Normalisasi memusatkan, menurunkan ke lantai, dan menskalakan ke ukuran kerja.`,
      detailEn: `Scene size ${plan.sizeBefore.map((v) => fmtDec(v, locale)).join(' × ')} units, base at y=${fmtDec(minY, locale)}, center offset ${fmtDec(centerOffset, locale)} from origin. Normalizing centers it, drops it to the floor, and scales to working size.` });
  }
  const mirrored = visible.filter((o) => o.scale.some((v) => v < 0));
  if (mirrored.length) {
    add({ id: 'skala-negatif', severity: 'perhatian',
      title: `${mirrored.length} objek berskala negatif (cermin)`,
      titleEn: `${mirrored.length} object(s) with negative scale (mirrored)`,
      detail: 'Skala negatif membalik arah normal; sebagian viewer/slicer menampilkannya terbalik. Pertimbangkan cerminkan lewat putaran.',
      detailEn: 'Negative scale flips normal direction; some viewers/slicers show it inside-out. Consider mirroring via rotation instead.' });
  }
  if (duplicateNames > 0) {
    add({ id: 'nama-duplikat', severity: 'perhatian', fix: 'nama-duplikat',
      title: `${duplicateNames} nama objek duplikat`,
      titleEn: `${duplicateNames} duplicate object name(s)`,
      detail: 'Nama sama membingungkan daftar objek dan track animasi GLB. Perbaikan memberi nomor unik.',
      detailEn: 'Identical names confuse the object list and GLB animation tracks. The fix adds unique numbers.' });
  }
  const unused = unusedData(doc);
  if (unused.total > 0) {
    add({ id: 'tak-terpakai', severity: 'perhatian', fix: 'hapus-tak-terpakai',
      title: `${unused.total} data tak terpakai ikut proyek`,
      titleEn: `${unused.total} unused item(s) ride along in the project`,
      detail: `${unused.hidden} objek tersembunyi, ${unused.emptyGroups} grup kosong, ${unused.orphanStates} state gerak yatim. Tidak ikut ekspor tampil, tapi membesarkan proyek tersimpan.`,
      detailEn: `${unused.hidden} hidden object(s), ${unused.emptyGroups} empty group(s), ${unused.orphanStates} orphan motion state(s). They skip visible exports but bloat the saved project.` });
  }
  if (metrics.motionStates || metrics.cameraStates || metrics.clips) {
    add({ id: 'animasi', severity: 'baik',
      title: `Animasi: ${metrics.motionStates} gerak objek, ${metrics.cameraStates} gerak kamera, ${metrics.clips} clip impor`,
      titleEn: `Animation: ${metrics.motionStates} object motion(s), ${metrics.cameraStates} camera motion(s), ${metrics.clips} imported clip(s)`,
      detail: 'Gerak objek + clip terpilih ikut GLB beranimasi; gerak kamera hanya ikut video WebM.',
      detailEn: 'Object motion + selected clips go into the animated GLB; camera motion only goes into the WebM video.' });
  }
  // Kompatibilitas tujuan aktif.
  if (goal === 'cetak-3d' && visible.length) {
    const maxCm = Math.max(...size);
    if (maxCm > 0 && (maxCm < 1 || maxCm > 30)) {
      add({ id: 'tujuan-cetak-ukuran', severity: 'perhatian', fix: 'normalisasi',
        title: `Ukuran cetak ±${fmtDec(maxCm, locale)} cm di sisi terpanjang`,
        titleEn: `Print size ≈${fmtDec(maxCm, locale)} cm on the longest side`,
        detail: 'STL studio memakai 1 satuan = 1 cm. Di luar 1–30 cm biasanya perlu diskalakan di slicer atau dinormalisasi di sini.',
        detailEn: 'Studio STL uses 1 unit = 1 cm. Outside 1–30 cm usually needs scaling in the slicer or normalizing here.' });
    }
  }
  if ((goal === 'presentasi' || goal === 'produk-umkm') && estGlbBytes > 15 * 1024 * 1024) {
    add({ id: 'tujuan-katalog-berat', severity: 'perhatian', fix: 'reduksi-segitiga',
      title: `Perkiraan GLB ${formatBytes(estGlbBytes, locale)} — berat untuk katalog`,
      titleEn: `Estimated GLB ${formatBytes(estGlbBytes, locale)} — heavy for a catalog`,
      detail: 'Katalog/web nyaman di bawah ±15 MB. Kompres tekstur dan/atau reduksi segitiga objek terberat.',
      detailEn: 'Catalog/web use is comfortable under ≈15 MB. Compress textures and/or reduce the heaviest object.' });
  }

  // Rencana perbaikan satu ketuk dengan pratinjau angka sebelum/sesudah.
  const fixes: FixPreview[] = [];
  if (plan) {
    fixes.push({ id: 'normalisasi',
      title: 'Normalisasi skala & pivot', titleEn: 'Normalize scale & pivot',
      before: `${plan.sizeBefore.map((v) => fmtDec(v, locale)).join(' × ')} satuan, dasar y=${fmtDec(minY, locale)}`,
      beforeEn: `${plan.sizeBefore.map((v) => fmtDec(v, locale)).join(' × ')} units, base y=${fmtDec(minY, locale)}`,
      after: `${plan.sizeAfter.map((v) => fmtDec(v, locale)).join(' × ')} satuan, dasar y=0, pusat di titik asal`,
      afterEn: `${plan.sizeAfter.map((v) => fmtDec(v, locale)).join(' × ')} units, base y=0, centered at origin`,
      ...(doc.template ? {
        warning: 'Objek template akan mengikuti parameter lagi saat slider digeser.',
        warningEn: 'Template objects follow their parameters again when a slider moves.',
      } : {}) });
  }
  const texPlan = textureCompressPlan(doc);
  if (texPlan) {
    fixes.push({ id: 'kompres-tekstur',
      title: `Kompres ${texPlan.count} tekstur ke maks ${texPlan.maxDim}px`,
      titleEn: `Compress ${texPlan.count} texture(s) to max ${texPlan.maxDim}px`,
      before: formatBytes(texPlan.bytesBefore, locale),
      beforeEn: formatBytes(texPlan.bytesBefore, locale),
      after: `±${formatBytes(texPlan.estAfter, locale)} (perkiraan)`,
      afterEn: `≈${formatBytes(texPlan.estAfter, locale)} (estimate)` });
  }
  const heaviest = visible
    .filter((o) => (o.kind === 'imported' || o.kind === 'boolean')
      && (infoById.get(o.id)?.triangles ?? 0) > 20000)
    .sort((a, b2) => (infoById.get(b2.id)?.triangles ?? 0) - (infoById.get(a.id)?.triangles ?? 0))[0];
  if (heaviest) {
    const tris = infoById.get(heaviest.id)!.triangles;
    fixes.push({ id: 'reduksi-segitiga', targetId: heaviest.id,
      title: `Reduksi segitiga “${heaviest.name}”`,
      titleEn: `Reduce triangles of “${heaviest.name}”`,
      before: `${fmtNum(tris, locale)} segitiga`,
      beforeEn: `${fmtNum(tris, locale)} triangles`,
      after: `±${fmtNum(tris / 2, locale)} segitiga (target separuh)`,
      afterEn: `≈${fmtNum(tris / 2, locale)} triangles (half target)`,
      warning: 'Clustering verteks: detail halus melunak, UV/tekstur dan clip animasi objek ini hilang. Primitif tidak direduksi (sudah ringan).',
      warningEn: 'Vertex clustering: fine detail softens, this object’s UV/textures and animation clips are lost. Primitives are not reduced (already light).' });
  }
  if (unused.total > 0) {
    fixes.push({ id: 'hapus-tak-terpakai',
      title: 'Hapus data tak terpakai', titleEn: 'Remove unused data',
      before: `${doc.objects.length} objek, ${states.length} state gerak`,
      beforeEn: `${doc.objects.length} objects, ${states.length} motion states`,
      after: `${doc.objects.length - unused.hidden - unused.emptyGroups} objek, ${states.length - unused.orphanStates} state gerak`,
      afterEn: `${doc.objects.length - unused.hidden - unused.emptyGroups} objects, ${states.length - unused.orphanStates} motion states`,
      warning: 'Objek tersembunyi (termasuk sumber boolean lama) ikut terhapus. Undo bisa memulihkan.',
      warningEn: 'Hidden objects (including old boolean sources) are deleted too. Undo can restore them.' });
  }
  if (duplicateNames > 0) {
    fixes.push({ id: 'nama-duplikat',
      title: 'Perbaiki nama duplikat', titleEn: 'Fix duplicate names',
      before: `${duplicateNames} nama duplikat`,
      beforeEn: `${duplicateNames} duplicate name(s)`,
      after: 'semua nama unik', afterEn: 'all names unique' });
  }

  const ringanHp = visible.length > 0 && triangles <= 150000
    && drawCalls <= 100 && textureBytes <= 32 * 1024 * 1024;
  const berat = triangles > 500000 || drawCalls > 200
    || textureBytes > 64 * 1024 * 1024;
  const siapCetak = visible.length > 0 && openObjects === 0
    && unmeasuredObjects === 0 && noNormals.length === 0
    && Math.max(...size) >= 0.5 && Math.max(...size) <= 40;
  const siapKatalog = visible.length > 0 && triangles <= 300000
    && drawCalls <= 120 && estGlbBytes <= 15 * 1024 * 1024;
  const verdicts: HealthVerdict[] = [
    { id: 'ringan-hp', ok: ringanHp,
      label: 'Ringan untuk HP', labelEn: 'Light for phones',
      detail: ringanHp ? 'Segitiga, draw call, dan tekstur dalam anggaran HP.' : 'Melewati anggaran HP (150 rb segitiga / 100 draw call / tekstur 32 MB).',
      detailEn: ringanHp ? 'Triangles, draw calls, and textures within phone budget.' : 'Over phone budget (150k triangles / 100 draw calls / 32 MB textures).' },
    { id: 'berat', ok: berat,
      label: 'Berat', labelEn: 'Heavy',
      detail: berat ? 'Berisiko patah-patah/lama dimuat di HP menengah.' : 'Tidak masuk kategori berat.',
      detailEn: berat ? 'Risks stutter/slow loading on mid-range phones.' : 'Not in the heavy category.' },
    { id: 'siap-cetak', ok: siapCetak,
      label: 'Siap cetak', labelEn: 'Print-ready',
      detail: siapCetak
        ? 'Semua tampil watertight terukur dan ukuran masuk akal; ketebalan dinding tetap periksa di slicer.'
        : 'Belum: ada permukaan terbuka/tidak terukur, normal hilang, atau ukuran di luar 0,5–40 cm.',
      detailEn: siapCetak
        ? 'Everything visible is measured watertight at a sane size; still check wall thickness in your slicer.'
        : 'Not yet: open/unmeasured surfaces, missing normals, or size outside 0.5–40 cm.' },
    { id: 'siap-katalog', ok: siapKatalog,
      label: 'Siap katalog', labelEn: 'Catalog-ready',
      detail: siapKatalog ? 'Ukuran berkas perkiraan dan beban gambar cocok untuk katalog/web.' : 'Perkiraan GLB atau beban gambar masih besar untuk katalog/web.',
      detailEn: siapKatalog ? 'Estimated file size and draw load suit catalog/web use.' : 'Estimated GLB or draw load is still large for catalog/web use.' },
  ];

  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'berat') score -= 18;
    else if (issue.severity === 'perhatian') score -= 7;
  }
  if (!visible.length) score = 0;
  score = Math.max(visible.length ? 5 : 0, Math.min(100, score));
  const grade = score >= 80 ? 'ringan' : score >= 55 ? 'sedang' : 'berat';
  return { score, grade, metrics, verdicts, issues, fixes };
}

// --- Laporan ekspor + rekomendasi format -----------------------------------

export type ExportKind = 'glb' | 'glb-animasi' | 'stl' | 'webm' | 'render-png' | 'render-webp' | 'poster' | 'paket-presentasi';

export interface ExportReport {
  kind: ExportKind;
  fileName: string;
  bytes: number;
  title: string;
  included: string[];
  lost: string[];
  recommendation: string;
}

export function buildExportReport(
  kind: ExportKind, doc: SceneDoc, infos: ObjectMeshInfo[],
  opts: { bytes: number; fileName: string }, locale: StudioLocale = 'id',
): ExportReport {
  const en = locale === 'en';
  const report = analyzeScene(doc, infos, locale);
  const m = report.metrics;
  const rec = recommendedFormats(doc.tujuan ?? null, doc)[0];
  const recommendation = en
    ? `For your active goal, ${rec.labelEn} is recommended first: ${rec.reasonEn}`
    : `Untuk tujuan aktifmu, ${rec.label} direkomendasikan pertama: ${rec.reason}`;
  const base = { kind, fileName: opts.fileName, bytes: opts.bytes, recommendation };
  const splatVisible = splatObjects(doc).filter((o) => o.visible).length;
  const splatLost = splatVisible
    ? [en ? `${splatVisible} splat backdrop(s) not included — splats are not mesh geometry (they do appear in renders/posters/WebM)`
        : `${splatVisible} latar splat tidak ikut — splat bukan geometri mesh (ia tampil di render/poster/WebM)`]
    : [];
  const sculptNote = sculptExportNote(doc, locale);
  const sculptLost = sculptNote ? [sculptNote] : [];
  const splatIn = splatVisible
    ? [en ? `${splatVisible} splat backdrop(s) visible on stage are in this image/video`
        : `${splatVisible} latar splat yang tampil di panggung ikut gambar/video ini`]
    : [];
  const hiddenNote = m.hiddenObjects
    ? [en ? `${m.hiddenObjects} hidden object(s) left out` : `${m.hiddenObjects} objek tersembunyi tidak ikut`]
    : [];
  if (kind === 'glb' || kind === 'glb-animasi') {
    const animated = kind === 'glb-animasi';
    return { ...base,
      title: en ? (animated ? 'Animated GLB exported' : 'GLB exported')
        : (animated ? 'GLB beranimasi diekspor' : 'GLB diekspor'),
      included: [
        en ? `Geometry of ${m.visibleObjects} visible object(s), ≈${fmtNum(m.triangles, locale)} triangles`
          : `Geometri ${m.visibleObjects} objek tampil, ±${fmtNum(m.triangles, locale)} segitiga`,
        en ? 'Transforms and base PBR materials (color, roughness, metalness, textures)'
          : 'Transform dan bahan PBR dasar (warna, roughness, metalness, tekstur)',
        ...(animated && m.motionStates
          ? [en ? `${m.motionStates} object motion track(s) as glTF animation` : `${m.motionStates} track gerak objek sebagai animasi glTF`] : []),
        ...(animated && m.selectedClips
          ? [en ? `${m.selectedClips} selected imported clip(s)` : `${m.selectedClips} clip impor terpilih`] : []),
      ],
      lost: [
        en ? 'Lights, environment, background, and grid (the receiving viewer lights it its own way)'
          : 'Cahaya, environment, latar, dan grid (viewer penerima memberi cahaya sendiri)',
        ...(m.cameraStates
          ? [en ? 'Camera motion is not in the GLB — record WebM for that' : 'Gerak kamera tidak ikut GLB — rekam WebM untuk itu']
          : [en ? 'Camera angle is not stored in the GLB' : 'Sudut kamera tidak tersimpan di GLB']),
        ...(!animated && (m.motionStates || m.selectedClips)
          ? [en ? 'Motion/clips are not in this static GLB — use Animated GLB' : 'Gerak/clip tidak ikut GLB statis ini — pakai GLB Beranimasi'] : []),
        ...splatLost,
        ...sculptLost,
        ...hiddenNote,
      ] };
  }
  if (kind === 'stl') {
    return { ...base,
      title: en ? 'Print STL exported' : 'STL cetak diekspor',
      included: [
        en ? `Triangle surface of ${m.visibleObjects} visible object(s), ≈${fmtNum(m.triangles, locale)} triangles`
          : `Permukaan segitiga ${m.visibleObjects} objek tampil, ±${fmtNum(m.triangles, locale)} segitiga`,
        en ? 'Scale 1 unit = 1 cm (slicer reads millimeters)'
          : 'Skala 1 satuan = 1 cm (slicer membaca milimeter)',
      ],
      lost: [
        en ? 'No colors, materials, or textures — STL is shape only'
          : 'Tanpa warna, bahan, dan tekstur — STL hanya bentuk',
        en ? 'No animation, lights, or background' : 'Tanpa animasi, cahaya, dan latar',
        ...(m.openObjects
          ? [en ? `${m.openObjects} object(s) measured open — the slicer may complain` : `${m.openObjects} objek terukur terbuka — slicer bisa protes`]
          : []),
        ...splatLost,
        ...hiddenNote,
      ] };
  }
  if (kind === 'webm') {
    return { ...base,
      title: en ? 'WebM video recorded' : 'Video WebM direkam',
      included: [
        en ? 'What the stage showed: object motion and camera motion, lights and background included'
          : 'Yang terlihat di panggung: gerak objek dan gerak kamera, termasuk cahaya dan latar',
        ...splatIn,
      ],
      lost: [
        en ? 'No 3D model inside — it is a flat video, not editable geometry'
          : 'Tidak ada model 3D di dalamnya — ini video datar, bukan geometri yang bisa diedit',
        en ? 'Resolution follows the current stage size' : 'Resolusi mengikuti ukuran panggung saat ini',
      ] };
  }
  if (kind === 'paket-presentasi') {
    const hs = doc.hotspots?.length ?? 0;
    const vs = doc.variants?.length ?? 0;
    return { ...base,
      title: en ? 'Presentation package downloaded' : 'Paket presentasi diunduh',
      included: [
        en ? 'One self-contained HTML file: interactive poster, hotspot labels, and the GLB embedded (base64) — no CDN, no external assets, opens offline from a local file'
          : 'Satu berkas HTML mandiri: poster interaktif, label hotspot, dan GLB tertanam (base64) — tanpa CDN, tanpa aset eksternal, terbuka offline dari berkas lokal',
        en ? `${hs} hotspot(s) on the poster with dimension/material/price/assembly labels`
          : `${hs} hotspot di poster dengan label dimensi/bahan/harga/perakitan`,
        en ? `Geometry of ${m.visibleObjects} visible object(s) in the embedded GLB (downloadable from inside the package)`
          : `Geometri ${m.visibleObjects} objek tampil di GLB tertanam (bisa diunduh dari dalam paket)`,
      ],
      lost: [
        en ? 'The embedded GLB is the active variant only; other variants are recorded by name/data in the package — switch variants in the studio and export again for another look'
          : 'GLB tertanam hanya varian aktif; varian lain tercatat nama/datanya di paket — beralih varian di studio lalu ekspor lagi untuk tampilan lain',
        ...(vs ? [en ? `${vs} catalog variant(s) recorded in the package data` : `${vs} varian katalog tercatat di data paket`] : []),
        en ? 'The poster is one camera angle; the package has no live 3D viewer (that would need a bundled engine) — open the GLB in a viewer for orbiting'
          : 'Poster satu sudut kamera; paket tanpa viewer 3D langsung (itu butuh mesin terbundel) — buka GLB-nya di viewer untuk memutar',
        en ? 'Lights/environment/background are in the poster image, not in the embedded GLB'
          : 'Cahaya/environment/latar ada di gambar poster, bukan di GLB tertanam',
        ...splatLost,
        ...hiddenNote,
      ] };
  }
  if (kind === 'poster') {
    return { ...base,
      title: en ? 'Catalog poster downloaded' : 'Poster katalog diunduh',
      included: [
        en ? 'One catalog-ratio image from the current render (lights, environment, background included), ready for marketplace/social sharing'
          : 'Satu gambar rasio katalog dari render kini (cahaya, environment, latar ikut), siap marketplace/media sosial',
        ...splatIn,
      ],
      lost: [
        en ? 'No 3D model inside — a flat image; export GLB or the presentation package to keep the model'
          : 'Tidak ada model 3D di dalamnya — gambar datar; ekspor GLB atau paket presentasi untuk menyimpan modelnya',
        en ? 'Hotspot markers are not drawn on the poster image — they live on the stage and in the presentation package'
          : 'Penanda hotspot tidak digambar di gambar poster — ia hidup di panggung dan di paket presentasi',
      ] };
  }
  const format = kind === 'render-png' ? 'PNG' : 'WebP';
  return { ...base,
    title: en ? `${format} render downloaded` : `Render ${format} diunduh`,
    included: [
      en ? `One camera view with lights, environment, and ${doc.transparentBg ? 'transparent background' : 'background'}`
        : `Satu sudut kamera dengan cahaya, environment, dan ${doc.transparentBg ? 'latar transparan' : 'latar'}`,
      ...splatIn,
    ],
    lost: [
      en ? 'No 3D model inside — a flat image; export GLB to keep editing elsewhere'
        : 'Tidak ada model 3D di dalamnya — gambar datar; ekspor GLB untuk lanjut edit di tempat lain',
      ...(m.motionStates || m.cameraStates
        ? [en ? 'Motion is frozen in this still — WebM or Animated GLB carries it' : 'Gerak membeku di gambar ini — WebM atau GLB Beranimasi yang membawanya'] : []),
    ] };
}

export interface FormatRecommendation {
  kind: ExportKind; label: string; labelEn: string; reason: string; reasonEn: string;
}

/** Rekomendasi format per tujuan aktif (urutan = prioritas). */
export function recommendedFormats(goal: GoalId | null, doc: SceneDoc): FormatRecommendation[] {
  const hasMotion = (doc.states ?? []).some((s) => s.target !== MOTION_CAMERA)
    || doc.objects.some((o) => o.clip);
  const glb: FormatRecommendation = { kind: 'glb', label: 'GLB', labelEn: 'GLB',
    reason: 'model 3D utuh yang bisa dibuka viewer/Blender dan diedit lagi',
    reasonEn: 'the full 3D model, openable in viewers/Blender and editable again' };
  const glbAnim: FormatRecommendation = { kind: 'glb-animasi', label: 'GLB Beranimasi', labelEn: 'Animated GLB',
    reason: 'gerak objek ikut sebagai track glTF standar',
    reasonEn: 'object motion rides along as standard glTF tracks' };
  const stl: FormatRecommendation = { kind: 'stl', label: 'STL Cetak', labelEn: 'Print STL',
    reason: 'bentuk padat skala 1 satuan = 1 cm untuk slicer',
    reasonEn: 'solid shape at 1 unit = 1 cm for the slicer' };
  const render: FormatRecommendation = { kind: 'render-png', label: 'Render PNG', labelEn: 'PNG Render',
    reason: 'gambar bersih satu sudut untuk katalog/presentasi',
    reasonEn: 'a clean single-angle image for catalog/presentation' };
  const paket: FormatRecommendation = { kind: 'paket-presentasi', label: 'Paket Presentasi', labelEn: 'Presentation Package',
    reason: 'satu HTML mandiri berisi poster, hotspot, dan GLB tertanam tanpa CDN',
    reasonEn: 'one self-contained HTML with poster, hotspots, and embedded GLB, no CDN' };
  const poster: FormatRecommendation = { kind: 'poster', label: 'Poster Katalog', labelEn: 'Catalog Poster',
    reason: 'gambar rasio katalog dari render kini untuk marketplace/media sosial',
    reasonEn: 'a catalog-ratio image from the current render for marketplaces/social' };
  const webm: FormatRecommendation = { kind: 'webm', label: 'Video WebM', labelEn: 'WebM Video',
    reason: 'gerak objek + kamera terekam apa adanya untuk dibagikan',
    reasonEn: 'object + camera motion recorded as-is for sharing' };
  switch (goal) {
    case 'cetak-3d': return [stl, glb, render];
    case 'presentasi': return hasMotion ? [paket, glbAnim, poster] : [paket, poster, glb];
    case 'produk-umkm': return hasMotion ? [glbAnim, poster, glb] : [poster, glb, paket];
    case 'ruang-rumah': return [render, glb, webm];
    case 'karakter': return hasMotion ? [glbAnim, webm, render] : [glb, render, webm];
    case 'lab-belajar': return [glb, render, stl];
    case 'impor': return hasMotion ? [glbAnim, glb, render] : [glb, render, stl];
    default: return hasMotion ? [glbAnim, glb, render] : [glb, render, stl];
  }
}

// ---------------------------------------------------------------------------
// Fase 7 Advanced: presentasi hotspot/poster/paket + varian katalog.
// Pola: model-viewer/Vectary (hotspot permukaan, poster, paket mandiri)
// tanpa CDN: paket = satu HTML berisi poster + hotspot + GLB base64 +
// data presentasi, terbuka lokal offline. AR-ready checklist jujur per
// platform dari analyzer Fase 6 — tanpa janji Quick Look (butuh USDZ,
// studio tidak mengekspornya). Logika murni teruji Node; mesin hanya
// raycast permukaan + proyeksi penanda + render poster.
// ---------------------------------------------------------------------------

export type HotspotKind = 'dimensi' | 'bahan' | 'harga' | 'perakitan';

export const HOTSPOT_KINDS: { id: HotspotKind; icon: string; label: string; labelEn: string }[] = [
  { id: 'dimensi', icon: '📐', label: 'Dimensi', labelEn: 'Dimensions' },
  { id: 'bahan', icon: '🧱', label: 'Bahan', labelEn: 'Material' },
  { id: 'harga', icon: '🏷', label: 'Harga', labelEn: 'Price' },
  { id: 'perakitan', icon: '🔧', label: 'Langkah perakitan', labelEn: 'Assembly step' },
];

export const MAX_HOTSPOTS = 24;

export interface HotspotDoc {
  id: string;
  objectId: string;
  kind: HotspotKind;
  /** Titik di permukaan, koordinat lokal objek — ikut saat objek bergerak. */
  local: [number, number, number];
  /** Normal permukaan lokal (opsional): penanda diredupkan saat membelakangi kamera. */
  normal?: [number, number, number];
  title: string;
  titleEn: string;
  body: string;
  bodyEn: string;
}

const hotspotKindLabel = (kind: HotspotKind, locale: StudioLocale) => {
  const def = HOTSPOT_KINDS.find((k) => k.id === kind) ?? HOTSPOT_KINDS[0];
  return locale === 'en' ? def.labelEn : def.label;
};

/** Hotspot baru di titik permukaan objek; judul awal dari nama objek. */
export function makeHotspot(
  obj: ObjectDoc, kind: HotspotKind, local: [number, number, number],
  locale: StudioLocale = 'id', normal?: [number, number, number],
): HotspotDoc {
  const label = hotspotKindLabel(kind, locale);
  const labelLain = hotspotKindLabel(kind, locale === 'en' ? 'id' : 'en');
  return {
    id: newId('hotspot'),
    objectId: obj.id,
    kind,
    local: [...local] as [number, number, number],
    ...(normal && isNum3v(normal) ? { normal: [...normal] as [number, number, number] } : {}),
    title: locale === 'en' ? `${labelLain}: ${obj.name}` : `${label}: ${obj.name}`,
    titleEn: locale === 'en' ? `${label}: ${obj.name}` : `${labelLain}: ${obj.name}`,
    body: '', bodyEn: '',
  };
}

/** Jepit hotspot dari proyek/JSON; yatim & bentuk rusak dibuang. */
export function normalizeHotspots(raw: unknown, doc: SceneDoc): HotspotDoc[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(doc.objects.map((o) => o.id));
  const out: HotspotDoc[] = [];
  const teks = (v: unknown, maks: number) =>
    typeof v === 'string' ? v.slice(0, maks) : '';
  for (const item of raw.slice(0, MAX_HOTSPOTS)) {
    const h = item as HotspotDoc;
    if (!h || typeof h !== 'object') continue;
    if (typeof h.objectId !== 'string' || !ids.has(h.objectId)) continue;
    if (!HOTSPOT_KINDS.some((k) => k.id === h.kind)) continue;
    if (!isNum3v(h.local)) continue;
    const cap = (v: number) => Math.min(50, Math.max(-50, v));
    out.push({
      id: typeof h.id === 'string' && h.id ? h.id.slice(0, 64) : newId('hotspot'),
      objectId: h.objectId,
      kind: h.kind,
      local: [cap(h.local[0]), cap(h.local[1]), cap(h.local[2])],
      ...(isNum3v(h.normal)
        ? { normal: h.normal.map((v) => Math.min(1, Math.max(-1, v))) as [number, number, number] }
        : {}),
      title: teks(h.title, 80) || 'Hotspot',
      titleEn: teks(h.titleEn, 80),
      body: teks(h.body, 400),
      bodyEn: teks(h.bodyEn, 400),
    });
  }
  return out;
}

/** Teks dimensi otomatis dari bounds dunia objek (satuan scene). */
export function hotspotDimensionText(
  bounds: { min: [number, number, number]; max: [number, number, number] } | null,
  locale: StudioLocale = 'id',
): string {
  if (!bounds) {
    return locale === 'en'
      ? 'Dimensions not measurable yet — open the Check tab to measure the mesh.'
      : 'Dimensi tidak terukur — buka tab Periksa untuk mengukur mesh-nya.';
  }
  const size = [0, 1, 2].map((i) => Math.abs(bounds.max[i] - bounds.min[i]));
  const teks = size.map((v) => fmtDec(v, locale, 2)).join(' × ');
  return locale === 'en'
    ? `${teks} scene units (width × height × depth, measured from the object bounds)`
    : `${teks} satuan scene (lebar × tinggi × kedalaman, diukur dari bounds objek)`;
}

/** Isi hotspot yang ditampilkan: dimensi dihitung segar, lain dari dokumen. */
export function hotspotDisplayBody(
  hotspot: HotspotDoc,
  bounds: { min: [number, number, number]; max: [number, number, number] } | null,
  locale: StudioLocale = 'id',
): string {
  if (hotspot.kind === 'dimensi') {
    const auto = hotspotDimensionText(bounds, locale);
    const catatan = locale === 'en' ? hotspot.bodyEn || hotspot.body : hotspot.body;
    return catatan ? `${auto}\n${catatan}` : auto;
  }
  return locale === 'en' ? hotspot.bodyEn || hotspot.body : hotspot.body;
}

export const hotspotDisplayTitle = (h: HotspotDoc, locale: StudioLocale = 'id'): string =>
  locale === 'en' ? h.titleEn || h.title : h.title;

// --- Varian warna/bahan katalog ----------------------------------------------
// Satu varian = potret tampilan: bahan skalar tiap objek (tanpa tekstur
// Blob — tekstur lokal tetap milik objek dan tidak terhapus saat beralih)
// + environment/style/latar/cahaya/mode tampilan. Serializable penuh.

export const MAX_VARIANTS = 12;

export interface VariantMaterial {
  color: string; roughness: number; metalness: number; opacity: number;
  emissive: string; emissiveIntensity: number;
  custom?: boolean; presetId?: string;
}

export interface VariantDoc {
  id: string;
  name: string;
  materials: Record<string, VariantMaterial>;
  environment: EnvironmentDoc;
  style?: StyleId;
  background: string;
  transparentBg: boolean;
  exposure: number;
  sunIntensity: number;
  hemiIntensity: number;
  grid: boolean;
  shadows: boolean;
  view: ViewDoc;
}

const variantMaterialOf = (m: MaterialDoc): VariantMaterial => ({
  color: m.color, roughness: m.roughness, metalness: m.metalness,
  opacity: m.opacity, emissive: m.emissive,
  emissiveIntensity: m.emissiveIntensity,
  ...(m.custom !== undefined ? { custom: m.custom } : {}),
  ...(m.presetId ? { presetId: m.presetId } : {}),
});

/** Tangkap tampilan kini sebagai varian katalog bernama. */
export function captureVariant(doc: SceneDoc, name: string): VariantDoc {
  const materials: Record<string, VariantMaterial> = {};
  for (const o of doc.objects) {
    if (o.kind !== 'group') materials[o.id] = variantMaterialOf(o.material);
  }
  return {
    id: newId('varian'),
    name: name.slice(0, 60) || 'Varian',
    materials,
    environment: normalizeEnvironment(doc.environment ?? defaultEnvironment()),
    ...(doc.style ? { style: doc.style } : {}),
    background: doc.background,
    transparentBg: doc.transparentBg,
    exposure: doc.exposure,
    sunIntensity: doc.sunIntensity,
    hemiIntensity: doc.hemiIntensity,
    grid: doc.grid,
    shadows: doc.shadows,
    view: normalizeView(doc.view),
  };
}

/** Beralih varian satu ketuk; false bila id tidak dikenal. */
export function applyVariant(doc: SceneDoc, variantId: string): boolean {
  const v = doc.variants?.find((x) => x.id === variantId);
  if (!v) return false;
  for (const o of doc.objects) {
    const m = v.materials[o.id];
    if (!m) continue;
    // Tekstur Blob + namanya dipertahankan: varian hanya bahan skalar.
    o.material = {
      ...m,
      texture: o.material.texture ?? null,
      textureName: o.material.textureName ?? '',
    };
  }
  doc.environment = normalizeEnvironment(v.environment);
  if (v.style) doc.style = v.style; else delete doc.style;
  doc.background = v.background;
  doc.transparentBg = v.transparentBg;
  doc.exposure = v.exposure;
  doc.sunIntensity = v.sunIntensity;
  doc.hemiIntensity = v.hemiIntensity;
  doc.grid = v.grid;
  doc.shadows = v.shadows;
  doc.view = normalizeView(v.view);
  doc.activeVariantId = v.id;
  return true;
}

const WARNA_RE = /^#[0-9a-f]{6}$/i;
const warnaSah = (v: unknown, fallback: string) =>
  typeof v === 'string' && WARNA_RE.test(v) ? v : fallback;

/** Jepit varian dari proyek/JSON; rusak dibuang, bahan yatim dibuang. */
export function normalizeVariants(raw: unknown, doc: SceneDoc): VariantDoc[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(doc.objects.map((o) => o.id));
  const out: VariantDoc[] = [];
  for (const item of raw.slice(0, MAX_VARIANTS)) {
    const v = item as VariantDoc;
    if (!v || typeof v !== 'object' || typeof v.name !== 'string' || !v.name) continue;
    if (!v.materials || typeof v.materials !== 'object') continue;
    const materials: Record<string, VariantMaterial> = {};
    for (const [objectId, m] of Object.entries(v.materials)) {
      if (!ids.has(objectId) || !m || typeof m !== 'object') continue;
      const mm = m as VariantMaterial;
      materials[objectId] = {
        color: warnaSah(mm.color, '#3b82f6'),
        roughness: clampNum(mm.roughness, 0, 1, 0.45),
        metalness: clampNum(mm.metalness, 0, 1, 0.05),
        opacity: clampNum(mm.opacity, 0.05, 1, 1),
        emissive: warnaSah(mm.emissive, '#000000'),
        emissiveIntensity: clampNum(mm.emissiveIntensity, 0, 4, 0),
        ...(mm.custom !== undefined ? { custom: mm.custom === true } : {}),
        ...(typeof mm.presetId === 'string' && materialPresetById(mm.presetId)
          ? { presetId: mm.presetId } : {}),
      };
    }
    out.push({
      id: typeof v.id === 'string' && v.id ? v.id.slice(0, 64) : newId('varian'),
      name: v.name.slice(0, 60),
      materials,
      environment: normalizeEnvironment(v.environment),
      ...(STYLE_PRESETS.some((s) => s.id === v.style) ? { style: v.style } : {}),
      background: warnaSah(v.background, '#11151c'),
      transparentBg: v.transparentBg === true,
      exposure: clampNum(v.exposure, 0.2, 2.5, 1),
      sunIntensity: clampNum(v.sunIntensity, 0, 6, 2.2),
      hemiIntensity: clampNum(v.hemiIntensity, 0, 4, 0.9),
      grid: v.grid !== false,
      shadows: v.shadows !== false,
      view: normalizeView(v.view),
    });
  }
  return out;
}

// --- Paket presentasi mandiri -------------------------------------------------
// Pilihan terukur: HTML tunggal (bukan ZIP) agar penerima langsung
// membuka presentasi tanpa ekstrak; GLB + poster tertanam base64
// (+1/3 ukuran, dilabeli di UI). Tanpa aset eksternal/CDN, CSS/JS
// inline saja — CSP-safe dibuka lokal (file://) maupun dihosting.
// Viewer 3D langsung TIDAK dibundel (mesin three.js ratusan KB);
// GLB bisa diunduh dari dalam paket untuk dibuka di viewer/AR.

export interface PackageHotspot {
  n: number; kindLabel: string; title: string; body: string;
  /** Posisi penanda di poster, persen 0..100 (proyeksi kamera ekspor). */
  xPct: number; yPct: number;
}

export interface PresentationPackageInput {
  title: string;
  locale: StudioLocale;
  posterDataUri: string;
  glbBase64: string;
  glbFileName: string;
  hotspots: PackageHotspot[];
  variants: { name: string }[];
  activeVariantName: string | null;
  /** Data presentasi serializable (hotspot/varian) tertanam sebagai JSON. */
  data: unknown;
}

/** Perkiraan byte paket: base64 GLB+poster (+1/3) + kerangka HTML. */
export function presentationPackageEstimate(glbBytes: number, posterBytes: number): number {
  return Math.ceil((glbBytes + posterBytes) * 4 / 3) + 4096;
}

const escHtml = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Bangun HTML paket presentasi mandiri (tanpa aset eksternal). */
export function buildPresentationPackage(input: PresentationPackageInput): string {
  const en = input.locale === 'en';
  const t = {
    unduhGlb: en ? 'Download GLB model' : 'Unduh model GLB',
    hotspot: en ? 'Hotspots' : 'Hotspot',
    varian: en ? 'Catalog variants' : 'Varian katalog',
    varianAktif: en ? 'active in this package' : 'aktif di paket ini',
    catatan: en
      ? 'Self-contained presentation package made locally in Studio 3D (arc.ai.id) — no upload, no CDN. The poster is one camera angle; download the GLB to orbit it in a 3D viewer or AR app. The embedded GLB is the active variant; other variants are recorded below by name.'
      : 'Paket presentasi mandiri dibuat lokal di Studio 3D (arc.ai.id) — tanpa unggah, tanpa CDN. Poster adalah satu sudut kamera; unduh GLB-nya untuk memutar di viewer 3D atau aplikasi AR. GLB tertanam adalah varian aktif; varian lain tercatat namanya di bawah.',
    ketuk: en ? 'Tap a numbered marker on the poster.' : 'Ketuk penanda bernomor di poster.',
  };
  const jepit = (v: number) => Math.min(100, Math.max(0, Number.isFinite(v) ? v : 50));
  const hotspots = input.hotspots.map((h) => ({
    ...h, xPct: Math.round(jepit(h.xPct) * 10) / 10, yPct: Math.round(jepit(h.yPct) * 10) / 10,
  }));
  const penanda = hotspots.map((h) =>
    `<button type="button" class="dot" style="left:${h.xPct}%;top:${h.yPct}%" data-hotspot="${h.n}" aria-label="${escHtml(h.title)}">${h.n}</button>`,
  ).join('');
  const daftar = hotspots.map((h) =>
    `<li><button type="button" data-hotspot="${h.n}"><b>${h.n}. ${escHtml(h.title)}</b> <span class="kind">${escHtml(h.kindLabel)}</span></button><p>${escHtml(h.body)}</p></li>`,
  ).join('');
  const varian = input.variants.map((v) =>
    `<li>${escHtml(v.name)}${input.activeVariantName === v.name ? ` <span class="kind">${t.varianAktif}</span>` : ''}</li>`,
  ).join('');
  const jsonAman = JSON.stringify(input.data ?? {})
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  return `<!DOCTYPE html>
<html lang="${en ? 'en' : 'id'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(input.title)}</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#10141b;color:#eef2f7}
main{max-width:880px;margin:0 auto;padding:16px}
h1{font-size:1.35rem;margin:.2rem 0 .6rem}
.stage{position:relative;border-radius:14px;overflow:hidden;background:#1a212d}
.stage img{display:block;width:100%;height:auto}
.dot{position:absolute;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;border:2px solid #fff;background:#2563eb;color:#fff;font-weight:800;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.45)}
.dot[aria-pressed="true"]{background:#f59e0b;color:#1f2937}
.detail{min-height:3.2rem;background:#1a212d;border:1px solid #2b3648;border-radius:12px;padding:12px;margin:12px 0}
.detail b{display:block;margin-bottom:4px}
.detail p{margin:0;white-space:pre-line;color:#c6d2e0;line-height:1.5}
button.unduh{display:block;width:100%;min-height:52px;border:0;border-radius:12px;background:#2563eb;color:#fff;font:inherit;font-weight:800;cursor:pointer}
ul{padding-left:1.1rem;line-height:1.55}
li button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;text-align:left;padding:2px 0}
li p{margin:.15rem 0 .6rem;color:#c6d2e0;white-space:pre-line}
.kind{color:#93c5fd;font-size:.85em}
.note{color:#93a4ba;font-size:.88rem;line-height:1.55}
</style>
</head>
<body>
<main>
<h1>${escHtml(input.title)}</h1>
<div class="stage"><img src="${input.posterDataUri}" alt="${escHtml(input.title)}">${penanda}</div>
<div class="detail" id="detail"><b>${t.hotspot}</b><p>${t.ketuk}</p></div>
<button type="button" class="unduh" id="unduh-glb">⬇ ${t.unduhGlb} (${escHtml(input.glbFileName)})</button>
${hotspots.length ? `<h2>${t.hotspot}</h2><ul>${daftar}</ul>` : ''}
${input.variants.length ? `<h2>${t.varian}</h2><ul>${varian}</ul>` : ''}
<p class="note">${t.catatan}</p>
</main>
<script type="application/json" id="data-presentasi">${jsonAman}</script>
<script>
var HOTSPOT=${JSON.stringify(hotspots).replace(/</g, '\\u003c')};
var GLB_B64="${input.glbBase64}";
var GLB_NAMA=${JSON.stringify(input.glbFileName)};
function pilih(n){
  var h=null;for(var i=0;i<HOTSPOT.length;i++)if(HOTSPOT[i].n===n)h=HOTSPOT[i];
  if(!h)return;
  var d=document.getElementById('detail');
  d.innerHTML='';
  var b=document.createElement('b');b.textContent=h.n+'. '+h.title+' ('+h.kindLabel+')';
  var p=document.createElement('p');p.textContent=h.body;
  d.appendChild(b);d.appendChild(p);
  var dots=document.querySelectorAll('.dot');
  for(var j=0;j<dots.length;j++)dots[j].setAttribute('aria-pressed',String(Number(dots[j].getAttribute('data-hotspot'))===n));
}
document.addEventListener('click',function(e){
  var el=e.target.closest?e.target.closest('[data-hotspot]'):null;
  if(el)pilih(Number(el.getAttribute('data-hotspot')));
});
document.getElementById('unduh-glb').addEventListener('click',function(){
  var bin=atob(GLB_B64);var bytes=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  var url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
  var a=document.createElement('a');a.href=url;a.download=GLB_NAMA;a.click();
  setTimeout(function(){URL.revokeObjectURL(url)},4000);
});
if(HOTSPOT.length)pilih(HOTSPOT[0].n);
</script>
</body>
</html>
`;
}

// --- Checklist AR-ready jujur per platform ------------------------------------
// Dari metrik analyzer Fase 6. Android Scene Viewer & WebXR membaca GLB;
// iOS Quick Look membaca USDZ yang TIDAK diekspor studio — dinyatakan
// belum, bukan dijanjikan. Satuan GLB = meter di viewer AR.

export type ArPlatformId = 'android-scene-viewer' | 'ios-quick-look' | 'webxr' | 'katalog-web';

export interface ArCheckItem {
  status: 'ok' | 'perhatian' | 'belum';
  text: string; textEn: string;
}

export interface ArPlatformCheck {
  id: ArPlatformId;
  label: string; labelEn: string;
  items: ArCheckItem[];
}

export function arChecklist(
  doc: SceneDoc, infos: ObjectMeshInfo[], locale: StudioLocale = 'id',
): ArPlatformCheck[] {
  const report = analyzeScene(doc, infos, locale);
  const m = report.metrics;
  const tri = fmtNum(m.triangles, locale);
  const ukuran = formatBytes(m.estGlbBytes, locale);
  const maxDim = Math.max(...m.size, 0);
  const item = (status: ArCheckItem['status'], text: string, textEn: string): ArCheckItem =>
    ({ status, text, textEn });
  const segitigaItem = m.triangles > 500000
    ? item('perhatian',
      `${tri} segitiga — berat untuk AR di HP; reduksi segitiga di tab Periksa dulu.`,
      `${tri} triangles — heavy for phone AR; reduce triangles in the Check tab first.`)
    : m.triangles > 150000
      ? item('perhatian',
        `${tri} segitiga — jalan di HP menengah, lebih mulus di bawah 150 ribu.`,
        `${tri} triangles — fine on mid-range phones, smoother under 150k.`)
      : item('ok',
        `${tri} segitiga — ringan untuk AR HP.`,
        `${tri} triangles — light for phone AR.`);
  const ukuranItem = m.estGlbBytes > 15 * 1024 * 1024
    ? item('perhatian',
      `Perkiraan GLB ${ukuran} — unduhan AR lambat di data seluler; kompres tekstur/reduksi dulu.`,
      `Estimated GLB ${ukuran} — slow AR download on mobile data; compress textures/reduce first.`)
    : item('ok',
      `Perkiraan GLB ${ukuran} — wajar diunduh untuk AR/katalog.`,
      `Estimated GLB ${ukuran} — reasonable to download for AR/catalog.`);
  const skalaItem = maxDim > 0 && (maxDim < 0.05 || maxDim > 10)
    ? item('perhatian',
      `Ukuran scene ${fmtDec(maxDim, locale)} satuan; GLB dibaca viewer AR sebagai meter — model bisa tampil raksasa/mungil. Normalisasi skala di tab Periksa.`,
      `Scene size ${fmtDec(maxDim, locale)} units; AR viewers read GLB units as meters — the model may appear giant/tiny. Normalize scale in the Check tab.`)
    : item('ok',
      `Ukuran scene ${fmtDec(maxDim, locale)} satuan ≈ meter di viewer AR — periksa tetap di perangkat tujuan.`,
      `Scene size ${fmtDec(maxDim, locale)} units ≈ meters in AR viewers — still verify on the target device.`);
  const teksturItem = m.maxTextureDim > 2048
    ? item('perhatian',
      `Tekstur maks ${fmtNum(m.maxTextureDim, locale)}px — sebagian HP AR membatasi 2048px; kompres tekstur di tab Periksa.`,
      `Max texture ${fmtNum(m.maxTextureDim, locale)}px — some AR phones cap at 2048px; compress textures in the Check tab.`)
    : item('ok',
      m.textureCount
        ? `Tekstur maks ${fmtNum(m.maxTextureDim, locale)}px — aman untuk HP AR umumnya.`
        : 'Tanpa tekstur gambar — bahan warna/PBR saja, paling ringan.',
      m.textureCount
        ? `Max texture ${fmtNum(m.maxTextureDim, locale)}px — safe for typical AR phones.`
        : 'No image textures — color/PBR materials only, the lightest case.');
  const animasiItem = m.motionStates || m.selectedClips
    ? item('ok',
      'Animasi ikut GLB Beranimasi sebagai track glTF; ekspor itu (bukan GLB statis) untuk AR bergerak.',
      'Animation rides in the Animated GLB as glTF tracks; export that (not the static GLB) for moving AR.')
    : item('ok',
      'Tanpa animasi — model diam di AR, sesuai ekspor GLB statis.',
      'No animation — the model stands still in AR, matching the static GLB export.');
  return [
    {
      id: 'android-scene-viewer',
      label: 'Android — Scene Viewer (GLB)', labelEn: 'Android — Scene Viewer (GLB)',
      items: [
        item('ok',
          'Format cocok: ekspor GLB studio dibaca Scene Viewer Android langsung.',
          'Format matches: studio GLB exports open directly in Android Scene Viewer.'),
        segitigaItem, ukuranItem, skalaItem, teksturItem, animasiItem,
      ],
    },
    {
      id: 'ios-quick-look',
      label: 'iPhone/iPad — Quick Look (USDZ)', labelEn: 'iPhone/iPad — Quick Look (USDZ)',
      items: [
        item('belum',
          'Belum bisa langsung: Quick Look membaca USDZ, dan studio ini tidak mengekspor USDZ. GLB tetap bisa dibuka di aplikasi viewer iOS pihak ketiga, tapi itu bukan Quick Look bawaan.',
          'Not directly yet: Quick Look reads USDZ, and this studio does not export USDZ. The GLB still opens in third-party iOS viewer apps, but that is not built-in Quick Look.'),
        segitigaItem, skalaItem,
        item('perhatian',
          'Jalur jujur hari ini untuk iOS: bagikan paket presentasi (poster+hotspot+GLB) atau konversi GLB→USDZ di alat lain lalu periksa hasilnya sendiri.',
          'Honest path for iOS today: share the presentation package (poster+hotspots+GLB), or convert GLB→USDZ in another tool and verify the result yourself.'),
      ],
    },
    {
      id: 'webxr',
      label: 'WebXR — browser AR', labelEn: 'WebXR — browser AR',
      items: [
        item('perhatian',
          'GLB cocok untuk viewer WebXR, tapi studio tidak menyediakan halaman AR WebXR terhosting (zero-upload, tanpa server). GLB/paket harus dihosting sendiri di HTTPS olehmu.',
          'The GLB fits WebXR viewers, but the studio provides no hosted WebXR AR page (zero-upload, no server). You must host the GLB/package yourself over HTTPS.'),
        segitigaItem, ukuranItem, skalaItem,
      ],
    },
    {
      id: 'katalog-web',
      label: 'Katalog/web — GLB + poster + paket', labelEn: 'Catalog/web — GLB + poster + package',
      items: [
        item('ok',
          'Poster katalog + paket presentasi mandiri siap dibagikan tanpa server; GLB untuk viewer katalog yang mendukungnya.',
          'Catalog poster + self-contained presentation package share without a server; GLB for catalog viewers that support it.'),
        ukuranItem, teksturItem,
        item(m.visibleObjects ? 'ok' : 'belum',
          m.visibleObjects
            ? `${m.visibleObjects} objek tampil ikut ekspor; objek tersembunyi tidak ikut.`
            : 'Belum ada objek tampil — katalog akan kosong.',
          m.visibleObjects
            ? `${m.visibleObjects} visible object(s) export; hidden objects do not.`
            : 'No visible objects yet — the catalog would be empty.'),
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// Fase 9 Advanced: sculpt ringan + paint vertex (gerbang probe 2026-12-24:
// dab <1,2 ms, normal parsial 2,7 ms, raycast proksi 2,2 ms pada bola
// 55,6 rb segitiga throttle CPU 4x — layak; raycast penuh 17-23 ms dan
// normal penuh 18-30 ms ditolak, diganti proksi + normal parsial).
// Logika murni atas array posisi/indeks/warna; mesin three.js memegang
// sesi + raycast proksi. Hasil jadi objek kind 'mesh' (GLB serializable
// di proyek, warna verteks COLOR_0 ikut GLB/render/STL-bentuk).
// Batas jujur: bukan Nomad — tanpa dyntopo/multires/voxel remesh;
// UV/tekstur/clip objek asal lepas saat pertama masuk sculpt (dinyatakan
// UI), kasar/logam per-verteks ikut proyek+render tapi tidak ikut GLB.
// ---------------------------------------------------------------------------

export type SculptBrushId = 'haluskan' | 'kembungkan' | 'ratakan' | 'cubit' | 'tarik';
export type PaintToolId = 'warna' | 'kasar' | 'logam' | 'hapus-cat' | 'masker';

/** Batas keras segitiga satu objek sculpt (probe: 55 rb nyaman, 120 rb langit-langit HP). */
export const MAX_SCULPT_TRIANGLES = 120000;

export const SCULPT_BRUSHES: { id: SculptBrushId; icon: string; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { id: 'kembungkan', icon: '⬆', label: 'Kembungkan', labelEn: 'Inflate',
    desc: 'Dorong permukaan keluar sepanjang normalnya.', descEn: 'Push the surface out along its normal.' },
  { id: 'haluskan', icon: '≈', label: 'Haluskan', labelEn: 'Smooth',
    desc: 'Ratakan tonjolan ke tetangga verteksnya.', descEn: 'Relax bumps toward neighboring vertices.' },
  { id: 'ratakan', icon: '▭', label: 'Ratakan', labelEn: 'Flatten',
    desc: 'Tarik permukaan menuju bidang datar kuas.', descEn: 'Pull the surface toward the brush plane.' },
  { id: 'cubit', icon: '◎', label: 'Cubit', labelEn: 'Pinch',
    desc: 'Jepit verteks menuju pusat kuas (tepi tajam).', descEn: 'Pinch vertices toward the brush center (sharp edge).' },
  { id: 'tarik', icon: '✥', label: 'Tarik', labelEn: 'Grab',
    desc: 'Seret permukaan mengikuti gerakan jari/mouse.', descEn: 'Drag the surface along your finger/mouse movement.' },
];

export const PAINT_TOOLS: { id: PaintToolId; icon: string; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { id: 'warna', icon: '🎨', label: 'Cat warna', labelEn: 'Paint color',
    desc: 'Warna per-verteks; ikut GLB sebagai COLOR_0.', descEn: 'Per-vertex color; exports to GLB as COLOR_0.' },
  { id: 'kasar', icon: '◐', label: 'Cat kasar', labelEn: 'Paint roughness',
    desc: 'Kekasaran per-verteks (proyek+render; tidak ikut GLB).', descEn: 'Per-vertex roughness (project+render; not in GLB).' },
  { id: 'logam', icon: '✦', label: 'Cat logam', labelEn: 'Paint metalness',
    desc: 'Logam per-verteks (proyek+render; tidak ikut GLB).', descEn: 'Per-vertex metalness (project+render; not in GLB).' },
  { id: 'hapus-cat', icon: '⌫', label: 'Hapus cat', labelEn: 'Erase paint',
    desc: 'Kembalikan warna putih + kasar/logam bahan.', descEn: 'Restore white color + material roughness/metalness.' },
  { id: 'masker', icon: '▦', label: 'Masker', labelEn: 'Mask',
    desc: 'Lukis area terlindung: sculpt/cat tidak mengubahnya.', descEn: 'Paint a protected area sculpt/paint cannot change.' },
];

/** Palet cat sentuh (warna pertama = pilihan awal). */
export const PAINT_PALETTE = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#14b8a6',
  '#0ea5e9', '#3b82f6', '#8b5cf6', '#ec4899', '#a4713b', '#f8fafc',
  '#94a3b8', '#334155', '#111827',
];

/** Target remesh per tujuan; angka dari registry, bukan teks bebas. */
export const REMESH_TARGETS: { id: string; triangles: number; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { id: 'ringan', triangles: 8000, label: 'Ringan ±8 rb', labelEn: 'Light ±8k',
    desc: 'HP kentang / katalog web; detail halus melunak.', descEn: 'Low-end phones / web catalog; fine detail softens.' },
  { id: 'sedang', triangles: 25000, label: 'Sedang ±25 rb', labelEn: 'Medium ±25k',
    desc: 'Seimbang untuk sculpt + GLB umum.', descEn: 'Balanced for sculpting + general GLB.' },
  { id: 'detail', triangles: 60000, label: 'Detail ±60 rb', labelEn: 'Detail ±60k',
    desc: 'Cetak 3D / detail dekat; berkas + riwayat lebih berat.', descEn: '3D printing / close detail; heavier file + history.' },
];

/** Mesh sesi sculpt: terindeks + terlas, atribut per-verteks opsional. */
export interface MeshData {
  positions: Float32Array;
  index: Uint32Array;
  colors: Float32Array | null;
  rough: Float32Array | null;
  metal: Float32Array | null;
  mask: Float32Array | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Falloff kuas halus (smoothstep dari tepi ke pusat). */
export const brushFalloff = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/**
 * Las verteks seposisi jadi mesh terindeks (impor STL/ekstrusi non-indexed
 * dan jahitan primitif menyatu, jadi sculpt tidak merobek permukaan).
 * Warna verteks pertama yang menang per posisi las.
 */
export function weldMesh(
  positions: ArrayLike<number>,
  index: ArrayLike<number> | null,
  colors?: ArrayLike<number> | null,
): MeshData {
  const vertCount = Math.floor(positions.length / 3);
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < vertCount; v++) {
    for (let i = 0; i < 3; i++) {
      const x = positions[v * 3 + i];
      if (x < min[i]) min[i] = x;
      if (x > max[i]) max[i] = x;
    }
  }
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const quant = diag / 200000;
  const weld = new Map<string, number>();
  const remap = new Uint32Array(vertCount);
  const outPos: number[] = [];
  const outCol: number[] = [];
  for (let v = 0; v < vertCount; v++) {
    const key = `${Math.round(positions[v * 3] / quant)},${Math.round(positions[v * 3 + 1] / quant)},${Math.round(positions[v * 3 + 2] / quant)}`;
    let id = weld.get(key);
    if (id === undefined) {
      id = outPos.length / 3;
      weld.set(key, id);
      outPos.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
      if (colors) outCol.push(colors[v * 3] ?? 1, colors[v * 3 + 1] ?? 1, colors[v * 3 + 2] ?? 1);
    }
    remap[v] = id;
  }
  const triCount = index ? Math.floor(index.length / 3) : Math.floor(vertCount / 3);
  const outIdx: number[] = [];
  for (let t = 0; t < triCount; t++) {
    const a = remap[index ? index[t * 3] : t * 3];
    const b = remap[index ? index[t * 3 + 1] : t * 3 + 1];
    const c = remap[index ? index[t * 3 + 2] : t * 3 + 2];
    if (a !== b && b !== c && a !== c) outIdx.push(a, b, c);
  }
  return {
    positions: new Float32Array(outPos),
    index: new Uint32Array(outIdx),
    colors: colors ? new Float32Array(outCol) : null,
    rough: null, metal: null, mask: null,
  };
}

/** Tetangga verteks + daftar segitiga per verteks (sekali per sesi/remesh). */
export function meshAdjacency(index: Uint32Array, vertCount: number):
  { neighbors: number[][]; vertTris: number[][] } {
  const sets = Array.from({ length: vertCount }, () => new Set<number>());
  const vertTris: number[][] = Array.from({ length: vertCount }, () => []);
  for (let t = 0; t < index.length / 3; t++) {
    const a = index[t * 3]; const b = index[t * 3 + 1]; const c = index[t * 3 + 2];
    sets[a].add(b); sets[a].add(c);
    sets[b].add(a); sets[b].add(c);
    sets[c].add(a); sets[c].add(b);
    vertTris[a].push(t); vertTris[b].push(t); vertTris[c].push(t);
  }
  return { neighbors: sets.map((s) => [...s]), vertTris };
}

export interface SculptDab {
  brush: SculptBrushId;
  center: [number, number, number];
  normal: [number, number, number];
  radius: number;
  /** kembungkan: jarak maks per dab; lain: faktor 0..1. */
  strength: number;
  /** tarik: vektor seret ruang lokal sejak dab sebelumnya. */
  drag?: [number, number, number];
  /** Diisi verteks dalam radius (untuk normal parsial). */
  collect?: number[];
}

/**
 * Satu dab sculpt (mutasi posisi). Simetri X = pemanggil memanggil dua
 * kali dengan pusat/normal/seret tercermin. Masker 1 = terlindung penuh.
 * Mengembalikan jumlah verteks dalam radius.
 */
export function applySculptDab(
  mesh: MeshData,
  adjacency: { neighbors: number[][] },
  dab: SculptDab,
): number {
  const p = mesh.positions;
  const vertCount = p.length / 3;
  const [cx, cy, cz] = dab.center;
  const r2 = dab.radius * dab.radius;
  const src = dab.brush === 'haluskan' ? new Float32Array(p) : p;
  let affected = 0;
  for (let v = 0; v < vertCount; v++) {
    const dx = src[v * 3] - cx; const dy = src[v * 3 + 1] - cy; const dz = src[v * 3 + 2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    affected += 1;
    dab.collect?.push(v);
    const protect = mesh.mask ? 1 - clamp01(mesh.mask[v]) : 1;
    if (protect <= 0) continue;
    const f = brushFalloff(1 - Math.sqrt(d2) / dab.radius) * protect;
    if (f <= 0) continue;
    if (dab.brush === 'kembungkan') {
      const s = dab.strength * f;
      p[v * 3] += dab.normal[0] * s;
      p[v * 3 + 1] += dab.normal[1] * s;
      p[v * 3 + 2] += dab.normal[2] * s;
    } else if (dab.brush === 'haluskan') {
      const nb = adjacency.neighbors[v];
      if (!nb.length) continue;
      let ax = 0; let ay = 0; let az = 0;
      for (const n of nb) { ax += src[n * 3]; ay += src[n * 3 + 1]; az += src[n * 3 + 2]; }
      const s = clamp01(dab.strength) * f;
      p[v * 3] += (ax / nb.length - src[v * 3]) * s;
      p[v * 3 + 1] += (ay / nb.length - src[v * 3 + 1]) * s;
      p[v * 3 + 2] += (az / nb.length - src[v * 3 + 2]) * s;
    } else if (dab.brush === 'ratakan') {
      const dist = (cx - p[v * 3]) * dab.normal[0]
        + (cy - p[v * 3 + 1]) * dab.normal[1]
        + (cz - p[v * 3 + 2]) * dab.normal[2];
      const s = dist * clamp01(dab.strength) * f;
      p[v * 3] += dab.normal[0] * s;
      p[v * 3 + 1] += dab.normal[1] * s;
      p[v * 3 + 2] += dab.normal[2] * s;
    } else if (dab.brush === 'cubit') {
      const s = Math.min(0.9, clamp01(dab.strength)) * f * 0.6;
      p[v * 3] += (cx - p[v * 3]) * s;
      p[v * 3 + 1] += (cy - p[v * 3 + 1]) * s;
      p[v * 3 + 2] += (cz - p[v * 3 + 2]) * s;
    } else if (dab.drag) { // tarik
      const s = clamp01(dab.strength) * f;
      p[v * 3] += dab.drag[0] * s;
      p[v * 3 + 1] += dab.drag[1] * s;
      p[v * 3 + 2] += dab.drag[2] * s;
    }
  }
  return affected;
}

export interface PaintDab {
  tool: PaintToolId;
  center: [number, number, number];
  radius: number;
  strength: number;
  /** warna: RGB linear 0..1. */
  color?: [number, number, number];
  /** kasar/logam: nilai tujuan 0..1. */
  value?: number;
  /** Nilai bahan objek (awal array kasar/logam + tujuan hapus-cat). */
  defaults: { rough: number; metal: number };
}

/** Satu dab cat (mutasi colors/rough/metal/mask; array dibuat bila perlu). */
export function applyPaintDab(mesh: MeshData, dab: PaintDab): number {
  const p = mesh.positions;
  const vertCount = p.length / 3;
  if (!mesh.colors) mesh.colors = new Float32Array(vertCount * 3).fill(1);
  if ((dab.tool === 'kasar' || dab.tool === 'hapus-cat') && !mesh.rough) {
    mesh.rough = new Float32Array(vertCount).fill(dab.defaults.rough);
  }
  if ((dab.tool === 'logam' || dab.tool === 'hapus-cat') && !mesh.metal) {
    mesh.metal = new Float32Array(vertCount).fill(dab.defaults.metal);
  }
  if (dab.tool === 'masker' && !mesh.mask) mesh.mask = new Float32Array(vertCount);
  const [cx, cy, cz] = dab.center;
  const r2 = dab.radius * dab.radius;
  let affected = 0;
  for (let v = 0; v < vertCount; v++) {
    const dx = p[v * 3] - cx; const dy = p[v * 3 + 1] - cy; const dz = p[v * 3 + 2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    affected += 1;
    // Masker melindungi dari cat lain, tapi kuas masker sendiri bebas.
    const protect = dab.tool !== 'masker' && mesh.mask ? 1 - clamp01(mesh.mask[v]) : 1;
    const f = brushFalloff(1 - Math.sqrt(d2) / dab.radius) * clamp01(dab.strength) * protect;
    if (f <= 0) continue;
    if (dab.tool === 'warna' && dab.color) {
      for (let i = 0; i < 3; i++) {
        mesh.colors[v * 3 + i] += (dab.color[i] - mesh.colors[v * 3 + i]) * f;
      }
    } else if (dab.tool === 'kasar' && mesh.rough) {
      mesh.rough[v] += ((dab.value ?? 0.5) - mesh.rough[v]) * f;
    } else if (dab.tool === 'logam' && mesh.metal) {
      mesh.metal[v] += ((dab.value ?? 0.5) - mesh.metal[v]) * f;
    } else if (dab.tool === 'hapus-cat') {
      for (let i = 0; i < 3; i++) mesh.colors[v * 3 + i] += (1 - mesh.colors[v * 3 + i]) * f;
      if (mesh.rough) mesh.rough[v] += (dab.defaults.rough - mesh.rough[v]) * f;
      if (mesh.metal) mesh.metal[v] += (dab.defaults.metal - mesh.metal[v]) * f;
    } else if (dab.tool === 'masker' && mesh.mask) {
      mesh.mask[v] += (1 - mesh.mask[v]) * f;
    }
  }
  return affected;
}

/** Normal verteks penuh (rata-rata normal muka berbobot luas). */
export function computeMeshNormals(positions: Float32Array, index: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  partialMeshNormals(positions, index,
    meshAdjacency(index, positions.length / 3).vertTris,
    Array.from({ length: positions.length / 3 }, (_, v) => v), normals);
  return normals;
}

/**
 * Normal parsial wilayah kuas: hanya verteks tersentuh (terpengaruh +
 * sudut segitiganya) dihitung ulang dari SEMUA segitiganya, jadi hasil
 * persis sama dengan normal penuh (probe: 2,7 ms vs 18-30 ms penuh).
 */
export function partialMeshNormals(
  positions: Float32Array,
  index: Uint32Array,
  vertTris: number[][],
  affected: number[],
  normals: Float32Array,
): void {
  const touched = new Set<number>();
  for (const v of affected) {
    touched.add(v);
    for (const t of vertTris[v] ?? []) {
      touched.add(index[t * 3]); touched.add(index[t * 3 + 1]); touched.add(index[t * 3 + 2]);
    }
  }
  for (const v of touched) {
    let nx = 0; let ny = 0; let nz = 0;
    for (const t of vertTris[v] ?? []) {
      const a = index[t * 3]; const b = index[t * 3 + 1]; const c = index[t * 3 + 2];
      const ux = positions[b * 3] - positions[a * 3];
      const uy = positions[b * 3 + 1] - positions[a * 3 + 1];
      const uz = positions[b * 3 + 2] - positions[a * 3 + 2];
      const vx = positions[c * 3] - positions[a * 3];
      const vy = positions[c * 3 + 1] - positions[a * 3 + 1];
      const vz = positions[c * 3 + 2] - positions[a * 3 + 2];
      nx += uy * vz - uz * vy; ny += uz * vx - ux * vz; nz += ux * vy - uy * vx;
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[v * 3] = nx / len; normals[v * 3 + 1] = ny / len; normals[v * 3 + 2] = nz / len;
  }
}

/** Subdivisi titik tengah 1x (segitiga x4), atribut diinterpolasi. */
export function subdivideMesh(mesh: MeshData): MeshData {
  const p = mesh.positions;
  const vertCount = p.length / 3;
  const outPos = [...p];
  const attrs: (Float32Array | null)[] = [mesh.colors, mesh.rough, mesh.metal, mesh.mask];
  const outAttrs: (number[] | null)[] = attrs.map((a) => (a ? [...a] : null));
  const strides = [3, 1, 1, 1];
  const midCache = new Map<string, number>();
  const mid = (a: number, b: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    let id = midCache.get(key);
    if (id !== undefined) return id;
    id = outPos.length / 3;
    midCache.set(key, id);
    for (let i = 0; i < 3; i++) outPos.push((p[a * 3 + i] + p[b * 3 + i]) / 2);
    attrs.forEach((attr, ai) => {
      if (!attr || !outAttrs[ai]) return;
      const st = strides[ai];
      for (let i = 0; i < st; i++) {
        outAttrs[ai]!.push((attr[a * st + i] + attr[b * st + i]) / 2);
      }
    });
    return id;
  };
  const outIdx: number[] = [];
  for (let t = 0; t < mesh.index.length / 3; t++) {
    const a = mesh.index[t * 3]; const b = mesh.index[t * 3 + 1]; const c = mesh.index[t * 3 + 2];
    const ab = mid(a, b); const bc = mid(b, c); const ca = mid(c, a);
    outIdx.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  void vertCount;
  return {
    positions: new Float32Array(outPos),
    index: new Uint32Array(outIdx),
    colors: outAttrs[0] ? new Float32Array(outAttrs[0]) : null,
    rough: outAttrs[1] ? new Float32Array(outAttrs[1]) : null,
    metal: outAttrs[2] ? new Float32Array(outAttrs[2]) : null,
    mask: outAttrs[3] ? new Float32Array(outAttrs[3]) : null,
  };
}

/**
 * Remesh menuju target segitiga: turun = clustering verteks (atribut
 * dirata-rata per sel, pola decimateTriangles Fase 6), naik = subdivisi
 * titik tengah selama hasil di bawah batas keras. UV tidak dipertahankan
 * (pemanggil wajib memberi peringatan UV — sesi sculpt memang tanpa UV).
 */
export function remeshMesh(
  mesh: MeshData, targetTriangles: number,
): { mesh: MeshData; before: number; after: number } {
  const before = mesh.index.length / 3;
  const target = Math.min(MAX_SCULPT_TRIANGLES, Math.max(100, Math.round(targetTriangles)));
  let current = mesh;
  // Naik: subdivisi selama masih jauh di bawah target dan muat batas.
  while (current.index.length / 3 < target / 2.2
    && (current.index.length / 3) * 4 <= MAX_SCULPT_TRIANGLES) {
    current = subdivideMesh(current);
  }
  if (current.index.length / 3 <= target * 1.35) {
    return { mesh: current, before, after: current.index.length / 3 };
  }
  // Turun: clustering grid, resolusi menurun mengejar target.
  const p = current.positions;
  const vertCount = p.length / 3;
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < vertCount; v++) {
    for (let i = 0; i < 3; i++) {
      const x = p[v * 3 + i];
      if (x < min[i]) min[i] = x;
      if (x > max[i]) max[i] = x;
    }
  }
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const attrList: (Float32Array | null)[] = [current.colors, current.rough, current.metal, current.mask];
  const strides = [3, 1, 1, 1];
  let best: MeshData | null = null;
  let bestAfter = Infinity;
  for (const res of [220, 170, 132, 104, 82, 65, 52, 42, 34, 27, 21, 16, 12]) {
    const cell = diag / res;
    const remap = new Int32Array(vertCount);
    const cellId = new Map<string, number>();
    const sums: number[] = [];
    const attrSums: number[][] = attrList.map(() => []);
    const counts: number[] = [];
    for (let v = 0; v < vertCount; v++) {
      const key = [0, 1, 2].map((i) => Math.floor((p[v * 3 + i] - min[i]) / cell)).join(',');
      let id = cellId.get(key);
      if (id === undefined) {
        id = counts.length;
        cellId.set(key, id);
        sums.push(0, 0, 0);
        attrList.forEach((attr, ai) => {
          if (attr) for (let i = 0; i < strides[ai]; i++) attrSums[ai].push(0);
        });
        counts.push(0);
      }
      remap[v] = id;
      counts[id] += 1;
      for (let i = 0; i < 3; i++) sums[id * 3 + i] += p[v * 3 + i];
      attrList.forEach((attr, ai) => {
        if (!attr) return;
        const st = strides[ai];
        for (let i = 0; i < st; i++) attrSums[ai][id * st + i] += attr[v * st + i];
      });
    }
    const outPos = new Float32Array(counts.length * 3);
    for (let id = 0; id < counts.length; id++) {
      for (let i = 0; i < 3; i++) outPos[id * 3 + i] = sums[id * 3 + i] / counts[id];
    }
    const outAttrs = attrList.map((attr, ai) => {
      if (!attr) return null;
      const st = strides[ai];
      const arr = new Float32Array(counts.length * st);
      for (let id = 0; id < counts.length; id++) {
        for (let i = 0; i < st; i++) arr[id * st + i] = attrSums[ai][id * st + i] / counts[id];
      }
      return arr;
    });
    const outIdx: number[] = [];
    const seenTri = new Set<string>();
    for (let t = 0; t < current.index.length / 3; t++) {
      const a = remap[current.index[t * 3]];
      const b = remap[current.index[t * 3 + 1]];
      const c = remap[current.index[t * 3 + 2]];
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join(',');
      if (seenTri.has(key)) continue;
      seenTri.add(key);
      outIdx.push(a, b, c);
    }
    const after = outIdx.length / 3;
    if (after > 0 && after < current.index.length / 3
      && Math.abs(after - target) < Math.abs(bestAfter - target)) {
      bestAfter = after;
      best = {
        positions: outPos, index: new Uint32Array(outIdx),
        colors: outAttrs[0], rough: outAttrs[1], metal: outAttrs[2], mask: outAttrs[3],
      };
    }
    if (after <= target) break;
  }
  const result = best ?? current;
  return { mesh: result, before, after: result.index.length / 3 };
}

/** Kelayakan objek masuk sculpt/cat; converts = pertama kali jadi mesh. */
export function sculptEligibility(
  obj: ObjectDoc, locale: StudioLocale = 'id',
): { ok: boolean; converts: boolean; reason?: string } {
  const en = locale === 'en';
  if (obj.kind === 'group') {
    return { ok: false, converts: false, reason: en
      ? 'A group has no surface of its own — select one object inside it to sculpt.'
      : 'Grup tidak punya permukaan sendiri — pilih satu objek di dalamnya untuk di-sculpt.' };
  }
  if (obj.kind === 'splat') {
    return { ok: false, converts: false, reason: en
      ? 'A splat backdrop is not a mesh, so it cannot be sculpted or painted.'
      : 'Latar splat bukan mesh, jadi tidak bisa di-sculpt atau dicat.' };
  }
  if (obj.locked) {
    return { ok: false, converts: false, reason: en
      ? 'This object is locked — unlock it in the Objects tab first.'
      : 'Objek ini terkunci — buka kuncinya dulu di tab Objek.' };
  }
  return { ok: true, converts: obj.kind !== 'mesh' };
}

/** Normalisasi SculptDoc proyek asing; rusak = undefined (dibuang). */
export function normalizeSculptDoc(raw: unknown): SculptDoc | undefined {
  const d = raw as SculptDoc;
  if (!d || typeof d !== 'object' || !Number.isFinite(d.triangles)) return undefined;
  const clean = (v: unknown): Float32Array | undefined => {
    const arr = v instanceof Float32Array ? v
      : Array.isArray(v) && v.every((n) => Number.isFinite(n)) ? new Float32Array(v)
      : null;
    if (!arr || !arr.length || arr.length > 400000) return undefined;
    return Float32Array.from(arr, clamp01);
  };
  const rough = clean(d.rough);
  const metal = clean(d.metal);
  const base = Array.isArray(d.base) && d.base.length === 3
    && d.base.every((n) => Number.isFinite(n))
    ? d.base.map(clamp01) as [number, number, number] : undefined;
  return {
    triangles: Math.max(0, Math.round(d.triangles)),
    painted: Boolean(d.painted),
    ...(base ? { base } : {}),
    ...(rough ? { rough } : {}),
    ...(metal ? { metal } : {}),
  };
}

/**
 * Kejujuran ekspor sculpt: bentuk + warna verteks ikut GLB; kasar/logam
 * per-verteks hanya ikut proyek + render/poster/WebM (glTF tidak punya
 * atribut padanannya) — dinyatakan, tidak diklaim ikut.
 */
export function sculptExportNote(doc: SceneDoc, locale: StudioLocale = 'id'): string | null {
  const n = doc.objects.filter((o) => o.visible && o.kind === 'mesh'
    && (o.sculpt?.rough || o.sculpt?.metal)).length;
  if (!n) return null;
  return locale === 'en'
    ? `${n} sculpted object(s): shape and vertex colors are in the GLB, but per-vertex roughness/metalness paint is not included in the GLB (glTF has no such attribute) — it stays in the project and renders.`
    : `${n} objek hasil sculpt: bentuk dan warna verteks ikut GLB, tetapi cat kasar/logam per-verteks tidak ikut GLB (glTF tidak punya atribut padanannya) — ia tinggal di proyek dan render.`;
}
