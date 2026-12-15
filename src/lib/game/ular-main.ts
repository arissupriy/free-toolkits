// Controller Ular Klasik di atas shell GAM-1: panggung, HUD
// event-driven, stack layar (jeda/pengaturan/bantuan/hasil/kode
// cadangan), loop fixed-timestep 60 Hz + interpolasi antar-tick
// rules, input aksi bernama (swipe + D-pad ≥56px + keyboard +
// gamepad setara), audio gesture-gated, save IndexedDB A/B dengan
// resume persis, kartu skor, riwayat lokal. Rules/render/audio di
// modul ular-* terpisah; berkas ini hanya orkestrasi DOM.

import { BusAudio } from './audio.ts';
import { InputAksi, BINDING_BAKU } from './input.ts';
import { Guncangan, type KebijakanGerak } from './juice.ts';
import { LoopTetap, StatistikFrame } from './loop.ts';
import { eksporKode, imporKode, mintaPersist, idPerangkat } from './save.ts';
import { bukaStoreSave } from './save-store.ts';
import {
  suntikCssShell, pastikanViewportCover, TumpukanLayar, TokoState,
  buatHud, buatPanel, buatPanelPengaturan, buatPanelHasil, tombolShell,
  gerakAwal, pasangKeyboard, pollGamepadShell, layarPenuhShell,
  catatRiwayatGame, TEKS_SHELL,
} from './shell.ts';
import { bacaRiwayat } from '../perangkat/riwayat.ts';
import {
  MODE_ULAR, buatRun, antreArah, langkah, kecepatanDari, levelDari,
  salinState, type Arah, type ModeUlar, type Sel, type StateUlar,
} from './ular-rules.ts';
import {
  dataUlarKosong, normalisasiDataUlar, catatHasilRun, buatPengelolaUlar,
  ID_GAME_ULAR, VERSI_SAVE_ULAR, type DataUlar,
} from './ular-save.ts';
import { PerenderUlar } from './ular-render.ts';
import { pasangLayarMasuk } from './masuk.ts';
import { KlienSync, petunjukMasuk } from './sync.ts';
import { pasangPanelSync, type PanelSync } from './sync-ui.ts';
import { RESEP_ULAR, resepMakan } from './ular-audio.ts';

const CSS_ULAR = `
.gn-ular-tata{display:grid;gap:16px;grid-template-columns:1fr}
@media(min-width:900px){.gn-ular-tata{grid-template-columns:auto 250px;justify-content:center}}
.gn-ular-utama{display:flex;flex-direction:column;align-items:center;gap:10px;min-width:0}
.gn-ular-mode{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.gn-ular-chip{min-height:48px;padding:9px 18px;border-radius:999px;cursor:pointer;
 border:1.5px solid rgba(255,214,150,.5);background:rgba(20,6,4,.5);color:#fff7e8;
 font:inherit;font-weight:750;font-size:15px;touch-action:manipulation}
.gn-ular-chip[aria-pressed="true"]{background:linear-gradient(135deg,#f59e0b,#b45309);color:#2a1002;border-color:transparent}
.gn-ular-chip small{display:block;font-size:11px;font-weight:650;opacity:.85}
.gn-ular-hudbar{display:flex;gap:8px;align-items:stretch;flex-wrap:wrap;justify-content:center}
.gn-ular-hudbar .gn-chip{min-width:74px;text-align:center}
.gn-ular-hudbar .gn-chip.rekor{border-color:#facc15;background:rgba(113,63,18,.65)}
.gn-ular-hudbar .gn-chip.rekor strong{color:#fde68a}
.gn-ular-papan-bungkus{position:relative;line-height:0}
.gn-ular-papan{border-radius:18px;touch-action:none;outline:none;
 box-shadow:0 18px 44px rgba(0,0,0,.5),0 0 0 1px rgba(255,214,150,.28)}
.gn-ular-papan:focus-visible{box-shadow:0 18px 44px rgba(0,0,0,.5),0 0 0 3px #f59e0b}
.gn-ular-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
 pointer-events:none;font-size:clamp(30px,9vw,54px);font-weight:850;letter-spacing:-.01em;
 color:#fff7e8;text-shadow:0 4px 24px rgba(0,0,0,.75)}
.gn-ular-petunjuk{margin:0;color:#f3d9b8;font-size:14px;text-align:center;min-height:20px}
.gn-ular-aksi{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}
.gn-ular-dpad{display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(3,64px);
 gap:6px;touch-action:none;user-select:none;-webkit-user-select:none}
.gn-ular-dpad button{width:64px;height:64px;border-radius:18px;cursor:pointer;
 border:1.5px solid rgba(255,214,150,.55);background:rgba(20,6,4,.58);color:#fff7e8;
 font-size:26px;font-weight:800;touch-action:none}
.gn-ular-dpad button:active{background:rgba(245,158,11,.75);color:#2a1002}
.gn-ular-dpad .atas{grid-area:1/2}.gn-ular-dpad .kiri{grid-area:2/1}
.gn-ular-dpad .kanan{grid-area:2/3}.gn-ular-dpad .bawah{grid-area:3/2}
.gn-ular-dpad .tengah{grid-area:2/2;display:flex;align-items:center;justify-content:center;
 color:rgba(255,214,150,.6);font-size:20px}
.gn-ular-samping{display:flex;flex-direction:column;gap:12px;min-width:0}
.gn-ular-kartu{border:1px solid rgba(255,214,150,.35);background:rgba(20,6,4,.5);
 border-radius:16px;padding:14px 16px}
.gn-ular-kartu h3{margin:0 0 8px;font-size:15px;color:#fcd9a0;letter-spacing:.04em;text-transform:uppercase}
.gn-ular-kartu p,.gn-ular-kartu li{color:#f3d9b8;font-size:14px;line-height:1.55}
.gn-ular-kartu p{margin:0}
.gn-ular-kartu ul{margin:0;padding-left:18px}
.gn-ular-terbaik{display:flex;justify-content:space-between;gap:10px;padding:5px 0;
 border-bottom:1px dashed rgba(255,214,150,.22);color:#f3d9b8;font-size:14px}
.gn-ular-terbaik:last-child{border-bottom:0}
.gn-ular-terbaik strong{color:#fff7e8;font-variant-numeric:tabular-nums}
.gn-ular-kode{width:100%;min-height:96px;border-radius:12px;padding:10px;font:inherit;font-size:13px;
 background:rgba(20,6,4,.65);color:#fff7e8;border:1px solid rgba(255,214,150,.45);resize:vertical}
@media(max-width:899px){.gn-ular-samping{order:2}}
@media(max-width:560px){
 .gn-ular-hudbar{flex-wrap:nowrap;width:100%}
 .gn-ular-hudbar .gn-chip{min-width:0;flex:1;padding:5px 2px}
 .gn-ular-hudbar .gn-chip strong{font-size:18px}
 .gn-ular-hudbar .gn-chip small{font-size:9px}
 .gn-ular-hudbar .gn-tombol{padding:8px 10px;font-size:14px}
}
`;

type Fase = 'menu' | 'siap' | 'main' | 'jeda' | 'mati' | 'hasil';

const ARAH_DARI_AKSI: Record<string, Arah> = {
  'geser-atas': 'atas', 'geser-bawah': 'bawah',
  'geser-kiri': 'kiri', 'geser-kanan': 'kanan',
};
const WARNA_BUAH = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#ef4444'];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

export function pasangUlarKlasik(root: HTMLElement): void {
  suntikCssShell();
  pastikanViewportCover();
  if (!document.getElementById('gn-ular-css')) {
    const style = el('style');
    style.id = 'gn-ular-css';
    style.textContent = CSS_ULAR;
    document.head.append(style);
  }

  const audio = new BusAudio(localStorage);
  let gerak: KebijakanGerak = gerakAwal();
  const input = new InputAksi(BINDING_BAKU, 180);
  if (matchMedia('(pointer: fine)').matches && !matchMedia('(pointer: coarse)').matches) {
    input.perangkatTerakhir = 'mouse'; // desktop: D-pad sembunyi sampai sentuhan
  }
  const loop = new LoopTetap({ langkahMs: 1000 / 60, maksLangkah: 5 });
  const statistik = new StatistikFrame(300);
  const guncangan = new Guncangan(12, 1.9);

  let data: DataUlar = dataUlarKosong();
  let pengelola: ReturnType<typeof buatPengelolaUlar> | null = null;
  let klienSync: KlienSync<DataUlar> | null = null;
  let panelSync: PanelSync | null = null;
  let pesanStore: string | null = null;
  let mode: ModeUlar = 'klasik';
  let state: StateUlar = buatRun(mode, 20261215);
  let ularLalu: Sel[] | null = null;
  let fase: Fase = 'menu';
  let akumulatorSel = 0;
  let siapSampaiMs = 0;
  let siapTeks = '';
  let jedaSejakMs = 0;
  let matiSejakMs = 0;
  let popKepala = 0;
  let kilauLevel = 0;
  let beruntun = 0;
  let makanTerakhirMs = -Infinity;
  let simpanTerakhirMs = 0;
  let rekorTerlampaui = false;
  let sudahBelok = false;
  let gelap = document.documentElement.classList.contains('dark');

  // --- DOM panggung ---
  const panggung = el('section', 'gn-panggung');
  panggung.setAttribute('aria-label', 'Panggung permainan Ular Klasik');
  const isi = el('div', 'gn-isi gn-ular-tata');
  const utama = el('div', 'gn-ular-utama');
  const samping = el('aside', 'gn-ular-samping');

  const barisMode = el('div', 'gn-ular-mode');
  barisMode.setAttribute('role', 'group');
  barisMode.setAttribute('aria-label', 'Pilih mode permainan');
  const chipMode = new Map<ModeUlar, HTMLButtonElement>();
  for (const [kunci, def] of Object.entries(MODE_ULAR) as [ModeUlar, typeof MODE_ULAR.klasik][]) {
    const chip = el('button', 'gn-ular-chip');
    chip.type = 'button';
    chip.dataset.mode = kunci;
    chip.setAttribute('aria-pressed', kunci === mode ? 'true' : 'false');
    chip.append(document.createTextNode(def.label));
    const kecil = el('small', undefined, '');
    chip.append(kecil);
    chip.addEventListener('click', () => {
      audio.bukaDariGesture();
      pilihMode(kunci);
    });
    chipMode.set(kunci, chip);
    barisMode.append(chip);
  }

  const toko = new TokoState({ skor: 0, terbaik: 0, level: 1, panjang: 4 });
  const hud = buatHud(toko, [
    { kunci: 'skor', label: TEKS_SHELL.skor },
    { kunci: 'terbaik', label: TEKS_SHELL.terbaik },
    { kunci: 'level', label: 'Level' },
    { kunci: 'panjang', label: 'Panjang' },
  ]);
  hud.classList.add('gn-ular-hudbar');
  const tombolJeda = tombolShell('❚❚ Jeda', () => jedaPermainan());
  tombolJeda.setAttribute('aria-label', 'Jeda permainan');
  const tombolPenuh = tombolShell('⛶', () => {
    audio.bukaDariGesture();
    void layarPenuhShell(panggung, () => ukurPapan());
    setTimeout(ukurPapan, 350);
  });
  tombolPenuh.setAttribute('aria-label', TEKS_SHELL.layarPenuh);
  hud.append(tombolJeda, tombolPenuh);

  const bungkusPapan = el('div', 'gn-ular-papan-bungkus');
  const kanvas = el('canvas', 'gn-ular-papan');
  kanvas.tabIndex = 0;
  kanvas.setAttribute('role', 'application');
  kanvas.setAttribute('aria-label',
    'Papan Ular Klasik 21 kali 21. Geser atau pakai tombol arah untuk berbelok.');
  const overlay = el('div', 'gn-ular-overlay');
  overlay.setAttribute('aria-hidden', 'true');
  bungkusPapan.append(kanvas, overlay);
  const perender = new PerenderUlar(kanvas);

  const petunjuk = el('p', 'gn-ular-petunjuk',
    'Geser di papan, tombol arah, atau panah/WASD untuk berbelok.');
  const barisAksi = el('div', 'gn-ular-aksi');
  const tombolMain = tombolShell('▶ Main', () => mulaiDariMenu(), true);
  tombolMain.dataset.ularMain = '';
  const tombolLanjutRun = tombolShell('Lanjutkan run', () => lanjutkanRunTersimpan(), true);
  tombolLanjutRun.hidden = true;
  const tombolBantuan = tombolShell(TEKS_SHELL.bantuan, () => bukaBantuan());
  const tombolPengaturan = tombolShell(TEKS_SHELL.pengaturan, () => bukaPengaturan());
  const tombolKode = tombolShell('Kode cadangan', () => void bukaKodeCadangan());
  barisAksi.append(tombolMain, tombolLanjutRun, tombolBantuan, tombolPengaturan, tombolKode);

  const dpad = el('div', 'gn-ular-dpad');
  dpad.setAttribute('role', 'group');
  dpad.setAttribute('aria-label', 'Tombol arah');
  const buatDpad = (arah: Arah, label: string, simbol: string) => {
    const b = el('button', arah, simbol);
    b.type = 'button';
    b.setAttribute('aria-label', `Belok ${label}`);
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.bukaDariGesture();
      belok(arah, 'sentuh');
    });
    return b;
  };
  dpad.append(
    buatDpad('atas', 'atas', '▲'), buatDpad('kiri', 'kiri', '◀'),
    el('div', 'tengah', '🐍'), buatDpad('kanan', 'kanan', '▶'),
    buatDpad('bawah', 'bawah', '▼'),
  );

  const catatan = el('p', 'gn-catatan',
    'Progres tersimpan di perangkat ini — sinkronisasi berkode anonim opsional di panel samping.');

  // Urutan mobile spec §4.1: HUD -> papan -> D-pad (jangkauan ibu
  // jari) -> petunjuk/aksi/catatan di bawahnya.
  utama.append(barisMode, hud, bungkusPapan, dpad, petunjuk, barisAksi, catatan);

  const kartuTerbaik = el('div', 'gn-ular-kartu');
  kartuTerbaik.append(el('h3', undefined, 'Skor terbaikmu'));
  const daftarTerbaik = el('div');
  kartuTerbaik.append(daftarTerbaik);
  const kartuCara = el('div', 'gn-ular-kartu');
  kartuCara.append(el('h3', undefined, 'Cara main'));
  const daftarCara = el('ul');
  for (const teks of [
    'Makan buah: +10 skor, tumbuh 3 sel, makin cepat.',
    'Mangga emas bonus: 50 turun ke 10 — ambil sebelum cincinnya habis.',
    'Dinding, batu, pagar, dan badan sendiri mematikan.',
    'Jeda: tombol Jeda, P, atau Esc. Run tersimpan otomatis.',
  ]) daftarCara.append(el('li', undefined, teks));
  kartuCara.append(daftarCara);
  const kartuRiwayat = el('div', 'gn-ular-kartu');
  kartuRiwayat.append(el('h3', undefined, 'Run terakhir'));
  const isiRiwayat = el('p', undefined, 'Belum ada run tercatat di perangkat ini.');
  kartuRiwayat.append(isiRiwayat);
  const wadahSync = el('div');
  samping.append(kartuTerbaik, wadahSync, kartuCara, kartuRiwayat);

  isi.append(utama, samping);
  panggung.append(isi);
  root.replaceChildren(panggung);
  const layar = new TumpukanLayar(panggung);

  // --- Splash Sawah Senja + fullscreen portrait (shell masuk) ---
  let selesaikanSiap!: () => void;
  const janjiSiap = new Promise<void>((r) => { selesaikanSiap = r; });
  const seniSplash = el('div');
  seniSplash.setAttribute('aria-hidden', 'true');
  seniSplash.innerHTML = `<svg viewBox="0 0 520 240" width="100%" role="img" aria-label="Ular sawah di petak sawah saat senja">
<defs><linearGradient id="gn-ular-langit" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#7c2d12"/><stop offset=".55" stop-color="#c2410c"/>
<stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
<rect width="520" height="240" rx="24" fill="url(#gn-ular-langit)"/>
<circle cx="392" cy="74" r="38" fill="#fde68a"/>
<path d="M0 150 Q130 118 260 142 T520 132 V240 H0 Z" fill="#166534"/>
<path d="M0 178 Q160 150 320 172 T520 166 V240 H0 Z" fill="#14532d"/>
<path d="M0 206 Q180 184 360 200 T520 198 V240 H0 Z" fill="#052e16"/>
<g stroke="#86efac" stroke-width="3" opacity=".55">
<path d="M40 240 L150 152M150 240 L235 146M270 240 L325 144M395 240 L415 140M505 240 L495 138"/></g>
<path d="M52 196 C140 150 210 216 300 172 C360 142 410 150 448 118" fill="none"
 stroke="#14532d" stroke-width="30" stroke-linecap="round"/>
<path d="M52 196 C140 150 210 216 300 172 C360 142 410 150 448 118" fill="none"
 stroke="#22c55e" stroke-width="22" stroke-linecap="round"/>
<circle cx="452" cy="114" r="19" fill="#4ade80"/>
<circle cx="459" cy="108" r="4" fill="#052e16"/>
<path d="M470 118 l20 4 M490 122 l8-7 M490 122 l9 6" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
<circle cx="96" cy="120" r="15" fill="#ef4444"/><path d="M96 105 q4-12 16-14" stroke="#16a34a" stroke-width="5" fill="none" stroke-linecap="round"/>
<circle cx="238" cy="96" r="12" fill="#fb923c"/><circle cx="330" cy="206" r="11" fill="#facc15"/>
</svg>`;
  const infoSplash = el('div');
  infoSplash.style.cssText = 'display:flex;flex-direction:column;gap:10px;align-items:stretch;width:100%';
  const terbaikSplash = el('p', 'gn-catatan', '');
  terbaikSplash.style.textAlign = 'center';
  const tombolLanjutSplash = tombolShell('Lanjutkan run', () => {
    audio.bukaDariGesture();
    peganganMasuk.masuk(() => lanjutkanRunTersimpan());
  });
  tombolLanjutSplash.hidden = true;
  const tombolSuaraSplash = tombolShell('', () => {
    audio.bukaDariGesture();
    audio.ubahSetting({ bisu: !audio.setting.bisu });
    segarkanSuaraSplash();
  });
  function segarkanSuaraSplash(): void {
    tombolSuaraSplash.textContent = audio.setting.bisu ? '🔇 Suara mati' : '🔊 Suara hidup';
    tombolSuaraSplash.setAttribute('aria-pressed', String(!audio.setting.bisu));
  }
  segarkanSuaraSplash();
  infoSplash.append(terbaikSplash, tombolLanjutSplash, tombolSuaraSplash);
  const peganganMasuk = pasangLayarMasuk({
    panggung,
    orientasi: 'portrait',
    judul: 'Ular Klasik',
    subjudul: 'Ular sawah di petak senja — makan buah tropis, tumbuh, dan jangan menabrak pematang.',
    seni: seniSplash,
    info: infoSplash,
    labelMasuk: '▶ Main',
    siap: janjiSiap,
    onMasuk: () => { audio.bukaDariGesture(); ukurPapan(); },
    onKeluarPenuh: () => { if (fase === 'main' || fase === 'siap') jedaPermainan(); ukurPapan(); },
  });

  // --- Ukuran papan: muat 360×640 bersama D-pad, maks 560 desktop ---
  function ukurPapan(): void {
    const lebarWadah = utama.clientWidth || root.clientWidth || 360;
    const dpadTampil = dpadTerlihat();
    const cadanganTinggi = dpadTampil ? 348 : 210;
    const dariTinggi = Math.max(240, window.innerHeight - cadanganTinggi);
    const ukuran = Math.min(lebarWadah, 560, dariTinggi);
    perender.resize(ukuran);
    gambarSekarang(performance.now(), 0);
  }
  function dpadTerlihat(): boolean {
    return data.pengaturan.dpadSelalu
      || input.perangkatTerakhir === 'sentuh'
      || matchMedia('(pointer: coarse)').matches
      // Layar sempit berkemampuan sentuh: D-pad selalu ada (alternatif
      // non-gesture setara swipe, spec §4.2) walau keyboard pernah dipakai.
      || (window.innerWidth < 900 && navigator.maxTouchPoints > 0);
  }
  function segarkanDpad(): void {
    dpad.style.display = dpadTerlihat() ? 'grid' : 'none';
  }

  // --- HUD & panel samping ---
  function segarkanHud(): void {
    toko.set('skor', state.skor);
    toko.set('terbaik', Math.max(data.terbaik[mode].skor, state.skor));
    toko.set('level', levelDari(state.buahDimakan));
    toko.set('panjang', state.ular.length);
    const chipTerbaik = hud.children[1] as HTMLElement;
    const lampau = state.skor > 0 && state.skor > data.terbaik[mode].skor;
    chipTerbaik.classList.toggle('rekor', lampau);
    if (lampau && !rekorTerlampaui && fase === 'main') {
      rekorTerlampaui = true;
      petunjuk.textContent = 'Terbaikmu terlampaui — teruskan!';
    }
  }
  function segarkanSamping(): void {
    daftarTerbaik.replaceChildren();
    for (const [kunci, def] of Object.entries(MODE_ULAR) as [ModeUlar, typeof MODE_ULAR.klasik][]) {
      const baris = el('div', 'gn-ular-terbaik');
      baris.append(el('span', undefined, def.label));
      const t = data.terbaik[kunci];
      baris.append(el('strong', undefined, t.skor > 0 ? String(t.skor) : '—'));
      daftarTerbaik.append(baris);
      const kecil = chipMode.get(kunci)?.querySelector('small');
      if (kecil) kecil.textContent = t.skor > 0 ? `Terbaik ${t.skor}` : def.keterangan;
    }
    const riwayat = bacaRiwayat(localStorage, ID_GAME_ULAR).slice(0, 5);
    isiRiwayat.textContent = riwayat.length
      ? riwayat.map((r) => r.ringkasan).join(' · ')
      : 'Belum ada run tercatat di perangkat ini.';
    const run = data.run;
    tombolLanjutRun.hidden = !(run && fase === 'menu');
    tombolLanjutSplash.hidden = !run;
    terbaikSplash.textContent = (Object.entries(MODE_ULAR) as [ModeUlar, typeof MODE_ULAR.klasik][])
      .map(([k, def]) => `${def.label} ${data.terbaik[k].skor || '—'}`).join(' · ')
      + (petunjukMasuk(localStorage) ? ' · tersinkron ke akunmu' : ' · tersimpan di perangkat ini');
    if (run) {
      tombolLanjutRun.textContent =
        `Lanjutkan ${MODE_ULAR[run.mode].label} · skor ${run.skor}`;
      tombolLanjutSplash.textContent =
        `Lanjutkan ${MODE_ULAR[run.mode].label} · skor ${run.skor}`;
    }
  }

  // --- Save ---
  async function simpanSekarang(): Promise<void> {
    if (!pengelola) return;
    try {
      await pengelola.simpan(data);
      simpanTerakhirMs = performance.now();
      if (klienSync && petunjukMasuk(localStorage)) void klienSync.tandaiKotor();
    } catch { /* cap/kuota: permainan tetap jalan, pesan di panel kode */ }
  }
  function simpanRunBerjalan(paksa = false): void {
    if (fase === 'main' || fase === 'jeda' || fase === 'siap') {
      data.run = salinState(state);
    }
    if (paksa || performance.now() - simpanTerakhirMs > 1000) void simpanSekarang();
  }

  function dorongSync(): void {
    if (!klienSync || !petunjukMasuk(localStorage)) return;
    void klienSync.dorong({ adaPetunjuk: true })
      .then((hasil) => panelSync?.tampilkanHasil(hasil));
  }
  window.addEventListener('online', () => dorongSync());

  // --- Alur permainan ---
  function pilihMode(kunci: ModeUlar): void {
    if (fase === 'main' || fase === 'siap') return;
    mode = kunci;
    for (const [k, chip] of chipMode) {
      chip.setAttribute('aria-pressed', k === mode ? 'true' : 'false');
    }
    if (fase === 'menu') {
      state = buatRun(mode, 20261215);
      ularLalu = null;
      rekorTerlampaui = false;
      segarkanHud();
      gambarSekarang(performance.now(), 0);
    }
    audio.mainkan('klik');
  }

  function seedBaru(): number {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0];
  }

  function mulaiRunBaru(): void {
    state = buatRun(mode, seedBaru());
    ularLalu = null;
    akumulatorSel = 0;
    beruntun = 0;
    rekorTerlampaui = false;
    sudahBelok = false;
    data.run = salinState(state);
    void simpanSekarang();
    masukSiap('Siap…', 600);
    segarkanHud();
    segarkanSamping();
    petunjuk.textContent = 'Geser / tombol arah untuk berbelok.';
    kanvas.focus({ preventScroll: true });
  }

  function mulaiDariMenu(): void {
    audio.bukaDariGesture();
    const runLama = data.run;
    if (runLama && runLama.skor > 0 && fase === 'menu') {
      const panel = buatPanel({
        judul: 'Timpa run tersimpan?',
        isi: `Ada run ${MODE_ULAR[runLama.mode].label} tersimpan dengan skor ${runLama.skor}. Memulai run baru menghapusnya.`,
        aksi: [
          { teks: 'Lanjutkan run itu', primer: true, onKlik: () => { layar.tutup(); lanjutkanRunTersimpan(); } },
          { teks: 'Mulai baru, timpa saja', onKlik: () => { layar.tutup(); mulaiRunBaru(); } },
          { teks: 'Batal', onKlik: () => layar.tutup() },
        ],
      });
      layar.dorong(panel);
      return;
    }
    mulaiRunBaru();
  }

  function lanjutkanRunTersimpan(): void {
    audio.bukaDariGesture();
    if (!data.run) return;
    mode = data.run.mode;
    for (const [k, chip] of chipMode) {
      chip.setAttribute('aria-pressed', k === mode ? 'true' : 'false');
    }
    state = salinState(data.run);
    ularLalu = null;
    akumulatorSel = 0;
    rekorTerlampaui = state.skor > data.terbaik[mode].skor;
    segarkanHud();
    masukSiap('Siap…', 600);
    kanvas.focus({ preventScroll: true });
  }

  function masukSiap(teks: string, durasiMs: number): void {
    fase = 'siap';
    siapTeks = teks;
    siapSampaiMs = performance.now() + durasiMs;
    overlay.textContent = teks;
    barisMode.style.display = 'none';
    tombolMain.hidden = true;
    tombolLanjutRun.hidden = true;
    loop.resetJam();
    ukurPapan();
  }

  function jedaPermainan(): void {
    if (fase !== 'main' && fase !== 'siap') return;
    fase = 'jeda';
    jedaSejakMs = performance.now();
    overlay.textContent = '';
    simpanRunBerjalan(true);
    dorongSync();
    audio.mainkan('jeda');
    const panel = buatPanel({
      judul: 'Jeda',
      isi: `${MODE_ULAR[mode].label} · skor ${state.skor} · panjang ${state.ular.length}. Run tersimpan di perangkat ini.`,
      aksi: [
        { teks: TEKS_SHELL.lanjut, primer: true, onKlik: () => { layar.tutup(); lanjutDariJeda(); } },
        { teks: 'Ulangi run', onKlik: () => { layar.tutup(); mulaiRunBaru(); } },
        { teks: 'Ganti mode', onKlik: () => { layar.tutup(); keMenu(); } },
        { teks: TEKS_SHELL.pengaturan, onKlik: () => bukaPengaturan() },
        { teks: TEKS_SHELL.bantuan, onKlik: () => bukaBantuan() },
        { teks: 'Keluar ke menu', onKlik: () => { layar.tutup(); keMenu(); } },
      ],
    });
    layar.dorong(panel);
  }

  function lanjutDariJeda(): void {
    const lama = performance.now() - jedaSejakMs > 5000;
    masukSiap(lama ? '3 · 2 · 1' : 'Siap…', lama ? 900 : 600);
    kanvas.focus({ preventScroll: true });
  }

  function keMenu(): void {
    fase = 'menu';
    overlay.textContent = '';
    barisMode.style.display = 'flex';
    tombolMain.hidden = false;
    state = buatRun(mode, 20261215);
    ularLalu = null;
    segarkanHud();
    segarkanSamping();
    ukurPapan();
  }

  function bukaBantuan(): void {
    const panel = buatPanel({
      judul: TEKS_SHELL.bantuan,
      isi: 'Geser (swipe) di papan atau pakai tombol arah besar; di komputer panah/WASD, gamepad juga bisa. '
        + 'Ular tidak bisa berbalik 180° seketika, tetapi belokan ganda cepat bisa. '
        + 'Buah biasa +10 dan tumbuh 3 sel; mangga emas bonus bernilai 50 turun ke 10 sebelum cincin waktunya habis. '
        + 'Setiap buah mempercepat ular sampai batas mode. Dinding, batu, pagar bambu, dan badan sendiri mematikan. '
        + 'Jeda dengan tombol Jeda, P, atau Esc — run tersimpan dan bisa dilanjutkan persis nanti, termasuk offline.',
      aksi: [{ teks: 'Mengerti', primer: true, onKlik: () => layar.tutup() }],
    });
    layar.dorong(panel);
  }

  function bukaPengaturan(): void {
    const panel = buatPanelPengaturan({
      audio, gerak,
      onGerak: (g) => { gerak = g; },
      onTutup: () => layar.tutup(),
    });
    // Saklar khusus Ular ditambahkan ke panel shell yang sama.
    const wadahPanel = panel.querySelector('.gn-panel')!;
    const aksi = wadahPanel.querySelector('.gn-aksi')!;
    const saklar = (label: string, kunci: keyof DataUlar['pengaturan']) => {
      const bungkus = el('label', 'gn-saklar');
      bungkus.append(el('span', undefined, label));
      const inputEl = el('input');
      inputEl.type = 'checkbox';
      inputEl.checked = data.pengaturan[kunci];
      inputEl.setAttribute('aria-label', label);
      inputEl.addEventListener('change', () => {
        data.pengaturan[kunci] = inputEl.checked;
        segarkanDpad();
        ukurPapan();
        void simpanSekarang();
      });
      bungkus.append(inputEl);
      return bungkus;
    };
    wadahPanel.insertBefore(saklar('Suara belok', 'suaraBelok'), aksi);
    wadahPanel.insertBefore(saklar('Gerak diskret (tanpa interpolasi)', 'gerakDiskret'), aksi);
    wadahPanel.insertBefore(saklar('Tampilkan D-pad selalu', 'dpadSelalu'), aksi);
    wadahPanel.insertBefore(saklar('Kontras tinggi (pola garis)', 'kontrasTinggi'), aksi);
    layar.dorong(panel);
  }

  async function bukaKodeCadangan(): Promise<void> {
    audio.bukaDariGesture();
    await simpanSekarang();
    const layarKode = el('div');
    const panel = el('div', 'gn-panel');
    panel.append(el('h2', undefined, 'Kode cadangan'));
    panel.append(el('p', undefined,
      'Kode ini memuat skor terbaik dan run tersimpanmu. Simpan di tempat aman, '
      + 'atau tempel kode dari perangkat lain untuk memindahkan progres ke sini. '
      + (pesanStore ?? '')));
    const area = el('textarea', 'gn-ular-kode');
    area.setAttribute('aria-label', 'Kode cadangan progres Ular Klasik');
    area.placeholder = 'GN1.…';
    if (pengelola) {
      try {
        const env = await pengelola.simpan(data);
        area.value = await eksporKode(env);
      } catch { /* area tetap bisa dipakai impor */ }
    }
    const catatanKode = el('p', 'gn-catatan', '');
    const aksi = el('div', 'gn-aksi');
    aksi.append(
      tombolShell('Salin kode', async () => {
        try {
          await navigator.clipboard.writeText(area.value);
          catatanKode.textContent = 'Kode tersalin.';
        } catch {
          area.select();
          catatanKode.textContent = 'Salin manual teks yang terpilih.';
        }
      }, true),
      tombolShell('Impor kode di atas', async () => {
        try {
          const env = await imporKode(area.value.trim(), ID_GAME_ULAR);
          const hasil = normalisasiDataUlar(env.data);
          if (!hasil) throw new Error('Isi kode tidak dikenali sebagai progres Ular Klasik.');
          data = hasil;
          await simpanSekarang();
          catatanKode.textContent = 'Progres berhasil diimpor.';
          segarkanHud(); segarkanSamping();
          if (fase === 'menu') keMenu();
        } catch (e) {
          catatanKode.textContent = e instanceof Error ? e.message : 'Kode tidak valid.';
        }
      }),
      tombolShell('Tutup', () => layar.tutup()),
    );
    panel.append(area, aksi, catatanKode);
    layarKode.append(panel);
    layar.dorong(layarKode);
  }

  function selesaiRun(penuh: boolean): void {
    const rekor = catatHasilRun(data, state, new Date().toISOString().slice(0, 10));
    void simpanSekarang().then(() => dorongSync());
    void mintaPersist(navigator.storage);
    catatRiwayatGame(localStorage, ID_GAME_ULAR,
      `${MODE_ULAR[mode].label} ${state.skor}`,
      `panjang ${state.ular.length}, buah ${state.buahDimakan}`);
    segarkanHud();
    segarkanSamping();
    fase = 'hasil';
    overlay.textContent = '';
    if (rekor) audio.mainkanResep(RESEP_ULAR.rekor);
    const judulPanel = penuh
      ? 'Papan Penuh!'
      : rekor ? 'Terbaik baru!' : 'Permainan selesai';
    const panel = buatPanelHasil({
      slug: ID_GAME_ULAR,
      judul: 'Ular Klasik',
      skor: String(state.skor),
      subjudul: `Mode ${MODE_ULAR[mode].label}${rekor ? ' · rekor baru' : ''}`,
      baris: [
        `Panjang ${state.ular.length} sel`,
        `Buah ${state.buahDimakan} · bonus ${state.bonusDimakan}`,
        `Level ${levelDari(state.buahDimakan)}`,
      ],
      gradien: ['#7c2d12', '#b45309'],
      aksen: gambarAksenKartu,
      judulPanel,
      isi: penuh
        ? 'Luar biasa — seluruh papan terisi ularmu.'
        : `Skor ${state.skor} · panjang ${state.ular.length} · buah ${state.buahDimakan}. Terbaik ${MODE_ULAR[mode].label}: ${data.terbaik[mode].skor}.`,
      aksi: [
        {
          teks: TEKS_SHELL.ulangi, primer: true,
          onKlik: () => { layar.tutup(); audio.bukaDariGesture(); mulaiRunBaru(); },
        },
        { teks: 'Ganti mode', onKlik: () => { layar.tutup(); keMenu(); } },
      ],
    });
    layar.dorong(panel);
  }

  function gambarAksenKartu(
    ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  ): void {
    // Ular S hijau + buah merah di kartu skor (buatan sendiri).
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = h * 0.3;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * 0.78);
    ctx.bezierCurveTo(x + w * 0.35, y + h * 0.2, x + w * 0.6, y + h * 0.95, x + w * 0.86, y + h * 0.34);
    ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = h * 0.24;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * 0.78);
    ctx.bezierCurveTo(x + w * 0.35, y + h * 0.2, x + w * 0.6, y + h * 0.95, x + w * 0.86, y + h * 0.34);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(x + w * 0.88, y + h * 0.32, h * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.arc(x + w * 0.92, y + h * 0.27, h * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(x + w * 0.94, y + h * 0.27, h * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(x + w * 0.16, y + h * 0.3, h * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.22, y + h * 0.16, h * 0.11, h * 0.05, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- Input ---
  function belok(arah: Arah, perangkat: 'sentuh' | 'keyboard' | 'gamepad'): void {
    input.perangkatTerakhir = perangkat;
    if (peganganMasuk.elemen.isConnected) return; // splash masih di depan
    if (fase === 'menu') {
      audio.bukaDariGesture();
      mulaiDariMenu();
      antreArah(state, arah);
      return;
    }
    if (fase !== 'main' && fase !== 'siap') return;
    if (antreArah(state, arah)) {
      if (!sudahBelok) {
        sudahBelok = true;
        petunjuk.textContent = '';
      }
      if (data.pengaturan.suaraBelok) audio.mainkanResep(RESEP_ULAR.belok);
    }
    segarkanDpad();
  }

  pasangKeyboard(input, () => performance.now(), () =>
    fase === 'main' || fase === 'siap' || fase === 'jeda'
    || panggung.contains(document.activeElement));

  // Swipe di papan: ambang 24px dari titik belok terakhir.
  let swipeTitik: { x: number; y: number; id: number } | null = null;
  kanvas.addEventListener('pointerdown', (ev) => {
    audio.bukaDariGesture();
    swipeTitik = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    kanvas.setPointerCapture(ev.pointerId);
  });
  kanvas.addEventListener('pointermove', (ev) => {
    if (!swipeTitik || ev.pointerId !== swipeTitik.id) return;
    const dx = ev.clientX - swipeTitik.x;
    const dy = ev.clientY - swipeTitik.y;
    if (Math.hypot(dx, dy) < 24) return;
    const arah: Arah = Math.abs(dx) >= Math.abs(dy)
      ? (dx > 0 ? 'kanan' : 'kiri')
      : (dy > 0 ? 'bawah' : 'atas');
    swipeTitik = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    belok(arah, 'sentuh');
  });
  const swipeSelesai = () => { swipeTitik = null; };
  kanvas.addEventListener('pointerup', swipeSelesai);
  kanvas.addEventListener('pointercancel', swipeSelesai);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (fase === 'main' || fase === 'siap') jedaPermainan();
      simpanRunBerjalan(true);
    } else {
      audio.saatTerlihat();
      loop.resetJam();
    }
  });
  window.addEventListener('pagehide', () => simpanRunBerjalan(true));
  window.addEventListener('blur', () => {
    if (fase === 'main') jedaPermainan();
  });
  window.addEventListener('resize', () => { segarkanDpad(); ukurPapan(); });
  new MutationObserver(() => {
    const baru = document.documentElement.classList.contains('dark');
    if (baru !== gelap) {
      gelap = baru;
      gambarSekarang(performance.now(), 0);
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // --- Loop utama ---
  let frameTerakhirMs = performance.now();
  function gambarSekarang(waktuMs: number, dtDetik: number): void {
    const matiKemajuan = fase === 'mati'
      ? Math.min(1, (waktuMs - matiSejakMs) / 900) : 0;
    perender.gambar(state, {
      gelap,
      kontrasTinggi: data.pengaturan.kontrasTinggi,
      kurangiGerak: gerak.kurangiGerak,
      waktuMs,
      alpha: data.pengaturan.gerakDiskret ? 0 : akumulatorSel,
      ularLalu: data.pengaturan.gerakDiskret ? null : ularLalu,
      popKepala,
      matiKemajuan,
      kilauLevel,
    }, dtDetik);
  }

  function tanganiEvents(events: ReturnType<typeof langkah>, waktuMs: number): void {
    for (const ev of events) {
      if (ev.jenis === 'makan') {
        beruntun = waktuMs - makanTerakhirMs < 3000 ? beruntun + 1 : 0;
        makanTerakhirMs = waktuMs;
        audio.mainkanResep(resepMakan(beruntun));
        popKepala = 1;
        if (!gerak.kurangiGerak) {
          perender.ledakPartikel(ev.sel, WARNA_BUAH[state.buah.jenis] ?? '#4ade80', 12);
          perender.teksMelayang(ev.sel, `+${ev.skor}`, '#fef9c3', waktuMs);
        }
        if (ev.levelNaik) {
          kilauLevel = 1;
          audio.mainkanResep(RESEP_ULAR.levelNaik);
          if (!gerak.kurangiGerak) {
            perender.teksMelayang(state.ular[0], `Level ${levelDari(state.buahDimakan)}`, '#fde68a', waktuMs);
          }
        }
        simpanRunBerjalan();
      } else if (ev.jenis === 'bonus-muncul') {
        audio.mainkanResep(RESEP_ULAR.bonusMuncul);
        petunjuk.textContent = 'Mangga emas! Ambil sebelum cincinnya habis.';
      } else if (ev.jenis === 'bonus-makan') {
        audio.mainkanResep(RESEP_ULAR.bonusMakan);
        popKepala = 1;
        if (!gerak.kurangiGerak) {
          perender.ledakPartikel(ev.sel, '#facc15', 16);
          perender.teksMelayang(ev.sel, `+${ev.skor}`, '#fde68a', waktuMs);
        }
        petunjuk.textContent = '';
        simpanRunBerjalan();
      } else if (ev.jenis === 'bonus-habis') {
        audio.mainkanResep(RESEP_ULAR.bonusHabis);
        petunjuk.textContent = '';
      } else if (ev.jenis === 'mati') {
        audio.mainkanResep(RESEP_ULAR.mati);
        if (!gerak.kurangiGerak && !gerak.kurangiGuncangan) guncangan.tambah('sedang');
        fase = 'mati';
        matiSejakMs = waktuMs;
        overlay.textContent = '';
      } else if (ev.jenis === 'penuh') {
        fase = 'mati';
        matiSejakMs = waktuMs;
      }
    }
    segarkanHud();
  }

  function frame(waktuMs: number): void {
    requestAnimationFrame(frame);
    const dtMs = waktuMs - frameTerakhirMs;
    frameTerakhirMs = waktuMs;
    if (document.hidden) return;
    statistik.catat(Math.min(dtMs, 100));
    pollGamepadShell(input, waktuMs);

    // Aksi bernama dari keyboard/gamepad.
    for (const [aksi, arah] of Object.entries(ARAH_DARI_AKSI)) {
      if (input.konsumsi(aksi, waktuMs)) {
        belok(arah, input.perangkatTerakhir === 'gamepad' ? 'gamepad' : 'keyboard');
      }
    }
    if (input.konsumsi('jeda', waktuMs)) {
      if (fase === 'main' || fase === 'siap') jedaPermainan();
      else if (fase === 'jeda' && layar.jumlah > 0) { layar.tutup(); lanjutDariJeda(); }
    }
    if (input.konsumsi('konfirmasi', waktuMs)) {
      if (fase === 'menu' && layar.jumlah === 0 && !peganganMasuk.elemen.isConnected) { audio.bukaDariGesture(); mulaiDariMenu(); }
      else if (fase === 'hasil' && layar.jumlah === 0) mulaiRunBaru();
    }

    if (fase === 'siap' && waktuMs >= siapSampaiMs) {
      fase = 'main';
      overlay.textContent = '';
      loop.resetJam();
      audio.mainkanResep(RESEP_ULAR.siap);
    }

    const hasil = loop.maju(waktuMs);
    if (fase === 'main') {
      for (let i = 0; i < hasil.langkah; i++) {
        akumulatorSel += kecepatanDari(mode, state.buahDimakan) / 60;
        while (akumulatorSel >= 1 && fase === 'main') {
          akumulatorSel -= 1;
          ularLalu = state.ular.map((s) => ({ ...s }));
          tanganiEvents(langkah(state), waktuMs);
        }
        if (fase !== 'main') { akumulatorSel = 0; break; }
      }
    } else if (fase === 'mati' && waktuMs - matiSejakMs > 950) {
      selesaiRun(state.status === 'penuh');
    }

    popKepala = Math.max(0, popKepala - dtMs / 220);
    kilauLevel = Math.max(0, kilauLevel - dtMs / 650);
    const goyang = guncangan.langkah(
      dtMs / 1000, waktuMs / 1000, gerak.kurangiGerak || gerak.kurangiGuncangan,
    );
    bungkusPapan.style.transform = goyang.x || goyang.y
      ? `translate(${goyang.x.toFixed(1)}px, ${goyang.y.toFixed(1)}px) rotate(${goyang.rotasi.toFixed(4)}rad)`
      : '';
    if (fase !== 'menu' || dtMs > 0) {
      gambarSekarang(waktuMs, Math.min(dtMs, 50) / 1000);
    }
  }

  // --- Muat save + mulai ---
  void (async () => {
    const { store, pesan } = await bukaStoreSave();
    pesanStore = pesan;
    if (pesan) catatan.textContent = pesan;
    pengelola = buatPengelolaUlar(store, idPerangkat(localStorage));
    const muat = await pengelola.muat();
    if (muat.status === 'ok' || muat.status === 'pulih-dari-cadangan') {
      data = normalisasiDataUlar(muat.data) ?? dataUlarKosong();
      if (muat.pesan) catatan.textContent = muat.pesan;
    } else if (muat.status === 'versi-lebih-baru' || muat.status === 'rusak') {
      catatan.textContent = muat.pesan;
    }
    if (data.run) mode = data.run.mode;
    for (const [k, chip] of chipMode) {
      chip.setAttribute('aria-pressed', k === mode ? 'true' : 'false');
    }
    state = buatRun(mode, 20261215);
    segarkanHud();
    segarkanSamping();
    segarkanDpad();
    ukurPapan();
    selesaikanSiap();

    klienSync = new KlienSync<DataUlar>({
      gameId: ID_GAME_ULAR, versiKini: VERSI_SAVE_ULAR, store,
      deviceId: idPerangkat(localStorage),
      // Envelope hanya bila ada progres bermakna: perangkat segar
      // tidak boleh memicu konflik melawan cloud yang sudah ada.
      ambilEnvelope: async () => {
        const berarti = data.total.main > 0 || data.run !== null
          || Object.values(data.terbaik).some((t) => t.skor > 0);
        return berarti && pengelola ? pengelola.simpan(data) : null;
      },
      terapkanEnvelope: async (env) => {
        const hasil = normalisasiDataUlar(env.data);
        if (!hasil) throw new Error('Save tersinkron tidak dikenali sebagai progres Ular Klasik.');
        data = hasil;
        await pengelola?.tulisEnvelope(env);
        if (data.run) mode = data.run.mode;
        for (const [k, chip] of chipMode) {
          chip.setAttribute('aria-pressed', k === mode ? 'true' : 'false');
        }
        segarkanHud();
        segarkanSamping();
        if (fase === 'menu') keMenu();
      },
    });
    panelSync = pasangPanelSync({
      klien: klienSync,
      namaGame: 'Ular Klasik',
      ringkasanLokal: async () => {
        const terbaik = (Object.entries(MODE_ULAR) as [ModeUlar, typeof MODE_ULAR.klasik][])
          .map(([k, def]) => `${def.label} ${data.terbaik[k].skor}`).join(' · ');
        return `Terbaik: ${terbaik}. Total ${data.total.main} permainan`
          + (data.run ? `, run ${MODE_ULAR[data.run.mode].label} skor ${data.run.skor} berjalan.` : '.');
      },
      salinCadanganLokal: async () => {
        if (!pengelola) throw new Error('Penyimpanan belum siap.');
        return eksporKode(await pengelola.simpan(data));
      },
      onBerubah: () => { segarkanHud(); segarkanSamping(); },
    });
    wadahSync.replaceChildren(panelSync.elemen);
    if (petunjukMasuk(localStorage)) {
      const hasil = await klienSync.rekonsiliasi({ adaPetunjuk: true });
      panelSync.tampilkanHasil(hasil);
      if (hasil.jenis !== 'belum-masuk') {
        catatan.textContent = 'Progres tersimpan di perangkat ini dan tersinkron ke akunmu.';
      }
    }
  })();

  segarkanHud();
  segarkanSamping();
  segarkanDpad();
  ukurPapan();
  requestAnimationFrame(frame);

  // Pegangan bukti untuk smoke headless (baca-saja).
  (window as unknown as Record<string, unknown>).__ular = {
    fase: () => fase,
    state: () => salinState(state),
    audioLahir: () => audio.konteksLahir,
    statistik: () => statistik.ringkasan(),
    data: () => JSON.parse(JSON.stringify(data)) as DataUlar,
  };
}
