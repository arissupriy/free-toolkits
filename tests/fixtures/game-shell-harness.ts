// Harness shell GAM-1 (BUKAN halaman terbit, bukan game): panggung
// demo untuk membuktikan shell ter-render — HUD hidup, loop tetap
// + interpolasi, panel jeda/pengaturan/bantuan/hasil, kartu skor,
// audio gesture-gated, token sentuh. Dibundle esbuild oleh
// tests/game-gam1-smoke.mjs ke direktori screenshot.
import {
  suntikCssShell, pastikanViewportCover, TumpukanLayar, TokoState,
  buatHud, buatPanel, buatPanelPengaturan, buatPanelHasil, tombolShell,
  gerakAwal, TEKS_SHELL,
} from '../../src/lib/game/shell.ts';
import { BusAudio } from '../../src/lib/game/audio.ts';
import { LoopTetap, StatistikFrame, capDpr } from '../../src/lib/game/loop.ts';
import { buatRng, lerp } from '../../src/lib/game/rng.ts';

suntikCssShell();
pastikanViewportCover();
const audio = new BusAudio(localStorage);
let gerak = gerakAwal();
const toko = new TokoState({ skor: 0, terbaik: 128, waktu: '0:00' });

const root = document.getElementById('app')!;
root.innerHTML = '';
const panggung = document.createElement('section');
panggung.className = 'gn-panggung';
panggung.id = 'panggung';
const isi = document.createElement('div');
isi.className = 'gn-isi';
const judul = document.createElement('h1');
judul.textContent = 'Game Nusantara';
judul.style.cssText = 'margin:2px 0 4px;font-size:34px;letter-spacing:-.02em';
const sub = document.createElement('p');
sub.textContent = 'Panggung shell fondasi — HUD hidup, jeda, pengaturan, kartu skor.';
sub.style.cssText = 'margin:0 0 14px;color:#f3d9b8';
const hud = buatHud(toko, [
  { kunci: 'skor', label: TEKS_SHELL.skor },
  { kunci: 'terbaik', label: TEKS_SHELL.terbaik },
  { kunci: 'waktu', label: 'Waktu' },
]);
const kanvas = document.createElement('canvas');
kanvas.id = 'arena';
kanvas.style.cssText = 'width:100%;height:300px;display:block;margin:14px 0;border-radius:16px;background:rgba(20,6,4,.45);border:1px solid rgba(255,214,150,.3);touch-action:none';
const baris = document.createElement('div');
baris.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;align-items:center';
const catatan = document.createElement('p');
catatan.className = 'gn-catatan';
catatan.textContent = TEKS_SHELL.progresLokal;
isi.append(judul, sub, hud, kanvas, baris, catatan);
panggung.append(isi);
root.append(panggung);

const layar = new TumpukanLayar(panggung);
const rng = buatRng('harness-gam1');
// Titik demo bergerak di tick tetap, dirender terinterpolasi.
let pos = { x: 0.15, y: 0.5 }; let posLalu = { ...pos };
let vel = { x: 0.22, y: 0.13 };
const loop = new LoopTetap({ langkahMs: 1000 / 60 });
const statistik = new StatistikFrame();
let jalan = false;
let skor = 0;

function gambar(alpha: number): void {
  const dpr = capDpr(devicePixelRatio);
  const w = kanvas.clientWidth; const h = kanvas.clientHeight;
  if (kanvas.width !== w * dpr) { kanvas.width = w * dpr; kanvas.height = h * dpr; }
  const ctx = kanvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // Kisi sawah halus.
  ctx.strokeStyle = 'rgba(255,214,150,.14)';
  for (let x = 0; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  const x = lerp(posLalu.x, pos.x, alpha) * w;
  const y = lerp(posLalu.y, pos.y, alpha) * h;
  const grad = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, 26);
  grad.addColorStop(0, '#fde68a'); grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1002';
  ctx.beginPath(); ctx.arc(x - 7, y - 4, 3, 0, Math.PI * 2); ctx.arc(x + 7, y - 4, 3, 0, Math.PI * 2); ctx.fill();
}

let frameLalu = performance.now();
function frame(sekarang: number): void {
  statistik.catat(sekarang - frameLalu);
  frameLalu = sekarang;
  if (jalan) {
    const h = loop.maju(sekarang);
    for (let i = 0; i < h.langkah; i++) {
      posLalu = { ...pos };
      pos = { x: pos.x + vel.x / 60, y: pos.y + vel.y / 60 };
      if (pos.x > 0.94 || pos.x < 0.06) { vel.x *= -1; skor += 10; toko.set('skor', skor); audio.mainkan('makan'); }
      if (pos.y > 0.9 || pos.y < 0.1) vel.y *= -1;
      const dtk = Math.floor(loop.waktuSimMs / 1000);
      toko.set('waktu', `${Math.floor(dtk / 60)}:${String(dtk % 60).padStart(2, '0')}`);
    }
    gambar(h.alpha);
  }
  requestAnimationFrame(frame);
}
gambar(0);
requestAnimationFrame(frame);

const btnMain = tombolShell(TEKS_SHELL.main, () => {
  audio.bukaDariGesture(); // gesture asli: konteks lahir di sini
  audio.mainkan('konfirmasi');
  jalan = true; loop.lanjut();
  btnMain.textContent = 'Berjalan…';
}, true);
btnMain.id = 'btn-main';
const btnJeda = tombolShell(TEKS_SHELL.jeda, () => {
  jalan = false; loop.jeda(); audio.mainkan('jeda');
  layar.dorong(buatPanel({
    judul: TEKS_SHELL.jeda, isi: 'Permainan berhenti sebentar. Progresmu aman di perangkat ini.',
    aksi: [
      { teks: TEKS_SHELL.lanjut, primer: true, onKlik: () => { layar.tutup(); jalan = true; loop.lanjut(); } },
      { teks: TEKS_SHELL.pengaturan, onKlik: bukaPengaturan },
      { teks: TEKS_SHELL.bantuan, onKlik: bukaBantuan },
    ],
  }));
});
btnJeda.id = 'btn-jeda';
function bukaPengaturan(): void {
  layar.dorong(buatPanelPengaturan({
    audio, gerak,
    onGerak: (g) => { gerak = g; },
    onTutup: () => layar.tutup(),
  }));
}
function bukaBantuan(): void {
  layar.dorong(buatPanel({
    judul: TEKS_SHELL.bantuan,
    isi: 'Gunakan tombol sentuh, keyboard (panah/WASD), atau gamepad. Setiap gestur punya alternatif tombol setara.',
    aksi: [{ teks: TEKS_SHELL.selesai, primer: true, onKlik: () => layar.tutup() }],
  }));
}
const btnHasil = tombolShell('Hasil', () => {
  audio.mainkan('menang');
  layar.dorong(buatPanelHasil({
    slug: 'harness-shell', judul: 'Ular Klasik', skor: String(Math.max(skor, 128)),
    subjudul: 'poin · mode Klasik', baris: ['Terbaik: 128', 'Waktu: 1:24'],
    gradien: ['#991b1b', '#b45309'],
    judulPanel: 'Permainan selesai', isi: 'Kartu skor siap dibagikan.',
    aksi: [{ teks: TEKS_SHELL.ulangi, primer: true, onKlik: () => layar.tutup() }],
  }));
});
btnHasil.id = 'btn-hasil';
baris.append(btnMain, btnJeda, btnHasil);

(window as unknown as { __gn: unknown }).__gn = {
  audio, toko, layar, statistik: () => statistik.ringkasan(),
  rngProbe: () => buatRng('probe').next(),
};
void rng;
