// Mode presentasi Kategori 17 (ACAK-1, delta D-5): panggung
// kelas/proyektor untuk tool 1, 2, 3, 4, 6. requestFullscreen
// DIPROBE; bila tidak didukung/ditolak (mis. iPhone Safari,
// iframe tanpa izin) jatuh ke panggung tanpa chrome halaman —
// tombol tidak pernah gagal diam-diam. Kontrol ≥56px, keluar
// dengan Esc, tombol Keluar, atau ketuk latar panggung.

/** Probe dukungan fullscreen (jujur, bukan tebakan UA). */
export function dukunganFullscreen(
  el: { requestFullscreen?: unknown } | null | undefined,
  doc: { fullscreenEnabled?: unknown } | null | undefined,
): boolean {
  return Boolean(el && typeof el.requestFullscreen === 'function'
    && doc && doc.fullscreenEnabled);
}

const CSS_ID = 'acak-presentasi-css';
const CSS = `
.acak-presentasi{background:radial-gradient(120% 120% at 50% 0%,#3b0a2a 0%,#1c0716 58%,#12040f 100%);color:#fff}
.acak-presentasi.acak-panggung{position:fixed;inset:0;z-index:9998;overflow:auto}
.acak-presentasi .acak-hero{font-size:clamp(2.6rem,11vw,7.5rem);line-height:1.05;font-weight:850;letter-spacing:-.01em;text-align:center;overflow-wrap:anywhere}
.acak-keluar-presentasi{position:fixed;top:max(1rem,env(safe-area-inset-top));right:1rem;z-index:10000;min-width:56px;min-height:56px;padding:.7rem 1.2rem;border-radius:999px;border:1.5px solid rgba(255,255,255,.55);background:rgba(18,4,15,.72);color:#fff;font:inherit;font-weight:750;cursor:pointer}
.acak-keluar-presentasi:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
`;

function suntikCss(): void {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement('style');
  style.id = CSS_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

export interface PeganganPresentasi {
  mode: 'fullscreen' | 'panggung';
  keluar(): Promise<void>;
}

/**
 * Masuk mode presentasi pada elemen panggung tool. Elemen itu
 * sendiri menjadi latar (ketuk latar = keluar; ketuk kontrol di
 * dalamnya tidak). onKeluar dipanggil tepat sekali.
 */
export async function masukPresentasi(
  el: HTMLElement,
  opts: { labelKeluar?: string; locale?: 'id' | 'en'; onKeluar?: () => void } = {},
): Promise<PeganganPresentasi> {
  suntikCss();
  el.classList.add('acak-presentasi');

  const btnKeluar = document.createElement('button');
  btnKeluar.type = 'button';
  btnKeluar.className = 'acak-keluar-presentasi';
  btnKeluar.textContent = opts.labelKeluar ?? (opts.locale === 'en' ? 'Exit ✕' : 'Keluar ✕');
  btnKeluar.setAttribute('aria-label', opts.locale === 'en' ? 'Exit presentation mode' : 'Keluar dari mode presentasi');
  // Di DALAM elemen panggung: fullscreen sejati hanya merender
  // subtree elemen fullscreen, tombol di body tidak akan tampil.
  el.appendChild(btnKeluar);

  let mode: PeganganPresentasi['mode'] = 'panggung';
  let selesai = false;

  const bersihkan = (): void => {
    if (selesai) return;
    selesai = true;
    el.classList.remove('acak-presentasi', 'acak-panggung');
    btnKeluar.remove();
    document.removeEventListener('keydown', saatTombol);
    document.removeEventListener('fullscreenchange', saatFullscreenBerubah);
    el.removeEventListener('click', saatKlikLatar);
    opts.onKeluar?.();
  };

  const keluar = async (): Promise<void> => {
    if (mode === 'fullscreen' && document.fullscreenElement === el) {
      try { await document.exitFullscreen(); } catch { /* tetap bersihkan */ }
    }
    bersihkan();
  };

  function saatTombol(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') void keluar();
  }
  function saatFullscreenBerubah(): void {
    // Esc di fullscreen ditangani browser: elemen keluar sendiri.
    if (mode === 'fullscreen' && document.fullscreenElement !== el) bersihkan();
  }
  function saatKlikLatar(ev: MouseEvent): void {
    if (ev.target === el) void keluar();
  }

  btnKeluar.addEventListener('click', () => void keluar());
  document.addEventListener('keydown', saatTombol);
  document.addEventListener('fullscreenchange', saatFullscreenBerubah);
  el.addEventListener('click', saatKlikLatar);

  if (dukunganFullscreen(el, document)) {
    try {
      await el.requestFullscreen();
      mode = 'fullscreen';
    } catch {
      mode = 'panggung'; // ditolak browser -> fallback jujur
    }
  }
  if (mode === 'panggung') el.classList.add('acak-panggung');
  btnKeluar.focus({ preventScroll: true });

  return { mode, keluar };
}
