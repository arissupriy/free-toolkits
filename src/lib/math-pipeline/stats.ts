// Inti statistik deskriptif #129 (MAT-3, delta 09-09). Pekerjaan tool
// ini adalah DEFINISI yang dipilih + dilabeli — bukan komputasi:
// - Varians/sd POPULASI (÷n) dan SAMPEL (÷n−1) selalu berdampingan.
// - Kuartil EMPAT metode berlabel: Type 7 (default), Type 6, Tukey
//   hinges, Moore–McCabe (exclusive). Median konvensional dihitung
//   tersendiri, tidak diturunkan dari metode kuartil aktif.
// - Skewness g₁ (momen, utama) + G₁ (terkoreksi sampel) berdampingan;
//   kurtosis EXCESS (normal = 0) + mentah (normal = 3) pada kartu sama.
// - Statistik tak terdefinisi = null + ALASAN (bukan 0, bukan NaN).
// Numerik: mean + momen sentral dua lintasan dengan penjumlahan
// terkompensasi (Kahan) — jumlah naif pada data ber-offset besar
// (1e9+1, 1e9+2, …) merusak varians; fixture adversarial menguncinya.

export type QuartileMethod = 'type7' | 'type6' | 'tukey' | 'moore-mccabe';

export const QUARTILE_METHODS: { id: QuartileMethod; label: string; note: string }[] = [
  { id: 'type7', label: 'Type 7', note: 'Interpolasi linear h = (n−1)p — default R, NumPy, Google Sheets, Excel QUARTILE.INC.' },
  { id: 'type6', label: 'Type 6', note: 'Interpolasi linear h = (n+1)p — Excel QUARTILE.EXC, Minitab, SPSS.' },
  { id: 'tukey', label: 'Tukey (hinges)', note: 'Median dimasukkan ke kedua belahan saat n ganjil — asal-usul box plot (Tukey, 1977).' },
  { id: 'moore-mccabe', label: 'Moore–McCabe (exclusive)', note: 'Median dikeluarkan dari kedua belahan — konvensi buku ajar pengantar & TI-83/84.' },
];

export type DatasetSeparator = 'newline' | 'comma' | 'semicolon' | 'whitespace';

export interface ParseOptions {
  separator: DatasetSeparator;
  /** Koma desimal Indonesia ("3,5" = 3.5) — dipilih EKPLISIT pengguna, tidak ditebak. */
  decimalComma: boolean;
}

export interface InvalidToken { index: number; raw: string }

export interface ParsedDataset {
  values: number[];
  invalid: InvalidToken[];
  /** Jumlah token tak-kosong yang ditemui (valid + tak valid). */
  tokenCount: number;
}

function parseToken(raw: string, decimalComma: boolean): number | null {
  let t = raw.trim();
  if (!t) return null;
  if (decimalComma) {
    if (t.includes(',')) {
      // "1.234,5" → titik = pemisah ribuan; "3,5" → koma = desimal.
      t = t.replace(/\./g, '').replace(',', '.');
    }
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** Parse dataset teks bebas; token tak valid DIHITUNG & dilaporkan, tidak dibuang diam-diam. */
export function parseDataset(text: string, opts: ParseOptions): ParsedDataset {
  const splitRe = opts.separator === 'newline' ? /\r?\n/
    : opts.separator === 'comma' ? /,/
    : opts.separator === 'semicolon' ? /;/
    : /\s+/;
  const tokens = text.split(splitRe);
  const values: number[] = [];
  const invalid: InvalidToken[] = [];
  let idx = 0;
  for (const raw of tokens) {
    if (!raw.trim()) continue;
    idx++;
    const v = parseToken(raw, opts.decimalComma);
    if (v === null) invalid.push({ index: idx, raw: raw.trim() });
    else values.push(v);
  }
  return { values, invalid, tokenCount: idx };
}

function kahanSum(values: number[]): number {
  let sum = 0, c = 0;
  for (const v of values) {
    const y = v - c;
    const t = sum + y;
    c = (t - sum) - y;
    sum = t;
  }
  return sum;
}

/** Median konvensional: nilai tengah, atau rata-rata dua nilai tengah (n genap). Input harus terurut. */
function medianOfSorted(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function quantileType7(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 1) return sorted[0];
  const h = (n - 1) * p;
  const lo = Math.floor(h), hi = Math.ceil(h);
  return lo === hi ? sorted[lo] : sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

function quantileType6(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 1) return sorted[0];
  const h = (n + 1) * p; // posisi 1-based
  if (h <= 1) return sorted[0];
  if (h >= n) return sorted[n - 1];
  const lo = Math.floor(h);
  return sorted[lo - 1] + (h - lo) * (sorted[lo] - sorted[lo - 1]);
}

export interface QuartileResult { q1: number; q3: number; iqr: number; method: QuartileMethod }

/** Kuartil dari metode yang DINAMAKAN — pemanggil wajib melabeli hasilnya dengan metode ini. */
export function quartiles(sorted: number[], method: QuartileMethod): QuartileResult {
  const n = sorted.length;
  let q1: number, q3: number;
  if (method === 'type7') { q1 = quantileType7(sorted, 0.25); q3 = quantileType7(sorted, 0.75); }
  else if (method === 'type6') { q1 = quantileType6(sorted, 0.25); q3 = quantileType6(sorted, 0.75); }
  else {
    // Hinges: belahan bawah/atas; Tukey memasukkan median saat n ganjil,
    // Moore–McCabe mengeluarkannya. n genap: belahan terbagi dua sama.
    const mid = Math.floor(n / 2);
    const odd = n % 2 === 1;
    const includeMedian = method === 'tukey' && odd;
    const lower = sorted.slice(0, includeMedian ? mid + 1 : mid);
    const upper = sorted.slice(includeMedian || !odd ? mid : mid + 1);
    q1 = medianOfSorted(lower);
    q3 = medianOfSorted(upper);
  }
  return { q1, q3, iqr: q3 - q1, method };
}

export interface OutlierResult { lowerFence: number; upperFence: number; low: number[]; high: number[] }

/** Pencilan pagar 1.5×IQR — konvensi Tukey, dilabeli sebagai konvensi. */
export function outliers(sorted: number[], q: QuartileResult): OutlierResult {
  const lowerFence = q.q1 - 1.5 * q.iqr;
  const upperFence = q.q3 + 1.5 * q.iqr;
  return {
    lowerFence, upperFence,
    low: sorted.filter((v) => v < lowerFence),
    high: sorted.filter((v) => v > upperFence),
  };
}

export interface StatValue { value: number | null; reason?: string }

export interface StatsSummary {
  n: number;
  sum: number;
  mean: number;
  median: number;
  /** Semua nilai berfrekuensi maksimum; null bila semua nilai unik ("tidak ada modus"). */
  modes: number[] | null;
  modeFrequency: number;
  min: number;
  max: number;
  range: number;
  variancePopulation: number;
  varianceSample: StatValue;
  sdPopulation: number;
  sdSample: StatValue;
  skewnessG1: StatValue;
  skewnessG1Corrected: StatValue;
  kurtosisExcess: StatValue;
  kurtosisRaw: StatValue;
  geometricMean: StatValue;
  harmonicMean: StatValue;
  frequencies: { value: number; count: number }[];
  sorted: number[];
}

const UNDEF = (reason: string): StatValue => ({ value: null, reason });

export function summarize(data: number[]): StatsSummary {
  const sorted = [...data].sort((a, b) => a - b);
  const n = data.length;
  const sum = kahanSum(data);
  const mean = sum / n;
  // Lintasan kedua: momen sentral terkompensasi di sekitar mean.
  let m2 = 0, m3 = 0, m4 = 0, c2 = 0, c3 = 0, c4 = 0;
  for (const v of data) {
    const d = v - mean, d2 = d * d;
    let y = d2 - c2; let t = m2 + y; c2 = (t - m2) - y; m2 = t;
    y = d2 * d - c3; t = m3 + y; c3 = (t - m3) - y; m3 = t;
    y = d2 * d2 - c4; t = m4 + y; c4 = (t - m4) - y; m4 = t;
  }
  const freqMap = new Map<number, number>();
  for (const v of data) freqMap.set(v, (freqMap.get(v) ?? 0) + 1);
  const frequencies = [...freqMap.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value - b.value);
  const maxFreq = Math.max(...frequencies.map((f) => f.count));
  const modes = maxFreq > 1 ? frequencies.filter((f) => f.count === maxFreq).map((f) => f.value) : null;

  const varPop = m2 / n;
  const varianceSample: StatValue = n >= 2 ? { value: m2 / (n - 1) } : UNDEF('butuh n ≥ 2');
  const sdSample: StatValue = n >= 2 ? { value: Math.sqrt(m2 / (n - 1)) } : UNDEF('butuh n ≥ 2');

  let skewnessG1: StatValue, skewnessG1Corrected: StatValue, kurtosisExcess: StatValue, kurtosisRaw: StatValue;
  if (m2 === 0) {
    const r = 'semua nilai sama (sebaran 0)';
    skewnessG1 = UNDEF(r); skewnessG1Corrected = UNDEF(r); kurtosisExcess = UNDEF(r); kurtosisRaw = UNDEF(r);
  } else {
    const g1 = (m3 / n) / (m2 / n) ** 1.5;
    skewnessG1 = { value: g1 };
    skewnessG1Corrected = n >= 3
      ? { value: g1 * Math.sqrt(n * (n - 1)) / (n - 2) }
      : UNDEF('butuh n ≥ 3');
    const raw = (m4 / n) / (m2 / n) ** 2;
    kurtosisRaw = { value: raw };
    kurtosisExcess = { value: raw - 3 };
  }

  const hasNonPositive = data.some((v) => v <= 0);
  const geometricMean: StatValue = hasNonPositive
    ? UNDEF('butuh semua data > 0')
    : { value: Math.exp(kahanSum(data.map((v) => Math.log(v))) / n) };
  const harmonicMean: StatValue = hasNonPositive
    ? UNDEF('butuh semua data > 0')
    : { value: n / kahanSum(data.map((v) => 1 / v)) };

  return {
    n, sum, mean,
    median: medianOfSorted(sorted),
    modes, modeFrequency: maxFreq,
    min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0],
    variancePopulation: varPop,
    varianceSample,
    sdPopulation: Math.sqrt(varPop),
    sdSample,
    skewnessG1, skewnessG1Corrected, kurtosisExcess, kurtosisRaw,
    geometricMean, harmonicMean,
    frequencies, sorted,
  };
}

export interface HistogramBin { from: number; to: number; count: number; label: string }

/** Histogram lebar-sama; jumlah bin adalah pilihan TAMPILAN, bukan statistik. Bin terakhir memuat max. */
export function histogram(data: number[], binCount: number): HistogramBin[] {
  if (data.length === 0) return [];
  const min = Math.min(...data), max = Math.max(...data);
  if (min === max) return [{ from: min, to: max, count: data.length, label: `${min}` }];
  const width = (max - min) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const from = min + i * width, to = min + (i + 1) * width;
    return { from, to, count: 0, label: `${from} – ${to}` };
  });
  for (const v of data) {
    const idx = Math.min(binCount - 1, Math.floor((v - min) / width));
    bins[idx].count++;
  }
  return bins;
}
