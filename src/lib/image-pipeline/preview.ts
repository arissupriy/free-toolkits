// Logika murni pratinjau hidup GenericImageTool (RETRO-2, R-09/R-20).
// Tanpa DOM: diuji Node (tests/image-preview.test.mjs), dipakai komponen.

/** Sisi terpanjang salinan pratinjau (px). */
export const PREVIEW_MAX_PX = 640;

/** Ukuran salinan diperkecil; tidak pernah memperbesar. */
export function previewSize(width: number, height: number, maxPx = PREVIEW_MAX_PX): { width: number; height: number; factor: number } {
  const longest = Math.max(width, height);
  if (longest <= maxPx) return { width, height, factor: 1 };
  const factor = maxPx / longest;
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
    factor,
  };
}

// Opsi yang maknanya piksel absolut: pada salinan diperkecil harus ikut
// diskala agar pratinjau menyerupai hasil akhir. Opsi persen (size
// watermark), kualitas, format, jumlah warna, dsb. tidak berubah.
const DIMENSIONAL_OPTS = ['width', 'height', 'gap', 'cellWidth', 'cellHeight'] as const;

export function scaleOptionsForPreview(opts: Record<string, unknown>, factor: number): Record<string, unknown> {
  if (factor >= 1) return { ...opts };
  const out = { ...opts };
  for (const key of DIMENSIONAL_OPTS) {
    const v = out[key];
    if (typeof v === 'number' && v > 0) out[key] = Math.max(1, Math.round(v * factor));
  }
  return out;
}

/** Perkiraan ukuran hasil resolusi penuh dari ukuran pratinjau (rasio piksel). */
export function estimateFullBytes(previewBytes: number, factor: number): number {
  if (factor >= 1) return previewBytes;
  return Math.round(previewBytes / (factor * factor));
}

/** Aproksimasi CSS-filter untuk image-filters selama slider digerakkan.
 *  Sharpen tidak punya padanan CSS — sengaja tidak diaproksimasi;
 *  hasil Wasm saat slider dilepas adalah kebenarannya. */
export function cssFilterFor(opts: Record<string, unknown>): string {
  const n = (k: string) => (typeof opts[k] === 'number' ? (opts[k] as number) : 0);
  const parts: string[] = [];
  if (n('brightness')) parts.push(`brightness(${1 + n('brightness') / 100})`);
  if (n('contrast')) parts.push(`contrast(${1 + n('contrast') / 100})`);
  if (n('saturation')) parts.push(`saturate(${1 + n('saturation') / 100})`);
  if (n('blur')) parts.push(`blur(${n('blur')}px)`);
  const mode = opts.mode;
  if (mode === 'grayscale') parts.push('grayscale(1)');
  else if (mode === 'sepia') parts.push('sepia(1)');
  else if (mode === 'invert') parts.push('invert(1)');
  return parts.length ? parts.join(' ') : 'none';
}

/** Posisi watermark grid 3x3 (RETRO-2). Nilai diteruskan apa adanya
 *  sebagai opsi `position` ke worker JS image-watermark. */
export const WATERMARK_POSITIONS = [
  { value: 'top-left', label: 'Kiri atas' },
  { value: 'top-center', label: 'Tengah atas' },
  { value: 'top-right', label: 'Kanan atas' },
  { value: 'center-left', label: 'Kiri tengah' },
  { value: 'center', label: 'Tengah' },
  { value: 'center-right', label: 'Kanan tengah' },
  { value: 'bottom-left', label: 'Kiri bawah' },
  { value: 'bottom-center', label: 'Tengah bawah' },
  { value: 'bottom-right', label: 'Kanan bawah' },
] as const;

/**
 * Penjadwal pratinjau: debounce + abort. Setiap schedule() membatalkan
 * jadwal tertunda dan meng-abort run yang sedang berjalan (abort =
 * terminasi worker job pratinjau itu di client.ts), jadi pratinjau
 * tidak pernah menumpuk di WorkerPool dan tidak membintangi batch.
 */
export class PreviewScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private controller: AbortController | null = null;

  private delayMs: number;
  private run: (signal: AbortSignal) => Promise<void>;
  constructor(delayMs: number, run: (signal: AbortSignal) => Promise<void>) {
    this.delayMs = delayMs;
    this.run = run;
  }

  schedule(): void {
    this.controller?.abort();
    this.controller = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      const ctrl = new AbortController();
      this.controller = ctrl;
      void this.run(ctrl.signal).catch(() => { /* abort/error pratinjau ditangani pemanggil */ });
    }, this.delayMs);
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.controller?.abort();
    this.controller = null;
  }
}

// ---------- Restore bg-jobs (R-20) ----------

/** Plafon berkas input pertama yang disimpan untuk restore BA: 32 MiB. */
export const RESTORE_CAP_BYTES = 32 * 1024 * 1024;

export interface RestoreInput { name: string; blob: Blob }

export function pickRestoreInput(
  files: Array<{ name: string; size: number; blob?: Blob }>,
): { restoreInput: RestoreInput | undefined; restoreOmitted: boolean } {
  const first = files[0];
  if (!first) return { restoreInput: undefined, restoreOmitted: false };
  if (first.size > RESTORE_CAP_BYTES) return { restoreInput: undefined, restoreOmitted: true };
  return {
    restoreInput: { name: first.name, blob: (first.blob ?? (first as unknown as Blob)) },
    restoreOmitted: false,
  };
}

export function restoreDecision(
  job: { restoreInput?: RestoreInput; restoreOmitted?: boolean } | null | undefined,
): 'restore' | 'placeholder' | 'none' {
  if (!job) return 'none';
  return job.restoreInput ? 'restore' : 'placeholder';
}
