// Konfeti DIY Kategori 17 (ACAK-1, delta D-5): canvas overlay
// tulisan tangan — partikel persegi/lingkaran, gravitasi,
// putaran, palet kategori pink->amber. Nol library (menghindari
// pertanyaan lisensi/ukuran, spec §3.A). Menghormati
// prefers-reduced-motion, berhenti sendiri, pointer-events none
// sehingga tidak pernah memblokir interaksi panggung.
//
// Math.random HANYA di modul ini (daftar putih visual delta
// D-4): partikel tidak menentukan hasil apa pun. Penentu hasil
// tetap CSPRNG di acak.ts.

export const PALET_KONFETI = [
  '#db2777', '#f59e0b', '#f97316', '#e11d48',
  '#c026d3', '#facc15', '#ec4899', '#fb923c',
] as const;

export interface Partikel {
  x: number; y: number;
  vx: number; vy: number;
  ukuran: number;
  rotasi: number; putaran: number; // rad, rad/detik
  warna: string;
  lingkaran: boolean;
}

const GRAVITASI = 950; // px/detik^2
const SERET = 0.9; // redaman kecepatan per detik (eksponensial)

/** Satu partikel ledakan dari tengah-bawah panggung. `rand`
 * disuntik agar fisika teruji Node; bawaan Math.random (visual). */
export function buatPartikel(
  lebar: number, tinggi: number, rand: () => number = Math.random,
): Partikel {
  const sudut = -Math.PI / 2 + (rand() - 0.5) * 1.5; // kerucut ke atas
  const kecepatan = 520 + rand() * 560;
  return {
    x: lebar / 2 + (rand() - 0.5) * lebar * 0.35,
    y: tinggi + 12,
    vx: Math.cos(sudut) * kecepatan,
    vy: Math.sin(sudut) * kecepatan,
    ukuran: 6 + rand() * 7,
    rotasi: rand() * Math.PI * 2,
    putaran: (rand() - 0.5) * 14,
    warna: PALET_KONFETI[Math.floor(rand() * PALET_KONFETI.length)],
    lingkaran: rand() < 0.35,
  };
}

/** Langkah fisika satu partikel selama dt detik. */
export function langkahPartikel(p: Partikel, dt: number): void {
  p.vy += GRAVITASI * dt;
  const redam = Math.pow(SERET, dt);
  p.vx *= redam;
  p.vy *= Math.pow(0.985, dt * 10);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.rotasi += p.putaran * dt;
}

/** Probe prefers-reduced-motion (bukan tebakan). */
export function kurangiGerakBrowser(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Ledakkan konfeti sekali. Mengembalikan false tanpa menggambar
 * apa pun bila saklar mati / reduced-motion / bukan browser.
 * Canvas berhenti + terhapus sendiri sesudah semua partikel
 * jatuh keluar layar (maks. ~4 detik).
 */
export function ledakkanKonfeti(
  opts: { jumlah?: number; aktif?: boolean; kurangiGerak?: boolean } = {},
): boolean {
  if (opts.aktif === false) return false;
  if (opts.kurangiGerak ?? kurangiGerakBrowser()) return false;
  if (typeof document === 'undefined') return false;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const lebar = window.innerWidth;
  const tinggi = window.innerHeight;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(lebar * dpr);
  canvas.height = Math.round(tinggi * dpr);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return false; }
  ctx.scale(dpr, dpr);

  const jumlah = Math.min(Math.max(opts.jumlah ?? 140, 1), 320);
  const partikel = Array.from({ length: jumlah }, () => buatPartikel(lebar, tinggi));
  let terakhir = performance.now();
  const mulai = terakhir;

  function bingkai(sekarang: number): void {
    const dt = Math.min((sekarang - terakhir) / 1000, 0.05);
    terakhir = sekarang;
    ctx!.clearRect(0, 0, lebar, tinggi);
    let hidup = false;
    for (const p of partikel) {
      langkahPartikel(p, dt);
      if (p.y - p.ukuran < tinggi + 40) hidup = true;
      ctx!.save();
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rotasi);
      ctx!.fillStyle = p.warna;
      if (p.lingkaran) {
        ctx!.beginPath();
        ctx!.arc(0, 0, p.ukuran / 2, 0, Math.PI * 2);
        ctx!.fill();
      } else {
        // Persegi menipis mengikuti putaran (efek kertas berbalik).
        const tebal = Math.max(1.5, p.ukuran * Math.abs(Math.cos(p.rotasi * 1.7)));
        ctx!.fillRect(-p.ukuran / 2, -tebal / 2, p.ukuran, tebal);
      }
      ctx!.restore();
    }
    if (hidup && sekarang - mulai < 4200 && !document.hidden) {
      requestAnimationFrame(bingkai);
    } else {
      canvas.remove(); // berhenti sendiri, tak meninggalkan overlay
    }
  }
  requestAnimationFrame(bingkai);
  return true;
}
