// Logika murni Studio 3D (create → edit → render).
// Tanpa three.js/Sculta di sini: dokumen scene serializable adalah
// sumber kebenaran studio — primitif parametrik, impor/boolean sebagai
// GLB ArrayBuffer, transform, bahan, grup, riwayat undo, template,
// validasi payload proyek, dan pembuatan kode Sculta-Pipe boolean.
// Mesin render ada di studio-3d-engine.ts (chunk lazy three.js),
// boolean Wasm di workers/sculta-worker.ts. Teruji tests/studio-3d.test.mjs.

export type PrimitiveKind =
  | 'kubus' | 'bola' | 'silinder' | 'kerucut' | 'torus' | 'kapsul' | 'piramida' | 'bidang';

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
};
export const primitiveLabel = (kind: PrimitiveKind, locale: StudioLocale = 'id'): string =>
  locale === 'en'
    ? PRIMITIVE_LABEL_EN[kind]
    : (PRIMITIVES.find((p) => p.kind === kind)?.label ?? kind);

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
}

export interface ObjectDoc {
  id: string;
  name: string;
  kind: 'primitive' | 'imported' | 'boolean' | 'group';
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

export function makePrimitive(kind: PrimitiveKind, index = 0, locale: StudioLocale = 'id'): ObjectDoc {
  const label = primitiveLabel(kind, locale);
  const y = kind === 'bidang' ? 0.02 : kind === 'torus' ? 0.55 : 0.5;
  return {
    id: newId(), name: label, kind: 'primitive', primitive: kind, parentId: null,
    position: [((index % 3) - 1) * 0.3, y, ((Math.floor(index / 3) % 3) - 1) * 0.3],
    rotation: kind === 'torus' ? [90, 0, 0] : [0, 0, 0],
    scale: kind === 'bidang' ? [2.4, 0.04, 2.4] : [1, 1, 1],
    material: defaultMaterial(PALETTE[index % PALETTE.length]),
    visible: true, locked: false, role: 'padat',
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
    material: { ...defaultMaterial(color), ...(preset ? MATERIAL_PRESETS[preset] : {}), color },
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
      || !['primitive', 'imported', 'boolean', 'group'].includes(o.kind)
      || !isNum3(o.position) || !isNum3(o.rotation) || !isNum3(o.scale)
      || !o.material || typeof o.material.color !== 'string') {
      throw new Error(en ? 'A project object is damaged or unrecognized.' : 'Ada objek proyek yang rusak atau tidak dikenal.');
    }
    if (ids.has(o.id)) throw new Error(en ? 'The project contains duplicate object ids.' : 'Proyek memuat id objek ganda.');
    ids.add(o.id);
    if ((o.kind === 'imported' || o.kind === 'boolean')
      && !(o.glb instanceof ArrayBuffer)) {
      throw new Error(en ? `Object “${o.name}” is missing its model data.` : `Objek “${o.name}” kehilangan data modelnya.`);
    }
  }
  for (const o of d.objects) {
    if (o.parentId !== null && !ids.has(o.parentId)) o.parentId = null;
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
