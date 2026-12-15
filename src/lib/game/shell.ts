// Shell game bersama (fondasi §3): panggung safe-area, stack layar
// berfokus-terperangkap, HUD event-driven hidup, panel jeda/
// pengaturan/bantuan/konfirmasi/hasil, kartu skor 1200×630,
// fullscreen pakai ulang presentasi.ts, pemasangan input.
// Art direction fondasi kategori: panggung merah-bata pekat ke
// cokelat malam, aksen kunyit, teks krem, pola titik kawung halus
// — tiap game menimpa gradien/aksennya sendiri di atas fondasi ini.
// Token sentuh: sekunder ≥44px, primer ≥52px, keluar ≥56px.
// Semua elemen dibuat JS -> CSS disuntik global (pelajaran Astro
// scoped CSS tidak mencapai elemen JS).

import { BusAudio } from './audio.ts';
import { InputAksi } from './input.ts';
import { kebijakanGerak, type KebijakanGerak } from './juice.ts';
import { buatModelKartu, gambarKartu, namaBerkasKartu } from '../perangkat/kartu.ts';
import { unduhGambar, salinGambar, teksWhatsApp, SALINAN_UNDUH_IOS, perangkatSentuhApple } from '../acak-pipeline/ekspor.ts';
import { masukPresentasi, type PeganganPresentasi } from '../acak-pipeline/presentasi.ts';
import { tambahRiwayat, bacaRiwayat, simpanRiwayat, type EntriRiwayat } from '../perangkat/riwayat.ts';

export const TEKS_SHELL = {
  main: 'Main', lanjut: 'Lanjut', jeda: 'Jeda', ulangi: 'Main lagi',
  pengaturan: 'Pengaturan', bantuan: 'Cara main', keluar: 'Keluar',
  suara: 'Suara', musik: 'Musik', efek: 'Efek suara', bisu: 'Bisukan semua',
  kurangiGerak: 'Kurangi gerak', kurangiGuncangan: 'Kurangi guncangan layar',
  layarPenuh: 'Layar penuh', skor: 'Skor', terbaik: 'Terbaik',
  unduhKartu: 'Unduh kartu skor', salinKartu: 'Salin gambar',
  bagikanWa: 'Bagikan ke WhatsApp', selesai: 'Selesai',
  progresLokal: 'Progres tersimpan di perangkat ini',
} as const;

/** Toko state event-driven untuk HUD (bukan polling per frame). */
export class TokoState<T extends Record<string, unknown>> {
  private nilai: T;
  private pendengar = new Set<(kunci: keyof T, nilai: T) => void>();
  constructor(awal: T) { this.nilai = { ...awal }; }
  get<K extends keyof T>(kunci: K): T[K] { return this.nilai[kunci]; }
  set<K extends keyof T>(kunci: K, v: T[K]): void {
    if (this.nilai[kunci] === v) return;
    this.nilai[kunci] = v;
    for (const fn of this.pendengar) fn(kunci, this.nilai);
  }
  langganan(fn: (kunci: keyof T, nilai: T) => void): () => void {
    this.pendengar.add(fn);
    return () => this.pendengar.delete(fn);
  }
}

const CSS_ID = 'gn-shell-css';
export const CSS_SHELL = `
.gn-panggung{position:relative;border-radius:20px;overflow:hidden;color:#fff7e8;
 background:
  radial-gradient(circle at 18% 12%,rgba(245,158,11,.20),transparent 42%),
  radial-gradient(circle at 85% 90%,rgba(153,27,27,.55),transparent 55%),
  linear-gradient(160deg,#450a0a 0%,#7f1d1d 46%,#451a03 100%);
 padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right))
         max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));
 font-family:inherit}
.gn-panggung::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.16;
 background-image:radial-gradient(circle,rgba(255,231,186,.9) 1.4px,transparent 1.5px),
  radial-gradient(circle,rgba(255,231,186,.55) 1.4px,transparent 1.5px);
 background-size:44px 44px;background-position:0 0,22px 22px}
.gn-panggung.acak-presentasi{background:linear-gradient(160deg,#450a0a,#7f1d1d 46%,#451a03)}
.gn-isi{position:relative;z-index:1}
.gn-hud{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch}
.gn-chip{display:flex;flex-direction:column;gap:1px;min-height:44px;justify-content:center;
 padding:6px 14px;border-radius:14px;background:rgba(20,6,4,.55);
 border:1px solid rgba(255,214,150,.35);backdrop-filter:blur(3px)}
.gn-chip small{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#fcd9a0;font-weight:700}
.gn-chip strong{font-size:22px;line-height:1.05;font-variant-numeric:tabular-nums;color:#fff7e8}
.gn-tombol{display:inline-flex;align-items:center;justify-content:center;gap:8px;
 min-height:44px;min-width:44px;padding:10px 18px;border-radius:999px;cursor:pointer;
 border:1.5px solid rgba(255,214,150,.55);background:rgba(20,6,4,.55);color:#fff7e8;
 font:inherit;font-weight:700;font-size:15px;touch-action:manipulation}
.gn-tombol:hover{background:rgba(69,10,10,.75)}
.gn-tombol:focus-visible,.gn-slider input:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
.gn-primer{min-height:52px;padding:13px 30px;font-size:17px;border-color:transparent;
 background:linear-gradient(135deg,#f59e0b,#b45309);color:#2a1002;
 box-shadow:0 8px 22px rgba(180,83,9,.45)}
.gn-primer:hover{background:linear-gradient(135deg,#fbbf24,#d97706)}
.gn-layar{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;
 padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));
 background:rgba(24,5,3,.72);backdrop-filter:blur(5px)}
.gn-panel{width:min(440px,100%);max-height:100%;overflow:auto;border-radius:22px;padding:24px;
 background:linear-gradient(165deg,#5b1410,#3b0d06);border:1px solid rgba(255,214,150,.4);
 box-shadow:0 24px 60px rgba(0,0,0,.55);text-align:center}
.gn-panel h2{margin:0 0 6px;font-size:30px;letter-spacing:-.01em;color:#fff7e8}
.gn-panel p{margin:0 0 16px;color:#f3d9b8;line-height:1.55}
.gn-aksi{display:flex;flex-direction:column;gap:10px;align-items:stretch}
.gn-aksi .gn-tombol{width:100%}
.gn-slider{display:flex;align-items:center;gap:12px;min-height:52px;text-align:left;color:#fff7e8;font-weight:650}
.gn-slider span{flex:0 0 96px}
.gn-slider input{flex:1;min-height:44px;accent-color:#f59e0b}
.gn-saklar{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;
 text-align:left;color:#fff7e8;font-weight:650;cursor:pointer}
.gn-saklar input{width:26px;height:26px;accent-color:#f59e0b;flex:none}
.gn-kartu-pratinjau{width:100%;height:auto;border-radius:14px;border:1px solid rgba(255,214,150,.4);margin-bottom:14px}
.gn-catatan{font-size:13px;color:#e8c9a0}
@media (prefers-reduced-motion:reduce){.gn-panggung *{animation:none!important;transition:none!important}}
`;

export function suntikCssShell(): void {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement('style');
  style.id = CSS_ID;
  style.textContent = CSS_SHELL;
  document.head.appendChild(style);
}

/** Pastikan viewport-fit=cover agar safe-area sungguhan bekerja. */
export function pastikanViewportCover(): void {
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && !meta.getAttribute('content')?.includes('viewport-fit')) {
    meta.setAttribute('content', `${meta.getAttribute('content')}, viewport-fit=cover`);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

export function tombolShell(
  teks: string, onKlik: () => void, primer = false,
): HTMLButtonElement {
  const b = el('button', primer ? 'gn-tombol gn-primer' : 'gn-tombol', teks);
  b.type = 'button';
  b.addEventListener('click', onKlik);
  return b;
}

/**
 * Stack layar: hanya layar teratas menerima input; fokus
 * terperangkap di modal (Tab berputar), fokus kembali ke pemicu
 * saat ditutup.
 */
export class TumpukanLayar {
  private tumpukan: { el: HTMLElement; pemicu: HTMLElement | null }[] = [];
  private wadah: HTMLElement;
  constructor(wadah: HTMLElement) {
    this.wadah = wadah;
    wadah.addEventListener('keydown', (ev) => this.saatTombol(ev));
  }
  get jumlah(): number { return this.tumpukan.length; }
  get atas(): HTMLElement | null { return this.tumpukan[this.tumpukan.length - 1]?.el ?? null; }

  dorong(layar: HTMLElement): void {
    const pemicu = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    layar.classList.add('gn-layar');
    layar.setAttribute('role', 'dialog');
    layar.setAttribute('aria-modal', 'true');
    for (const l of this.tumpukan) l.el.style.pointerEvents = 'none';
    this.tumpukan.push({ el: layar, pemicu });
    this.wadah.appendChild(layar);
    const fokus = layar.querySelector<HTMLElement>('[data-fokus-awal]')
      ?? layar.querySelector<HTMLElement>('button, input, [href]');
    fokus?.focus({ preventScroll: true });
  }

  tutup(): HTMLElement | null {
    const atas = this.tumpukan.pop();
    if (!atas) return null;
    atas.el.remove();
    const baru = this.tumpukan[this.tumpukan.length - 1];
    if (baru) baru.el.style.pointerEvents = '';
    atas.pemicu?.focus({ preventScroll: true });
    return atas.el;
  }

  private saatTombol(ev: KeyboardEvent): void {
    if (ev.key !== 'Tab' || !this.atas) return;
    const bisa = [...this.atas.querySelectorAll<HTMLElement>(
      'button, input, [href], [tabindex]:not([tabindex="-1"])',
    )].filter((e) => !e.hasAttribute('disabled'));
    if (!bisa.length) return;
    const pertama = bisa[0]; const terakhir = bisa[bisa.length - 1];
    if (ev.shiftKey && document.activeElement === pertama) {
      ev.preventDefault(); terakhir.focus();
    } else if (!ev.shiftKey && document.activeElement === terakhir) {
      ev.preventDefault(); pertama.focus();
    }
  }
}

export interface DefinisiHud<T extends Record<string, unknown>> {
  kunci: keyof T; label: string; format?: (v: T[keyof T]) => string;
}

/** HUD hidup event-driven: teks hanya ditulis saat nilai berubah. */
export function buatHud<T extends Record<string, unknown>>(
  toko: TokoState<T>, definisi: DefinisiHud<T>[],
): HTMLElement {
  const hud = el('div', 'gn-hud');
  const nilaiEl = new Map<keyof T, HTMLElement>();
  for (const d of definisi) {
    const chip = el('div', 'gn-chip');
    chip.append(el('small', undefined, d.label));
    const kuat = el('strong', undefined, d.format ? d.format(toko.get(d.kunci)) : String(toko.get(d.kunci)));
    chip.append(kuat);
    nilaiEl.set(d.kunci, kuat);
    hud.append(chip);
  }
  toko.langganan((kunci, nilai) => {
    const target = nilaiEl.get(kunci);
    const d = definisi.find((x) => x.kunci === kunci);
    if (target && d) target.textContent = d.format ? d.format(nilai[kunci]) : String(nilai[kunci]);
  });
  return hud;
}

export interface OpsiPanel {
  judul: string;
  isi?: string;
  aksi: { teks: string; primer?: boolean; onKlik: () => void }[];
}

/** Panel modal baku (jeda/bantuan/konfirmasi/hasil). */
export function buatPanel(opsi: OpsiPanel): HTMLElement {
  const layar = el('div');
  const panel = el('div', 'gn-panel');
  panel.append(el('h2', undefined, opsi.judul));
  if (opsi.isi) panel.append(el('p', undefined, opsi.isi));
  const aksi = el('div', 'gn-aksi');
  opsi.aksi.forEach((a, i) => {
    const b = tombolShell(a.teks, a.onKlik, a.primer);
    if (i === 0) b.dataset.fokusAwal = '';
    aksi.append(b);
  });
  panel.append(aksi);
  layar.append(panel);
  return layar;
}

/** Panel pengaturan: volume musik/efek, bisu, kurangi gerak/guncangan. */
export function buatPanelPengaturan(opsi: {
  audio: BusAudio;
  gerak: KebijakanGerak;
  onGerak: (g: KebijakanGerak) => void;
  onTutup: () => void;
}): HTMLElement {
  const layar = el('div');
  const panel = el('div', 'gn-panel');
  panel.append(el('h2', undefined, TEKS_SHELL.pengaturan));
  const slider = (label: string, nilai: number, onUbah: (v: number) => void) => {
    const bungkus = el('label', 'gn-slider');
    bungkus.append(el('span', undefined, label));
    const input = el('input');
    input.type = 'range'; input.min = '0'; input.max = '100';
    input.value = String(Math.round(nilai * 100));
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => onUbah(Number(input.value) / 100));
    bungkus.append(input);
    return bungkus;
  };
  const saklar = (label: string, nilai: boolean, onUbah: (v: boolean) => void) => {
    const bungkus = el('label', 'gn-saklar');
    bungkus.append(el('span', undefined, label));
    const input = el('input');
    input.type = 'checkbox'; input.checked = nilai;
    input.setAttribute('aria-label', label);
    input.addEventListener('change', () => onUbah(input.checked));
    bungkus.append(input);
    return bungkus;
  };
  let gerak = { ...opsi.gerak };
  panel.append(
    slider(TEKS_SHELL.musik, opsi.audio.setting.musik, (v) => opsi.audio.ubahSetting({ musik: v })),
    slider(TEKS_SHELL.efek, opsi.audio.setting.sfx, (v) => opsi.audio.ubahSetting({ sfx: v })),
    saklar(TEKS_SHELL.bisu, opsi.audio.setting.bisu, (v) => opsi.audio.ubahSetting({ bisu: v })),
    saklar(TEKS_SHELL.kurangiGerak, gerak.kurangiGerak, (v) => { gerak = { ...gerak, kurangiGerak: v }; opsi.onGerak(gerak); }),
    saklar(TEKS_SHELL.kurangiGuncangan, gerak.kurangiGuncangan, (v) => { gerak = { ...gerak, kurangiGuncangan: v }; opsi.onGerak(gerak); }),
  );
  const aksi = el('div', 'gn-aksi');
  const tutup = tombolShell(TEKS_SHELL.selesai, opsi.onTutup, true);
  tutup.dataset.fokusAwal = '';
  aksi.append(tutup);
  panel.append(aksi);
  layar.append(panel);
  return layar;
}

/** Kebijakan gerak awal dari media query + setting tersimpan game. */
export function gerakAwal(setting: Partial<KebijakanGerak> = {}): KebijakanGerak {
  const prefers = typeof matchMedia !== 'undefined'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return kebijakanGerak(prefers, setting);
}

// --- Kartu skor + riwayat (fondasi §3.6) ---

export interface OpsiKartuSkor {
  slug: string;
  judul: string;
  skor: string;
  subjudul: string;
  baris: string[];
  gradien: [string, string];
  aksen?: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
}

export function buatKartuSkor(opsi: OpsiKartuSkor): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const tanggal = new Date().toLocaleDateString('id-ID',
    { day: 'numeric', month: 'long', year: 'numeric' });
  gambarKartu(canvas, buatModelKartu({
    judul: opsi.judul, skor: opsi.skor, subjudul: opsi.subjudul,
    baris: opsi.baris, gradien: opsi.gradien, tanggal,
    kepala: 'free-toolkits · Game Nusantara',
  }), opsi.aksen);
  return canvas;
}

/** Panel hasil dengan pratinjau kartu + unduh/salin/WhatsApp. */
export function buatPanelHasil(opsi: OpsiKartuSkor & {
  judulPanel: string; isi?: string;
  aksi: { teks: string; primer?: boolean; onKlik: () => void }[];
}): HTMLElement {
  const canvas = buatKartuSkor(opsi);
  const layar = el('div');
  const panel = el('div', 'gn-panel');
  panel.append(el('h2', undefined, opsi.judulPanel));
  if (opsi.isi) panel.append(el('p', undefined, opsi.isi));
  const img = el('img', 'gn-kartu-pratinjau');
  img.alt = `Kartu skor ${opsi.judul}: ${opsi.skor}`;
  img.src = canvas.toDataURL('image/png');
  panel.append(img);
  const catatan = el('p', 'gn-catatan', '');
  const aksi = el('div', 'gn-aksi');
  opsi.aksi.forEach((a, i) => {
    const b = tombolShell(a.teks, a.onKlik, a.primer);
    if (i === 0) b.dataset.fokusAwal = '';
    aksi.append(b);
  });
  aksi.append(
    tombolShell(TEKS_SHELL.unduhKartu, async () => {
      const ok = await unduhGambar(canvas, namaBerkasKartu(opsi.slug, new Date().toISOString().slice(0, 10)), 'png');
      catatan.textContent = ok
        ? (perangkatSentuhApple(navigator) ? SALINAN_UNDUH_IOS : 'Kartu skor diunduh.')
        : 'Unduhan gagal di browser ini — coba salin gambar.';
    }),
    tombolShell(TEKS_SHELL.salinKartu, async () => {
      catatan.textContent = await salinGambar(canvas)
        ? 'Gambar kartu tersalin.' : 'Browser ini tidak mendukung salin gambar — unduh saja kartunya.';
    }),
    tombolShell(TEKS_SHELL.bagikanWa, () => {
      const teks = teksWhatsApp(opsi.judul, [`Skor: ${opsi.skor}`, ...opsi.baris]);
      window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, '_blank', 'noopener');
    }),
  );
  panel.append(aksi, catatan);
  layar.append(panel);
  return layar;
}

/** Catat riwayat sesi lokal (maks 20, terpisah dari save). */
export function catatRiwayatGame(
  storage: Storage, slug: string, ringkasan: string, detail?: string,
): EntriRiwayat[] {
  const baru = tambahRiwayat(bacaRiwayat(storage, slug),
    { t: Date.now(), ringkasan, detail });
  simpanRiwayat(storage, slug, baru);
  return baru;
}

// --- Fullscreen + pemasangan input ---

export async function layarPenuhShell(
  panggung: HTMLElement, onKeluar?: () => void,
): Promise<PeganganPresentasi> {
  return masukPresentasi(panggung, { labelKeluar: `${TEKS_SHELL.keluar} ✕`, onKeluar });
}

/**
 * Pasang keyboard ke InputAksi; tombol game dicegah menggulir
 * halaman. Kembalikan fungsi lepas. Gamepad di-poll per frame
 * oleh game lewat pollGamepadShell().
 */
export function pasangKeyboard(
  input: InputAksi, sekarangMs: () => number, aktif: () => boolean = () => true,
): () => void {
  const turun = (ev: KeyboardEvent) => {
    if (!aktif() || ev.repeat) return;
    if (input.tekanKode(ev.code, sekarangMs())) ev.preventDefault();
  };
  const naik = (ev: KeyboardEvent) => input.lepasKode(ev.code);
  const blur = () => input.lepasSemua();
  document.addEventListener('keydown', turun);
  document.addEventListener('keyup', naik);
  window.addEventListener('blur', blur);
  return () => {
    document.removeEventListener('keydown', turun);
    document.removeEventListener('keyup', naik);
    window.removeEventListener('blur', blur);
  };
}

export function pollGamepadShell(input: InputAksi, sekarangMs: number): void {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads
    ? navigator.getGamepads() : [];
  for (const pad of pads) {
    if (!pad) continue;
    const tertekan = pad.buttons
      .map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0);
    input.pollGamepad(tertekan, sekarangMs);
    return;
  }
}
