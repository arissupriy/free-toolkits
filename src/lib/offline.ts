// Offline per tool eksplisit (Gelombang G chunk 2): pengguna menekan
// "Simpan untuk offline", manifest closure dari build
// (/offline/<slug>.json) di-precache ke cache khusus yang tidak ikut
// terhapus saat versi cache runtime naik. Berkas berat (wasm/vendor)
// tidak pernah diprecache diam-diam: UI meminta konfirmasi dulu.
// Logika murni terpisah dari Cache Storage agar teruji Node.

export const CACHE_OFFLINE = 'free-toolkits-offline-v1';
export const KUNCI_REGISTRI_OFFLINE = 'free.offline';
/** Di atas ini total berkas berat wajib konfirmasi eksplisit. */
export const AMBANG_KONFIRMASI_BERAT = 1024 * 1024;

export interface BerkasOffline { u: string; s: number; b?: 1 }
export interface ManifestOffline {
  slug: string;
  url: string;
  versi: string;
  total: number;
  totalBerat: number;
  berkas: BerkasOffline[];
}
export interface EntriRegistriOffline {
  versi: string;
  berkas: string[];
  ukuran: number;
  disimpanPada: number;
}
export type RegistriOffline = Record<string, EntriRegistriOffline>;

export function manifestValid(x: unknown): x is ManifestOffline {
  if (!x || typeof x !== 'object') return false;
  const m = x as Record<string, unknown>;
  return typeof m.slug === 'string' && typeof m.url === 'string'
    && typeof m.versi === 'string'
    && typeof m.total === 'number' && typeof m.totalBerat === 'number'
    && Array.isArray(m.berkas)
    && m.berkas.every((b) => b && typeof b === 'object'
      && typeof (b as BerkasOffline).u === 'string'
      && typeof (b as BerkasOffline).s === 'number');
}

export function perluKonfirmasiBerat(m: ManifestOffline): boolean {
  return m.totalBerat > AMBANG_KONFIRMASI_BERAT;
}

/** Berkas manifest yang belum ada di cache (biaya inkremental nyata). */
export function berkasBelumTersimpan(
  m: ManifestOffline, ada: Set<string>,
): { berkas: BerkasOffline[]; total: number } {
  const berkas = m.berkas.filter((b) => !ada.has(b.u));
  return { berkas, total: berkas.reduce((a, b) => a + b.s, 0) };
}

/**
 * Berkas yang boleh dihapus saat salinan `slug` dihapus/diperbarui:
 * hanya yang tidak dipakai tool offline lain (dan, untuk pembaruan,
 * tidak ada di daftar baru `pertahankan`).
 */
export function berkasYatim(
  registri: RegistriOffline, slug: string, pertahankan: string[] = [],
): string[] {
  const entri = registri[slug];
  if (!entri) return [];
  const dipakaiLain = new Set<string>(pertahankan);
  for (const [s, e] of Object.entries(registri)) {
    if (s !== slug) for (const u of e.berkas) dipakaiLain.add(u);
  }
  return entri.berkas.filter((u) => !dipakaiLain.has(u));
}

export function parseRegistriOffline(raw: string | null): RegistriOffline {
  try {
    const v = JSON.parse(raw ?? '{}') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: RegistriOffline = {};
    for (const [slug, e] of Object.entries(v as Record<string, unknown>)) {
      if (!e || typeof e !== 'object') continue;
      const entri = e as Record<string, unknown>;
      if (typeof entri.versi !== 'string' || !Array.isArray(entri.berkas)) continue;
      out[slug] = {
        versi: entri.versi,
        berkas: entri.berkas.filter((u): u is string => typeof u === 'string'),
        ukuran: typeof entri.ukuran === 'number' ? entri.ukuran : 0,
        disimpanPada: typeof entri.disimpanPada === 'number' ? entri.disimpanPada : 0,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export type StatusPasang = 'terpasang' | 'prompt' | 'ios' | 'tidak';

/** Keputusan UI install: prompt asli, instruksi iOS, atau diam. */
export function statusPasang(keadaan: {
  standalone: boolean; adaPrompt: boolean; ios: boolean;
}): StatusPasang {
  if (keadaan.standalone) return 'terpasang';
  if (keadaan.adaPrompt) return 'prompt';
  if (keadaan.ios) return 'ios';
  return 'tidak';
}

// ---------- Browser: registri + Cache Storage ----------

export function bacaRegistriOffline(): RegistriOffline {
  try {
    return parseRegistriOffline(localStorage.getItem(KUNCI_REGISTRI_OFFLINE));
  } catch {
    return {};
  }
}

function tulisRegistriOffline(registri: RegistriOffline): void {
  try {
    localStorage.setItem(KUNCI_REGISTRI_OFFLINE, JSON.stringify(registri));
  } catch { /* penyimpanan diblokir: cache tetap ada, registri menyusul */ }
}

export async function ambilManifestOffline(slug: string): Promise<ManifestOffline | null> {
  try {
    const res = await fetch(`/offline/${slug}.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json() as unknown;
    return manifestValid(data) && data.slug === slug ? data : null;
  } catch {
    return null;
  }
}

/** URL manifest yang benar-benar ada di cache offline saat ini. */
export async function urlTersimpanOffline(m: ManifestOffline): Promise<Set<string>> {
  const ada = new Set<string>();
  if (!('caches' in window)) return ada;
  const cache = await caches.open(CACHE_OFFLINE);
  await Promise.all(m.berkas.map(async (b) => {
    if (await cache.match(b.u)) ada.add(b.u);
  }));
  return ada;
}

/**
 * Precache seluruh manifest. Berkas yang sudah ada dilewati; kegagalan
 * di tengah mengembalikan berkas yang baru ditambah (rollback) dan
 * melempar Error — registri tidak ditulis setengah jadi.
 */
export async function simpanOffline(
  m: ManifestOffline,
  onProgres?: (selesai: number, total: number, url: string) => void,
): Promise<void> {
  if (!('caches' in window)) {
    throw new Error('Browser ini tidak mendukung Cache Storage untuk offline.');
  }
  const cache = await caches.open(CACHE_OFFLINE);
  const ditambah: string[] = [];
  try {
    for (let i = 0; i < m.berkas.length; i++) {
      const b = m.berkas[i];
      if (!(await cache.match(b.u))) {
        await cache.add(b.u);
        ditambah.push(b.u);
      }
      onProgres?.(i + 1, m.berkas.length, b.u);
    }
  } catch (e) {
    await Promise.all(ditambah.map((u) => cache.delete(u).catch(() => false)));
    throw new Error(
      'Penyimpanan offline gagal di tengah jalan (koneksi/kuota) — salinan parsial sudah dibersihkan, coba lagi saat online.');
  }
  const registri = bacaRegistriOffline();
  const yatim = berkasYatim(registri, m.slug, m.berkas.map((b) => b.u));
  registri[m.slug] = {
    versi: m.versi,
    berkas: m.berkas.map((b) => b.u),
    ukuran: m.total,
    disimpanPada: Date.now(),
  };
  tulisRegistriOffline(registri);
  // Berkas versi lama yang tidak dipakai lagi dibersihkan sesudah
  // salinan baru utuh — bukan sebelumnya.
  await Promise.all(yatim.map((u) => cache.delete(u).catch(() => false)));
}

/** Hapus salinan satu tool; berkas bersama tool lain dipertahankan. */
export async function hapusOffline(slug: string): Promise<void> {
  const registri = bacaRegistriOffline();
  const yatim = berkasYatim(registri, slug);
  delete registri[slug];
  tulisRegistriOffline(registri);
  if ('caches' in window) {
    const cache = await caches.open(CACHE_OFFLINE);
    await Promise.all(yatim.map((u) => cache.delete(u).catch(() => false)));
  }
}
