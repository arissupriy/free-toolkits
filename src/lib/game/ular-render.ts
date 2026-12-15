// Render Canvas Ular Klasik — art direction "Sawah Senja":
// papan petak sawah dua nada dengan garis kontur halus dan
// pematang tanah membingkai, ular sawah hijau zamrud bergradasi
// kepala->ekor dengan sisik punggung, mata mengikuti arah, lidah
// bercabang; buah tropis vektor buatan sendiri (apel, jeruk,
// pisang, semangka mini, cabai) + mangga emas bonus bercincin
// waktu; rintangan batu hangat / pagar bambu / pematang per pola.
// Lapisan papan statis di-prerender offscreen (perf), partikel
// pool maks 24, nol alokasi berarti per frame di steady state.
// Interpolasi antar-tick: kepala visual tidak pernah melewati
// pusat sel rules berikutnya (alpha < 1 selalu).

import { capDpr, } from './loop.ts';
import { clamp, lerp } from './rng.ts';
import {
  UKURAN_PAPAN, selRintangan, type Sel, type StateUlar,
} from './ular-rules.ts';

export interface OpsiGambar {
  gelap: boolean;
  kontrasTinggi: boolean;
  kurangiGerak: boolean;
  waktuMs: number;
  /** Fraksi interpolasi menuju tick berikut [0,1). */
  alpha: number;
  /** Posisi ular tick lalu untuk interpolasi; null = diskret. */
  ularLalu: Sel[] | null;
  /** 0..1 pop kepala sesudah makan. */
  popKepala: number;
  /** 0..1 kemajuan animasi mati (memudar ekor->kepala). */
  matiKemajuan: number;
  /** 0..1 kilau tepi papan sesudah level naik. */
  kilauLevel: number;
}

interface Palet {
  petakA: string; petakB: string; kontur: string;
  pematang: string; pematangTerang: string;
  ularKepala: string; ularTengah: string; ularEkor: string;
  ularGaris: string; sisik: string; perut: string;
  batu: string; batuGelap: string; batuTerang: string;
  bambu: string; bambuGelap: string; tali: string;
  tanah: string; tanahGelap: string;
  teks: string;
}

const PALET_SIANG: Palet = {
  petakA: '#2e6b34', petakB: '#357a3a', kontur: 'rgba(190,242,170,.10)',
  pematang: '#6b4423', pematangTerang: '#8a5a2e',
  ularKepala: '#4ade80', ularTengah: '#22c55e', ularEkor: '#15803d',
  ularGaris: '#14532d', sisik: 'rgba(220,252,231,.55)', perut: 'rgba(254,249,195,.5)',
  batu: '#a8a29e', batuGelap: '#78716c', batuTerang: '#d6d3d1',
  bambu: '#d9b45b', bambuGelap: '#a8842f', tali: '#7c4a21',
  tanah: '#8a5a2e', tanahGelap: '#5f3c1c',
  teks: '#fff7e8',
};
const PALET_MALAM: Palet = {
  petakA: '#12291c', petakB: '#173322', kontur: 'rgba(167,243,208,.08)',
  pematang: '#3d2712', pematangTerang: '#55371a',
  ularKepala: '#86efac', ularTengah: '#4ade80', ularEkor: '#22c55e',
  ularGaris: '#052e16', sisik: 'rgba(240,253,244,.6)', perut: 'rgba(254,249,195,.45)',
  batu: '#8f8a85', batuGelap: '#5c5753', batuTerang: '#c9c4be',
  bambu: '#c8a44a', bambuGelap: '#8f7027', tali: '#5f3a17',
  tanah: '#6e4722', tanahGelap: '#452a12',
  teks: '#fff7e8',
};

/** Jenis rintangan visual per pola tata letak. */
const JENIS_RINTANGAN = ['batu', 'batu', 'bambu', 'bambu', 'tanah', 'batu'] as const;

interface Partikel {
  x: number; y: number; vx: number; vy: number;
  hidup: number; maksHidup: number; warna: string; daun: boolean; putar: number;
}
interface TeksMelayang { x: number; y: number; teks: string; warna: string; lahirMs: number }

const MAKS_PARTIKEL = 24;

export class PerenderUlar {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lapisan: HTMLCanvasElement | null = null;
  private kunciLapisan = '';
  private ukuranCss = 0;
  private dpr = 1;
  private partikel: Partikel[] = [];
  private teks: TeksMelayang[] = [];
  private acakVisual = 1234567;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia');
    this.ctx = ctx;
  }

  /** Ukur ulang ke lebar CSS persegi; DPR ter-cap shell. */
  resize(ukuranCss: number): void {
    this.ukuranCss = Math.max(120, Math.floor(ukuranCss));
    this.dpr = capDpr(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1);
    const px = Math.round(this.ukuranCss * this.dpr);
    if (this.canvas.width !== px) {
      this.canvas.width = px;
      this.canvas.height = px;
      this.kunciLapisan = '';
    }
    this.canvas.style.width = `${this.ukuranCss}px`;
    this.canvas.style.height = `${this.ukuranCss}px`;
  }

  private acak(): number {
    // LCG visual saja — tidak pernah menyentuh RNG rules.
    this.acakVisual = (Math.imul(this.acakVisual, 1103515245) + 12345) >>> 0;
    return this.acakVisual / 4294967296;
  }

  ledakPartikel(sel: Sel, warna: string, jumlah = 12): void {
    for (let i = 0; i < jumlah && this.partikel.length < MAKS_PARTIKEL; i++) {
      const sudut = this.acak() * Math.PI * 2;
      const laju = 0.8 + this.acak() * 2.2; // sel/detik
      this.partikel.push({
        x: sel.x + 0.5, y: sel.y + 0.5,
        vx: Math.cos(sudut) * laju, vy: Math.sin(sudut) * laju - 1.2,
        hidup: 0, maksHidup: 0.45 + this.acak() * 0.4,
        warna, daun: this.acak() < 0.5, putar: this.acak() * Math.PI,
      });
    }
  }

  teksMelayang(sel: Sel, teks: string, warna: string, waktuMs: number): void {
    this.teks.push({ x: sel.x + 0.5, y: sel.y, teks, warna, lahirMs: waktuMs });
    if (this.teks.length > 4) this.teks.shift();
  }

  // --- Lapisan statis: petak sawah + pematang + rintangan ---

  private buatLapisan(state: StateUlar, palet: Palet, gelap: boolean): HTMLCanvasElement {
    const kunci = `${this.canvas.width}|${state.tataLetak}|${gelap ? 'm' : 's'}`;
    if (this.lapisan && this.kunciLapisan === kunci) return this.lapisan;
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    const S = c.width;
    const sel = S / UKURAN_PAPAN;
    // Petak sawah dua nada + kontur diagonal halus.
    for (let y = 0; y < UKURAN_PAPAN; y++) {
      for (let x = 0; x < UKURAN_PAPAN; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? palet.petakA : palet.petakB;
        g.fillRect(x * sel, y * sel, sel + 1, sel + 1);
      }
    }
    g.strokeStyle = palet.kontur;
    g.lineWidth = Math.max(1, sel * 0.05);
    for (let i = -UKURAN_PAPAN; i < UKURAN_PAPAN * 2; i += 3) {
      g.beginPath();
      g.moveTo(i * sel, 0);
      g.lineTo((i + UKURAN_PAPAN) * sel, S);
      g.stroke();
    }
    // Sorotan air sawah di beberapa petak (deterministik per pola).
    g.fillStyle = gelap ? 'rgba(125,211,252,.07)' : 'rgba(186,230,253,.13)';
    for (let y = 0; y < UKURAN_PAPAN; y++) {
      for (let x = 0; x < UKURAN_PAPAN; x++) {
        if ((x * 7 + y * 13) % 11 === 0) {
          g.beginPath();
          g.ellipse((x + 0.5) * sel, (y + 0.62) * sel, sel * 0.34, sel * 0.13, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    // Rintangan.
    const jenis = state.tataLetak >= 0 ? JENIS_RINTANGAN[state.tataLetak] : 'batu';
    for (const s of selRintangan(state)) {
      if (jenis === 'batu') this.gambarBatu(g, s, sel, palet);
      else if (jenis === 'bambu') this.gambarBambu(g, s, sel, palet);
      else this.gambarTanah(g, s, sel, palet);
    }
    // Pematang membingkai + vignette senja.
    const tebal = sel * 0.34;
    g.strokeStyle = palet.pematang;
    g.lineWidth = tebal;
    g.strokeRect(tebal / 2, tebal / 2, S - tebal, S - tebal);
    g.strokeStyle = palet.pematangTerang;
    g.lineWidth = tebal * 0.32;
    g.strokeRect(tebal * 0.66, tebal * 0.66, S - tebal * 1.32, S - tebal * 1.32);
    const grad = g.createRadialGradient(S / 2, S / 2, S * 0.42, S / 2, S / 2, S * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, gelap ? 'rgba(0,0,0,.42)' : 'rgba(69,26,3,.28)');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    this.lapisan = c;
    this.kunciLapisan = kunci;
    return c;
  }

  private gambarBatu(g: CanvasRenderingContext2D, s: Sel, sel: number, p: Palet): void {
    const cx = (s.x + 0.5) * sel; const cy = (s.y + 0.54) * sel;
    const r = sel * 0.46;
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath(); g.ellipse(cx, cy + r * 0.72, r * 0.95, r * 0.34, 0, 0, Math.PI * 2); g.fill();
    // Bongkahan bersegi membulat, faset terang dari kiri-atas.
    const titik: [number, number][] = [
      [-0.92, 0.42], [-0.78, -0.28], [-0.34, -0.78], [0.3, -0.88],
      [0.82, -0.4], [0.94, 0.36], [0.5, 0.78], [-0.42, 0.8],
    ];
    g.beginPath();
    titik.forEach(([dx, dy], i) => {
      const x = cx + dx * r; const y = cy + dy * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.closePath();
    g.fillStyle = p.batu; g.fill();
    g.strokeStyle = p.batuGelap; g.lineWidth = sel * 0.045; g.stroke();
    g.beginPath();
    g.moveTo(cx - 0.78 * r, cy - 0.28 * r);
    g.lineTo(cx - 0.34 * r, cy - 0.78 * r);
    g.lineTo(cx + 0.3 * r, cy - 0.88 * r);
    g.lineTo(cx + 0.12 * r, cy - 0.18 * r);
    g.lineTo(cx - 0.4 * r, cy - 0.05 * r);
    g.closePath();
    g.fillStyle = p.batuTerang; g.fill();
    g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = sel * 0.03;
    g.beginPath();
    g.moveTo(cx + 0.12 * r, cy - 0.18 * r);
    g.lineTo(cx + 0.5 * r, cy + 0.78 * r);
    g.stroke();
  }

  private gambarBambu(g: CanvasRenderingContext2D, s: Sel, sel: number, p: Palet): void {
    // Tiga batang bambu tegak beruas + tali ijuk melintang.
    const x0 = s.x * sel; const y0 = s.y * sel;
    g.fillStyle = 'rgba(0,0,0,.24)';
    g.beginPath();
    g.ellipse(x0 + sel / 2, y0 + sel * 0.94, sel * 0.44, sel * 0.12, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 3; i++) {
      const bx = x0 + sel * (0.2 + i * 0.3);
      const lebar = sel * 0.24;
      const grad = g.createLinearGradient(bx, 0, bx + lebar, 0);
      grad.addColorStop(0, p.bambuGelap);
      grad.addColorStop(0.38, p.bambu);
      grad.addColorStop(1, p.bambuGelap);
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(bx, y0 + sel * 0.04, lebar, sel * 0.92, lebar * 0.42);
      g.fill();
      g.strokeStyle = 'rgba(92,58,17,.55)';
      g.lineWidth = sel * 0.035;
      for (const fy of [0.36, 0.68]) {
        g.beginPath();
        g.moveTo(bx, y0 + sel * fy);
        g.lineTo(bx + lebar, y0 + sel * fy);
        g.stroke();
      }
    }
    g.strokeStyle = p.tali;
    g.lineWidth = sel * 0.09;
    g.beginPath();
    g.moveTo(x0 + sel * 0.06, y0 + sel * 0.52);
    g.lineTo(x0 + sel * 0.94, y0 + sel * 0.52);
    g.stroke();
  }

  private gambarTanah(g: CanvasRenderingContext2D, s: Sel, sel: number, p: Palet): void {
    const x0 = s.x * sel; const y0 = s.y * sel;
    g.fillStyle = p.tanahGelap;
    g.beginPath();
    g.roundRect(x0 + sel * 0.03, y0 + sel * 0.16, sel * 0.94, sel * 0.8, sel * 0.2);
    g.fill();
    g.fillStyle = p.tanah;
    g.beginPath();
    g.roundRect(x0 + sel * 0.03, y0 + sel * 0.08, sel * 0.94, sel * 0.72, sel * 0.2);
    g.fill();
    g.fillStyle = 'rgba(74,222,128,.75)';
    for (let i = 0; i < 3; i++) {
      const gx = x0 + sel * (0.24 + i * 0.26);
      g.beginPath();
      g.moveTo(gx, y0 + sel * 0.14);
      g.quadraticCurveTo(gx + sel * 0.05, y0 - sel * 0.04, gx + sel * 0.13, y0 + sel * 0.02);
      g.quadraticCurveTo(gx + sel * 0.07, y0 + sel * 0.08, gx + sel * 0.04, y0 + sel * 0.16);
      g.fill();
    }
  }

  // --- Buah vektor ---

  private bayanganBuah(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(cx, cy + r * 0.92, r * 0.82, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
  }

  private daun(g: CanvasRenderingContext2D, x: number, y: number, r: number, sudut: number): void {
    g.save();
    g.translate(x, y); g.rotate(sudut);
    g.fillStyle = '#16a34a';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(r * 0.7, -r * 0.55, r * 1.25, -r * 0.1);
    g.quadraticCurveTo(r * 0.65, r * 0.3, 0, 0);
    g.fill();
    g.strokeStyle = 'rgba(20,83,45,.7)';
    g.lineWidth = r * 0.09;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 1.15, -r * 0.1); g.stroke();
    g.restore();
  }

  private gambarBuah(
    g: CanvasRenderingContext2D, jenis: number, cx: number, cy: number, r: number,
    kontras: boolean,
  ): void {
    this.bayanganBuah(g, cx, cy, r);
    const garis = kontras ? '#111827' : null;
    if (jenis === 0) { // apel merah
      const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r * 1.05);
      grad.addColorStop(0, '#fca5a5'); grad.addColorStop(0.45, '#ef4444'); grad.addColorStop(1, '#991b1b');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(cx, cy - r * 0.62);
      g.bezierCurveTo(cx - r * 0.95, cy - r * 1.05, cx - r * 1.02, cy + r * 0.55, cx, cy + r * 0.92);
      g.bezierCurveTo(cx + r * 1.02, cy + r * 0.55, cx + r * 0.95, cy - r * 1.05, cx, cy - r * 0.62);
      g.fill();
      if (garis) { g.strokeStyle = garis; g.lineWidth = r * 0.12; g.stroke(); }
      g.strokeStyle = '#7c4a21'; g.lineWidth = r * 0.16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy - r * 0.62);
      g.quadraticCurveTo(cx + r * 0.08, cy - r * 1.0, cx + r * 0.3, cy - r * 1.12); g.stroke();
      this.daun(g, cx + r * 0.14, cy - r * 0.98, r * 0.62, -0.5);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.ellipse(cx - r * 0.42, cy - r * 0.28, r * 0.2, r * 0.34, 0.5, 0, Math.PI * 2); g.fill();
    } else if (jenis === 1) { // jeruk
      const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
      grad.addColorStop(0, '#fed7aa'); grad.addColorStop(0.5, '#fb923c'); grad.addColorStop(1, '#c2410c');
      g.fillStyle = grad;
      g.beginPath(); g.arc(cx, cy, r * 0.92, 0, Math.PI * 2); g.fill();
      if (garis) { g.strokeStyle = garis; g.lineWidth = r * 0.12; g.stroke(); }
      g.fillStyle = 'rgba(154,52,18,.35)';
      for (const [dx, dy] of [[-0.4, 0.2], [0.15, 0.45], [0.45, -0.1], [-0.1, -0.35], [0.3, 0.15]] as const) {
        g.beginPath(); g.arc(cx + dx * r, cy + dy * r, r * 0.07, 0, Math.PI * 2); g.fill();
      }
      this.daun(g, cx, cy - r * 0.88, r * 0.66, -0.35);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath(); g.ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.18, r * 0.3, 0.6, 0, Math.PI * 2); g.fill();
    } else if (jenis === 2) { // pisang
      g.lineCap = 'round';
      g.strokeStyle = '#a16207'; g.lineWidth = r * 0.62;
      g.beginPath();
      g.moveTo(cx - r * 0.72, cy - r * 0.72);
      g.quadraticCurveTo(cx - r * 0.55, cy + r * 0.75, cx + r * 0.78, cy + r * 0.62);
      g.stroke();
      g.strokeStyle = '#facc15'; g.lineWidth = r * 0.5;
      g.beginPath();
      g.moveTo(cx - r * 0.72, cy - r * 0.72);
      g.quadraticCurveTo(cx - r * 0.55, cy + r * 0.75, cx + r * 0.78, cy + r * 0.62);
      g.stroke();
      g.strokeStyle = 'rgba(254,249,195,.85)'; g.lineWidth = r * 0.16;
      g.beginPath();
      g.moveTo(cx - r * 0.66, cy - r * 0.6);
      g.quadraticCurveTo(cx - r * 0.44, cy + r * 0.58, cx + r * 0.66, cy + r * 0.5);
      g.stroke();
      g.strokeStyle = '#65a30d'; g.lineWidth = r * 0.2;
      g.beginPath(); g.moveTo(cx - r * 0.72, cy - r * 0.72);
      g.lineTo(cx - r * 0.86, cy - r * 1.0); g.stroke();
    } else if (jenis === 3) { // semangka mini
      const grad = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
      grad.addColorStop(0, '#4ade80'); grad.addColorStop(1, '#166534');
      g.fillStyle = grad;
      g.beginPath(); g.ellipse(cx, cy, r * 0.98, r * 0.86, 0, 0, Math.PI * 2); g.fill();
      if (garis) { g.strokeStyle = garis; g.lineWidth = r * 0.12; g.stroke(); }
      g.strokeStyle = 'rgba(20,83,45,.75)'; g.lineWidth = r * 0.17; g.lineCap = 'round';
      for (const dx of [-0.55, -0.18, 0.2, 0.56]) {
        g.beginPath();
        g.moveTo(cx + dx * r, cy - r * 0.78);
        g.quadraticCurveTo(cx + dx * r * 1.25, cy, cx + dx * r, cy + r * 0.78);
        g.stroke();
      }
      g.strokeStyle = '#365314'; g.lineWidth = r * 0.13;
      g.beginPath(); g.moveTo(cx, cy - r * 0.84);
      g.quadraticCurveTo(cx + r * 0.28, cy - r * 1.12, cx + r * 0.52, cy - r * 1.02); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.beginPath(); g.ellipse(cx - r * 0.42, cy - r * 0.4, r * 0.16, r * 0.28, 0.6, 0, Math.PI * 2); g.fill();
    } else { // cabai merah
      g.lineCap = 'round';
      g.strokeStyle = '#991b1b'; g.lineWidth = r * 0.58;
      g.beginPath();
      g.moveTo(cx - r * 0.55, cy - r * 0.62);
      g.quadraticCurveTo(cx + r * 0.75, cy - r * 0.1, cx + r * 0.42, cy + r * 0.88);
      g.stroke();
      g.strokeStyle = '#dc2626'; g.lineWidth = r * 0.44;
      g.beginPath();
      g.moveTo(cx - r * 0.55, cy - r * 0.62);
      g.quadraticCurveTo(cx + r * 0.75, cy - r * 0.1, cx + r * 0.42, cy + r * 0.88);
      g.stroke();
      g.strokeStyle = 'rgba(254,202,202,.8)'; g.lineWidth = r * 0.13;
      g.beginPath();
      g.moveTo(cx - r * 0.44, cy - r * 0.5);
      g.quadraticCurveTo(cx + r * 0.6, cy - r * 0.02, cx + r * 0.4, cy + r * 0.66);
      g.stroke();
      g.fillStyle = '#16a34a';
      g.beginPath();
      g.moveTo(cx - r * 0.82, cy - r * 0.5);
      g.quadraticCurveTo(cx - r * 0.62, cy - r * 1.0, cx - r * 0.3, cy - r * 0.82);
      g.quadraticCurveTo(cx - r * 0.28, cy - r * 0.52, cx - r * 0.5, cy - r * 0.38);
      g.closePath(); g.fill();
      g.strokeStyle = '#15803d'; g.lineWidth = r * 0.16;
      g.beginPath(); g.moveTo(cx - r * 0.58, cy - r * 0.78);
      g.quadraticCurveTo(cx - r * 0.85, cy - r * 1.05, cx - r * 0.95, cy - r * 0.92); g.stroke();
    }
  }

  private gambarBonus(
    g: CanvasRenderingContext2D, state: StateUlar, sel: number,
    waktuMs: number, kurangiGerak: boolean,
  ): void {
    const bonus = state.bonus!;
    const cx = (bonus.x + 0.5) * sel;
    const denyut = kurangiGerak ? 1 : 1 + Math.sin(waktuMs / 180) * 0.07;
    const cy = (bonus.y + 0.5) * sel + (kurangiGerak ? 0 : Math.sin(waktuMs / 260) * sel * 0.045);
    const r = sel * 0.4 * denyut;
    // Halo emas + cincin waktu menyusut.
    const halo = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, sel * 0.85);
    halo.addColorStop(0, 'rgba(250,204,21,.5)');
    halo.addColorStop(1, 'rgba(250,204,21,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(cx, cy, sel * 0.85, 0, Math.PI * 2); g.fill();
    const fraksi = clamp(bonus.sisaMs / bonus.totalMs, 0, 1);
    g.strokeStyle = fraksi < 0.25 ? '#f87171' : '#fde68a';
    g.lineWidth = sel * 0.09; g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, sel * 0.47, -Math.PI / 2, -Math.PI / 2 + fraksi * Math.PI * 2);
    g.stroke();
    this.bayanganBuah(g, cx, cy, r);
    // Mangga emas: badan ginjal gradasi kuning-oranye.
    const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r * 1.1);
    grad.addColorStop(0, '#fef9c3'); grad.addColorStop(0.5, '#facc15'); grad.addColorStop(1, '#d97706');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(cx - r * 0.15, cy - r * 0.92);
    g.bezierCurveTo(cx + r * 0.95, cy - r * 0.85, cx + r * 1.0, cy + r * 0.45, cx + r * 0.25, cy + r * 0.9);
    g.bezierCurveTo(cx - r * 0.55, cy + r * 1.05, cx - r * 1.0, cy + r * 0.3, cx - r * 0.82, cy - r * 0.35);
    g.bezierCurveTo(cx - r * 0.7, cy - r * 0.78, cx - r * 0.45, cy - r * 0.95, cx - r * 0.15, cy - r * 0.92);
    g.fill();
    g.strokeStyle = '#92400e'; g.lineWidth = r * 0.09; g.stroke();
    this.daun(g, cx - r * 0.1, cy - r * 0.9, r * 0.6, -0.4);
    g.fillStyle = 'rgba(255,255,255,.65)';
    g.beginPath(); g.ellipse(cx - r * 0.4, cy - r * 0.35, r * 0.18, r * 0.32, 0.55, 0, Math.PI * 2); g.fill();
    if (!kurangiGerak) {
      g.fillStyle = '#fef08a';
      for (let i = 0; i < 3; i++) {
        const sudut = waktuMs / 700 + (i * Math.PI * 2) / 3;
        const sx = cx + Math.cos(sudut) * sel * 0.58;
        const sy = cy + Math.sin(sudut) * sel * 0.58;
        const sr = sel * 0.055;
        g.beginPath();
        g.moveTo(sx, sy - sr * 2); g.lineTo(sx + sr * 0.6, sy - sr * 0.6);
        g.lineTo(sx + sr * 2, sy); g.lineTo(sx + sr * 0.6, sy + sr * 0.6);
        g.lineTo(sx, sy + sr * 2); g.lineTo(sx - sr * 0.6, sy + sr * 0.6);
        g.lineTo(sx - sr * 2, sy); g.lineTo(sx - sr * 0.6, sy - sr * 0.6);
        g.closePath(); g.fill();
      }
    }
  }

  // --- Ular ---

  private titikUlar(state: StateUlar, opsi: OpsiGambar): { x: number; y: number }[] {
    const kini = state.ular;
    if (!opsi.ularLalu || opsi.alpha <= 0) {
      return kini.map((s) => ({ x: s.x + 0.5, y: s.y + 0.5 }));
    }
    const lalu = opsi.ularLalu;
    const a = clamp(opsi.alpha, 0, 1);
    const titik = kini.map((s, i) => {
      const p = lalu[Math.min(i, lalu.length - 1)];
      return { x: lerp(p.x, s.x, a) + 0.5, y: lerp(p.y, s.y, a) + 0.5 };
    });
    // Ekor yang sedang pergi: titik ekstra memudar ke posisi lalu.
    if (lalu.length > kini.length) {
      const ekorLalu = lalu[lalu.length - 1];
      const ekorKini = kini[kini.length - 1];
      titik.push({
        x: lerp(ekorLalu.x, ekorKini.x, a) + 0.5,
        y: lerp(ekorLalu.y, ekorKini.y, a) + 0.5,
      });
    }
    return titik;
  }

  private warnaCampur(a: string, b: string, t: number): string {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    const c = pa.map((v, i) => Math.round(lerp(v, pb[i], t)));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  private gambarUlar(
    g: CanvasRenderingContext2D, state: StateUlar, sel: number,
    palet: Palet, opsi: OpsiGambar,
  ): void {
    const titik = this.titikUlar(state, opsi);
    const n = titik.length;
    const radius = (i: number) => {
      const t = n <= 1 ? 0 : i / (n - 1);
      return sel * lerp(0.44, 0.15, Math.pow(t, 0.72));
    };
    const alfaSegmen = (i: number) => {
      if (opsi.matiKemajuan <= 0) return 1;
      // Memudar ekor -> kepala.
      const t = n <= 1 ? 0 : i / (n - 1);
      return clamp(1 - (opsi.matiKemajuan * 1.25 - (1 - t)) * 2.2, 0.12, 1);
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // Bayangan badan.
    g.strokeStyle = 'rgba(0,0,0,.3)';
    for (let i = n - 2; i >= 0; i--) {
      g.lineWidth = radius(i) * 2;
      g.beginPath();
      g.moveTo(titik[i].x * sel, titik[i].y * sel + sel * 0.14);
      g.lineTo(titik[i + 1].x * sel, titik[i + 1].y * sel + sel * 0.14);
      g.stroke();
    }
    // Garis tepi gelap lalu badan bergradasi per segmen.
    for (const lapis of [0, 1]) {
      for (let i = n - 2; i >= 0; i--) {
        const t = n <= 2 ? 0 : i / (n - 2);
        g.globalAlpha = alfaSegmen(i);
        g.strokeStyle = lapis === 0
          ? palet.ularGaris
          : (opsi.kontrasTinggi && i % 2 === 0
            ? '#fef08a'
            : this.warnaCampur(palet.ularKepala, palet.ularEkor, t));
        g.lineWidth = radius(i) * 2 * (lapis === 0 ? 1.14 : 1);
        g.beginPath();
        g.moveTo(titik[i].x * sel, titik[i].y * sel);
        g.lineTo(titik[i + 1].x * sel, titik[i + 1].y * sel);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // Sisik punggung + kilau perut: titik ritmis sepanjang badan.
    for (let i = 1; i < n - 1; i += 1) {
      const p = titik[i];
      g.globalAlpha = alfaSegmen(i) * 0.5;
      g.fillStyle = palet.sisik;
      g.beginPath();
      g.arc(p.x * sel, p.y * sel - radius(i) * 0.38, radius(i) * 0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = palet.perut;
      g.beginPath();
      g.arc(p.x * sel, p.y * sel + radius(i) * 0.55, radius(i) * 0.24, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // Kepala: elips searah gerak, mata, lidah bercabang.
    const kepala = titik[0];
    const leher = titik[1] ?? { x: kepala.x - 1, y: kepala.y };
    let dx = kepala.x - leher.x; let dy = kepala.y - leher.y;
    const mag = Math.hypot(dx, dy) || 1;
    dx /= mag; dy /= mag;
    if (mag < 0.05) { dx = 1; dy = 0; }
    const sudut = Math.atan2(dy, dx);
    const pop = 1 + opsi.popKepala * 0.16;
    const hr = sel * 0.47 * pop;
    g.save();
    g.translate(kepala.x * sel, kepala.y * sel);
    g.rotate(sudut);
    g.globalAlpha = alfaSegmen(0);
    // Lidah (berkedip tiap ±2,4 detik, visual saja).
    const lidahKeluar = !opsi.kurangiGerak
      && opsi.matiKemajuan === 0
      && (opsi.waktuMs % 2400) < 320;
    if (lidahKeluar) {
      g.strokeStyle = '#e11d48';
      g.lineWidth = sel * 0.055; g.lineCap = 'round';
      const ujung = hr * 1.55;
      g.beginPath();
      g.moveTo(hr * 0.92, 0); g.lineTo(ujung, 0);
      g.moveTo(ujung, 0); g.lineTo(ujung + hr * 0.34, -hr * 0.22);
      g.moveTo(ujung, 0); g.lineTo(ujung + hr * 0.34, hr * 0.22);
      g.stroke();
    }
    const gradKepala = g.createRadialGradient(-hr * 0.3, -hr * 0.35, hr * 0.2, 0, 0, hr * 1.25);
    gradKepala.addColorStop(0, palet.ularKepala);
    gradKepala.addColorStop(1, palet.ularTengah);
    g.fillStyle = opsi.matiKemajuan > 0 && opsi.matiKemajuan < 0.35
      ? '#f87171' : gradKepala;
    g.strokeStyle = palet.ularGaris;
    g.lineWidth = sel * 0.05;
    g.beginPath();
    g.ellipse(0, 0, hr * 1.08, hr * 0.92, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    // Corak dahi: belah ketupat sisik khas ular sawah.
    g.fillStyle = 'rgba(20,83,45,.5)';
    g.beginPath();
    g.moveTo(hr * 0.32, 0); g.lineTo(0, -hr * 0.3);
    g.lineTo(-hr * 0.42, 0); g.lineTo(0, hr * 0.3);
    g.closePath(); g.fill();
    // Mata: putih + pupil menatap arah gerak; mati = X.
    for (const sisi of [-1, 1]) {
      const ex = hr * 0.42; const ey = sisi * hr * 0.46;
      if (opsi.matiKemajuan > 0.1) {
        g.strokeStyle = '#14532d'; g.lineWidth = sel * 0.06; g.lineCap = 'round';
        const r = hr * 0.17;
        g.beginPath();
        g.moveTo(ex - r, ey - r); g.lineTo(ex + r, ey + r);
        g.moveTo(ex + r, ey - r); g.lineTo(ex - r, ey + r);
        g.stroke();
      } else {
        g.fillStyle = '#fffbeb';
        g.beginPath(); g.arc(ex, ey, hr * 0.27, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(20,83,45,.65)'; g.lineWidth = sel * 0.03; g.stroke();
        g.fillStyle = '#1c1917';
        g.beginPath(); g.arc(ex + hr * 0.1, ey, hr * 0.145, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(ex + hr * 0.15, ey - hr * 0.06, hr * 0.055, 0, Math.PI * 2); g.fill();
      }
    }
    // Lubang hidung + senyum tipis.
    g.fillStyle = 'rgba(20,83,45,.7)';
    for (const sisi of [-1, 1]) {
      g.beginPath(); g.arc(hr * 0.9, sisi * hr * 0.2, hr * 0.05, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  gambar(state: StateUlar, opsi: OpsiGambar, dtDetik: number): void {
    const g = this.ctx;
    const S = this.canvas.width;
    if (!S) return;
    const sel = S / UKURAN_PAPAN;
    const palet = opsi.gelap ? PALET_MALAM : PALET_SIANG;
    g.drawImage(this.buatLapisan(state, palet, opsi.gelap), 0, 0);

    if (opsi.kilauLevel > 0) {
      g.strokeStyle = `rgba(253,224,71,${(opsi.kilauLevel * 0.85).toFixed(3)})`;
      g.lineWidth = sel * 0.22;
      g.strokeRect(sel * 0.11, sel * 0.11, S - sel * 0.22, S - sel * 0.22);
    }

    // Buah biasa berayun halus (keterbacaan, bukan dekorasi liar).
    if (state.buah.x >= 0) {
      const ayun = opsi.kurangiGerak ? 0 : Math.sin(opsi.waktuMs / 420) * sel * 0.035;
      this.gambarBuah(
        g, state.buah.jenis,
        (state.buah.x + 0.5) * sel, (state.buah.y + 0.52) * sel + ayun,
        sel * 0.4, opsi.kontrasTinggi,
      );
    }
    if (state.bonus) this.gambarBonus(g, state, sel, opsi.waktuMs, opsi.kurangiGerak);

    this.gambarUlar(g, state, sel, palet, opsi);

    // Partikel pool (daun/bintang kecil).
    if (dtDetik > 0) {
      for (const p of this.partikel) {
        p.hidup += dtDetik;
        p.x += p.vx * dtDetik;
        p.y += p.vy * dtDetik;
        p.vy += 5.5 * dtDetik;
        p.putar += dtDetik * 6;
      }
      this.partikel = this.partikel.filter((p) => p.hidup < p.maksHidup);
    }
    for (const p of this.partikel) {
      const t = 1 - p.hidup / p.maksHidup;
      g.globalAlpha = t;
      g.fillStyle = p.warna;
      g.save();
      g.translate(p.x * sel, p.y * sel);
      g.rotate(p.putar);
      if (p.daun) {
        g.beginPath();
        g.ellipse(0, 0, sel * 0.14, sel * 0.07, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        const r = sel * 0.11;
        g.beginPath();
        g.moveTo(0, -r * 1.6); g.lineTo(r * 0.45, -r * 0.45); g.lineTo(r * 1.6, 0);
        g.lineTo(r * 0.45, r * 0.45); g.lineTo(0, r * 1.6); g.lineTo(-r * 0.45, r * 0.45);
        g.lineTo(-r * 1.6, 0); g.lineTo(-r * 0.45, -r * 0.45);
        g.closePath(); g.fill();
      }
      g.restore();
    }
    g.globalAlpha = 1;

    // Teks melayang "+10".
    this.teks = this.teks.filter((t) => opsi.waktuMs - t.lahirMs < 900);
    g.textAlign = 'center';
    g.font = `800 ${Math.round(sel * 0.72)}px system-ui, sans-serif`;
    for (const t of this.teks) {
      const umur = (opsi.waktuMs - t.lahirMs) / 900;
      g.globalAlpha = 1 - umur;
      g.lineWidth = sel * 0.1;
      g.strokeStyle = 'rgba(20,40,20,.75)';
      const y = (t.y - umur * 0.9) * sel;
      g.strokeText(t.teks, t.x * sel, y);
      g.fillStyle = t.warna;
      g.fillText(t.teks, t.x * sel, y);
    }
    g.globalAlpha = 1;
  }
}
