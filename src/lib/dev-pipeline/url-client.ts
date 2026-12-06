// URL Encoder/Decoder & Query Builder (konsep §4 #51, Tier 3 native JS).
// Hanya memakai API bawaan browser (URL, URLSearchParams,
// encodeURIComponent) — tanpa wasm, tanpa dependensi.
export interface UrlParam {
  key: string;
  value: string;
}

export interface UrlParts {
  valid: boolean;
  error?: string;
  href?: string;
  protocol?: string;
  username?: string;
  password?: string;
  hostname?: string;
  host?: string;
  port?: string;
  pathname?: string;
  search?: string;
  hash?: string;
  origin?: string;
  params?: UrlParam[];
}

export function parseUrl(input: string): UrlParts {
  const trimmed = input.trim();
  if (!trimmed) return { valid: false, error: 'URL kosong — tempel URL dulu.' };
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL tidak valid — sertakan skema (mis. https://).' };
  }
  const params: UrlParam[] = [];
  u.searchParams.forEach((value, key) => params.push({ key, value }));
  return {
    valid: true,
    href: u.href,
    protocol: u.protocol,
    username: u.username,
    password: u.password,
    hostname: u.hostname,
    host: u.host,
    port: u.port,
    pathname: u.pathname,
    search: u.search,
    hash: u.hash,
    origin: u.origin,
    params,
  };
}

// buildUrl merakit URL dari base + daftar param (nilai di-encode otomatis
// oleh URLSearchParams; kunci duplikat dipertahankan berurutan).
export function buildUrl(base: string, params: UrlParam[]): { url: string; error?: string } {
  const trimmed = base.trim();
  if (!trimmed) return { url: '', error: 'URL dasar kosong.' };
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return { url: '', error: 'URL dasar tidak valid — sertakan skema (mis. https://).' };
  }
  const sp = new URLSearchParams();
  for (const p of params) {
    if (p.key === '' && p.value === '') continue;
    sp.append(p.key, p.value);
  }
  u.search = sp.toString();
  return { url: u.href };
}

export function encodeComponent(s: string): string {
  return encodeURIComponent(s);
}

export function decodeComponent(s: string): { value: string; error?: string } {
  try {
    return { value: decodeURIComponent(s) };
  } catch {
    return { value: s, error: 'Tidak bisa di-decode — urutan % tidak valid.' };
  }
}

export function encodeFullUrl(s: string): string {
  return encodeURI(s);
}

export function decodeFullUrl(s: string): { value: string; error?: string } {
  try {
    return { value: decodeURI(s) };
  } catch {
    return { value: s, error: 'Tidak bisa di-decode — urutan % tidak valid.' };
  }
}
