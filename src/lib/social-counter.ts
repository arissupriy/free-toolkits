// social-counter (Wave E): hitung karakter sadar platform.

export interface Platform { id: string; nama: string; batas: number; catatan: string; berbobot?: boolean }
export const PLATFORM: Platform[] = [
  { id: 'x', nama: 'X (Twitter)', batas: 280, catatan: 'URL dihitung 23, emoji lebar 2', berbobot: true },
  { id: 'ig-caption', nama: 'Instagram caption', batas: 2200, catatan: '30 hashtag maks' },
  { id: 'ig-bio', nama: 'Instagram bio', batas: 150, catatan: '' },
  { id: 'linkedin', nama: 'LinkedIn post', batas: 3000, catatan: '±210 karakter sebelum “lihat selengkapnya”' },
  { id: 'tiktok', nama: 'TikTok caption', batas: 2200, catatan: 'batas umum; sebagian akun 4000' },
  { id: 'yt-judul', nama: 'YouTube judul', batas: 100, catatan: '±50 tampil utuh di hasil cari' },
  { id: 'yt-deskripsi', nama: 'YouTube deskripsi', batas: 5000, catatan: '' },
  { id: 'seo-judul', nama: 'SEO title', batas: 60, catatan: 'perkiraan piksel Google, bukan aturan keras' },
  { id: 'seo-meta', nama: 'Meta description', batas: 160, catatan: 'perkiraan tampil di hasil cari' },
  { id: 'sms', nama: 'SMS 1 segmen', batas: 160, catatan: 'GSM-7; Unicode 70/segmen' },
  { id: 'wa-status', nama: 'WhatsApp status teks', batas: 700, catatan: '' },
  { id: 'threads', nama: 'Threads post', batas: 500, catatan: '' },
];

export function hitungGrafem(teks: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('id', { granularity: 'grapheme' });
    return [...seg.segment(teks)].length;
  }
  return [...teks].length;
}
/** Bobot gaya X: URL=23, karakter lebar (CJK/emoji)=2, lain=1. */
export function bobotX(teks: string): number {
  const urlRegex = /https?:\/\/[^\s]+/g;
  let total = 0, terakhir = 0;
  const hitungSegmen = (s: string) => {
    for (const ch of s) {
      const cp = ch.codePointAt(0) ?? 0;
      const lebar = cp >= 0x1100 && (
        cp <= 0x11ff || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3)
        || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe6f)
        || (cp >= 0xff00 && cp <= 0xff60) || cp >= 0x1f300);
      total += lebar ? 2 : 1;
    }
  };
  for (const m of teks.matchAll(urlRegex)) {
    hitungSegmen(teks.slice(terakhir, m.index));
    total += 23;
    terakhir = (m.index ?? 0) + m[0].length;
  }
  hitungSegmen(teks.slice(terakhir));
  return total;
}
export interface StatusPlatform extends Platform {
  terpakai: number; sisa: number; persen: number; status: 'aman' | 'mepet' | 'lewat';
}
export function statusSemua(teks: string): StatusPlatform[] {
  const grafem = hitungGrafem(teks);
  const bobot = bobotX(teks);
  return PLATFORM.map((p) => {
    const terpakai = p.berbobot ? bobot : grafem;
    const persen = p.batas ? (terpakai / p.batas) * 100 : 0;
    return {
      ...p, terpakai, sisa: p.batas - terpakai, persen,
      status: terpakai > p.batas ? 'lewat' : persen >= 90 ? 'mepet' : 'aman',
    };
  });
}
const GSM7 = new Set([...'@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà']);
export function segmenSms(teks: string): { segmen: number; unicode: boolean; perSegmen: number } {
  const unicode = [...teks].some((c) => !GSM7.has(c));
  const panjang = hitungGrafem(teks);
  const perSegmen = unicode ? (panjang <= 70 ? 70 : 67) : (panjang <= 160 ? 160 : 153);
  return { segmen: panjang === 0 ? 0 : Math.ceil(panjang / perSegmen), unicode, perSegmen };
}
export function statistikSosial(teks: string): { grafem: number; kata: number; hashtag: number; mention: number; baris: number; emoji: number } {
  return {
    grafem: hitungGrafem(teks),
    kata: teks.match(/\S+/g)?.length ?? 0,
    hashtag: teks.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0,
    mention: teks.match(/@[\p{L}\p{N}_.]+/gu)?.length ?? 0,
    baris: teks === '' ? 0 : teks.split('\n').length,
    emoji: teks.match(/\p{Extended_Pictographic}/gu)?.length ?? 0,
  };
}
