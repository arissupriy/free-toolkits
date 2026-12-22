// ekstrak-7z-rar + epub-reader (TAM-7, spec §5.6.1/§5.6.2):
// logika murni bersama — cap berlabel, klasifikasi entri
// arsip (anti zip-slip/symlink), pratinjau aman, contoh RAR4
// dibangun di kode, serta parser EPUB DIY (delta D-8: pin
// foliate-js upstream tanpa rilis/API tak stabil dinilai
// terlalu rapuh pada probe TAM-7, turun ke zip+parser
// sendiri di atas fflate existing) + sanitasi isi buku.
// Isi arsip/EPUB adalah data TAK TEPERCAYA: tidak pernah
// dieksekusi, nama selalu dirender sebagai teks, isi buku
// hanya tampil di iframe sandbox tanpa allow-scripts.
import { validateEntryPath, sanitizeDownloadName } from '../file-pipeline/names.ts';
import type { ArchiveEntryInfo } from '../file-pipeline/types.ts';

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
// Ekstraksi libarchive di memori worker (satu entri sekali
// jalan), jadi cap lebih ketat dari anggaran streaming ZIP
// existing (1 GiB/2 GiB): arsip ≤200 MB, entri ≤5.000,
// satu entri hasil ≤128 MB, total terpilih ≤256 MB.
export const CAP_ARSIP_BYTES = 200 * 1024 * 1024;
export const CAP_ENTRI = 5000;
export const CAP_ENTRI_BYTES = 128 * 1024 * 1024;
export const CAP_TOTAL_BYTES = 256 * 1024 * 1024;
export const CAP_PRATINJAU_TEKS = 512 * 1024;
export const CAP_PRATINJAU_GAMBAR = 10 * 1024 * 1024;
// EPUB: berkas ≤100 MB, entri ≤5.000, total terdekompresi
// yang dimuat (bab+aset) ≤256 MB, satu bab ≤16 MB.
export const CAP_EPUB_BYTES = 100 * 1024 * 1024;
export const CAP_EPUB_TOTAL = 256 * 1024 * 1024;
export const CAP_BAB_BYTES = 16 * 1024 * 1024;

export function formatUkuran(n: number, locale: 'id' | 'en' = 'id'): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  const satuan = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < satuan.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${satuan[i]}`;
}

export interface EntriMentah {
  path: string; size: number; type: string; lastModified?: number;
}

/**
 * Petakan entri mentah libarchive ke ArchiveEntryInfo pohon
 * existing + vonis keamanan. Ditolak (tetap tampil beralasan,
 * tak pernah diekstrak): traversal/path absolut/drive,
 * symlink & tipe khusus (socket/device/fifo/hardlink),
 * ukuran deklarasi melewati cap entri, nama kosong.
 */
export function klasifikasiEntri(raw: EntriMentah): ArchiveEntryInfo {
  const nama = String(raw.path ?? '');
  const kind: ArchiveEntryInfo['kind'] =
    raw.type === 'DIR' || nama.endsWith('/') ? 'dir'
    : raw.type === 'FILE' ? 'file'
    : raw.type === 'SYMBOLIC_LINK' ? 'symlink' : 'other';
  let rejectedReason: string | undefined;
  const verdict = validateEntryPath(nama.replace(/\/$/, '') || nama);
  if (!verdict.ok) rejectedReason = verdict.reason;
  else if (kind === 'symlink') rejectedReason = 'Symlink tidak pernah diikuti/diekstrak';
  else if (kind === 'other') rejectedReason = `Tipe entri khusus (${raw.type || 'tidak dikenal'}) tidak diekstrak`;
  else if (kind === 'file' && !(raw.size >= 0)) rejectedReason = 'Ukuran entri tidak valid';
  else if (kind === 'file' && raw.size > CAP_ENTRI_BYTES)
    rejectedReason = `Ukuran deklarasi ${formatUkuran(raw.size)} melewati batas ${formatUkuran(CAP_ENTRI_BYTES)} per entri (kemungkinan arsip bom)`;
  return {
    name: nama, isDirectory: kind === 'dir',
    compressedSize: 0, uncompressedSize: Math.max(0, raw.size || 0),
    method: 0, kind, encrypted: false, utf8Name: true,
    ...(rejectedReason ? { rejectedReason } : {}),
  };
}

const EXT_GAMBAR = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'ico']);
const EXT_TEKS = new Set(['txt', 'md', 'csv', 'tsv', 'json', 'xml', 'log', 'ini', 'cfg',
  'yaml', 'yml', 'toml', 'js', 'ts', 'css', 'html', 'htm', 'svg', 'py', 'java', 'c', 'cpp',
  'h', 'rs', 'go', 'sh', 'sql', 'srt', 'vtt']);
export type JenisPratinjau = 'gambar' | 'teks' | null;
/** Pratinjau hanya gambar raster (SVG = teks, tak dirender) & teks kecil. */
export function jenisPratinjau(nama: string, ukuran: number): JenisPratinjau {
  const ext = nama.split('.').pop()?.toLowerCase() ?? '';
  if (EXT_GAMBAR.has(ext) && ukuran <= CAP_PRATINJAU_GAMBAR) return 'gambar';
  if (EXT_TEKS.has(ext) && ukuran <= CAP_PRATINJAU_TEKS) return 'teks';
  return null;
}
export function mimeGambar(nama: string): string {
  const ext = nama.split('.').pop()?.toLowerCase() ?? '';
  return ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
}
export { sanitizeDownloadName };

/** Rasio mengembang deklarasi; >100 = peringatan keras. */
export function rasioMengembang(totalDeklarasi: number, ukuranArsip: number): number {
  return ukuranArsip > 0 ? totalDeklarasi / ukuranArsip : 0;
}

// ---- Contoh RAR4 (stored) dibangun di kode ----
// Untuk tombol contoh + fixture uji: RAR4 sah dengan entri
// bersarang, tanpa berkas biner yang di-commit.
function crc32(bytes: Uint8Array): number {
  let tabel = (crc32 as any)._t as number[] | undefined;
  if (!tabel) {
    tabel = [];
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tabel[i] = c >>> 0;
    }
    (crc32 as any)._t = tabel;
  }
  let c = 0xffffffff;
  for (const b of bytes) c = tabel[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function buatRar4(files: Array<{ nama: string; isi: string }>): Uint8Array {
  const enc = new TextEncoder();
  const out: number[] = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00];
  const u16 = (n: number) => [n & 255, (n >> 8) & 255];
  const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
  const blok = (body: number[]) => {
    const crc = crc32(new Uint8Array(body)) & 0xffff;
    out.push(...u16(crc), ...body);
  };
  blok([0x73, ...u16(0), ...u16(13), ...u16(0), ...u32(0)]);
  for (const f of files) {
    const nb = [...enc.encode(f.nama)]; const cb = [...enc.encode(f.isi)];
    const body = [0x74, ...u16(0x8000), ...u16(32 + nb.length),
      ...u32(cb.length), ...u32(cb.length), 2,
      ...u32(crc32(new Uint8Array(cb))), ...u32(0),
      20, 0x30, ...u16(nb.length), ...u32(0o100644), ...nb];
    blok(body); out.push(...cb);
  }
  blok([0x7b, ...u16(0), ...u16(7)]);
  return new Uint8Array(out);
}
export function contohRar(locale: 'id' | 'en' = 'id'): Uint8Array {
  if (locale === 'en') return buatRar4([
    { nama: 'documents/hello.txt', isi: 'Hello from the sample RAR archive!\nThis archive was built in your browser and extracted locally — nothing was uploaded.\n' },
    { nama: 'documents/notes.md', isi: '# Notes\n\n- Check files, then download them as a ZIP\n- Tap a file name to preview it\n' },
    { nama: 'read-me-first.txt', isi: 'This tool extracts 7z/RAR (and other libarchive formats); it does not create archives. To create a ZIP use ZIP Creator & Extractor.\n' },
  ]);
  return buatRar4([
    { nama: 'dokumen/halo.txt', isi: 'Halo dari arsip RAR contoh!\nArsip ini dibangun di browser-mu dan diekstrak lokal — tidak ada yang diunggah.\n' },
    { nama: 'dokumen/catatan.md', isi: '# Catatan\n\n- Centang berkas lalu unduh sebagai ZIP\n- Ketuk nama berkas untuk pratinjau\n' },
    { nama: 'baca-dulu.txt', isi: 'Tool ini pengekstrak 7z/RAR (dan format libarchive lain), bukan pembuat arsip. Untuk membuat ZIP pakai ZIP Creator & Extractor.\n' },
  ]);
}

// ================= EPUB (DIY, delta D-8) =================
export interface BabEpub { id: string; href: string; judul: string; }
export interface BukuEpub {
  judul: string; penulis: string; bahasa: string;
  bab: BabEpub[]; toc: Array<{ label: string; href: string }>;
  opfPath: string; fixedLayout: boolean;
}

export function decodeEntitas(s: string): string {
  return s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function attr(tag: string, nama: string): string {
  const m = tag.match(new RegExp(`\\b${nama}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntitas(m[1] ?? m[2] ?? '') : '';
}
/** Selesaikan href relatif terhadap folder dasar; null bila keluar akar/traversal. */
export function selesaikanHref(dasar: string, href: string): string | null {
  const bersih = href.split('#')[0].split('?')[0];
  if (!bersih) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(bersih) || bersih.startsWith('//')) return null;
  let decoded: string;
  try { decoded = decodeURIComponent(bersih); } catch { decoded = bersih; }
  const segmen = (dasar ? dasar.split('/').filter(Boolean) : []);
  for (const s of decoded.split('/')) {
    if (s === '' || s === '.') continue;
    if (s === '..') { if (!segmen.length) return null; segmen.pop(); }
    else segmen.push(s);
  }
  const hasil = segmen.join('/');
  return hasil && validateEntryPath(hasil).ok ? hasil : null;
}
export function folderDari(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** META-INF/container.xml -> path OPF. */
export function parseContainer(xml: string): string | null {
  const m = xml.match(/<rootfile\b[^>]*>/i);
  if (!m) return null;
  const full = attr(m[0], 'full-path');
  return full ? selesaikanHref('', full) : null;
}

export interface ManifestItem { id: string; href: string; mediaType: string; properties: string; }
/** Parse OPF: metadata, manifest, spine, petunjuk TOC. */
export function parseOpf(xml: string, opfPath: string): {
  buku: Omit<BukuEpub, 'toc'>; manifest: Map<string, ManifestItem>;
  navHref: string | null; ncxHref: string | null;
} {
  const dasar = folderDari(opfPath);
  const ambil = (tag: string) => {
    const m = xml.match(new RegExp(`<dc:${tag}\\b[^>]*>([\\s\\S]*?)</dc:${tag}>`, 'i'));
    return m ? decodeEntitas(m[1].replace(/<[^>]+>/g, '')).trim() : '';
  };
  const manifest = new Map<string, ManifestItem>();
  for (const m of xml.matchAll(/<item\b[^>]*>/gi)) {
    const id = attr(m[0], 'id'); const hrefMentah = attr(m[0], 'href');
    const href = hrefMentah ? selesaikanHref(dasar, hrefMentah) : null;
    if (id && href) manifest.set(id, {
      id, href, mediaType: attr(m[0], 'media-type'), properties: attr(m[0], 'properties'),
    });
  }
  const bab: BabEpub[] = [];
  for (const m of xml.matchAll(/<itemref\b[^>]*>/gi)) {
    const item = manifest.get(attr(m[0], 'idref'));
    if (item && /xhtml|html/.test(item.mediaType || 'application/xhtml+xml'))
      bab.push({ id: item.id, href: item.href, judul: '' });
  }
  let navHref: string | null = null; let ncxHref: string | null = null;
  for (const item of manifest.values()) {
    if (/\bnav\b/.test(item.properties)) navHref = item.href;
    if (item.mediaType === 'application/x-dtbncx+xml') ncxHref = item.href;
  }
  const spineTag = xml.match(/<spine\b[^>]*>/i)?.[0] ?? '';
  const tocId = attr(spineTag, 'toc');
  if (!ncxHref && tocId) ncxHref = manifest.get(tocId)?.href ?? null;
  return {
    buku: {
      judul: ambil('title') || 'Tanpa judul', penulis: ambil('creator'),
      bahasa: ambil('language'), bab, opfPath,
      fixedLayout: /rendition:layout[^<]*pre-paginated/i.test(xml),
    },
    manifest, navHref, ncxHref,
  };
}

/** Daftar isi dari dokumen nav EPUB3 (tautan di dalam nav toc). */
export function parseNav(html: string, navPath: string): Array<{ label: string; href: string }> {
  const dasar = folderDari(navPath);
  const blok = html.match(/<nav\b[^>]*(?:epub:type|type)\s*=\s*["'][^"']*\btoc\b[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i)?.[1] ?? html;
  const out: Array<{ label: string; href: string }> = [];
  for (const m of blok.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = selesaikanHref(dasar, attr(m[1], 'href'));
    const label = decodeEntitas(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (href && label) out.push({ label, href });
  }
  return out;
}
/** Daftar isi dari NCX EPUB2. */
export function parseNcx(xml: string, ncxPath: string): Array<{ label: string; href: string }> {
  const dasar = folderDari(ncxPath);
  const out: Array<{ label: string; href: string }> = [];
  for (const m of xml.matchAll(/<navPoint\b[\s\S]*?<\/navPoint>/gi)) {
    const label = decodeEntitas(
      m[0].match(/<text>([\s\S]*?)<\/text>/i)?.[1].replace(/<[^>]+>/g, ' ') ?? '',
    ).replace(/\s+/g, ' ').trim();
    const src = m[0].match(/<content\b[^>]*>/i)?.[0] ?? '';
    const href = selesaikanHref(dasar, attr(src, 'src'));
    if (href && label) out.push({ label, href });
  }
  return out;
}

/**
 * Vonis DRM dari META-INF/encryption.xml: algoritma font
 * obfuscation IDPF/Adobe-font saja = boleh dibuka (font
 * mungkin tak sempurna); enkripsi isi (Adept/LCP/dll) =
 * DRM, ditolak berpesan, tidak dibobol.
 */
export function vonisEnkripsi(xml: string | null): 'bebas' | 'font' | 'drm' {
  if (!xml) return 'bebas';
  const algoritma = [...xml.matchAll(/Algorithm\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  if (!algoritma.length) return 'bebas';
  const fontSaja = algoritma.every((a) =>
    /idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/i.test(a));
  return fontSaja ? 'font' : 'drm';
}

/** Deteksi MOBI/AZW3 dari magic header PalmDB (BOOKMOBI). */
export function adalahMobi(bytes: Uint8Array): boolean {
  if (bytes.length < 68) return false;
  const tipe = String.fromCharCode(...bytes.subarray(60, 68));
  return tipe === 'BOOKMOBI' || tipe === 'TEXtREAd';
}

/**
 * Sanitasi HTML bab untuk iframe sandbox: buang elemen
 * aktif (script/iframe/object/embed/form/base/link/meta/
 * title), atribut on*, URL javascript:/data:text/html, dan
 * referensi eksternal http(s)/protocol-relative. src gambar
 * internal diganti lewat peta blob dari pemanggil; tautan
 * internal menjadi data-target (navigasi oleh pembaca),
 * tautan eksternal dinonaktifkan (tanpa jaringan).
 * Lapisan kedua: iframe sandbox="" + CSP meta di dokumen
 * hasil — sanitasi ini bukan satu-satunya pertahanan.
 */
export function sanitasiBab(html: string, opts: {
  dasar: string;
  urlAset: (path: string) => string | null;
}): string {
  let s = html;
  const body = s.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (body) s = body[1];
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|iframe|object|embed|form|base|link|meta|title|noscript|template|audio|video|source|track)\b[\s\S]*?(?:<\/\1\s*>|\/>|>)/gi, '');
  s = s.replace(/<\/?(script|iframe|object|embed|form|base|link|meta|title|noscript|template)\b[^>]*>/gi, '');
  // Atribut handler + style berbahaya.
  s = s.replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (utuh, dq, sq) => {
    const v = dq ?? sq ?? '';
    return /expression\s*\(|javascript:|url\s*\(\s*['"]?\s*(?:https?:)?\/\//i.test(v) ? '' : utuh;
  });
  // src/href/xlink:href/poster/action.
  s = s.replace(/\s(src|href|xlink:href|poster|action)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (utuh, nama: string, dq, sq) => {
      const v = decodeEntitas(dq ?? sq ?? '').trim();
      const kunci = nama.toLowerCase();
      if (!v || v.startsWith('#')) return kunci === 'href' ? ` href="${v || '#'}"` : '';
      if (/^(?:javascript|vbscript|data\s*:\s*text\/html)/i.test(v)) return '';
      if (/^(?:https?:)?\/\//i.test(v) || /^[a-z][a-z0-9+.-]*:/i.test(v) && !/^data:image\//i.test(v))
        return kunci === 'href' ? ' href="#" data-eksternal="1"' : '';
      if (/^data:image\//i.test(v)) return kunci === 'src' ? ` src="${v}"` : '';
      const path = selesaikanHref(opts.dasar, v);
      if (!path) return '';
      if (kunci === 'href') return ` href="#" data-target="${path.replace(/"/g, '&quot;')}"`;
      const url = opts.urlAset(path);
      return url ? ` ${kunci}="${url}"` : '';
    });
  // CSS di dalam bab: buang @import + url eksternal.
  s = s.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_, css: string) =>
    `<style>${sanitasiCss(css)}</style>`);
  return s;
}
export function sanitasiCss(css: string): string {
  return css.replace(/<\/style/gi, '<\\/style')
    .replace(/@import[^;]+;/gi, '')
    .replace(/@font-face\s*\{[^}]*\}/gi, '')
    .replace(/url\(\s*['"]?(?:https?:)?\/\/[^)]*\)/gi, 'none')
    .replace(/expression\s*\([^)]*\)/gi, 'none')
    .replace(/javascript:/gi, '');
}

/** Teks bersih bab untuk ekspor TXT (blok = baris kosong). */
export function htmlKeTeks(html: string): string {
  let s = html;
  const body = s.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (body) s = body[1];
  s = s.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
  s = s.replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '- ');
  s = decodeEntitas(s.replace(/<[^>]+>/g, ''));
  return s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
/** Judul bab dari heading pertama / title dokumen. */
export function judulBab(html: string): string {
  const h = html.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i)
    ?? html.match(/<title>([\s\S]*?)<\/title>/i);
  return h ? decodeEntitas(h[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : '';
}
