// Mesin timer + log sesi #141 Pomodoro (FIN-6, delta 10-13).
//
// TIMER BERBASIS TIMESTAMP (mengikat, Jebakan 6 konsep): sesi yang
// berjalan hanya menyimpan endsAt = mulai + durasi; sisa selalu
// dihitung sebagai endsAt − now pada saat ditanya. Tick/rAF di UI
// HANYA menggambar — tidak ada penghitung yang dikurangi per tick,
// jadi throttling tab latar tidak dapat menggeser sisa waktu:
// saat tab kembali aktif, perbandingan timestamp langsung benar.
// Modul ini murni (now selalu parameter) agar dapat difixture
// dengan jam simulasi di tes Node.

export type PomodoroMode = 'fokus' | 'istirahat-pendek' | 'istirahat-panjang';

export interface PomodoroSettings {
  /** Menit sesi fokus. */
  fokusMenit: number;
  /** Menit istirahat pendek. */
  pendekMenit: number;
  /** Menit istirahat panjang. */
  panjangMenit: number;
  /** Jumlah sesi fokus sebelum istirahat panjang. */
  siklus: number;
}

/** Preset klasik Cirillo 25/5/15 sesudah 4 — KONVENSI, bukan standar. */
export const POMODORO_PRESET: PomodoroSettings = {
  fokusMenit: 25,
  pendekMenit: 5,
  panjangMenit: 15,
  siklus: 4,
};

export function durationMs(mode: PomodoroMode, s: PomodoroSettings): number {
  const menit = mode === 'fokus' ? s.fokusMenit : mode === 'istirahat-pendek' ? s.pendekMenit : s.panjangMenit;
  return Math.round(menit * 60_000);
}

export interface TimerSession {
  mode: PomodoroMode;
  /** Cap waktu mulai (ms epoch). */
  startedAt: number;
  /** Durasi terencana penuh (ms). */
  plannedMs: number;
  /** Deadline absolut saat berjalan; null saat jeda. */
  endsAt: number | null;
  /** Sisa beku saat jeda (ms); null saat berjalan. */
  pausedRemainingMs: number | null;
}

export function startSession(mode: PomodoroMode, plannedMs: number, now: number): TimerSession {
  return { mode, startedAt: now, plannedMs, endsAt: now + plannedMs, pausedRemainingMs: null };
}

/** Sisa waktu (ms, ≥ 0) pada instant `now` — murni dari timestamp. */
export function remainingMs(session: TimerSession, now: number): number {
  if (session.endsAt === null) return Math.max(0, session.pausedRemainingMs ?? 0);
  return Math.max(0, session.endsAt - now);
}

export function isFinished(session: TimerSession, now: number): boolean {
  return session.endsAt !== null && now >= session.endsAt;
}

/** Jeda: bekukan sisa dari timestamp saat ini (bukan dari hitungan tick). */
export function pauseSession(session: TimerSession, now: number): TimerSession {
  if (session.endsAt === null) return session;
  return { ...session, endsAt: null, pausedRemainingMs: remainingMs(session, now) };
}

/** Lanjut: deadline baru = now + sisa beku. */
export function resumeSession(session: TimerSession, now: number): TimerSession {
  if (session.endsAt !== null) return session;
  const sisa = Math.max(0, session.pausedRemainingMs ?? 0);
  return { ...session, endsAt: now + sisa, pausedRemainingMs: null };
}

/** Waktu aktual yang sudah berjalan (ms) — untuk log terinterupsi. */
export function elapsedMs(session: TimerSession, now: number): number {
  return Math.min(session.plannedMs, Math.max(0, session.plannedMs - remainingMs(session, now)));
}

/**
 * Mode berikutnya sesudah sesi fokus ke-`fokusSelesai` (jumlah fokus
 * tuntas termasuk yang baru selesai): istirahat panjang tiap kelipatan
 * `siklus`, selain itu istirahat pendek. Sesudah istirahat: fokus.
 */
export function nextMode(finished: PomodoroMode, fokusSelesai: number, s: PomodoroSettings): PomodoroMode {
  if (finished !== 'fokus') return 'fokus';
  return fokusSelesai > 0 && fokusSelesai % s.siklus === 0 ? 'istirahat-panjang' : 'istirahat-pendek';
}

// ---------- Log sesi lokal (free.pomodoro-log.v1) ----------

export const POMODORO_LOG_KEY = 'free.pomodoro-log.v1';

export type PomodoroLogStatus = 'selesai' | 'terinterupsi';

export interface PomodoroLogEntry {
  /** ISO timestamp sesi dimulai. */
  tanggal: string;
  /** Durasi fokus terencana (detik). */
  terencanaDetik: number;
  /** Durasi fokus aktual berjalan (detik). */
  aktualDetik: number;
  /** Label tugas opsional dari pengguna. */
  label: string;
  status: PomodoroLogStatus;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function loadPomodoroLog(storage: StorageLike): PomodoroLogEntry[] {
  try {
    const raw = storage.getItem(POMODORO_LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is PomodoroLogEntry =>
      typeof e === 'object' && e !== null
      && typeof (e as PomodoroLogEntry).tanggal === 'string'
      && typeof (e as PomodoroLogEntry).terencanaDetik === 'number'
      && typeof (e as PomodoroLogEntry).aktualDetik === 'number'
      && ((e as PomodoroLogEntry).status === 'selesai' || (e as PomodoroLogEntry).status === 'terinterupsi'));
  } catch {
    return [];
  }
}

/** Tulis satu entri; mengembalikan log baru. Error kuota DILEMPAR agar UI dapat berpesan (bukan crash). */
export function appendPomodoroLog(storage: StorageLike, entry: PomodoroLogEntry): PomodoroLogEntry[] {
  const log = [...loadPomodoroLog(storage), entry];
  storage.setItem(POMODORO_LOG_KEY, JSON.stringify(log));
  return log;
}

export function clearPomodoroLog(storage: StorageLike): void {
  storage.removeItem(POMODORO_LOG_KEY);
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export interface PomodoroSummary {
  /** Total menit fokus aktual hari ini (hanya entri selesai + terinterupsi hari ini). */
  menitHariIni: number;
  /** Jumlah sesi fokus selesai hari ini. */
  sesiHariIni: number;
  /** Total menit fokus 7 hari terakhir termasuk hari ini. */
  menitMingguIni: number;
  /** Rentetan hari berurutan (berakhir hari ini/kemarin) dengan ≥1 sesi selesai. */
  streakHari: number;
}

export function summarizePomodoroLog(log: PomodoroLogEntry[], now: Date): PomodoroSummary {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = startOfToday.getTime() - 6 * 86_400_000;
  let menitHariIni = 0;
  let sesiHariIni = 0;
  let menitMingguIni = 0;
  const doneDays = new Set<string>();
  for (const e of log) {
    const t = new Date(e.tanggal);
    if (Number.isNaN(t.getTime())) continue;
    if (t.getTime() >= weekStart && t.getTime() < startOfToday.getTime() + 86_400_000) {
      menitMingguIni += e.aktualDetik / 60;
    }
    if (sameLocalDay(t, now)) {
      menitHariIni += e.aktualDetik / 60;
      if (e.status === 'selesai') sesiHariIni += 1;
    }
    if (e.status === 'selesai') {
      doneDays.add(`${t.getFullYear()}-${t.getMonth()}-${t.getDate()}`);
    }
  }
  // Streak: mundur dari hari ini; bila hari ini belum ada sesi selesai,
  // rentetan boleh berakhir kemarin (hari belum selesai).
  let streak = 0;
  const cursor = new Date(startOfToday);
  if (!doneDays.has(`${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (doneDays.has(`${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    menitHariIni: Math.round(menitHariIni * 10) / 10,
    sesiHariIni,
    menitMingguIni: Math.round(menitMingguIni * 10) / 10,
    streakHari: streak,
  };
}

/** Format sisa ms → "MM:SS" (atau "H:MM:SS" untuk durasi ≥ 1 jam). */
export function formatClock(ms: number): string {
  const totalDetik = Math.ceil(Math.max(0, ms) / 1000);
  const jam = Math.floor(totalDetik / 3600);
  const menit = Math.floor((totalDetik % 3600) / 60);
  const detik = totalDetik % 60;
  const mm = jam > 0 ? String(menit).padStart(2, '0') : String(menit);
  const ss = String(detik).padStart(2, '0');
  return jam > 0 ? `${jam}:${mm}:${ss}` : `${mm}:${ss}`;
}
