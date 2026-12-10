// Registry job global (modul bg-jobs, lihat spec/SPEC-bg-jobs.md).
//
// State hidup di window.__freeJobs, BUKAN di state modul: setiap halaman punya
// bundel JS sendiri, jadi singleton modul akan terduplikasi per bundel. Objek
// di window dipakai bersama oleh dock dan semua tool, dan selamat dari
// navigasi lunak (dokumen tidak dimuat ulang berkat ClientRouter).
//
// Worker tetap dibuat per job dan di-terminate saat selesai/abort (lihat
// image-pipeline/client) — yang persisten di sini hanya registry + hasil.
// Hasil tidak pernah meninggalkan memori halaman: tanpa upload, tanpa
// persistensi disk. Full reload = registry hilang.

import { notifyCompletion } from '../notify.ts';

export interface RawOutput {
  filename: string;
  mimeType: string;
  buffer: ArrayBuffer;
  meta?: Record<string, unknown>;
}

export interface StoredOutput {
  name: string;
  blob: Blob;
  url: string;
  mimeType: string;
  meta?: Record<string, unknown>;
}

export type JobStatus = 'running' | 'done' | 'failed';

export interface Job {
  id: string;
  toolSlug: string;
  toolTitle: string;
  status: JobStatus;
  /** 0..100 */
  percent: number;
  stage: string;
  outputs: StoredOutput[];
  error?: string;
  /** RETRO-2/R-20: berkas input pertama (hanya bila ≤32 MiB) agar
   *  BeforeAfter dapat dipulihkan sesudah navigasi. Hanya di memori. */
  restoreInput?: { name: string; blob: Blob };
  /** true bila restoreInput sengaja diomit karena di atas plafon. */
  restoreOmitted?: boolean;
  /** true setelah halaman tool ybs membuka hasil ini (dock menyembunyikannya). */
  seen: boolean;
  createdAt: number;
  /** Diisi pemilik job agar dock / halaman lain bisa membatalkan. */
  abort?: () => void;
}

type Listener = () => void;

interface RegistryState {
  seq: number;
  jobs: Map<string, Job>;
  listeners: Set<Listener>;
}

function state(): RegistryState {
  const w = window as unknown as { __freeJobs?: RegistryState };
  if (!w.__freeJobs) w.__freeJobs = { seq: 0, jobs: new Map(), listeners: new Set() };
  return w.__freeJobs;
}

function emit(): void {
  state().listeners.forEach((fn) => { try { fn(); } catch { /* listener rusak tidak boleh menjatuhkan job */ } });
}

export function subscribe(fn: Listener): () => void {
  const s = state();
  s.listeners.add(fn);
  return () => { s.listeners.delete(fn); };
}

export function registerJob(
  toolSlug: string,
  toolTitle: string,
  restore?: { restoreInput?: { name: string; blob: Blob }; restoreOmitted?: boolean },
): Job {
  const s = state();
  const job: Job = {
    id: `job-${++s.seq}`,
    toolSlug, toolTitle,
    status: 'running', percent: 0, stage: 'Memulai…',
    outputs: [], seen: false, createdAt: Date.now(),
    restoreInput: restore?.restoreInput,
    restoreOmitted: restore?.restoreOmitted,
  };
  s.jobs.set(job.id, job);
  emit();
  return job;
}

export function getJob(id: string): Job | undefined {
  return state().jobs.get(id);
}

/** Job terbaru (apa pun statusnya) untuk satu tool. */
export function getByTool(toolSlug: string): Job | undefined {
  let found: Job | undefined;
  state().jobs.forEach((j) => { if (j.toolSlug === toolSlug) found = j; });
  return found;
}

/** Semua job, urutan pembuatan (tertua dulu). */
export function listJobs(): Job[] {
  return [...state().jobs.values()];
}

export function setProgress(id: string, percent: number, stage: string): void {
  const job = getJob(id);
  if (!job || job.status !== 'running') return;
  job.percent = Math.max(0, Math.min(100, Math.round(percent)));
  job.stage = stage;
  emit();
}

export function setAbort(id: string, abort: () => void): void {
  const job = getJob(id);
  if (job) job.abort = abort;
}

function toStored(raw: RawOutput[]): StoredOutput[] {
  return raw.map((o) => {
    const blob = new Blob([o.buffer], { type: o.mimeType });
    return { name: o.filename, blob, url: URL.createObjectURL(blob), mimeType: o.mimeType, meta: o.meta };
  });
}

export function completeJob(id: string, rawOutputs: RawOutput[]): void {
  const job = getJob(id);
  if (!job || job.status !== 'running') return;
  job.outputs = toStored(rawOutputs);
  job.status = 'done';
  job.percent = 100;
  job.stage = 'Selesai';
  job.abort = undefined;
  emit();
  maybeNotifyDone(job);
}

export function failJob(id: string, message: string, rawOutputs: RawOutput[] = []): void {
  const job = getJob(id);
  if (!job || job.status !== 'running') return;
  if (rawOutputs.length) job.outputs = toStored(rawOutputs);
  job.status = 'failed';
  job.error = message;
  job.abort = undefined;
  emit();
}

function dropJob(id: string): void {
  const s = state();
  const job = s.jobs.get(id);
  if (!job) return;
  job.outputs.forEach((o) => URL.revokeObjectURL(o.url));
  s.jobs.delete(id);
  emit();
}

/** Hapus job (jalur batal): hasil parsial ikut dibuang. */
export function removeJob(id: string): void { dropJob(id); }

/** Tutup job selesai/gagal dari dock: URL objek di-revoke. */
export function dismissJob(id: string): void { dropJob(id); }

/** Tandai hasil sudah dibuka dari halaman tool-nya (dock berhenti menampilkannya). */
export function markSeen(id: string): void {
  const job = getJob(id);
  if (job && !job.seen) { job.seen = true; emit(); }
}

// ---------- Notifikasi selesai (modul notif, spec/SPEC-notif.md) ----------
// Dipanggil dari completeJob. Adaptor tipis di atas notifyCompletion
// (src/lib/notify.ts, delta 10-13): gerbang opt-in + granted + SW ready
// dan pengiriman hidup di sana; yang tinggal di sini hanyalah bagian
// khas job — supresi saat pengguna sedang melihat tool ybs di tab
// aktif, body dari jumlah output, dan tag = job.id. Perilaku tidak
// berubah dari implementasi asal.
function maybeNotifyDone(job: Job): void {
  try {
    const url = `/tools/${job.toolSlug}/`;
    if (!document.hidden && location.pathname === url) return;
    const n = job.outputs.length;
    notifyCompletion({
      title: job.toolTitle,
      body: `${n} file selesai diproses — ketuk untuk melihat hasil.`,
      tag: job.id,
      path: url,
    });
  } catch { /* abaikan */ }
}
