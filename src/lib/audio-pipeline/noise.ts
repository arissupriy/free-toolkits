// noise.ts — generator noise murni dengan RNG yang dapat diinjeksi
// (fixture statistik deterministik): white (acak seragam), pink
// (bank filter Paul Kellet, −3 dB/oktav), brown (integrator bocor,
// −6 dB/oktav). Plus pengukur kemiringan spektral untuk fixture.

/** RNG yang dapat dipanggil berulang → angka [0, 1). */
export type Rng = () => number;

/** mulberry32 — PRNG seedable kecil untuk fixture & buffer noise. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function whiteSample(rng: Rng): number {
  return rng() * 2 - 1;
}

/** White noise: sampel seragam independen dalam [-1, 1). */
export function makeWhiteNoise(length: number, rng: Rng): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = whiteSample(rng);
  return out;
}

/**
 * Pink noise — aproksimasi Paul Kellet (bank filter 3 kutub atas white
 * noise), kemiringan spektral ≈ −3 dB/oktav. Keluaran diskalakan agar
 * amplitudonya sebanding dengan white (faktor empiris Kellet ±0,25
 * rentang mentah → dikali ~2,9 lalu dijepit lunak oleh pemanggil bila
 * perlu; di sini dikembalikan apa adanya sesudah skala tetap).
 */
export function makePinkNoise(length: number, rng: Rng): Float32Array {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = whiteSample(rng);
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    out[i] = (b0 + b1 + b2 + white * 0.1848) * 0.5;
  }
  return out;
}

/**
 * Brown noise — integrator bocor atas white noise: y = (y + 0,02·w) /
 * 1,02, diskalakan ×3,5 (konvensi algoritma terdokumentasi). Kemiringan
 * spektral ≈ −6 dB/oktav.
 */
export function makeBrownNoise(length: number, rng: Rng): Float32Array {
  const out = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = whiteSample(rng);
    last = (last + 0.02 * white) / 1.02;
    out[i] = last * 3.5;
  }
  return out;
}

// --- Pengukur kemiringan spektral (fixture) ---

function fftPower(samples: Float32Array): Float64Array {
  // FFT radix-2 iteratif atas panjang pangkat dua (dijepit dari sampel).
  let n = 1;
  while (n * 2 <= samples.length) n *= 2;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = samples[i];
  // bit-reversal
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len *= 2) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cwr = 1;
      let cwi = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k];
        const ui = im[i + k];
        const vr = re[i + k + len / 2] * cwr - im[i + k + len / 2] * cwi;
        const vi = re[i + k + len / 2] * cwi + im[i + k + len / 2] * cwr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        const nwr = cwr * wr - cwi * wi;
        cwi = cwr * wi + cwi * wr;
        cwr = nwr;
      }
    }
  }
  const power = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) power[i] = re[i] * re[i] + im[i] * im[i];
  return power;
}

/**
 * Kemiringan spektral dalam dB/oktav: daya per pita oktav [f, 2f)
 * dinormalkan per Hz (densitas daya), lalu regresi linear level dB
 * terhadap log2 frekuensi tengah pita, pada pita-pita di dalam
 * [fMin, fMax]. White ≈ 0, pink ≈ −3, brown ≈ −6 dB/oktav.
 */
export function spectralSlopeDbPerOctave(
  samples: Float32Array,
  sampleRate: number,
  fMin: number,
  fMax: number,
): number {
  const power = fftPower(samples);
  const binHz = sampleRate / (power.length * 2);
  const points: { x: number; y: number }[] = [];
  for (let fLo = fMin; fLo * 2 <= fMax; fLo *= 2) {
    const fHi = fLo * 2;
    const i0 = Math.max(1, Math.floor(fLo / binHz));
    const i1 = Math.min(power.length - 1, Math.floor(fHi / binHz));
    if (i1 <= i0) continue;
    let sum = 0;
    for (let i = i0; i < i1; i++) sum += power[i];
    const density = sum / (i1 - i0);
    if (density <= 0) continue;
    points.push({ x: Math.log2(Math.sqrt(fLo * fHi)), y: 10 * Math.log10(density) });
  }
  if (points.length < 2) return 0;
  const mx = points.reduce((a, p) => a + p.x, 0) / points.length;
  const my = points.reduce((a, p) => a + p.y, 0) / points.length;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) * (p.x - mx);
  }
  return den === 0 ? 0 : num / den;
}
