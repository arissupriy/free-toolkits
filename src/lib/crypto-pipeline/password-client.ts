// Klien Tier-3 JS #58 Password Generator & Entropy Checker.
// Generator: crypto.getRandomValues (CSPRNG WebCrypto) + rejection
// sampling — TIDAK PERNAH memakai PRNG non-kriptografis bawaan JS.
// Penilai: @zxcvbn-ts/core 4.3.0
// dimuat malas (dynamic import, pola pq-client): kamus bahasa adalah
// chunk ESM same-origin yang hanya diunduh saat tool dipakai.
//
// API diverifikasi dari paket terpasang (core/dist/index.d.ts):
//   new ZxcvbnFactory(options?) — options { dictionary, graphs,
//   translations }; .check(password) → { score 0-4, guessesLog10,
//   crackTimes { onlineThrottlingXPerHour, onlineNoThrottlingXPerSecond,
//   offlineSlowHashingXPerSecond, offlineFastHashingXPerSecond }
//   masing-masing { seconds, display }, feedback { warning,
//   suggestions }, sequence [{ pattern, token }] }.
// Terjemahan umpan balik ditulis sendiri dalam Bahasa Indonesia
// (struktur kunci sama persis dengan @zxcvbn-ts/language-en 4.1.2).
//
// Password yang dibuat/diperiksa TIDAK PERNAH disimpan, di-log, atau
// dimasukkan ke URL (delta 04-11) — modul ini tidak menyentuh storage.

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
} as const;

export type CharsetKey = keyof typeof CHARSETS;
export const CHARSET_KEYS = Object.keys(CHARSETS) as CharsetKey[];

/** Indeks acak seragam [0, max) dari CSPRNG dengan rejection sampling:
 * byte >= limit dibuang agar tidak ada bias modulo. */
export function randomIndex(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 256) {
    throw new Error('randomIndex: max harus bilangan bulat 1..256.');
  }
  const limit = 256 - (256 % max);
  const buf = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

export interface GenerateOptions {
  length: number;
  sets: CharsetKey[];
}

/** Buat password: minimal satu karakter dari setiap set terpilih
 * (jaminan set), sisanya dari alfabet gabungan, lalu diacak posisinya
 * (Fisher–Yates dengan indeks CSPRNG). */
export function generatePassword(opts: GenerateOptions): string {
  const { length, sets } = opts;
  if (!Number.isInteger(length) || length < 4 || length > 128) {
    throw new Error('Panjang password harus 4..128.');
  }
  if (sets.length === 0) throw new Error('Pilih minimal satu set karakter.');
  if (length < sets.length) throw new Error('Panjang lebih kecil dari jumlah set karakter.');
  const union = sets.map((k) => CHARSETS[k]).join('');
  const chars: string[] = [];
  for (const k of sets) {
    const set = CHARSETS[k];
    chars.push(set[randomIndex(set.length)]);
  }
  while (chars.length < length) chars.push(union[randomIndex(union.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** Entropi generator dalam bit: panjang × log2(ukuran alfabet). */
export function entropyBits(length: number, sets: CharsetKey[]): number {
  const size = sets.reduce((n, k) => n + CHARSETS[k].length, 0);
  if (size <= 1 || length <= 0) return 0;
  return Math.round(length * Math.log2(size) * 10) / 10;
}

export function entropyLabel(bits: number): string {
  if (bits < 40) return 'Lemah';
  if (bits < 60) return 'Sedang';
  if (bits < 80) return 'Kuat';
  if (bits < 100) return 'Sangat kuat';
  return 'Unggul';
}

export const SCORE_LABELS = ['Sangat lemah', 'Lemah', 'Sedang', 'Kuat', 'Sangat kuat'] as const;

// --- Penilai zxcvbn-ts ---

const ID_TRANSLATIONS = {
  warnings: {
    straightRow: 'Barisan tombol lurus pada keyboard mudah ditebak.',
    keyPattern: 'Pola keyboard pendek mudah ditebak.',
    simpleRepeat: 'Karakter berulang seperti "aaa" mudah ditebak.',
    extendedRepeat: 'Pola karakter berulang seperti "abcabcabc" mudah ditebak.',
    sequences: 'Urutan karakter umum seperti "abc" mudah ditebak.',
    recentYears: 'Tahun-tahun terakhir mudah ditebak.',
    dates: 'Tanggal mudah ditebak.',
    topTen: 'Password ini termasuk yang paling sering dipakai.',
    topHundred: 'Password ini sering dipakai.',
    common: 'Password ini umum dipakai.',
    similarToCommon: 'Password ini mirip dengan password yang umum dipakai.',
    wordByItself: 'Satu kata saja mudah ditebak.',
    namesByThemselves: 'Nama atau nama belakang saja mudah ditebak.',
    commonNames: 'Nama dan nama belakang yang umum mudah ditebak.',
    userInputs: 'Seharusnya tidak ada data pribadi atau data terkait halaman di dalam password.',
    pwned: 'Password ini pernah muncul dalam kebocoran data di Internet.',
  },
  suggestions: {
    l33t: "Hindari penggantian huruf yang mudah ditebak seperti '@' untuk 'a'.",
    reverseWords: 'Hindari ejaan terbalik dari kata yang umum.',
    allUppercase: 'Kapitalisasi sebagian huruf saja, jangan semuanya.',
    capitalization: 'Kapitalisasi lebih dari sekadar huruf pertama.',
    dates: 'Hindari tanggal dan tahun yang berkaitan denganmu.',
    recentYears: 'Hindari tahun-tahun terakhir.',
    associatedYears: 'Hindari tahun yang berkaitan denganmu.',
    sequences: 'Hindari urutan karakter yang umum.',
    repeated: 'Hindari kata dan karakter yang berulang.',
    longerKeyboardPattern: 'Pakai pola keyboard yang lebih panjang dan ubah arah ketik beberapa kali.',
    anotherWord: 'Tambahkan kata lain yang tidak umum.',
    useWords: 'Pakai beberapa kata, tetapi hindari frasa yang umum.',
    noNeed: 'Password yang kuat bisa dibuat tanpa simbol, angka, atau huruf besar.',
    pwned: 'Bila kamu memakai password ini di tempat lain, sebaiknya segera ganti.',
  },
  timeEstimation: {
    ltSecond: 'kurang dari satu detik',
    second: '{base} detik',
    seconds: '{base} detik',
    minute: '{base} menit',
    minutes: '{base} menit',
    hour: '{base} jam',
    hours: '{base} jam',
    day: '{base} hari',
    days: '{base} hari',
    month: '{base} bulan',
    months: '{base} bulan',
    year: '{base} tahun',
    years: '{base} tahun',
    centuries: 'berabad-abad',
  },
};

const PATTERN_LABELS: Record<string, string> = {
  dictionary: 'Kata kamus / kata umum',
  spatial: 'Pola keyboard',
  repeat: 'Pengulangan',
  sequence: 'Urutan karakter',
  wordSequence: 'Rangkaian kata',
  regex: 'Pola umum (mis. tahun)',
  date: 'Tanggal',
  bruteforce: 'Karakter acak',
  separator: 'Pemisah',
};

export interface CrackTimeEntry {
  key: 'onlineThrottling' | 'onlineNoThrottling' | 'offlineSlow' | 'offlineFast';
  label: string;
  display: string;
  seconds: number;
}

export interface PasswordCheckResult {
  score: 0 | 1 | 2 | 3 | 4;
  scoreLabel: string;
  guessesLog10: number;
  crackTimes: CrackTimeEntry[];
  warning: string | null;
  suggestions: string[];
  patterns: { label: string; token: string }[];
}

interface ZxcvbnFactoryLike {
  check(password: string): {
    score: 0 | 1 | 2 | 3 | 4;
    guessesLog10: number;
    crackTimes: Record<string, { seconds: number; display: string }>;
    feedback: { warning: string | null; suggestions: string[] };
    sequence: { pattern: string; token: string }[];
  };
}

let factoryPromise: Promise<ZxcvbnFactoryLike> | null = null;

function loadFactory(): Promise<ZxcvbnFactoryLike> {
  factoryPromise ??= (async () => {
    const [core, common, en] = await Promise.all([
      import('@zxcvbn-ts/core'),
      import('@zxcvbn-ts/language-common'),
      import('@zxcvbn-ts/language-en'),
    ]);
    return new core.ZxcvbnFactory({
      dictionary: { ...common.dictionary, ...en.dictionary },
      graphs: common.adjacencyGraphs,
      translations: ID_TRANSLATIONS,
    }) as unknown as ZxcvbnFactoryLike;
  })();
  return factoryPromise;
}

/** Nilai kekuatan password dengan zxcvbn-ts (dimuat malas). Hasilnya
 * estimasi heuristik — bukan jaminan (ditulis juga di UI). */
export async function checkPasswordStrength(password: string): Promise<PasswordCheckResult> {
  const factory = await loadFactory();
  const r = factory.check(password);
  const ct = r.crackTimes;
  return {
    score: r.score,
    scoreLabel: SCORE_LABELS[r.score],
    guessesLog10: Math.round(r.guessesLog10 * 10) / 10,
    crackTimes: [
      { key: 'onlineThrottling', label: 'Serangan online — server membatasi percobaan', display: ct.onlineThrottlingXPerHour.display, seconds: ct.onlineThrottlingXPerHour.seconds },
      { key: 'onlineNoThrottling', label: 'Serangan online — tanpa batas percobaan', display: ct.onlineNoThrottlingXPerSecond.display, seconds: ct.onlineNoThrottlingXPerSecond.seconds },
      { key: 'offlineSlow', label: 'Offline — hash lambat (bcrypt / Argon2id)', display: ct.offlineSlowHashingXPerSecond.display, seconds: ct.offlineSlowHashingXPerSecond.seconds },
      { key: 'offlineFast', label: 'Offline — hash cepat (kebocoran MD5/SHA, GPU)', display: ct.offlineFastHashingXPerSecond.display, seconds: ct.offlineFastHashingXPerSecond.seconds },
    ],
    warning: r.feedback.warning,
    suggestions: r.feedback.suggestions,
    patterns: r.sequence
      .filter((m) => m.token)
      .map((m) => ({ label: PATTERN_LABELS[m.pattern] ?? m.pattern, token: m.token })),
  };
}
