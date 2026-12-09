// Tes FIN-6: mesin timer timestamp + log sesi #141
// (finance-pipeline/pomodoro.ts) dan gerbang notifyCompletion
// (src/lib/notify.ts, delta 10-13).
//
// Inti yang dikunci:
// - Sisa waktu MURNI dari timestamp: jam simulasi dimajukan 60 detik
//   TANPA satu tick pun → sisa turun tepat 60 detik (Jebakan 6:
//   decrement per tick akan gagal fixture ini).
// - Jeda membekukan sisa dari timestamp; lanjut memasang deadline
//   baru = now + sisa beku.
// - Log free.pomodoro-log.v1 round-trip lewat stub storage.
// - notifyCompletion hanya menyentuh showNotification bila opt-in
//   'on' + permission 'granted' + SW tersedia — selain itu diam.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  POMODORO_PRESET, POMODORO_LOG_KEY,
  durationMs, startSession, remainingMs, isFinished, pauseSession, resumeSession, elapsedMs, nextMode,
  loadPomodoroLog, appendPomodoroLog, clearPomodoroLog, summarizePomodoroLog, formatClock,
} from '../src/lib/finance-pipeline/index.ts';
import { notifyCompletion } from '../src/lib/notify.ts';

const T0 = 1_767_000_000_000;

describe('timer timestamp — sisa dari endsAt − now, bukan hitungan tick', () => {
  it('jam dimajukan 60 detik tanpa tick: sisa turun tepat 60 detik', () => {
    const s = startSession('fokus', durationMs('fokus', POMODORO_PRESET), T0);
    assert.equal(remainingMs(s, T0), 25 * 60_000);
    // Tidak ada tick di antara — sisa tetap benar murni dari timestamp.
    assert.equal(remainingMs(s, T0 + 60_000), 24 * 60_000);
    assert.equal(remainingMs(s, T0 + 25 * 60_000 - 1), 1);
    assert.equal(isFinished(s, T0 + 25 * 60_000 - 1), false);
  });
  it('selesai terdeteksi dari perbandingan timestamp dan sisa tidak negatif', () => {
    const s = startSession('fokus', 60_000, T0);
    assert.equal(isFinished(s, T0 + 60_000), true);
    assert.equal(isFinished(s, T0 + 3_600_000), true);
    assert.equal(remainingMs(s, T0 + 3_600_000), 0);
  });
  it('jeda membekukan sisa; waktu yang lewat saat jeda tidak mengurangi', () => {
    let s = startSession('fokus', 600_000, T0);
    s = pauseSession(s, T0 + 120_000);
    assert.equal(remainingMs(s, T0 + 120_000), 480_000);
    assert.equal(remainingMs(s, T0 + 999_999_999), 480_000);
    assert.equal(isFinished(s, T0 + 999_999_999), false);
  });
  it('lanjut memasang deadline baru = now + sisa beku', () => {
    let s = startSession('fokus', 600_000, T0);
    s = pauseSession(s, T0 + 120_000);
    const t1 = T0 + 5_000_000;
    s = resumeSession(s, t1);
    assert.equal(remainingMs(s, t1), 480_000);
    assert.equal(remainingMs(s, t1 + 479_999), 1);
    assert.equal(isFinished(s, t1 + 480_000), true);
    assert.equal(elapsedMs(s, t1 + 480_000), 600_000);
  });
  it('elapsed untuk log terinterupsi = terencana − sisa', () => {
    const s = startSession('fokus', 1_500_000, T0);
    assert.equal(elapsedMs(s, T0 + 300_000), 300_000);
  });
  it('siklus: istirahat panjang tiap kelipatan siklus, selain itu pendek', () => {
    assert.equal(nextMode('fokus', 1, POMODORO_PRESET), 'istirahat-pendek');
    assert.equal(nextMode('fokus', 3, POMODORO_PRESET), 'istirahat-pendek');
    assert.equal(nextMode('fokus', 4, POMODORO_PRESET), 'istirahat-panjang');
    assert.equal(nextMode('fokus', 8, POMODORO_PRESET), 'istirahat-panjang');
    assert.equal(nextMode('istirahat-pendek', 4, POMODORO_PRESET), 'fokus');
    assert.equal(nextMode('istirahat-panjang', 4, POMODORO_PRESET), 'fokus');
  });
  it('preset semua angka dapat diubah dan durationMs mengikutinya', () => {
    const custom = { fokusMenit: 50, pendekMenit: 10, panjangMenit: 30, siklus: 2 };
    assert.equal(durationMs('fokus', custom), 50 * 60_000);
    assert.equal(durationMs('istirahat-panjang', custom), 30 * 60_000);
    assert.equal(nextMode('fokus', 2, custom), 'istirahat-panjang');
    assert.equal(nextMode('fokus', 1, custom), 'istirahat-pendek');
  });
  it('formatClock: MM:SS di bawah 1 jam, H:MM:SS di atasnya, ceil ke detik', () => {
    assert.equal(formatClock(25 * 60_000), '25:00');
    assert.equal(formatClock(59_500), '1:00');
    assert.equal(formatClock(3_661_000), '1:01:01');
    assert.equal(formatClock(0), '0:00');
    assert.equal(formatClock(-5), '0:00');
  });
  it('grep: mesin timer tanpa pola decrement-dari-tick', () => {
    const src = readFileSync(new URL('../src/lib/finance-pipeline/pomodoro.ts', import.meta.url), 'utf8');
    assert.equal(/endsAt\s*-=|pausedRemainingMs\s*-=|remaining\w*\s*-=/.test(src), false);
    assert.equal(src.includes('endsAt - now') || src.includes('endsAt - Date.now()'), true);
    const ui = readFileSync(new URL('../src/components/tools/PomodoroTimerTool.astro', import.meta.url), 'utf8');
    assert.equal(/sisa\s*-=|remaining\w*\s*-=/.test(ui), false);
  });
});

function stubStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}

describe('log free.pomodoro-log.v1 — round-trip', () => {
  it('tulis → baca kembali identik; kunci persis konvensi free.*.v1', () => {
    assert.equal(POMODORO_LOG_KEY, 'free.pomodoro-log.v1');
    const st = stubStorage();
    assert.deepEqual(loadPomodoroLog(st), []);
    const e1 = { tanggal: '2026-12-09T02:00:00.000Z', terencanaDetik: 1500, aktualDetik: 1500, label: 'laporan', status: 'selesai' };
    const e2 = { tanggal: '2026-12-09T03:00:00.000Z', terencanaDetik: 1500, aktualDetik: 420, label: '', status: 'terinterupsi' };
    appendPomodoroLog(st, e1);
    const log = appendPomodoroLog(st, e2);
    assert.equal(log.length, 2);
    assert.deepEqual(loadPomodoroLog(st), [e1, e2]);
    assert.equal(typeof st._map.get(POMODORO_LOG_KEY), 'string');
  });
  it('isi rusak / bukan array → log kosong, bukan crash', () => {
    const st = stubStorage();
    st.setItem(POMODORO_LOG_KEY, '{bukan json');
    assert.deepEqual(loadPomodoroLog(st), []);
    st.setItem(POMODORO_LOG_KEY, '{"objek":true}');
    assert.deepEqual(loadPomodoroLog(st), []);
    st.setItem(POMODORO_LOG_KEY, '[{"tanggal":123}]');
    assert.deepEqual(loadPomodoroLog(st), []);
  });
  it('hapus log mengosongkan kunci', () => {
    const st = stubStorage();
    appendPomodoroLog(st, { tanggal: '2026-12-09T02:00:00.000Z', terencanaDetik: 60, aktualDetik: 60, label: '', status: 'selesai' });
    clearPomodoroLog(st);
    assert.deepEqual(loadPomodoroLog(st), []);
    assert.equal(st.getItem(POMODORO_LOG_KEY), null);
  });
  it('ringkasan: menit/sesi hari ini, minggu, dan streak dari log lokal', () => {
    const now = new Date(2026, 11, 9, 12, 0, 0);
    const at = (d, h) => new Date(2026, 11, d, h).toISOString();
    const log = [
      { tanggal: at(9, 8), terencanaDetik: 1500, aktualDetik: 1500, label: '', status: 'selesai' },
      { tanggal: at(9, 10), terencanaDetik: 1500, aktualDetik: 600, label: '', status: 'terinterupsi' },
      { tanggal: at(8, 9), terencanaDetik: 1500, aktualDetik: 1500, label: '', status: 'selesai' },
      { tanggal: at(7, 9), terencanaDetik: 1500, aktualDetik: 1500, label: '', status: 'selesai' },
      { tanggal: at(1, 9), terencanaDetik: 1500, aktualDetik: 1500, label: '', status: 'selesai' },
    ];
    const sum = summarizePomodoroLog(log, now);
    assert.equal(sum.sesiHariIni, 1);
    assert.equal(sum.menitHariIni, 35); // 25 selesai + 10 terinterupsi
    assert.equal(sum.menitMingguIni, 85); // 9,8,7 Des (1 Des di luar 7 hari)
    assert.equal(sum.streakHari, 3); // 9,8,7 berurutan
  });
});

describe('notifyCompletion — gerbang syarat (delta 10-13)', () => {
  function install({ optIn, permission, withSw = true }) {
    const calls = [];
    const store = new Map();
    if (optIn !== null) store.set('free.notif', optIn);
    globalThis.window = globalThis;
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    };
    globalThis.Notification = { permission };
    const nav = {};
    if (withSw) {
      nav.serviceWorker = {
        ready: Promise.resolve({
          showNotification: (title, opts) => { calls.push({ title, opts }); return Promise.resolve(); },
        }),
      };
    }
    Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
    return calls;
  }
  const flush = () => new Promise((r) => setTimeout(r, 10));

  it('opt-in bukan "on" → tidak ada percobaan kirim', async () => {
    const calls = install({ optIn: 'off', permission: 'granted' });
    notifyCompletion({ title: 'T', body: 'B', tag: 'x', path: '/tools/pomodoro-timer/' });
    await flush();
    assert.equal(calls.length, 0);
  });
  it('permission belum granted → tidak ada percobaan kirim', async () => {
    const calls = install({ optIn: 'on', permission: 'default' });
    notifyCompletion({ title: 'T', body: 'B', tag: 'x', path: '/tools/pomodoro-timer/' });
    await flush();
    assert.equal(calls.length, 0);
  });
  it('tanpa serviceWorker → tidak ada percobaan kirim', async () => {
    const calls = install({ optIn: 'on', permission: 'granted', withSw: false });
    notifyCompletion({ title: 'T', body: 'B', tag: 'x', path: '/tools/pomodoro-timer/' });
    await flush();
    assert.equal(calls.length, 0);
  });
  it('semua syarat terpenuhi → showNotification dengan payload persis', async () => {
    const calls = install({ optIn: 'on', permission: 'granted' });
    notifyCompletion({ title: 'Sesi fokus selesai', body: 'Fokus 25 menit selesai.', tag: 'pomodoro-timer', path: '/tools/pomodoro-timer/' });
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].title, 'Sesi fokus selesai');
    assert.equal(calls[0].opts.body, 'Fokus 25 menit selesai.');
    assert.equal(calls[0].opts.tag, 'pomodoro-timer');
    assert.equal(calls[0].opts.icon, '/icons/icon-192.png');
    assert.deepEqual(calls[0].opts.data, { url: '/tools/pomodoro-timer/' });
  });
});
