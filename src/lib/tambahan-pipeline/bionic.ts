// bionic-reading (TAM-1, spec §5.5.1): fiksasi bionic — awal
// tiap kata ditebalkan sebagai jangkar mata. Bukti manfaatnya
// campuran (sebagian orang merasa terbantu); ini bukan alat
// terapi disleksia dan tidak mengklaim kecepatan naik.

export interface KataFiksasi {
  /** Bagian awal yang ditebalkan (termasuk tanda baca pembuka). */
  tebal: string;
  /** Sisa kata. */
  sisa: string;
}

/** Jumlah huruf ditebalkan untuk kata sepanjang n pada kekuatan 0..1. */
export function panjangFiksasi(n: number, kekuatan: number): number {
  if (n <= 0) return 0;
  const k = Math.min(0.85, Math.max(0.15, kekuatan));
  if (n === 1) return 1;
  return Math.min(n - 1, Math.max(1, Math.round(n * k)));
}

/** Pecah satu token (kata + tanda baca) jadi tebal/sisa. */
export function fiksasiKata(token: string, kekuatan: number): KataFiksasi {
  const m = token.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}][\p{L}\p{N}'’-]*)([\s\S]*)$/u);
  if (!m) return { tebal: '', sisa: token };
  const [, awalan, inti, akhiran] = m;
  const huruf = [...inti];
  const ambil = panjangFiksasi(huruf.length, kekuatan);
  return {
    tebal: awalan + huruf.slice(0, ambil).join(''),
    sisa: huruf.slice(ambil).join('') + akhiran,
  };
}

/** Paragraf -> daftar token terfiksasi (spasi dipertahankan). */
export function fiksasiParagraf(paragraf: string, kekuatan: number): KataFiksasi[] {
  return paragraf.split(/(\s+)/).filter((t) => t.length > 0).map((t) =>
    /^\s+$/.test(t) ? { tebal: '', sisa: t } : fiksasiKata(t, kekuatan));
}

/** Teks -> paragraf (baris kosong = paragraf baru). */
export function pisahParagraf(teks: string): string[] {
  return teks.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter((p) => p.length > 0);
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** HTML mandiri hasil fiksasi untuk disalin/diunduh. */
export function htmlBionic(teks: string, kekuatan: number,
  ukuranPx: number, jarakBaris: number, gelap: boolean): string {
  const isi = pisahParagraf(teks).map((p) => {
    const kata = fiksasiParagraf(p, kekuatan).map((k) =>
      k.tebal ? `<strong>${escapeHtml(k.tebal)}</strong>${escapeHtml(k.sisa)}`
        : escapeHtml(k.sisa)).join('');
    return `<p>${kata}</p>`;
  }).join('\n');
  const latar = gelap ? '#12141a' : '#ffffff';
  const tinta = gelap ? '#e8eaf0' : '#1a1d24';
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<title>Bacaan Bionic — free-toolkits</title>
<style>body{margin:0;background:${latar};color:${tinta};
font-family:Georgia,'Times New Roman',serif;font-size:${ukuranPx}px;
line-height:${jarakBaris};}main{max-width:42rem;margin:0 auto;padding:2rem 1.25rem;}
strong{font-weight:800;}</style></head>
<body><main>
${isi}
</main></body></html>
`;
}

export const CONTOH_BIONIC = `Membaca artikel panjang di layar sering terasa melelahkan, apalagi bila teksnya rapat dan tidak ada penanda visual yang memandu mata dari satu kata ke kata berikutnya. Teknik bionic reading menebalkan awal setiap kata sehingga mata punya jangkar yang jelas, lalu otak melengkapi sisa kata dari konteks kalimatnya.

Sebagian pembaca merasa terbantu dan lebih fokus, sebagian lain merasa tidak ada bedanya. Bukti penelitiannya pun campuran, jadi anggap ini alat bantu kenyamanan membaca, bukan jaminan membaca lebih cepat.

Tempel artikel, catatan kuliah, atau naskahmu sendiri di kotak sebelah, lalu geser kekuatan fiksasi sampai terasa pas. Ketuk paragraf mana pun untuk masuk mode fokus: paragraf aktif terang, sisanya redup, sehingga perhatianmu terkunci pada satu gagasan dalam satu waktu.`;
