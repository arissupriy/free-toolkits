// Pembedah string User-Agent #119 — Bowser 2.15.1 (MIT) sebagai parser
// (delta 08-07; UAParser.js DILARANG — lini 2.x berlisensi
// AGPL-3.0-or-later, Jebakan 1). Modul ini membungkus Bowser dengan:
//  - tokenizer string mentah (produk + komentar) agar setiap klaim
//    dapat menunjuk TOKEN BUKTINYA di dalam string;
//  - penjelasan per token, termasuk mengapa token itu menyesatkan;
//  - penanda nilai BEKU UA Reduction — ditampilkan apa adanya dan
//    DILARANG "dikoreksi" menjadi versi/model nyata (konsep §1.D.6);
//  - deteksi bot yang MENGAKU — klaim string, bukan verifikasi.
// String yang diurai hanya yang diberikan pemanggil; modul ini tidak
// membaca navigator.userAgent sendiri.
import Bowser from 'bowser';

export const UA_PARSER_VERSION = '2.15.1'; // pin exact package.json (delta 08-07)

export type UaTokenRole =
  | 'compat' // token kompatibilitas historis (Mozilla/5.0, KHTML…)
  | 'browser' // token yang menjadi bukti browser
  | 'browser-version' // token pembawa versi browser (Version/)
  | 'engine' // token mesin render
  | 'os' // potongan komentar pembawa klaim OS
  | 'platform' // potongan komentar platform/perangkat
  | 'device' // potongan komentar perangkat (iPhone, K…)
  | 'arch' // arsitektur (Win64, x64)
  | 'bot' // token yang mengaku bot/crawler
  | 'url' // URL info di komentar bot
  | 'unknown';

export interface UaToken {
  text: string;
  start: number;
  end: number;
  context: 'product' | 'comment';
  role: UaTokenRole;
  note: string;
}

export interface UaClaim {
  key: 'browser' | 'engine' | 'os' | 'platform';
  label: string;
  value: string | null;
  /** Teks token mentah yang menjadi bukti klaim ini (bila ada). */
  evidence: string | null;
  status: 'detected' | 'absent';
  note?: string;
}

export interface FrozenMarker {
  token: string;
  note: string;
}

export interface UaAnalysis {
  status: 'empty' | 'unknown' | 'parsed';
  claims: UaClaim[];
  tokens: UaToken[];
  frozen: FrozenMarker[];
  selfDeclaredBot: { token: string; note: string } | null;
}

const PRODUCT_NOTES: Array<[RegExp, UaTokenRole, string]> = [
  [/^Mozilla\//i, 'compat', 'Token kompatibilitas historis: hampir semua browser modern memakainya sejak perang browser era Netscape. Ia TIDAK berarti browser ini Mozilla/Netscape.'],
  [/^AppleWebKit\//i, 'engine', 'Token mesin WebKit. Chrome/Edge memakainya walau mesinnya Blink (fork WebKit) — token ini bukti garis keturunan, bukan nama mesin yang berjalan.'],
  [/^Gecko\//i, 'engine', 'Token mesin Gecko milik Firefox. Banyak browser non-Firefox menulis "like Gecko" di komentar demi kompatibilitas situs lama.'],
  [/^Trident\//i, 'engine', 'Mesin Internet Explorer lama. Kemunculannya berarti mode kompatibilitas IE atau aplikasi tertanam lama.'],
  [/^Presto\//i, 'engine', 'Mesin Opera lama (sebelum Opera beralih ke Blink pada 2013).'],
  [/^Edg(iOS|A)?\//i, 'browser', 'Token Microsoft Edge modern (Chromium). Inilah bukti Edge yang sebenarnya — string Edge juga membawa token Chrome/ dan Safari/ untuk kompatibilitas.'],
  [/^Edge\//i, 'browser', 'Token Microsoft Edge lama (EdgeHTML, sebelum Chromium).'],
  [/^OPR\//i, 'browser', 'Token Opera modern. String Opera juga membawa Chrome/ dan Safari/; OPR/ adalah bukti yang menentukan.'],
  [/^CriOS\//i, 'browser', 'Chrome di iOS. Mesinnya tetap WebKit (kewajiban platform Apple) walau mereknya Chrome.'],
  [/^FxiOS\//i, 'browser', 'Firefox di iOS. Mesinnya tetap WebKit (kewajiban platform Apple) walau mereknya Firefox.'],
  [/^Firefox\//i, 'browser', 'Token Firefox. Versi yang tertulis di sini adalah versi Firefox yang sebenarnya.'],
  [/^SamsungBrowser\//i, 'browser', 'Samsung Internet di perangkat Samsung; berbasis Chromium tetapi token inilah buktinya.'],
  [/^YaBrowser\//i, 'browser', 'Yandex Browser; berbasis Chromium dengan token pembeda ini.'],
  [/^Vivaldi\//i, 'browser', 'Vivaldi; berbasis Chromium. Sebagian versi Vivaldi sengaja tidak mengirim token ini dan tampil sebagai Chrome.'],
  [/^DuckDuckGo\//i, 'browser', 'Browser/aplikasi DuckDuckGo.'],
  [/^Chromium\//i, 'browser', 'Build Chromium murni (basis open-source Chrome) atau browser turunan yang memakai token ini.'],
  [/^Chrome\//i, 'browser', 'Token Chrome — tetapi juga dibawa SEMUA browser berbasis Chromium (Edge, Opera, Brave, Vivaldi…). Chrome murni hanya dapat disimpulkan bila tidak ada token browser lain yang lebih spesifik.'],
  [/^Version\//i, 'browser-version', 'Pembawa versi Safari yang sebenarnya. Token Safari/ di belakangnya membawa nomor build WebKit, BUKAN versi Safari.'],
  [/^Safari\//i, 'browser', 'Token Safari generik yang juga dikirim browser Chromium untuk kompatibilitas. Nomor sesudahnya adalah build WebKit, bukan versi Safari (lihat token Version/).'],
  [/^Mobile(\/|$)/i, 'device', 'Penanda perangkat bergerak pada string ini.'],
  [/^Googlebot\//i, 'bot', 'Token yang MENGAKU sebagai Googlebot. Klaim di dalam string dapat dipalsukan siapa pun — Google memverifikasi crawler-nya lewat DNS terbalik, bukan lewat string ini.'],
  [/bot\/|crawler|spider/i, 'bot', 'Token yang mengaku sebagai bot/crawler. Itu klaim string, bukan verifikasi identitas.'],
];

const COMMENT_NOTES: Array<[RegExp, UaTokenRole, string]> = [
  [/^Windows NT 10\.0$/i, 'os', 'Klaim Windows 10 — TETAPI Windows 11 juga mengirim token yang persis sama (platform dibekukan). String ini tidak dapat membedakan Windows 10 dan 11.'],
  [/^Windows NT/i, 'os', 'Klaim versi Windows keluarga NT (6.1 = Windows 7, 6.3 = Windows 8.1, 10.0 = Windows 10/11).'],
  [/^Win64$|^x64$|^WOW64$/i, 'arch', 'Penanda arsitektur 64-bit (WOW64 = browser 32-bit di Windows 64-bit).'],
  [/^Macintosh$/i, 'platform', 'Platform Mac desktop.'],
  [/Mac OS X/i, 'os', 'Klaim macOS. Pada string Chrome desktop modern nilainya dibekukan di 10_15_7 oleh UA Reduction, apa pun versi macOS sebenarnya.'],
  [/^Android/i, 'os', 'Klaim Android. Pada string Chrome Android modern versinya dibekukan menjadi "Android 10" oleh UA Reduction.'],
  [/^K$/, 'device', 'Model perangkat DIBEKUKAN: huruf "K" adalah penanda UA Reduction yang menggantikan nama model ponsel sebenarnya. Model TIDAK dapat diidentifikasi dari string ini.'],
  [/^iPhone$|^iPad$|^iPod$/i, 'device', 'Klaim keluarga perangkat Apple. Model persisnya (mis. iPhone seri berapa) tidak pernah tertulis di UA.'],
  [/CPU (iPhone )?OS/i, 'os', 'Klaim versi iOS; garis bawah adalah pemisah versi (18_0 = 18.0).'],
  [/^Linux/i, 'platform', 'Platform Linux (juga menjadi awalan string Android).'],
  [/^X11/i, 'platform', 'Sistem jendela X11 pada Unix/Linux desktop.'],
  [/KHTML, like Gecko/i, 'compat', 'Frasa kompatibilitas historis: KHTML (mesin Konqueror) adalah leluhur WebKit; "like Gecko" ditulis agar situs lama melayani string ini seperti Firefox.'],
  [/^compatible$/i, 'compat', 'Penanda kompatibilitas yang biasa mendahului token bot/crawler.'],
  [/^\+?https?:\/\//i, 'url', 'URL informasi yang dicantumkan penulis string (umum pada bot yang mengumumkan diri).'],
  [/bot|crawler|spider|slurp/i, 'bot', 'Potongan komentar yang mengaku bot/crawler — klaim string, bukan verifikasi.'],
];

function classifyProduct(text: string): { role: UaTokenRole; note: string } {
  for (const [re, role, note] of PRODUCT_NOTES) if (re.test(text)) return { role, note };
  return { role: 'unknown', note: 'Token produk yang tidak dikenal parser — tidak ada klaim yang dibuat darinya.' };
}
function classifyComment(text: string): { role: UaTokenRole; note: string } {
  for (const [re, role, note] of COMMENT_NOTES) if (re.test(text)) return { role, note };
  return { role: 'unknown', note: 'Potongan komentar yang tidak dikenal — diteruskan apa adanya, tidak diklaim sebagai apa pun.' };
}

/** Tokenisasi string mentah: token produk di luar kurung + potongan
 * komentar di dalam kurung (dipisah ';'), lengkap dengan offset agar
 * UI dapat mewarnai token DI TEMPAT di dalam string aslinya. */
export function tokenizeUa(ua: string): UaToken[] {
  const tokens: UaToken[] = [];
  let i = 0;
  const push = (text: string, start: number, context: 'product' | 'comment') => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const lead = text.indexOf(trimmed);
    const c = context === 'product' ? classifyProduct(trimmed) : classifyComment(trimmed);
    tokens.push({ text: trimmed, start: start + lead, end: start + lead + trimmed.length, context, role: c.role, note: c.note });
  };
  while (i < ua.length) {
    if (ua[i] === '(') {
      const close = ua.indexOf(')', i);
      const end = close === -1 ? ua.length : close;
      let partStart = i + 1;
      for (let j = i + 1; j <= end; j++) {
        if (j === end || ua[j] === ';') {
          push(ua.slice(partStart, j), partStart, 'comment');
          partStart = j + 1;
        }
      }
      i = end + 1;
    } else {
      let j = i;
      while (j < ua.length && ua[j] !== '(' && ua[j] !== ' ') j++;
      if (j > i) push(ua.slice(i, j), i, 'product');
      i = j + 1;
    }
  }
  return tokens;
}

const BROWSER_EVIDENCE: Record<string, string[]> = {
  'Chrome': ['Chrome/', 'Chromium/'],
  'Chromium': ['Chromium/'],
  'Microsoft Edge': ['Edg/', 'EdgA/', 'EdgiOS/', 'Edge/'],
  'Opera': ['OPR/'],
  'Firefox': ['Firefox/', 'FxiOS/'],
  'Safari': ['Version/', 'Safari/'],
  'Samsung Internet': ['SamsungBrowser/'],
  'Yandex Browser': ['YaBrowser/'],
  'Googlebot': ['Googlebot/'],
  'Vivaldi': ['Vivaldi/'],
  'DuckDuckGo': ['DuckDuckGo/'],
};

function findToken(tokens: UaToken[], prefixes: string[]): string | null {
  for (const p of prefixes) {
    const hit = tokens.find((t) => t.text.startsWith(p));
    if (hit) return hit.text;
  }
  return null;
}

const FROZEN_BROWSER_VERSION = /^(Chrome|Chromium|Edg|EdgA|EdgiOS|OPR)\/\d+\.0\.0\.0$/;

export function analyzeUa(raw: string): UaAnalysis {
  const ua = (raw ?? '').trim();
  if (!ua) return { status: 'empty', claims: [], tokens: [], frozen: [], selfDeclaredBot: null };
  const tokens = tokenizeUa(ua);
  let parsed: ReturnType<typeof Bowser.parse> | null = null;
  try {
    parsed = Bowser.parse(ua);
  } catch {
    parsed = null;
  }
  const browserName = parsed?.browser?.name?.trim() ?? '';
  if (!parsed || !browserName) {
    return { status: 'unknown', claims: [], tokens, frozen: [], selfDeclaredBot: detectBot(tokens) };
  }

  const claims: UaClaim[] = [];
  const bVersion = parsed.browser.version?.trim();
  claims.push({
    key: 'browser',
    label: 'Browser',
    value: bVersion ? `${browserName} ${bVersion}` : browserName,
    evidence: findToken(tokens, BROWSER_EVIDENCE[browserName] ?? [`${browserName.split(' ')[0]}/`]),
    status: 'detected',
  });

  const engineName = parsed.engine?.name?.trim();
  if (engineName) {
    const ev = engineName === 'Blink' || engineName === 'WebKit'
      ? findToken(tokens, ['AppleWebKit/'])
      : engineName === 'Gecko'
        ? findToken(tokens, ['Gecko/'])
        : engineName === 'Trident'
          ? findToken(tokens, ['Trident/'])
          : null;
    claims.push({
      key: 'engine',
      label: 'Mesin render',
      value: parsed.engine.version ? `${engineName} ${parsed.engine.version}` : engineName,
      evidence: ev,
      status: 'detected',
      note: engineName === 'Blink' ? 'String hanya membawa token AppleWebKit/ — Blink adalah fork WebKit, jadi token itulah buktinya.' : undefined,
    });
  } else {
    claims.push({ key: 'engine', label: 'Mesin render', value: null, evidence: null, status: 'absent' });
  }

  const osName = parsed.os?.name?.trim();
  if (osName) {
    const osPart = tokens.find((t) => t.context === 'comment' && t.role === 'os');
    claims.push({
      key: 'os',
      label: 'Sistem operasi',
      value: parsed.os.version ? `${osName} ${parsed.os.version}` : osName,
      evidence: osPart?.text ?? null,
      status: 'detected',
      note: tokens.some((t) => /^Windows NT 10\.0$/i.test(t.text))
        ? 'Token "Windows NT 10.0" juga dipakai Windows 11 — string tidak dapat membedakannya.'
        : undefined,
    });
  } else {
    claims.push({ key: 'os', label: 'Sistem operasi', value: null, evidence: null, status: 'absent' });
  }

  const p = parsed.platform;
  if (p?.type || p?.vendor || p?.model) {
    const parts = [p.type, p.vendor, p.model].filter(Boolean).join(' · ');
    const ev = p.type === 'mobile' || p.type === 'tablet'
      ? (tokens.find((t) => /^Mobile(\/|$)/i.test(t.text))?.text
        ?? tokens.find((t) => t.role === 'device')?.text
        ?? null)
      : null;
    claims.push({
      key: 'platform',
      label: 'Platform / perangkat',
      value: parts,
      evidence: ev,
      status: 'detected',
      note: p.type === 'bot' ? 'Bowser mengklasifikasikan platform string ini sebagai bot dari tokennya.' : undefined,
    });
  } else {
    claims.push({ key: 'platform', label: 'Platform / perangkat', value: null, evidence: null, status: 'absent' });
  }

  // Penanda beku UA Reduction — tampil apa adanya, tidak dikoreksi.
  const frozen: FrozenMarker[] = [];
  for (const t of tokens) {
    if (t.context === 'product' && FROZEN_BROWSER_VERSION.test(t.text)) {
      frozen.push({
        token: t.text,
        note: 'Versi dibekukan UA Reduction: bagian build/patch ditampilkan 0.0.0. Versi persis di balik angka mayor ini tidak dapat diketahui dari string.',
      });
    }
    if (t.context === 'comment' && /^K$/.test(t.text)) {
      frozen.push({
        token: 'K',
        note: 'Model perangkat dibekukan UA Reduction menjadi penanda "K". Model ponsel TIDAK dapat diidentifikasi dari string ini — parser yang mengklaim sebaliknya sedang mengarang.',
      });
    }
    if (t.context === 'comment' && /^Android 10$/i.test(t.text) && tokens.some((x) => /^K$/.test(x.text))) {
      frozen.push({
        token: t.text,
        note: 'Versi Android pada string tereduksi dibekukan di 10 oleh UA Reduction, apa pun versi Android sebenarnya.',
      });
    }
    if (t.context === 'comment' && /^Windows NT 10\.0$/i.test(t.text)) {
      frozen.push({
        token: t.text,
        note: 'Token platform dibekukan: Windows 11 mengirim token yang sama persis, jadi string ini tidak membuktikan Windows 10.',
      });
    }
    if (t.context === 'comment' && /Mac OS X 10_15_7/i.test(t.text) && tokens.some((x) => /^Chrome\//i.test(x.text))) {
      frozen.push({
        token: t.text,
        note: 'Versi macOS pada string Chrome desktop tereduksi dibekukan di 10.15.7 oleh UA Reduction.',
      });
    }
  }

  return { status: 'parsed', claims, tokens, frozen, selfDeclaredBot: detectBot(tokens) };
}

function detectBot(tokens: UaToken[]): UaAnalysis['selfDeclaredBot'] {
  const hit = tokens.find((t) => t.role === 'bot');
  if (!hit) return null;
  return {
    token: hit.text,
    note: 'String ini MENGAKU sebagai bot/crawler lewat token tersebut. Itu klaim di dalam string — siapa pun dapat menulisnya, dan bot sungguhan juga dapat menyamar sebagai browser. Bukan verifikasi identitas.',
  };
}

export interface UaSample { id: string; label: string; ua: string }

export const SAMPLE_UAS: UaSample[] = [
  {
    id: 'chrome-windows',
    label: 'Chrome desktop (Windows, tereduksi)',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  },
  {
    id: 'chrome-android',
    label: 'Chrome Android (tereduksi — model beku "K")',
    ua: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  },
  {
    id: 'safari-ios',
    label: 'Safari iOS (iPhone)',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  {
    id: 'firefox-windows',
    label: 'Firefox desktop (Windows)',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  },
  {
    id: 'edge-windows',
    label: 'Edge (Windows — token Edg/ di atas Chrome/)',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
  },
  {
    id: 'googlebot',
    label: 'Bot yang mengumumkan diri (Googlebot)',
    ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
];
