// Manifest offline per tool (Gelombang G chunk 2): dibangkitkan dari
// dist hasil build — closure nyata HTML + chunk /_astro/* transitif,
// font yang dirujuk, modul wasm yang namanya muncul di chunk, dan
// direktori vendor yang dirujuk. Pemindaian string adalah batas atas
// aman (referensi mati ikut terhitung); UI menyatakannya sebagai "±"
// dan meminta konfirmasi untuk berkas berat. Keluaran:
// dist/offline/<slug>.json per tool, diambil hanya halaman tool itu.
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const DIR_VENDOR = [
  'tesseract', 'ort', 'models', 'pdfjs', 'heic', 'wawoff2', 'libarchive', 'sqlite', 'libav',
];
export const AMBANG_BERAT = 512 * 1024;
// Modul wasm domain dipetakan dari chunk worker-nya, BUKAN dari nama
// berkas di chunk: peta wasm-manifest yang tertanam di tiap worker
// memuat nama SEMUA modul, jadi pemindaian nama akan menyeret 84 MB
// wasm asing ke tool gambar biasa. Worker generik image melayani dua
// modul (dipilih runtime); sisanya satu worker = satu modul.
export const WORKER_MODUL = {
  'comp-core-worker': ['comp-core'],
  'crypto-heavy-worker': ['crypto-heavy'],
  'crypto-lite-worker': ['crypto-lite'],
  'dev-lite-worker': ['dev-lite'],
  'dev-openapi-worker': ['dev-openapi'],
  'dev-schema-worker': ['dev-schema'],
  'image-worker': ['img-lite', 'img-pro'],
  'pdf-worker': ['pdf-core'],
  'search-worker': ['search'],
  'sec-core-worker': ['sec-core'],
  'sec-lite-worker': ['sec-lite'],
  'text-lite-worker': ['text-lite'],
};
const BERSAMA = [
  '/katalog.json', '/manifest.webmanifest', '/favicon.svg',
  '/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
];

// Cache per proses: 375 tool membaca chunk bersama yang sama.
const cacheTeks = new Map();
const cacheUkuran = new Map();
const cacheDir = new Map();
function bacaTeks(abs) {
  if (!cacheTeks.has(abs)) cacheTeks.set(abs, readFileSync(abs, 'utf8'));
  return cacheTeks.get(abs);
}

// Sinyal satu teks (chunk/HTML), diekstrak sekali lalu di-cache:
// referensi chunk lain, wasm, vendor, font/contoh/ikon.
const cacheSinyal = new Map();
function sinyalTeks(kunci, isi) {
  if (cacheSinyal.has(kunci)) return cacheSinyal.get(kunci);
  const sinyal = {
    chunk: [...isi.matchAll(/[\w-]{1,80}\.[\w-]{1,24}\.(?:js|css)\b/g)].map((m) => m[0]),
    astro: [...isi.matchAll(/\/_astro\/([\w.-]+)/g)].map((m) => m[1]),
    literal: [...isi.matchAll(/\/(?:fonts|contoh|icons)\/[\w.-]+/g)].map((m) => m[0]),
    wasm: [...isi.matchAll(/[\w-]{1,60}(?:\.[\w-]{1,24})?\.wasm\b/g)].map((m) => m[0]),
    exec: [...isi.matchAll(/wasm_exec_(?:go|tinygo)\.js/g)].map((m) => m[0]),
    vendor: DIR_VENDOR.filter((d) => isi.includes(`/${d}/`)),
  };
  cacheSinyal.set(kunci, sinyal);
  return sinyal;
}

function berkasRekursif(dist, rel) {
  const kunci = `${dist}|${rel}`;
  if (cacheDir.has(kunci)) return cacheDir.get(kunci);
  const abs = join(dist, rel);
  if (!existsSync(abs)) return [];
  const out = [];
  for (const entri of readdirSync(abs, { withFileTypes: true })) {
    const anak = `${rel}/${entri.name}`;
    if (entri.isDirectory()) out.push(...berkasRekursif(dist, anak));
    else out.push(`/${anak}`);
  }
  cacheDir.set(kunci, out);
  return out;
}

const ukuran = (dist, url) => {
  const abs = join(dist, url.replace(/^\//, ''));
  if (!cacheUkuran.has(abs)) {
    cacheUkuran.set(abs, existsSync(abs) ? statSync(abs).size : null);
  }
  return cacheUkuran.get(abs);
};

/**
 * Closure satu halaman tool dari dist. Mengembalikan entri manifest
 * {slug,url,versi,total,totalBerat,berkas:[{u,s,b?}]} atau null bila
 * halaman tidak ada.
 */
export function manifestTool(dist, slug) {
  const htmlRel = `tools/${slug}/index.html`;
  if (!existsSync(join(dist, htmlRel))) return null;
  const html = readFileSync(join(dist, htmlRel), 'utf8');

  // Closure chunk /_astro/* transitif lewat referensi nama berkas.
  if (!cacheDir.has(`${dist}|_astro-nama`)) {
    cacheDir.set(`${dist}|_astro-nama`, new Set(readdirSync(join(dist, '_astro'))));
  }
  const astroAda = cacheDir.get(`${dist}|_astro-nama`);
  const sinyalHtml = sinyalTeks(htmlRel, html);
  const closure = new Set();
  const antre = [...sinyalHtml.astro];
  const sinyalSemua = [sinyalHtml];
  while (antre.length) {
    const nama = antre.pop();
    if (closure.has(nama) || !astroAda.has(nama)) continue;
    closure.add(nama);
    if (/\.(js|css)$/.test(nama)) {
      const sinyal = sinyalTeks(`_astro/${nama}`, bacaTeks(join(dist, '_astro', nama)));
      sinyalSemua.push(sinyal);
      for (const ref of [...sinyal.chunk, ...sinyal.astro]) {
        if (astroAda.has(ref) && !closure.has(ref)) antre.push(ref);
      }
    }
  }

  const urls = new Map(); // url -> berat?
  const tambah = (url, berat = false) => {
    if (ukuran(dist, url) === null) return;
    urls.set(url, (urls.get(url) ?? false) || berat);
  };
  for (const nama of closure) tambah(`/_astro/${nama}`);
  for (const u of BERSAMA) tambah(u);
  const vendorDir = new Set();
  for (const sinyal of sinyalSemua) {
    for (const u of sinyal.literal) tambah(u);
    // Literal .wasm hanya untuk berkas di luar peta manifest domain
    // (sha256-hash.wasm, MediaInfoModule.wasm, zxing_reader.wasm);
    // modul domain lewat WORKER_MODUL di bawah.
    for (const nama of sinyal.wasm) {
      if (!/\.[a-f0-9]{8}\.wasm$/.test(nama)) tambah(`/wasm/${nama}`, true);
    }
    for (const nama of sinyal.exec) tambah(`/wasm/${nama}`, true);
    for (const d of sinyal.vendor) vendorDir.add(d);
  }
  // Modul domain dari chunk worker di closure; nama berkas ber-hash
  // dicari di dist/wasm (satu berkas per modul).
  const wasmAda = existsSync(join(dist, 'wasm')) ? readdirSync(join(dist, 'wasm')) : [];
  for (const namaChunk of closure) {
    for (const [worker, modul] of Object.entries(WORKER_MODUL)) {
      if (!namaChunk.startsWith(`${worker}-`)) continue;
      for (const m of modul) {
        const berkas = wasmAda.find((f) => f.startsWith(`${m}.`) && f.endsWith('.wasm'));
        if (berkas) tambah(`/wasm/${berkas}`, true);
      }
    }
  }
  // Vendor runtime: direktori yang dirujuk chunk ikut utuh (batas
  // atas; mis. varian core tesseract dipilih browser saat runtime).
  for (const dir of vendorDir) {
    for (const u of berkasRekursif(dist, dir)) tambah(u, true);
  }

  const berkas = [{ u: `/tools/${slug}/`, s: statSync(join(dist, htmlRel)).size }];
  for (const [u, beratPaksa] of [...urls.entries()].sort()) {
    const s = ukuran(dist, u);
    const berat = beratPaksa || s > AMBANG_BERAT;
    berkas.push(berat ? { u, s, b: 1 } : { u, s });
  }
  const total = berkas.reduce((a, b) => a + b.s, 0);
  const totalBerat = berkas.filter((b) => b.b).reduce((a, b) => a + b.s, 0);
  const versi = createHash('sha256')
    .update(berkas.map((b) => `${b.u}:${b.s}`).join('|'))
    .digest('hex').slice(0, 12);
  return { slug, url: `/tools/${slug}/`, versi, total, totalBerat, berkas };
}

export function bangkitkanSemua(dist) {
  const slugs = readdirSync(join(dist, 'tools'), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  mkdirSync(join(dist, 'offline'), { recursive: true });
  const hasil = [];
  for (const slug of slugs) {
    const entri = manifestTool(dist, slug);
    if (!entri) continue;
    writeFileSync(join(dist, 'offline', `${slug}.json`), JSON.stringify(entri));
    hasil.push(entri);
  }
  return hasil;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const hasil = bangkitkanSemua(join(root, 'dist'));
  const total = hasil.map((h) => h.total).sort((a, b) => a - b);
  const median = total[Math.floor(total.length / 2)] ?? 0;
  const berat = hasil.filter((h) => h.totalBerat > AMBANG_BERAT).length;
  console.log(
    `offline: ${hasil.length} manifest tool, median ${(median / 1024).toFixed(0)} KB mentah, ` +
    `${berat} tool berberkas berat >512 KB (konfirmasi wajib di atas 1 MB)`);
}
