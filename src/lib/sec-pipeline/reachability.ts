// Pemeriksa Keterjangkauan Situs (#171) — logika murni, tanpa DOM.
// Semua fetch memakai credentials:'omit' + referrerPolicy:'no-referrer':
// tool ini tidak boleh mengirim kredensial apa pun ke target. Tidak ada
// penyimpanan (localStorage), tidak ada pencatatan URL/hasil ke konsol.

export interface ProbeResult {
  /** true bila server menjawab (status apa pun — no-cors tidak bisa membedakan). */
  up: boolean;
  /** RTT tercepat dari percobaan yang berhasil (ms), null bila tidak menjawab. */
  ms: number | null;
  /** RTT tiap percobaan (null = percobaan gagal). */
  attempts: (number | null)[];
}

export interface RedirectResult {
  /** true bila hop pertama adalah redirect (tipe opaqueredirect). */
  redirect: boolean;
  /** false bila fetch gagal sehingga redirect tidak bisa diperiksa. */
  checked: boolean;
}

export interface FaviconResult {
  exists: boolean;
  width: number | null;
  height: number | null;
}

export interface DohAnswer {
  name: string;
  type: number;
  ttl: number;
  data: string;
}

export interface DohResult {
  ok: boolean;
  /** Kode status DNS: 0 = NOERROR, 3 = NXDOMAIN, null = tidak bisa ditanya. */
  status: number | null;
  answers: DohAnswer[];
  source: 'cloudflare' | 'google' | null;
  error?: string;
}

export interface InternetDbResult {
  ip: string;
  ports: number[];
  hostnames: string[];
  cpes: string[];
  tags: string[];
  vulns: string[];
}

export interface NormalizedUrl {
  url: string;
  /** true bila protokol https:// ditambahkan karena input tidak punya skema. */
  wasNormalized: boolean;
}

/** Normalisasi input pengguna: trim, tambah https:// bila tanpa skema, tolak
 *  skema non-http(s) dan URL berisi kredensial (userinfo). */
export function normalizeTargetUrl(
  input: string,
  locale: 'id' | 'en' = 'id'
): { ok: true; value: NormalizedUrl } | { ok: false; error: string } {
  const en = locale === 'en';
  const raw = input.trim();
  if (!raw) return { ok: false, error: en ? 'Enter the site URL to check.' : 'Masukkan URL situs yang mau diperiksa.' };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: en ? 'Invalid URL. Example: example.com or https://example.com.' : 'URL tidak valid. Contoh: example.com atau https://example.com.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: en ? 'Only http:// or https:// URLs can be checked.' : 'Hanya URL http:// atau https:// yang bisa diperiksa.' };
  }
  if (url.username || url.password) {
    return { ok: false, error: en ? 'URL contains credentials (username:password@) — not supported.' : 'URL berisi kredensial (username:password@) — tidak didukung.' };
  }
  return { ok: true, value: { url: url.href, wasNormalized: withScheme !== raw } };
}

export interface FetchLike {
  (input: string, init?: RequestInit): Promise<Response>;
}

interface ProbeOpts {
  timeoutMs?: number;
  attempts?: number;
  fetchImpl?: FetchLike;
}

function withTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, clear: () => clearTimeout(timer) };
}

/** Reachability + RTT: fetch HEAD no-cors. Opaque response = "menjawab"
 *  (status tidak bisa dibaca); reject = tidak menjawab / down / timeout /
 *  diblokir. 2 percobaan, yang tercepat menang. */
export async function probeReachability(url: string, opts: ProbeOpts = {}): Promise<ProbeResult> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const attempts = opts.attempts ?? 2;
  const doFetch = opts.fetchImpl ?? fetch;
  const results: (number | null)[] = [];
  for (let i = 0; i < attempts; i++) {
    const { signal, clear } = withTimeout(timeoutMs);
    const t0 = Date.now();
    try {
      await doFetch(url, {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal,
      });
      results.push(Date.now() - t0);
    } catch {
      results.push(null);
    } finally {
      clear();
    }
  }
  const okTimes = results.filter((t): t is number => t !== null);
  return { up: okTimes.length > 0, ms: okTimes.length ? Math.min(...okTimes) : null, attempts: results };
}

/** Boolean redirect: satu fetch dengan redirect:'manual'. Tipe
 *  'opaqueredirect' = ada redirect pada hop pertama (tujuan & jumlah hop
 *  TIDAK bisa diketahui dari browser).
 *
 *  GOTCHA (terbukti di smoke CDP 2026-12-06): mode 'no-cors' WAJIB memakai
 *  redirect 'follow' — 'no-cors' + 'manual' langsung throw TypeError
 *  ("Request mode is no-cors but the redirect mode is not follow").
 *  Karena itu probe ini memakai mode 'cors': respons redirect HANYA
 *  terdeteksi sebagai opaqueredirect bila respons itu sendiri lolos CORS
 *  (server mengirim Access-Control-Allow-Origin) — Chrome memeriksa CORS
 *  pada respons redirect sebelum mengembalikan opaqueredirect (terbukti:
 *  302 tanpa ACAO reject, 302 dengan ACAO:* resolve opaqueredirect).
 *  Jadi reject berarti "tidak bisa dipastikan", BUKAN "tidak ada redirect"
 *  (lihat ReachabilityTool.astro — jangan pernah menyimpulkannya). */
export async function probeRedirect(url: string, opts: ProbeOpts = {}): Promise<RedirectResult> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const doFetch = opts.fetchImpl ?? fetch;
  const { signal, clear } = withTimeout(timeoutMs);
  try {
    const res = await doFetch(url, {
      method: 'HEAD',
      mode: 'cors',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'manual',
      signal,
    });
    return { redirect: res.type === 'opaqueredirect', checked: true };
  } catch {
    return { redirect: false, checked: false };
  } finally {
    clear();
  }
}

/** Favicon oracle: <img> ke {origin}/favicon.ico. onload = ada (+ dimensi),
 *  onerror = tidak ada / tidak bisa diakses. */
export async function probeFavicon(
  origin: string,
  opts: { timeoutMs?: number; newImage?: () => HTMLImageElement } = {}
): Promise<FaviconResult> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const makeImage = opts.newImage ?? (() => new Image());
  return new Promise((resolve) => {
    const img = makeImage();
    const timer = setTimeout(() => resolve({ exists: false, width: null, height: null }), timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve({ exists: true, width: img.naturalWidth || null, height: img.naturalHeight || null });
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve({ exists: false, width: null, height: null });
    };
    img.src = `${origin}/favicon.ico`;
  });
}

const DOH_TYPES: Record<string, number> = { A: 1, AAAA: 28, MX: 15 };

/** DNS via DoH (JSON): Cloudflare dulu, Google sebagai fallback. Mengembalikan
 *  jawaban mentah beserta sumbernya; UI yang memberi label "menurut resolver
 *  publik, bukan resolver Anda". */
export async function queryDoH(
  host: string,
  type: 'A' | 'AAAA' | 'MX',
  opts: { fetchImpl?: FetchLike; locale?: 'id' | 'en' } = {}
): Promise<DohResult> {
  const en = opts.locale === 'en';
  const doFetch = opts.fetchImpl ?? fetch;
  const q = `name=${encodeURIComponent(host)}&type=${DOH_TYPES[type]}`;
  const endpoints: { source: 'cloudflare' | 'google'; url: string; init: RequestInit }[] = [
    {
      source: 'cloudflare',
      url: `https://cloudflare-dns.com/dns-query?${q}`,
      init: { headers: { Accept: 'application/dns-json' } },
    },
    {
      source: 'google',
      url: `https://dns.google/resolve?${q}`,
      init: {},
    },
  ];
  let lastError = en ? 'resolver did not answer' : 'resolver tidak menjawab';
  for (const ep of endpoints) {
    try {
      const res = await doFetch(ep.url, ep.init);
      if (!res.ok) {
        lastError = en ? `resolver ${ep.source} answered HTTP ${res.status}` : `resolver ${ep.source} menjawab HTTP ${res.status}`;
        continue;
      }
      const body = (await res.json()) as {
        Status?: number;
        Answer?: { name: string; type: number; TTL: number; data: string }[];
      };
      const answers = (body.Answer ?? []).map((a) => ({
        name: a.name,
        type: a.type,
        ttl: a.TTL,
        data: String(a.data),
      }));
      return { ok: true, status: body.Status ?? null, answers, source: ep.source };
    } catch {
      lastError = en ? `could not contact resolver ${ep.source}` : `tidak bisa menghubungi resolver ${ep.source}`;
    }
  }
  return { ok: false, status: null, answers: [], source: null, error: lastError };
}

/** Shodan InternetDB (pasif, tanpa API key): data publik tentang satu IPv4.
 *  404 / gagal = null (tidak ada data), bukan error fatal. */
export async function queryInternetDB(
  ipv4: string,
  opts: { fetchImpl?: FetchLike } = {}
): Promise<InternetDbResult | null> {
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`https://internetdb.shodan.io/${encodeURIComponent(ipv4)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      ip?: string;
      ports?: number[];
      hostnames?: string[];
      cpes?: string[];
      tags?: string[];
      vulns?: string[];
    };
    return {
      ip: body.ip ?? ipv4,
      ports: body.ports ?? [],
      hostnames: body.hostnames ?? [],
      cpes: body.cpes ?? [],
      tags: body.tags ?? [],
      vulns: body.vulns ?? [],
    };
  } catch {
    return null;
  }
}

/** Perintah curl yang setara dengan pemeriksaan manual (untuk kartu
 *  "Tetap buta"): -sI = HEAD, mengikuti redirect, menampilkan header. */
export function buildCurlCommand(url: string): string {
  const escaped = url.replace(/'/g, `'\\''`);
  return `curl -sIL '${escaped}'`;
}
