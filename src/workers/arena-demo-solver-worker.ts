// Worker Demo Agent Arena: solver Kociemba two-phase cubejs 1.3.2
// (MIT, di-vendor apa adanya di src/vendor/cubejs/ karena paket npm-nya
// bergantung pada paket `npm` raksasa; lisensi public/licenses/
// cubejs-MIT.txt). sha256 cube.js 450a53a9…, solve.js faa0ccff….
// Lazy: hanya dimuat saat Demo Agent dipakai; init tabel pruning
// ±2 detik di worker agar main thread dan inspeksi tidak terganggu.
// Solver hanya menerima facelets — sama seperti agent eksternal,
// tidak pernah melihat seed/scramble.
// @ts-ignore berkas vendor CommonJS tanpa tipe
import Cube from '../vendor/cubejs/cube.js';
// @ts-ignore mendaftarkan Cube.prototype.solve + Cube.initSolver
import '../vendor/cubejs/solve.js';

let ready = false;
function ensureReady() {
  if (!ready) {
    (Cube as any).initSolver();
    ready = true;
  }
}

self.onmessage = (ev: MessageEvent) => {
  const msg = ev.data ?? {};
  try {
    if (msg.type === 'warmup') {
      ensureReady();
      (self as any).postMessage({ type: 'ready' });
      return;
    }
    if (msg.type === 'solve') {
      ensureReady();
      const solution = (Cube as any).fromString(String(msg.facelets)).solve();
      (self as any).postMessage({ type: 'solution', id: msg.id, solution });
    }
  } catch (e) {
    (self as any).postMessage({ type: 'error', id: msg.id, message: String((e as Error)?.message ?? e) });
  }
};
