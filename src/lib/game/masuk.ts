// Layar masuk game bersama (aturan Aris 2026-12-15): splash
// screen per game -> ketuk Masuk (gestur) -> fullscreen +
// kunci orientasi sesuai deklarasi registry `game.orientasi`.
// Browser mewajibkan gestur untuk fullscreen dan kunci
// orientasi hanya bekerja di dalam fullscreen (Android
// Chrome); iOS Safari tidak mendukung keduanya — fallback
// jujur: layar "putar perangkat" terdesain saat orientasi
// tidak cocok di perangkat sentuh, dengan jalan keluar
// "Tetap main". Keluar fullscreen tidak menghilangkan
// progres: onKeluarPenuh menjeda game dengan aman.
// Seni splash milik tiap game (bukan templat generik);
// shell hanya menyediakan rangka, loading jujur, dan alur.

export type OrientasiGame = 'portrait' | 'landscape' | 'bebas';

/** Orientasi layar saat ini cocok dengan deklarasi game? */
export function orientasiCocok(
  orientasi: OrientasiGame, lebar: number, tinggi: number,
): boolean {
  if (orientasi === 'bebas') return true;
  if (orientasi === 'portrait') return tinggi >= lebar;
  return lebar >= tinggi;
}

/** Nilai screen.orientation.lock untuk deklarasi, null = bebas. */
export function kunciOrientasi(orientasi: OrientasiGame): string | null {
  return orientasi === 'bebas' ? null : orientasi;
}

/**
 * Layar putar-perangkat hanya untuk perangkat sentuh yang
 * orientasinya tidak cocok; jendela desktop sempit tidak
 * diblokir (pemain bisa memperlebar jendela sendiri).
 */
export function perluLayarPutar(
  orientasi: OrientasiGame, lebar: number, tinggi: number,
  penunjukKasar: boolean,
): boolean {
  return penunjukKasar && !orientasiCocok(orientasi, lebar, tinggi);
}

const CSS_ID = 'gn-masuk-css';
const CSS = `
.gn-panggung:fullscreen{width:100%;height:100%;overflow:auto;border-radius:0}
.gn-panggung.gn-penuh{position:fixed;inset:0;z-index:9998;overflow:auto;border-radius:0}
.gn-splash{position:fixed;inset:0;z-index:9997;display:flex;flex-direction:column;
 align-items:center;justify-content:center;gap:14px;text-align:center;overflow:auto;
 padding:max(20px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right))
         max(20px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));
 background:radial-gradient(120% 100% at 50% 0%,rgba(245,158,11,.28),transparent 55%),
  linear-gradient(165deg,#450a0a,#3b0d06 55%,#451a03)}
.gn-splash-seni{max-width:min(520px,100%);animation:gn-splash-masuk .7s ease-out both}
.gn-splash.lewati .gn-splash-seni{animation:none}
@keyframes gn-splash-masuk{from{opacity:0;transform:translateY(18px) scale(.97)}
 to{opacity:1;transform:none}}
.gn-splash h2{margin:0;font-size:clamp(34px,8vw,56px);letter-spacing:-.02em;color:#fff7e8;
 text-shadow:0 4px 24px rgba(0,0,0,.6)}
.gn-splash-sub{margin:0;color:#f3d9b8;font-size:16px;line-height:1.5;max-width:440px}
.gn-splash-info{display:flex;flex-direction:column;gap:10px;align-items:center;width:min(440px,100%)}
.gn-splash-aksi{display:flex;flex-direction:column;gap:10px;align-items:stretch;width:min(340px,100%)}
.gn-splash-aksi .gn-primer{min-height:60px;font-size:20px}
.gn-muat{width:min(340px,100%);height:10px;border-radius:999px;overflow:hidden;
 background:rgba(20,6,4,.65);border:1px solid rgba(255,214,150,.4)}
.gn-muat i{display:block;height:100%;width:40%;border-radius:999px;
 background:linear-gradient(90deg,#f59e0b,#facc15);animation:gn-muat-jalan 1.1s ease-in-out infinite}
.gn-muat.siap i{width:100%;animation:none;transition:width .3s ease}
@keyframes gn-muat-jalan{0%{transform:translateX(-110%)}100%{transform:translateX(280%)}}
.gn-muat-teks{margin:0;font-size:13px;color:#e8c9a0;min-height:18px}
.gn-putar{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;
 align-items:center;justify-content:center;gap:16px;text-align:center;padding:24px;
 background:rgba(24,5,3,.94);color:#fff7e8}
.gn-putar[hidden]{display:none}
.gn-putar-ikon{font-size:64px;line-height:1;animation:gn-putar-ayun 1.6s ease-in-out infinite}
@keyframes gn-putar-ayun{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(66deg)}}
.gn-putar p{margin:0;color:#f3d9b8;line-height:1.55;max-width:360px}
.gn-keluar-penuh{position:fixed;top:max(12px,env(safe-area-inset-top));
 right:max(12px,env(safe-area-inset-right));z-index:10000;min-width:56px;min-height:56px;
 padding:12px 18px;border-radius:999px;border:1.5px solid rgba(255,214,150,.6);
 background:rgba(20,6,4,.78);color:#fff7e8;font:inherit;font-weight:750;cursor:pointer}
.gn-keluar-penuh:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
@media (prefers-reduced-motion:reduce){
 .gn-splash-seni,.gn-putar-ikon,.gn-muat i{animation:none!important}}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

export interface OpsiMasuk {
  panggung: HTMLElement;
  orientasi: OrientasiGame;
  judul: string;
  subjudul: string;
  /** Seni splash khas game (SVG/canvas/DOM buatan game). */
  seni: HTMLElement;
  /** Menu utama splash: mode/lanjut/status sync/suara. */
  info?: HTMLElement;
  labelMasuk?: string;
  /** Janji kesiapan nyata (save termuat); Main aktif sesudahnya. */
  siap?: Promise<unknown>;
  /** Dipanggil sekali saat pemain masuk (fullscreen atau jendela). */
  onMasuk: () => void;
  /** Keluar fullscreen: game menjeda dengan aman di sini. */
  onKeluarPenuh?: () => void;
}

export interface PeganganMasuk {
  elemen: HTMLElement;
  /** Masuk fullscreen + kunci orientasi, lalu jalankan aksi. */
  masuk(aksi?: () => void): void;
  /** Perbarui teks status splash (sync/progres). */
  setStatus(teks: string): void;
}

/**
 * Pasang splash di atas panggung. Pemain mengetuk Masuk
 * (gestur sah) -> fullscreen + kunci orientasi; kegagalan
 * apa pun jatuh ke panggung penuh-jendela + layar putar
 * bila perlu, tidak pernah gagal diam-diam.
 */
export function pasangLayarMasuk(opsi: OpsiMasuk): PeganganMasuk {
  if (!document.getElementById(CSS_ID)) {
    const style = el('style');
    style.id = CSS_ID;
    style.textContent = CSS;
    document.head.append(style);
  }
  const { panggung, orientasi } = opsi;
  let sudahMasuk = false;
  let penuh = false;
  let abaikanPutar = false;

  const splash = el('div', 'gn-splash');
  splash.setAttribute('role', 'dialog');
  splash.setAttribute('aria-label', `Layar masuk ${opsi.judul}`);
  const seni = el('div', 'gn-splash-seni');
  seni.append(opsi.seni);
  const judul = el('h2', undefined, opsi.judul);
  const sub = el('p', 'gn-splash-sub', opsi.subjudul);
  const muat = el('div', 'gn-muat');
  muat.append(el('i'));
  const muatTeks = el('p', 'gn-muat-teks', 'Memuat progres…');
  muatTeks.setAttribute('aria-live', 'polite');
  const status = el('p', 'gn-muat-teks', '');
  status.setAttribute('aria-live', 'polite');

  const aksi = el('div', 'gn-splash-aksi');
  const tombolMasuk = el('button', 'gn-tombol gn-primer',
    opsi.labelMasuk ?? '▶ Main');
  tombolMasuk.type = 'button';
  tombolMasuk.dataset.gnMasuk = '';
  tombolMasuk.disabled = true;
  const tombolJendela = el('button', 'gn-tombol', 'Main di jendela');
  tombolJendela.type = 'button';
  tombolJendela.dataset.gnJendela = '';
  aksi.append(tombolMasuk, tombolJendela);

  splash.append(seni, judul, sub);
  if (opsi.info) {
    const info = el('div', 'gn-splash-info');
    info.append(opsi.info);
    splash.append(info);
  }
  splash.append(muat, muatTeks, aksi, status);
  // Ketuk latar splash = lewati animasi masuk.
  splash.addEventListener('click', (ev) => {
    if (ev.target === splash || ev.target === seni) splash.classList.add('lewati');
  });

  const siap = opsi.siap ?? Promise.resolve();
  void siap.catch(() => undefined).then(() => {
    muat.classList.add('siap');
    muatTeks.textContent = 'Siap dimainkan';
    tombolMasuk.disabled = false;
    tombolMasuk.focus({ preventScroll: true });
  });

  // Layar putar perangkat (fallback iOS / kunci ditolak).
  const putar = el('div', 'gn-putar');
  putar.hidden = true;
  putar.setAttribute('role', 'alertdialog');
  putar.setAttribute('aria-label', 'Putar perangkat');
  const ikon = el('div', 'gn-putar-ikon', '📱');
  ikon.setAttribute('aria-hidden', 'true');
  const teksPutar = el('p', undefined, orientasi === 'landscape'
    ? 'Game ini dirancang mendatar. Putar perangkatmu ke posisi landscape agar panggungnya penuh.'
    : 'Game ini dirancang tegak. Putar perangkatmu ke posisi portrait agar panggungnya penuh.');
  const tombolTetap = el('button', 'gn-tombol', 'Tetap main begini');
  tombolTetap.type = 'button';
  tombolTetap.addEventListener('click', () => {
    abaikanPutar = true;
    putar.hidden = true;
  });
  putar.append(ikon, teksPutar, tombolTetap);

  const tombolKeluar = el('button', 'gn-keluar-penuh', 'Keluar ✕');
  tombolKeluar.type = 'button';
  tombolKeluar.hidden = true;
  tombolKeluar.setAttribute('aria-label', 'Keluar dari layar penuh');
  tombolKeluar.addEventListener('click', () => void keluarPenuh());

  function segarkanPutar(): void {
    if (!sudahMasuk || abaikanPutar) { putar.hidden = true; return; }
    const kasar = matchMedia('(pointer: coarse)').matches;
    putar.hidden = !perluLayarPutar(
      orientasi, window.innerWidth, window.innerHeight, kasar);
    if (putar.hidden) abaikanPutar = false;
  }

  async function masukPenuh(): Promise<void> {
    penuh = true;
    tombolKeluar.hidden = false;
    let fullscreen = false;
    try {
      if (typeof panggung.requestFullscreen === 'function'
        && document.fullscreenEnabled) {
        await panggung.requestFullscreen();
        fullscreen = document.fullscreenElement === panggung;
      }
    } catch { fullscreen = false; }
    if (!fullscreen) panggung.classList.add('gn-penuh');
    const kunci = kunciOrientasi(orientasi);
    if (kunci && fullscreen) {
      try {
        await (screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        }).lock?.(kunci);
      } catch { /* iOS/ditolak: layar putar yang menangani */ }
    }
    segarkanPutar();
  }

  async function keluarPenuh(): Promise<void> {
    if (!penuh) return;
    penuh = false;
    tombolKeluar.hidden = true;
    panggung.classList.remove('gn-penuh');
    try { screen.orientation?.unlock?.(); } catch { /* abaikan */ }
    if (document.fullscreenElement === panggung) {
      try { await document.exitFullscreen(); } catch { /* abaikan */ }
    }
    opsi.onKeluarPenuh?.();
  }

  document.addEventListener('fullscreenchange', () => {
    // Esc di fullscreen ditangani browser: samakan state.
    if (penuh && document.fullscreenElement !== panggung
      && !panggung.classList.contains('gn-penuh')) {
      void keluarPenuh();
    }
    segarkanPutar();
  });
  window.addEventListener('resize', segarkanPutar);
  window.addEventListener('orientationchange', segarkanPutar);

  function masuk(aksi?: () => void): void {
    if (sudahMasuk) { aksi?.(); return; }
    sudahMasuk = true;
    splash.remove();
    void masukPenuh();
    (aksi ?? opsi.onMasuk)();
  }
  tombolMasuk.addEventListener('click', () => masuk());
  tombolJendela.addEventListener('click', () => {
    if (sudahMasuk) return;
    sudahMasuk = true;
    splash.remove();
    segarkanPutar();
    opsi.onMasuk();
  });

  // Splash di body: ancestor ber-transform di layout tool akan
  // menahan position:fixed-nya. Putar/keluar tetap di panggung
  // agar tampil di dalam subtree fullscreen sejati.
  document.body.append(splash);
  panggung.append(putar, tombolKeluar);
  return {
    elemen: splash,
    masuk,
    setStatus(teks: string) { status.textContent = teks; },
  };
}
