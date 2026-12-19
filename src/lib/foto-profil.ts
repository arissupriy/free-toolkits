// foto-profil-frame-caption (Wave F flagship): geometri studio foto profil.
// Semua murni agar teruji: preset ukuran platform (panduan, bisa berubah),
// cover-fit + clamp geser, ukuran ekspor per bingkai, bungkus teks caption.

export interface PresetProfil { id: string; label: string; ukuran: number; catatan: string }
// Ukuran tampil/unggah umum per Desember 2026 — panduan, bukan jaminan;
// platform dapat mengubah kompresi dan ukuran tampil kapan saja.
export const PRESET_PROFIL: PresetProfil[] = [
  { id: 'wa', label: 'WhatsApp', ukuran: 640, catatan: 'Foto profil tampil lingkaran' },
  { id: 'ig', label: 'Instagram', ukuran: 1080, catatan: 'Tampil lingkaran, unggah besar agar tajam' },
  { id: 'tiktok', label: 'TikTok', ukuran: 720, catatan: 'Tampil lingkaran' },
  { id: 'x', label: 'X (Twitter)', ukuran: 400, catatan: 'Tampil lingkaran' },
  { id: 'linkedin', label: 'LinkedIn', ukuran: 800, catatan: 'Tampil lingkaran' },
  { id: 'youtube', label: 'YouTube', ukuran: 800, catatan: 'Tampil lingkaran' },
  { id: 'facebook', label: 'Facebook', ukuran: 720, catatan: 'Tampil lingkaran' },
  { id: 'umum-512', label: 'Umum 512', ukuran: 512, catatan: 'Avatar forum/aplikasi' },
  { id: 'umum-1024', label: 'Umum 1024', ukuran: 1024, catatan: 'Cadangan resolusi besar' },
];

export type BentukProfil = 'lingkaran' | 'membulat' | 'kotak';
export type BingkaiProfil = 'tanpa' | 'cincin' | 'ganda' | 'gradien' | 'putus' | 'polaroid';

/** Radius sudut bentuk pada kanvas persegi sisi S. */
export function radiusBentuk(bentuk: BentukProfil, S: number): number {
  if (bentuk === 'lingkaran') return S / 2;
  if (bentuk === 'membulat') return S * 0.18;
  return 0;
}

export interface GambarCover { w: number; h: number; x: number; y: number }
/**
 * Cover-fit foto ke kotak persegi sisi S dengan zoom (>=1) dan geser fraksi
 * -0.5..0.5 dari kelebihan gambar. Hasil selalu menutup kotak penuh
 * (x<=0, y<=0, x+w>=S, y+h>=S) sehingga tidak ada celah latar.
 */
export function gambarCover(S: number, iw: number, ih: number, zoom: number, geserX: number, geserY: number): GambarCover {
  const z = Math.max(1, zoom);
  const skala = Math.max(S / iw, S / ih) * z;
  const w = iw * skala, h = ih * skala;
  const lebihX = w - S, lebihY = h - S;
  const gx = Math.min(0.5, Math.max(-0.5, geserX));
  const gy = Math.min(0.5, Math.max(-0.5, geserY));
  return { w, h, x: -lebihX / 2 + gx * lebihX, y: -lebihY / 2 + gy * lebihY };
}

/** Ukuran kanvas ekspor: polaroid menambah strip caption di bawah foto. */
export function ukuranEkspor(S: number, bingkai: BingkaiProfil): { w: number; h: number; stripCaption: number; padding: number } {
  if (bingkai === 'polaroid') {
    const padding = Math.round(S * 0.045);
    const stripCaption = Math.round(S * 0.2);
    return { w: S + padding * 2, h: S + padding + stripCaption, stripCaption, padding };
  }
  return { w: S, h: S, stripCaption: 0, padding: 0 };
}

/** Lebar cincin bingkai dalam px pada sisi S (0 = tanpa cincin). */
export function lebarBingkai(bingkai: BingkaiProfil, persen: number, S: number): number {
  if (bingkai === 'tanpa' || bingkai === 'polaroid') return 0;
  return Math.max(2, (Math.min(12, Math.max(0.5, persen)) / 100) * S);
}

/** Bungkus teks caption per kata memakai pengukur lebar (canvas measureText). */
export function bungkusCaption(teks: string, lebarMaks: number, ukur: (s: string) => number, maksBaris = 2): string[] {
  const kata = teks.trim().split(/\s+/).filter(Boolean);
  if (!kata.length) return [];
  const baris: string[] = [];
  let kini = '';
  for (const k of kata) {
    const calon = kini ? `${kini} ${k}` : k;
    if (ukur(calon) <= lebarMaks || !kini) kini = calon;
    else { baris.push(kini); kini = k; if (baris.length === maksBaris) break; }
  }
  if (baris.length < maksBaris && kini) baris.push(kini);
  if (baris.length === maksBaris) {
    // Tandai terpotong bila masih ada kata tersisa
    const terpakai = baris.join(' ').split(/\s+/).length;
    if (terpakai < kata.length) baris[maksBaris - 1] += '…';
  }
  return baris.slice(0, maksBaris);
}
