// audio-inspector (Wave E): FFT + spektrogram + statistik murni.
// Spektrogram: jendela Hann, FFT radix-2, kolom waktu dirata-rata
// ke lebar kanvas, baris frekuensi log 30 Hz..Nyquist.

export function fftMagnitudo(sampel: Float32Array): Float32Array {
  const n = sampel.length;
  if (n === 0 || (n & (n - 1)) !== 0) throw new Error('Panjang FFT harus pangkat dua.');
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const j = bitBalik(i, Math.log2(n));
    re[j] = sampel[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))); // Hann
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cwr = 1, cwi = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cwr - im[i + k + len / 2] * cwi;
        const vi = re[i + k + len / 2] * cwi + im[i + k + len / 2] * cwr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const nwr = cwr * wr - cwi * wi; cwi = cwr * wi + cwi * wr; cwr = nwr;
      }
    }
  }
  const mag = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]) / (n / 4);
  return mag;
}
function bitBalik(x: number, bit: number): number {
  let r = 0;
  for (let i = 0; i < bit; i++) { r = (r << 1) | (x & 1); x >>= 1; }
  return r;
}

export interface Spektrogram { kolom: number; baris: number; db: Float32Array; fMin: number; fMax: number }
/** db[colom*baris+barisIdx], baris 0 = frekuensi tertinggi (siap gambar). */
export function spektrogram(
  mono: Float32Array, sampleRate: number, kolomTarget = 720, baris = 220, fftSize = 2048,
): Spektrogram {
  const kolom = Math.max(1, Math.min(kolomTarget, Math.floor(mono.length / 256) || 1));
  const fMin = 30, fMax = sampleRate / 2;
  const db = new Float32Array(kolom * baris).fill(-90);
  const jendela = new Float32Array(fftSize);
  for (let c = 0; c < kolom; c++) {
    const tengah = Math.floor(((c + 0.5) / kolom) * mono.length);
    const awal = Math.max(0, Math.min(mono.length - fftSize, tengah - fftSize / 2));
    jendela.set(mono.subarray(awal, awal + fftSize));
    const mag = fftMagnitudo(jendela);
    for (let b = 0; b < baris; b++) {
      // baris gambar 0 di atas = fMax; skala log
      const frac = 1 - b / (baris - 1);
      const f = fMin * Math.pow(fMax / fMin, frac);
      const bin = Math.max(1, Math.min(mag.length - 1, Math.round((f / sampleRate) * fftSize)));
      let maks = 0;
      for (let k = Math.max(1, bin - 1); k <= Math.min(mag.length - 1, bin + 1); k++) maks = Math.max(maks, mag[k]);
      db[c * baris + b] = Math.max(-90, 20 * Math.log10(maks + 1e-9));
    }
  }
  return { kolom, baris, db, fMin, fMax };
}

/** Warna spektrogram: hitam->ungu->merah->oranye->kuning->putih. */
export function warnaDb(db: number, lantai = -80, langit = 0): [number, number, number] {
  const t = Math.min(1, Math.max(0, (db - lantai) / (langit - lantai)));
  const titik: [number, [number, number, number]][] = [
    [0, [5, 5, 18]], [0.3, [76, 29, 149]], [0.55, [190, 24, 93]],
    [0.75, [234, 88, 12]], [0.9, [250, 204, 21]], [1, [255, 255, 255]],
  ];
  for (let i = 1; i < titik.length; i++) {
    if (t <= titik[i][0]) {
      const [t0, c0] = titik[i - 1], [t1, c1] = titik[i];
      const f = (t - t0) / (t1 - t0);
      return [0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * f)) as [number, number, number];
    }
  }
  return [255, 255, 255];
}

export interface StatistikAudio {
  puncakDb: number; rmsDb: number; crestDb: number;
  persenSenyap: number; zeroCrossingPerDetik: number; dcOffset: number;
}
export function statistikAudio(kanal: Float32Array[], sampleRate: number): StatistikAudio {
  let puncak = 0, jumlahKuadrat = 0, total = 0, senyap = 0, zc = 0, jumlah = 0;
  for (const ch of kanal) {
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i], a = Math.abs(v);
      if (a > puncak) puncak = a;
      jumlahKuadrat += v * v; jumlah += v; total++;
      if (a < 0.001) senyap++;
      if (i > 0 && (ch[i - 1] < 0) !== (v < 0)) zc++;
    }
  }
  const rms = total ? Math.sqrt(jumlahKuadrat / total) : 0;
  const keDb = (x: number) => (x <= 0 ? -Infinity : 20 * Math.log10(x));
  return {
    puncakDb: keDb(puncak), rmsDb: keDb(rms),
    crestDb: rms > 0 && puncak > 0 ? keDb(puncak) - keDb(rms) : 0,
    persenSenyap: total ? (senyap / total) * 100 : 0,
    zeroCrossingPerDetik: total && sampleRate ? zc / (total / sampleRate / kanal.length) : 0,
    dcOffset: total ? jumlah / total : 0,
  };
}

export function peaksWaveform(mono: Float32Array, kolom: number): { min: Float32Array; maks: Float32Array } {
  const min = new Float32Array(kolom), maks = new Float32Array(kolom);
  const per = mono.length / kolom;
  for (let c = 0; c < kolom; c++) {
    let lo = 1, hi = -1;
    const awal = Math.floor(c * per), akhir = Math.max(awal + 1, Math.floor((c + 1) * per));
    for (let i = awal; i < akhir && i < mono.length; i++) {
      if (mono[i] < lo) lo = mono[i];
      if (mono[i] > hi) hi = mono[i];
    }
    min[c] = lo === 1 ? 0 : lo; maks[c] = hi === -1 ? 0 : hi;
  }
  return { min, maks };
}

export function formatDb(db: number): string {
  return db === -Infinity ? '−∞ dB' : `${db.toFixed(1).replace('.', ',')} dB`;
}
export function formatHz(f: number): string {
  return f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1).replace('.', ',')} kHz` : `${Math.round(f)} Hz`;
}
