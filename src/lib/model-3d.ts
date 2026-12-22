// Logika murni Viewer & Inspektor Model 3D (glTF/GLB, STL, OBJ).
// Tanpa three.js di sini: deteksi format, pengelompokan berkas
// pendamping (multi-file .gltf/.obj), pembacaan header GLB untuk
// deteksi ekstensi yang belum didukung, dan matematika inspektor
// (segitiga/vertex/bounding box/jarak kamera) — teruji di
// tests/model-3d.test.mjs. Mesin render ada di model-3d-engine.ts
// (chunk lazy three.js 0.187.0 MIT, hanya halaman tool ini).

/** Batas total semua berkas yang dijatuhkan (model + pendamping). */
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

export type ModelFormat = 'glb' | 'gltf' | 'stl' | 'obj';

const MAIN_EXT: Record<string, ModelFormat> = {
  glb: 'glb', gltf: 'gltf', stl: 'stl', obj: 'obj',
};

/** Ekstensi berkas pendamping yang diterima menemani berkas utama. */
export const COMPANION_EXT = new Set([
  'bin', 'mtl', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tga', 'ktx2',
]);

export function extOf(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function detectFormat(name: string): ModelFormat | null {
  return MAIN_EXT[extOf(name)] ?? null;
}

export interface FileLike { name: string; size: number }

export type GroupResult =
  | { ok: true; main: FileLike; format: ModelFormat; companions: FileLike[]; totalBytes: number }
  | { ok: false; error: string };

/**
 * Kelompokkan jatuhan berkas: tepat satu berkas utama
 * (.glb/.gltf/.stl/.obj) + pendamping opsional (.bin, .mtl, tekstur).
 * GLB/STL satu berkas; .gltf dan .obj boleh multi-file.
 */
export function groupFiles(files: FileLike[], locale: 'id' | 'en' = 'id'): GroupResult {
  const en = locale === 'en';
  if (!files.length) return { ok: false, error: en ? 'No files selected.' : 'Tidak ada berkas dipilih.' };
  const mains = files.filter((f) => detectFormat(f.name));
  const companions = files.filter((f) => !detectFormat(f.name));
  if (!mains.length) {
    return {
      ok: false,
      error: en
        ? 'No main model file found. Drop one .glb, .gltf, .stl, or .obj file (companions .bin/.mtl/textures may come with it). CAD formats such as STEP/IGES are not supported.'
        : 'Tidak ada berkas model utama. Jatuhkan satu berkas .glb, .gltf, .stl, atau .obj (boleh ditemani .bin/.mtl/tekstur). Format CAD seperti STEP/IGES tidak didukung.',
    };
  }
  if (mains.length > 1) {
    return {
      ok: false,
            error: en
        ? `Found ${mains.length} main model files (${mains.map((f) => f.name).join(', ')}). Drop one model per view, with its companion files if needed.`
        : `Ada ${mains.length} berkas model utama (${mains.map((f) => f.name).join(', ')}). Jatuhkan satu model saja per tampilan, ditemani berkas pendampingnya bila perlu.`,
    };
  }
  const asing = companions.filter((f) => !COMPANION_EXT.has(extOf(f.name)));
  if (asing.length) {
    return {
      ok: false,
      error: en
        ? `Unknown companion files: ${asing.map((f) => f.name).join(', ')}. Accepted companions: .bin, .mtl, and image textures (png/jpg/webp/gif/bmp/tga).`
        : `Berkas pendamping tidak dikenal: ${asing.map((f) => f.name).join(', ')}. Pendamping yang diterima: .bin, .mtl, dan tekstur gambar (png/jpg/webp/gif/bmp/tga).`,
    };
  }
  const totalBytes = files.reduce((a, f) => a + f.size, 0);
  if (totalBytes > MAX_TOTAL_BYTES) {
    return {
      ok: false,
      error: en
        ? `Total file size ${formatBytes(totalBytes, locale)} exceeds the ${formatBytes(MAX_TOTAL_BYTES, locale)} limit so the browser tab does not run out of memory. Shrink the textures or simplify the model first.`
        : `Total berkas ${formatBytes(totalBytes, locale)} melebihi batas ${formatBytes(MAX_TOTAL_BYTES, locale)} agar tab browser tidak kehabisan memori. Perkecil tekstur atau sederhanakan modelnya dulu.`,
    };
  }
  return { ok: true, main: mains[0], format: detectFormat(mains[0].name)!, companions, totalBytes };
}

/** Ekstensi glTF yang butuh decoder tambahan — belum didukung v1. */
export const UNSUPPORTED_GLTF_EXTENSIONS: Record<string, string> = {
  KHR_draco_mesh_compression: 'kompresi Draco',
  KHR_texture_basisu: 'tekstur KTX2/Basis',
  EXT_meshopt_compression: 'kompresi Meshopt',
};

const UNSUPPORTED_GLTF_EXTENSIONS_EN: Record<string, string> = {
  KHR_draco_mesh_compression: 'Draco compression',
  KHR_texture_basisu: 'KTX2/Basis textures',
  EXT_meshopt_compression: 'Meshopt compression',
};

export function unsupportedExtensions(used: string[] = [], locale: 'id' | 'en' = 'id'): string[] {
  const map = locale === 'en' ? UNSUPPORTED_GLTF_EXTENSIONS_EN : UNSUPPORTED_GLTF_EXTENSIONS;
  return used.filter((e) => e in map).map((e) => map[e]);
}

export interface GlbInfo {
  extensionsUsed: string[];
  extensionsRequired: string[];
  unsupported: string[];
}

/**
 * Baca chunk JSON pertama GLB (tanpa mem-parse seluruh model) untuk
 * tahu ekstensi yang dipakai — supaya model Draco/KTX2/Meshopt
 * ditolak berpesan jelas, bukan gagal misterius di loader.
 * Mengembalikan null bila bukan GLB valid.
 */
export function parseGlbInfo(buffer: ArrayBuffer, locale: 'id' | 'en' = 'id'): GlbInfo | null {
  if (buffer.byteLength < 20) return null;
  const view = new DataView(buffer);
  // Magic "glTF" little-endian 0x46546C67, versi 2.
  if (view.getUint32(0, true) !== 0x46546c67) return null;
  const chunkLength = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true); // "JSON" 0x4E4F534A
  if (chunkType !== 0x4e4f534a || 20 + chunkLength > buffer.byteLength) return null;
  try {
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, chunkLength)));
    const used: string[] = Array.isArray(json.extensionsUsed) ? json.extensionsUsed : [];
    const required: string[] = Array.isArray(json.extensionsRequired) ? json.extensionsRequired : [];
    return {
      extensionsUsed: used,
      extensionsRequired: required,
      unsupported: unsupportedExtensions([...new Set([...used, ...required])], locale),
    };
  } catch {
    return null;
  }
}

/** Info ekstensi dari teks .gltf (JSON) — pasangan parseGlbInfo. */
export function parseGltfInfo(text: string, locale: 'id' | 'en' = 'id'): GlbInfo | null {
  try {
    const json = JSON.parse(text);
    if (!json || typeof json !== 'object' || !json.asset) return null;
    const used: string[] = Array.isArray(json.extensionsUsed) ? json.extensionsUsed : [];
    const required: string[] = Array.isArray(json.extensionsRequired) ? json.extensionsRequired : [];
    return {
      extensionsUsed: used,
      extensionsRequired: required,
      unsupported: unsupportedExtensions([...new Set([...used, ...required])], locale),
    };
  } catch {
    return null;
  }
}

export interface GeometryCounts { triangles: number; vertices: number }

/**
 * Hitung segitiga/vertex dari deskriptor geometri polos.
 * mode mengikuti primitive glTF/three: 4=TRIANGLES (default),
 * 5=TRIANGLE_STRIP, 6=TRIANGLE_FAN.
 */
export function countGeometry(positionCount: number, indexCount: number | null, mode = 4): GeometryCounts {
  const draw = indexCount ?? positionCount;
  let triangles = 0;
  if (mode === 5 || mode === 6) triangles = Math.max(0, draw - 2);
  else triangles = Math.floor(draw / 3);
  return { triangles, vertices: positionCount };
}

export interface MeshInfo extends GeometryCounts {
  name: string;
  material: string;
}

export function summarizeMeshes(meshes: MeshInfo[]): GeometryCounts & { meshCount: number } {
  return {
    meshCount: meshes.length,
    triangles: meshes.reduce((a, m) => a + m.triangles, 0),
    vertices: meshes.reduce((a, m) => a + m.vertices, 0),
  };
}

/**
 * Jarak kamera agar bola pembatas (radius) muat di frustum:
 * ambil yang lebih ketat antara FOV vertikal dan horizontal.
 */
export function fitDistance(radius: number, fovDeg: number, aspect: number, margin = 1.15): number {
  const r = Math.max(radius, 1e-6);
  const vFov = (fovDeg * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(aspect, 0.1));
  const fit = Math.min(vFov, hFov);
  return (r / Math.sin(fit / 2)) * margin;
}

export function formatBytes(bytes: number, locale: 'id' | 'en' = 'id'): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${units[i]}`;
}

export function formatCount(n: number, locale: 'id' | 'en' = 'id'): string {
  return Math.round(n).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID');
}

/** Dimensi bounding box [x,y,z] dengan presisi adaptif. */
export function formatDims(size: [number, number, number], locale: 'id' | 'en' = 'id'): string {
  const fmt = (v: number) => {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
    return v.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  return `${fmt(size[0])} × ${fmt(size[1])} × ${fmt(size[2])}`;
}

/** Posisi scrub animasi: fraksi 0..1 -> detik, terjepit aman. */
export function scrubTime(fraction: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(1, Math.max(0, fraction)) * duration;
}

export function screenshotName(modelName: string, locale: 'id' | 'en' = 'id'): string {
  const base = modelName.replace(/\.[a-z0-9]+$/i, '').trim()
    .replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase();
  return `${base || 'model-3d'}-${locale === 'en' ? 'screenshot' : 'tangkapan'}.png`;
}
