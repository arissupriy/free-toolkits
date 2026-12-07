// Klien Tier-3 JS #70 CSP Header Builder (delta 04-08: BUILDER, bukan
// auditor — tool ini TIDAK PERNAH menghasilkan skor A+–F).
// Logika builder murni ada di sini (preset, serialisasi, ekspor,
// deteksi nilai berbahaya) agar bisa diuji Node tanpa dependensi
// browser. Evaluasi hasil bangunan memakai mesin yang sama dengan
// #152 (worker csp_evaluator 1.1.8 lewat sec-pipeline runCspJob) —
// wiring-nya ada di komponen, yang hanya mengambil temuan (findings)
// dari laporan dan SENGAJA membuang grade/score-nya.
//
// CSP yang dibangun tidak pernah disimpan/di-log (delta 04-11).

export interface CspDirectiveMeta {
  name: string;
  label: string;
  hint: string;
  /** Saran tambah-cepat yang aman untuk direktif ini. */
  quick: string[];
}

const SELF = "'self'";
const NONE = "'none'";

export const CSP_DIRECTIVES: CspDirectiveMeta[] = [
  { name: 'default-src', label: 'default-src — cadangan umum', hint: 'Sumber bawaan untuk direktif yang tidak diatur sendiri. Titik awal teraman: \'none\' atau \'self\'.', quick: [NONE, SELF] },
  { name: 'script-src', label: 'script-src — JavaScript', hint: 'Direktif terpenting. Pola ketat modern: nonce per respons + \'strict-dynamic\'; hindari \'unsafe-inline\' dan \'unsafe-eval\'.', quick: [SELF, "'strict-dynamic'"] },
  { name: 'style-src', label: 'style-src — CSS', hint: 'Mengatur stylesheet dan style inline. \'unsafe-inline\' di sini jauh lebih tidak berisiko daripada di script-src, tetapi tetap dihindari bila bisa.', quick: [SELF] },
  { name: 'img-src', label: 'img-src — gambar', hint: 'Gambar dari origin sendiri; data: dan blob: umum dipakai untuk gambar hasil generate/canvas.', quick: [SELF, 'data:', 'blob:'] },
  { name: 'connect-src', label: 'connect-src — fetch / XHR / WebSocket', hint: 'Tujuan panggilan API dan WebSocket dari halaman. Batasi ke origin API yang benar-benar dipakai.', quick: [SELF] },
  { name: 'font-src', label: 'font-src — font web', hint: 'Sumber file font. Font yang di-host sendiri cukup dengan \'self\'.', quick: [SELF, 'data:'] },
  { name: 'frame-src', label: 'frame-src — iframe yang disematkan halaman ini', hint: 'Origin yang boleh dimuat sebagai iframe oleh halamanmu. \'none\' bila tidak menyematkan apa pun.', quick: [NONE, SELF] },
  { name: 'object-src', label: 'object-src — plugin / object / embed', hint: 'Hampir selalu harus \'none\' — plugin lawas adalah permukaan serangan yang sudah usang.', quick: [NONE] },
  { name: 'base-uri', label: 'base-uri — tag <base>', hint: 'Membatasi URL yang boleh dipakai tag <base>; mencegah pembajakan URL relatif. \'none\' atau \'self\'.', quick: [NONE, SELF] },
  { name: 'form-action', label: 'form-action — tujuan submit formulir', hint: 'Ke mana formulir boleh mengirim data. \'self\' untuk kebanyakan situs; \'none\' bila tanpa formulir.', quick: [SELF, NONE] },
  { name: 'frame-ancestors', label: 'frame-ancestors — siapa boleh menyematkan halaman ini', hint: 'Pengganti modern X-Frame-Options: \'none\' menolak semua penyematan (anti-clickjacking). Hanya berlaku via header, diabaikan di tag <meta>.', quick: [NONE, SELF] },
  { name: 'report-uri', label: 'report-uri — endpoint laporan pelanggaran (lawas)', hint: 'URL tujuan laporan pelanggaran CSP (format lawas; report-to adalah penggantinya tetapi butuh header Reporting-Endpoints terpisah). Diabaikan di tag <meta>.', quick: [] },
];

export const DIRECTIVE_ORDER = CSP_DIRECTIVES.map((d) => d.name);

export interface CspBuilderState {
  sources: Record<string, string[]>;
  upgradeInsecureRequests: boolean;
  /** sandbox tanpa token: membatasi iframe tanpa allow-* sama sekali. */
  sandbox: boolean;
  /** Hanya memengaruhi NAMA header pada ekspor (Report-Only). */
  reportOnly: boolean;
}

export function emptyState(): CspBuilderState {
  return { sources: {}, upgradeInsecureRequests: false, sandbox: false, reportOnly: false };
}

function preset(sources: Record<string, string[]>, extra: Partial<CspBuilderState> = {}): CspBuilderState {
  return { ...emptyState(), sources, ...extra };
}

export type CspPresetKey = 'ketat' | 'spa' | 'statis' | 'api';
export const CSP_PRESETS: { key: CspPresetKey; label: string; note: string }[] = [
  { key: 'ketat', label: 'Ketat (Strict CSP)', note: 'Pola nonce + \'strict-dynamic\' untuk aplikasi server-rendered. Ganti nilai nonce contoh dengan nonce acak BARU yang dibuat server pada SETIAP respons — nonce yang sama di semua respons sama saja dengan tanpa nonce.' },
  { key: 'spa', label: 'SPA (aplikasi satu halaman)', note: 'Semua aset dari origin sendiri; data:/blob: hanya untuk gambar dan font hasil generate. Tanpa \'unsafe-inline\'/\'unsafe-eval\'.' },
  { key: 'statis', label: 'Situs statis', note: 'Untuk situs HTML/CSS/JS statis tanpa formulir pihak ketiga; penyematan oleh situs lain ditolak.' },
  { key: 'api', label: 'API (respons JSON saja)', note: 'API tidak menyajikan halaman: semua direktif \'none\' + sandbox kosong agar respons tidak pernah dirender sebagai dokumen.' },
];

/** Placeholder nonce: karakter base64 valid, cukup panjang untuk lolos
 * pemeriksaan format evaluator — WAJIB diganti nonce acak per respons
 * di server (dijelaskan di catatan preset Ketat). */
export const NONCE_PLACEHOLDER = "'nonce-GantiNonceAcakPerRespons'";

export function presetState(key: CspPresetKey): CspBuilderState {
  switch (key) {
    case 'ketat':
      return preset({
        'default-src': [NONE],
        'script-src': [NONCE_PLACEHOLDER, "'strict-dynamic'"],
        'style-src': [SELF],
        'img-src': [SELF],
        'connect-src': [SELF],
        'font-src': [SELF],
        'frame-src': [NONE],
        'object-src': [NONE],
        'base-uri': [NONE],
        'form-action': [SELF],
        'frame-ancestors': [NONE],
      }, { upgradeInsecureRequests: true });
    case 'spa':
      return preset({
        'default-src': [SELF],
        'script-src': [SELF],
        'style-src': [SELF],
        'img-src': [SELF, 'data:', 'blob:'],
        'connect-src': [SELF],
        'font-src': [SELF, 'data:'],
        'frame-src': [SELF],
        'object-src': [NONE],
        'base-uri': [SELF],
        'form-action': [SELF],
        'frame-ancestors': [SELF],
      });
    case 'statis':
      return preset({
        'default-src': [SELF],
        'script-src': [SELF],
        'style-src': [SELF],
        'img-src': [SELF, 'data:'],
        'connect-src': [SELF],
        'font-src': [SELF],
        'frame-src': [NONE],
        'object-src': [NONE],
        'base-uri': [SELF],
        'form-action': [SELF],
        'frame-ancestors': [NONE],
      }, { upgradeInsecureRequests: true });
    case 'api':
      return preset({
        'default-src': [NONE],
        'script-src': [NONE],
        'style-src': [NONE],
        'img-src': [NONE],
        'connect-src': [NONE],
        'font-src': [NONE],
        'frame-src': [NONE],
        'object-src': [NONE],
        'base-uri': [NONE],
        'form-action': [NONE],
        'frame-ancestors': [NONE],
      }, { sandbox: true });
  }
}

/** Validasi satu nilai sumber. Mengembalikan pesan error atau null. */
export function validateSource(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Nilai sumber kosong.';
  if (/[\s;,]/.test(v)) return 'Satu nilai sumber tidak boleh mengandung spasi, titik koma, atau koma.';
  if (/^'(self|none|unsafe-inline|unsafe-eval|unsafe-hashes|strict-dynamic|report-sample|wasm-unsafe-eval)'$/.test(v)) return null;
  if (/^'(nonce|sha256|sha384|sha512)-[A-Za-z0-9+/=_-]+'$/.test(v)) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:$/.test(v)) return null; // skema: https:, data:, blob:, wss:
  if (/^(\*|[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+(:\d+)?(\/\S*)?$/.test(v)) return null; // host
  if (/^https?:\/\/\S+$/.test(v)) return null;
  return 'Format tidak dikenali — pakai kata kunci (\'self\', \'none\'), skema (https:, data:), host (contoh.com), atau nonce/hash.';
}

/** Tambah sumber dengan aturan 'none' eksklusif: 'none' selalu sendirian. */
export function addSource(state: CspBuilderState, directive: string, value: string): CspBuilderState {
  const v = value.trim();
  const current = state.sources[directive] ?? [];
  let next: string[];
  if (v === NONE) next = [NONE];
  else if (current.includes(v)) next = current;
  else next = [...current.filter((s) => s !== NONE), v];
  return { ...state, sources: { ...state.sources, [directive]: next } };
}

export function removeSource(state: CspBuilderState, directive: string, value: string): CspBuilderState {
  const next = (state.sources[directive] ?? []).filter((s) => s !== value);
  const sources = { ...state.sources };
  if (next.length) sources[directive] = next;
  else delete sources[directive];
  return { ...state, sources };
}

export interface DangerousSource {
  directive: string;
  value: string;
  reason: string;
}

/** Nilai berbahaya yang hanya boleh ditambahkan manual dengan
 * peringatan — tidak pernah muncul di preset mana pun. */
export function dangerousSources(state: CspBuilderState): DangerousSource[] {
  const out: DangerousSource[] = [];
  for (const [directive, sources] of Object.entries(state.sources)) {
    for (const value of sources) {
      if (value === '*') {
        out.push({ directive, value, reason: 'Wildcard * mengizinkan sumber dari origin mana pun — perlindungan direktif ini praktis hilang.' });
      } else if (value === "'unsafe-inline'") {
        out.push({ directive, value, reason: directive.startsWith('script')
          ? "'unsafe-inline' pada direktif skrip menonaktifkan perlindungan XSS utama CSP — skrip inline apa pun boleh jalan."
          : "'unsafe-inline' mengizinkan gaya inline apa pun; risikonya lebih kecil di style-src tetapi tetap longgar." });
      } else if (value === "'unsafe-eval'") {
        out.push({ directive, value, reason: "'unsafe-eval' mengizinkan eval() dan Function() — jalur eksekusi kode dari string yang berbahaya." });
      } else if (value === 'data:' && directive === 'script-src') {
        out.push({ directive, value, reason: 'data: pada script-src mengizinkan skrip dari URL data: — dapat dipakai melewati CSP.' });
      } else if (value === 'http:' || value.startsWith('http://')) {
        out.push({ directive, value, reason: 'Sumber http: tidak terenkripsi dan bisa disadap/diganti di jaringan — pakai https: atau host https.' });
      }
    }
  }
  return out;
}

/** Serialisasi state menjadi nilai header CSP. Direktif tanpa sumber
 * dihilangkan; urutan mengikuti DIRECTIVE_ORDER. */
export function buildCsp(state: CspBuilderState): string {
  const parts: string[] = [];
  for (const name of DIRECTIVE_ORDER) {
    const sources = state.sources[name];
    if (sources && sources.length) parts.push(`${name} ${sources.join(' ')}`);
  }
  if (state.sandbox) parts.push('sandbox');
  if (state.upgradeInsecureRequests) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function headerName(state: CspBuilderState): string {
  return state.reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
}

/** Ekspor 1: pasangan nama + nilai header. */
export function toHeaderPair(state: CspBuilderState): string {
  return `${headerName(state)}: ${buildCsp(state)}`;
}

/** Ekspor 2: snippet _headers Cloudflare (path /*). */
export function toHeadersSnippet(state: CspBuilderState): string {
  return `/*\n  ${toHeaderPair(state)}`;
}

/** Ekspor 3: tag <meta> — frame-ancestors, report-uri, dan sandbox
 * diabaikan browser dalam mode meta (dicatat juga di UI). */
export function toMetaTag(state: CspBuilderState): string {
  const metaState: CspBuilderState = {
    ...state,
    sandbox: false,
    sources: Object.fromEntries(
      Object.entries(state.sources).filter(([k]) => k !== 'frame-ancestors' && k !== 'report-uri'),
    ),
  };
  return `<meta http-equiv="${headerName(state)}" content="${buildCsp(metaState)}">`;
}

export interface BuiltCspFinding {
  severity: string;
  title: string;
  remediation: string;
}
