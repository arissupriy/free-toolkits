// Kartu hasil PNG Kategori 16 (spec §2 konvensi + §7.2 keputusan
// delta D-3.2): satu templat bersama 1200×630 — gradien kategori,
// nama tool, skor besar, baris ringkasan, tanggal, arc.ai.id —
// dengan aksen per tool digambar callback (keyboard mini, diagram,
// denah). Kartu tidak pernah memuat gambar wajah/suara pengguna.
// Model + teks murni teruji Node; gambar/unduh/salin di browser.
export const KARTU_W = 1200;
export const KARTU_H = 630;
export const GRADIEN_KATEGORI: [string, string] = ['#0891b2', '#7c3aed'];

export interface ModelKartu {
  judul: string;
  skor: string; // angka besar, mis. "87/101"
  subjudul: string; // mis. "tombol teruji · layout Full-size"
  baris: string[]; // maks. 4 baris ringkasan
  gradien: [string, string];
  tanggal: string; // teks tanggal tampil, mis. "13 Desember 2026"
  kepala?: string; // baris kepala; baku Kategori 16, game mengisi "Game Nusantara"
}

export function buatModelKartu(m: Partial<ModelKartu>): ModelKartu {
  return {
    judul: m.judul?.trim() || 'Tes Perangkat & Ketik',
    skor: m.skor?.trim() || '—',
    subjudul: m.subjudul?.trim() || '',
    baris: (m.baris ?? []).map((b) => b.trim()).filter(Boolean).slice(0, 4),
    gradien: m.gradien ?? GRADIEN_KATEGORI,
    kepala: m.kepala?.trim() || 'free-toolkits · Tes Perangkat & Ketik',
    tanggal: m.tanggal?.trim() || '',
  };
}

export function teksRingkasan(m: ModelKartu): string {
  const baris = [
    `${m.judul} — ${m.skor} ${m.subjudul}`.trim(),
    ...m.baris,
    m.tanggal ? `${m.tanggal} · arc.ai.id` : 'arc.ai.id',
  ];
  return baris.filter(Boolean).join('\n');
}

export function namaBerkasKartu(slug: string, tanggalIso: string): string {
  const s = slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const t = tanggalIso.replace(/[^0-9-]/g, '');
  return t ? `${s}-${t}.png` : `${s}.png`;
}

/**
 * Gambar model ke canvas 1200×630. `gambarAksen` menerima kotak
 * kanan (x,y,w,h) untuk visual khas tool; tanpa aksen, skor
 * bergeser ke tengah-kanan dan baris ringkasan melebar.
 */
export function gambarKartu(
  canvas: HTMLCanvasElement,
  m: ModelKartu,
  gambarAksen?: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void,
): void {
  canvas.width = KARTU_W;
  canvas.height = KARTU_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const [dari, ke] = m.gradien;
  const grad = ctx.createLinearGradient(0, 0, KARTU_W, KARTU_H);
  grad.addColorStop(0, dari);
  grad.addColorStop(1, ke);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, KARTU_W, KARTU_H);
  // Panel gelap tembus agar teks terbaca di atas gradien terang.
  ctx.fillStyle = 'rgba(8, 20, 36, 0.42)';
  ctx.fillRect(0, 0, KARTU_W, KARTU_H);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'alphabetic';

  ctx.font = '700 34px system-ui, sans-serif';
  ctx.globalAlpha = 0.92;
  ctx.fillText(m.kepala ?? 'free-toolkits · Tes Perangkat & Ketik', 64, 84);
  ctx.globalAlpha = 1;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText(m.judul, 64, 158, 700);

  ctx.font = '800 150px system-ui, sans-serif';
  ctx.fillText(m.skor, 60, 322, 680);
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.globalAlpha = 0.95;
  ctx.fillText(m.subjudul, 64, 382, 680);
  ctx.globalAlpha = 1;

  ctx.font = '600 31px system-ui, sans-serif';
  m.baris.forEach((b, i) => {
    ctx.globalAlpha = 0.92;
    ctx.fillText(b, 64, 442 + i * 40, gambarAksen ? 660 : 1060);
  });
  ctx.globalAlpha = 1;

  if (gambarAksen) gambarAksen(ctx, 756, 196, 380, 300);

  ctx.font = '700 30px system-ui, sans-serif';
  ctx.globalAlpha = 0.9;
  if (m.tanggal) ctx.fillText(m.tanggal, 64, 592);
  ctx.textAlign = 'right';
  ctx.fillText('arc.ai.id', KARTU_W - 64, 592);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

/** Unduh canvas sebagai PNG. Mengembalikan false bila blob gagal. */
export function unduhKartu(canvas: HTMLCanvasElement, namaBerkas: string): Promise<boolean> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = namaBerkas;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve(true);
    }, 'image/png');
  });
}

/** Salin teks: Clipboard API, fallback textarea. False bila gagal. */
export async function salinTeks(teks: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = teks;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
