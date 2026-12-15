// Worker WOFF2 font-subset (TAM-3): memuat binding wawoff2
// 2.0.1 (MIT) self-host per arah lewat importScripts —
// binding Emscripten asli tidak jalan bila dibundle
// (runtime tidak pernah init di browser, smoke TAM-3).
// Satu worker per arah agar global Module kedua binding
// tidak saling menimpa. CSP: worker-src 'self' blob:.
'use strict';
let binding = null;
let siap = null;
self.onmessage = async (ev) => {
  const { id, arah, bytes } = ev.data;
  try {
    if (!siap) {
      importScripts('/wawoff2/' + arah + '_binding.js');
      // Binding hanya mengisi module.exports di cabang Node;
      // di worker objek Emscripten-nya adalah global Module.
      binding = typeof Module !== 'undefined' ? Module : module.exports;
      siap = new Promise((resolve) => {
        if (binding.calledRun) resolve();
        else {
          const cek = setInterval(() => {
            if (binding.calledRun) { clearInterval(cek); resolve(); }
          }, 25);
          binding.onRuntimeInitialized = () => {
            clearInterval(cek);
            resolve();
          };
        }
      });
    }
    await siap;
    const hasil = arah === 'compress'
      ? binding.compress(new Uint8Array(bytes))
      : binding.decompress(new Uint8Array(bytes));
    if (hasil === false) throw new Error('Konversi WOFF2 gagal untuk berkas ini.');
    const keluar = new Uint8Array(hasil);
    self.postMessage({ id, ok: true, bytes: keluar.buffer }, [keluar.buffer]);
  } catch (e) {
    self.postMessage({ id, ok: false, error: String(e && e.message || e) });
  }
};
