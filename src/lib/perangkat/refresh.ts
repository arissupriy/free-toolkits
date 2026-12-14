// Logika murni tes-refresh-rate (PER-5, spec §2.6): statistik
// interval frame dari timestamp requestAnimationFrame. Yang diukur
// adalah laju frame yang diserahkan browser ke halaman — dibatasi
// refresh aktif, kompositor OS, beban perangkat, dan monitor mana
// jendela berada; bukan pembacaan EDID/spesifikasi panel. Hasil
// median + sebaran, presisi sub-Hz tidak diklaim (delta D-7).

/** Interval di atas ini = tab tidak aktif/jeda, bukan frame layar. */
export const MAKS_INTERVAL_MS = 250;
/** Interval di bawah ini tidak masuk akal untuk layar nyata. */
export const MIN_INTERVAL_MS = 1;

export interface StatistikFrame {
  jumlah: number;
  /** Median interval (ms), null bila belum ada sampel. */
  medianMs: number | null;
  /** 1000 / medianMs — Hz yang sedang aktif sampai ke browser. */
  hzMedian: number | null;
  /** Sebaran Hz stabil dari persentil interval 10–90 (Hz rendah–tinggi). */
  hzRendah: number | null;
  hzTinggi: number | null;
  /** Jitter: simpangan baku interval (ms). */
  jitterMs: number | null;
  /** Frame drop: interval > 1,5× median. */
  frameDrop: number;
}

function persentil(urut: number[], p: number): number {
  if (urut.length === 1) return urut[0];
  const pos = (urut.length - 1) * p;
  const bawah = Math.floor(pos);
  const atas = Math.ceil(pos);
  if (bawah === atas) return urut[bawah];
  return urut[bawah] + (urut[atas] - urut[bawah]) * (pos - bawah);
}

/** Interval yang layak dihitung: buang invalid + outlier tab-tidak-aktif. */
export function saringInterval(interval: number[]): number[] {
  return interval.filter(
    (v) => Number.isFinite(v) && v >= MIN_INTERVAL_MS && v <= MAKS_INTERVAL_MS,
  );
}

export function statistikFrame(intervalMentah: number[]): StatistikFrame {
  const interval = saringInterval(intervalMentah);
  if (interval.length === 0) {
    return {
      jumlah: 0, medianMs: null, hzMedian: null, hzRendah: null,
      hzTinggi: null, jitterMs: null, frameDrop: 0,
    };
  }
  const urut = [...interval].sort((a, b) => a - b);
  const medianMs = persentil(urut, 0.5);
  const p10 = persentil(urut, 0.1); // interval pendek = Hz tinggi
  const p90 = persentil(urut, 0.9); // interval panjang = Hz rendah
  const rata = interval.reduce((a, b) => a + b, 0) / interval.length;
  const varians = interval.reduce((a, b) => a + (b - rata) ** 2, 0)
    / interval.length;
  return {
    jumlah: interval.length,
    medianMs,
    hzMedian: 1000 / medianMs,
    hzRendah: 1000 / p90,
    hzTinggi: 1000 / p10,
    jitterMs: Math.sqrt(varians),
    frameDrop: interval.filter((v) => v > medianMs * 1.5).length,
  };
}

/** Hz tampil dibulatkan ke bilangan bulat — sub-Hz tidak diklaim. */
export function hzBulat(hz: number | null): number | null {
  return hz === null || !Number.isFinite(hz) ? null : Math.round(hz);
}

/** Format ms satu desimal koma Indonesia, mis. "6,9". */
export function formatMs(ms: number | null): string {
  return ms === null || !Number.isFinite(ms)
    ? '—'
    : ms.toFixed(1).replace('.', ',');
}

/**
 * Posisi simulasi fps pada waktu t (0..1 melintasi lintasan):
 * gerak dikuantisasi ke langkah fps itu di dalam refresh layar
 * pengguna — simulasi berlabel, bukan mengubah Hz perangkat.
 */
export function posisiSimulasi(fps: number, tMs: number, durasiMs = 2400): number {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(tMs)) return 0;
  const langkahMs = 1000 / fps;
  const tKuantum = Math.floor(Math.max(0, tMs) / langkahMs) * langkahMs;
  const fase = (tKuantum % durasiMs) / durasiMs;
  // Bolak-balik agar bola tidak melompat balik secara kasar.
  return fase < 0.5 ? fase * 2 : 2 - fase * 2;
}

export interface HasilRefresh {
  hz: number; // Hz median bulat sesi
  hzRendah: number;
  hzTinggi: number;
  frameDrop: number;
  sampel: number;
}

export function ringkasanHasilRefresh(h: HasilRefresh): string {
  return `${h.hz} Hz terukur di browser`;
}

export function detailHasilRefresh(h: HasilRefresh): string {
  return `Sebaran stabil ${h.hzRendah}–${h.hzTinggi} Hz · `
    + `${h.frameDrop} frame drop dari ${h.sampel} frame`;
}

/** Urai entri riwayat refresh; null bila bukan format tool ini. */
export function uraiEntriRefresh(
  e: { ringkasan: string; detail?: string },
): { hz: number } | null {
  const m = /^(\d+) Hz terukur di browser$/.exec(e.ringkasan.trim());
  return m ? { hz: Number(m[1]) } : null;
}
