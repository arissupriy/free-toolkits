// RETRO-9: model presentasi murni kripto B — pengurai tampilan saja.
// Envelope ftk1 diurai untuk ditampilkan, TIDAK pernah diserialisasi ulang
// (R-05): tidak ada fungsi di sini yang membangun envelope/hash baru.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function b64ToBytes(s: string): Uint8Array | null {
  const clean = s.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!clean || /[^A-Za-z0-9+/]/.test(clean) || clean.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of clean) {
    buf = (buf << 6) | B64.indexOf(ch); bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

export interface EnvelopeSegment { id: string; label: string; bytes: number; hexPreview: string }
export function parseEnvelope(env: string, locale: 'id' | 'en' = 'id'): { totalBytes: number; plainBytes: number; segments: EnvelopeSegment[] } | null {
  const t = env.trim();
  if (!t.startsWith('ftk1.')) return null;
  const raw = b64ToBytes(t.slice(5));
  if (!raw || raw.length < 16 + 12 + 16) return null;
  const ct = raw.length - 28;
  const seg = (id: string, label: string, b: Uint8Array): EnvelopeSegment =>
    ({ id, label, bytes: b.length, hexPreview: hex(b.subarray(0, 8)) + (b.length > 8 ? '…' : '') });
  return {
    totalBytes: raw.length, plainBytes: ct - 16,
    segments: [
      seg('header', 'Header ftk1.', new Uint8Array(0)),
      seg('salt', 'Salt PBKDF2', raw.subarray(0, 16)),
      seg('iv', 'Nonce/IV GCM', raw.subarray(16, 28)),
      seg('ct', 'Ciphertext', raw.subarray(28, 28 + Math.max(0, ct - 16))),
      seg('tag', locale === 'en' ? 'Authentication tag' : 'Tag autentikasi', raw.subarray(raw.length - 16)),
    ],
  };
}

export interface PhcSegment { id: string; label: string; value: string }
export function parsePhc(hash: string, locale: 'id' | 'en' = 'id'): { algo: string; segments: PhcSegment[] } | null {
  const t = hash.trim();
  const en = locale === 'en';
  const argon = t.match(/^\$argon2(id|i|d)\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/);
  if (argon) return { algo: `argon2${argon[1]}`, segments: [
    { id: 'algo', label: en ? 'Algorithm' : 'Algoritma', value: `argon2${argon[1]}` },
    { id: 'ver', label: en ? 'Version' : 'Versi', value: `v=${argon[2]}` },
    { id: 'mem', label: `${en ? 'Memory' : 'Memori'} (${(Number(argon[3]) / 1024).toFixed(1)} MiB)`, value: `m=${argon[3]}` },
    { id: 'time', label: en ? 'Time iterations' : 'Iterasi waktu', value: `t=${argon[4]}` },
    { id: 'par', label: en ? 'Parallelism' : 'Paralelisme', value: `p=${argon[5]}` },
    { id: 'salt', label: 'Salt', value: argon[6] },
    { id: 'hash', label: 'Hash', value: argon[7] },
  ] };
  const bcrypt = t.match(/^\$(2[aby])\$(\d{2})\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/);
  if (bcrypt) return { algo: 'bcrypt', segments: [
    { id: 'algo', label: en ? 'Algorithm' : 'Algoritma', value: bcrypt[1] },
    { id: 'cost', label: `Cost (2^${Number(bcrypt[2])} ${en ? 'rounds' : 'putaran'})`, value: bcrypt[2] },
    { id: 'salt', label: 'Salt', value: bcrypt[3] },
    { id: 'hash', label: 'Hash', value: bcrypt[4] },
  ] };
  return null;
}

export interface IdAnatomy { segments: { id: string; label: string; value: string }[]; note: string }
export function anatomyId(kind: string, id: string, locale: 'id' | 'en' = 'id'): IdAnatomy | null {
  if (kind.startsWith('uuid')) {
    const p = id.split('-');
    if (p.length !== 5) return null;
    const ver = p[2][0], variant = p[3][0];
    const segs = [
      { id: 'a', label: kind === 'uuid7' ? 'Timestamp ms (48 bit)' : (locale === 'en' ? 'Random / low time' : 'Acak / waktu rendah'), value: p[0] + p[1] },
      { id: 'ver', label: `${locale === 'en' ? 'Version' : 'Versi'} ${ver}`, value: p[2] },
      { id: 'var', label: `${locale === 'en' ? 'Variant' : 'Varian'} ${variant} (RFC 9562)`, value: p[3] },
      { id: 'node', label: locale === 'en' ? 'Random / node' : 'Acak / node', value: p[4] },
    ];
    let note = locale === 'en' ? `UUID v${ver} · 122 effective random bits (v4).` : `UUID v${ver} · 122 bit acak efektif (v4).`;
    if (ver === '7') {
      const ms = parseInt(p[0] + p[1], 16);
      note = locale === 'en' ? `UUID v7 · timestamp ${new Date(ms).toISOString()} · time-ordered.` : `UUID v7 · timestamp ${new Date(ms).toISOString()} · terurut waktu.`;
    }
    return { segments: segs, note };
  }
  if (kind === 'ulid') {
    if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) return null;
    const alpha = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    let ms = 0;
    for (const ch of id.slice(0, 10)) ms = ms * 32 + alpha.indexOf(ch);
    return { segments: [
      { id: 'time', label: 'Timestamp 48 bit', value: id.slice(0, 10) },
      { id: 'rand', label: locale === 'en' ? 'Random 80 bits' : 'Acak 80 bit', value: id.slice(10) },
    ], note: locale === 'en' ? `ULID · ${new Date(ms).toISOString()} · Crockford Base32, lexicographically ordered.` : `ULID · ${new Date(ms).toISOString()} · Crockford Base32, terurut leksikografis.` };
  }
  if (kind === 'nanoid') {
    const uniq = new Set(id).size;
    return { segments: [
      { id: 'body', label: locale === 'en' ? `${id.length} URL-safe characters` : `${id.length} karakter URL-safe`, value: id },
    ], note: locale === 'en' ? `NanoID · ${id.length} characters · ${uniq} distinct symbols in this ID · entropy ≈ ${Math.round(id.length * Math.log2(64))} bits (64-symbol alphabet).` : `NanoID · ${id.length} karakter · ${uniq} simbol berbeda pada ID ini · entropi ≈ ${Math.round(id.length * Math.log2(64))} bit (alfabet 64).` };
  }
  return null;
}

// Randomart OpenSSH (drunken bishop) dari byte sidik jari SHA-256.
export function randomart(fpBytes: Uint8Array): string[] {
  const W = 17, H = 9, chars = ' .o+=*BOX@%&#/^';
  const grid = new Array(W * H).fill(0);
  let x = 8, y = 4;
  for (const byte of fpBytes) {
    for (let i = 0; i < 4; i++) {
      const pair = (byte >> (i * 2)) & 3;
      x = Math.min(W - 1, Math.max(0, x + ((pair & 1) ? 1 : -1)));
      y = Math.min(H - 1, Math.max(0, y + ((pair & 2) ? 1 : -1)));
      grid[y * W + x] = Math.min(grid[y * W + x] + 1, chars.length - 1);
    }
  }
  grid[4 * W + 8] = -1; grid[y * W + x] = -2;
  const rows: string[] = [];
  for (let r = 0; r < H; r++) {
    let row = '';
    for (let c = 0; c < W; c++) {
      const v = grid[r * W + c];
      row += v === -1 ? 'S' : v === -2 ? 'E' : chars[v];
    }
    rows.push(row);
  }
  return rows;
}
export function fingerprintBytes(fp: string): Uint8Array | null {
  const m = fp.trim().match(/^SHA256:(.+)$/);
  return m ? b64ToBytes(m[1]) : null;
}

// Diff karakter untuk verify HMAC: posisi yang berbeda (normalisasi hex/b64).
export function diffSummary(expected: string, computedHex: string, computedB64: string):
  { match: boolean; differing: number; total: number; firstDiff: number } {
  const e = expected.trim().replace(/\s+/g, '');
  const isHex = /^[0-9a-fA-F]+$/.test(e) && e.length === computedHex.length;
  const target = isHex ? computedHex : computedB64;
  const a = isHex ? e.toLowerCase() : e;
  const total = Math.max(a.length, target.length);
  let differing = 0, firstDiff = -1;
  for (let i = 0; i < total; i++) if (a[i] !== target[i]) { differing++; if (firstDiff < 0) firstDiff = i; }
  return { match: differing === 0, differing, total, firstDiff };
}

export function validityTimeline(notBefore: string, notAfter: string, nowMs: number):
  { pct: number; daysLeft: number; totalDays: number; state: 'belum' | 'berlaku' | 'kedaluwarsa' } | null {
  const a = Date.parse(notBefore), b = Date.parse(notAfter);
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return null;
  const pct = Math.min(100, Math.max(0, ((nowMs - a) / (b - a)) * 100));
  return {
    pct, totalDays: Math.round((b - a) / 86400000),
    daysLeft: Math.ceil((b - nowMs) / 86400000),
    state: nowMs < a ? 'belum' : nowMs > b ? 'kedaluwarsa' : 'berlaku',
  };
}

export const expansion = (inputBytes: number, outputChars: number) =>
  inputBytes > 0 ? outputChars / inputBytes : 0;
export const scaleFraction = (bytes: number, max: number) =>
  max > 0 ? Math.min(1, Math.log2(bytes + 1) / Math.log2(max + 1)) : 0;
