// markdown-suite (Wave E): TOC, tautan, formatter, diff, HTML->MD murni.

export interface Heading { level: number; teks: string; slug: string; baris: number }
export function slugHeading(teks: string): string {
  return teks.toLowerCase().trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'bagian';
}
export function daftarHeading(md: string): Heading[] {
  const hasil: Heading[] = [];
  const hitung = new Map<string, number>();
  let diKode = false;
  md.split('\n').forEach((baris, i) => {
    if (/^\s*```/.test(baris)) { diKode = !diKode; return; }
    if (diKode) return;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(baris);
    if (!m) return;
    const teks = m[2].replace(/[*_`~]/g, '').trim();
    let slug = slugHeading(teks);
    const n = hitung.get(slug) ?? 0;
    hitung.set(slug, n + 1);
    if (n > 0) slug = `${slug}-${n}`;
    hasil.push({ level: m[1].length, teks, slug, baris: i + 1 });
  });
  return hasil;
}
export function buatToc(md: string, maksLevel = 3): string {
  const headings = daftarHeading(md).filter((h) => h.level <= maksLevel);
  if (!headings.length) return '<!-- tidak ada heading -->';
  const min = Math.min(...headings.map((h) => h.level));
  return headings.map((h) => `${'  '.repeat(h.level - min)}- [${h.teks}](#${h.slug})`).join('\n');
}
export function sisipkanToc(md: string, maksLevel = 3): string {
  const toc = buatToc(md, maksLevel);
  const blok = `## Daftar Isi\n\n${toc}\n`;
  const baris = md.split('\n');
  const idxH1 = baris.findIndex((b) => /^#\s+/.test(b));
  if (idxH1 >= 0) {
    baris.splice(idxH1 + 1, 0, '', blok);
    return baris.join('\n');
  }
  return `${blok}\n${md}`;
}

export interface TautanMd { teks: string; url: string; gambar: boolean; baris: number }
export function ekstrakTautan(md: string): TautanMd[] {
  const hasil: TautanMd[] = [];
  md.split('\n').forEach((baris, i) => {
    for (const m of baris.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      hasil.push({ teks: m[2], url: m[3], gambar: m[1] === '!', baris: i + 1 });
    }
    for (const m of baris.matchAll(/<(https?:\/\/[^>\s]+)>/g)) {
      hasil.push({ teks: m[1], url: m[1], gambar: false, baris: i + 1 });
    }
  });
  return hasil;
}

/** Formatter konservatif: spasi heading, baris kosong sekitar blok,
 *  marker daftar seragam '-', trailing whitespace dibuang,
 *  maks 1 baris kosong beruntun di luar blok kode. */
export function formatMarkdown(md: string): string {
  const keluar: string[] = [];
  let diKode = false;
  const baris = md.replaceAll('\r\n', '\n').split('\n');
  for (let i = 0; i < baris.length; i++) {
    let b = baris[i].replace(/[ \t]+$/, '');
    if (/^\s*```/.test(b)) diKode = !diKode;
    if (!diKode) {
      b = b.replace(/^(#{1,6})([^#\s])/, '$1 $2');
      b = b.replace(/^(\s*)[*+]\s+/, '$1- ');
      b = b.replace(/^(\s*)(\d+)[.)]\s+/, '$1$2. ');
    }
    const kosong = b.trim() === '';
    if (kosong && (keluar.length === 0 || keluar[keluar.length - 1] === '')) continue;
    const perluJedaSebelum = !diKode && !kosong && keluar.length > 0
      && keluar[keluar.length - 1] !== ''
      && (/^#{1,6}\s/.test(b) || /^\s*```/.test(b) || /^#{1,6}\s/.test(keluar[keluar.length - 1]));
    if (perluJedaSebelum) keluar.push('');
    keluar.push(b);
  }
  while (keluar.length && keluar[keluar.length - 1] === '') keluar.pop();
  return keluar.join('\n') + '\n';
}

export interface BarisDiff { jenis: 'sama' | 'tambah' | 'hapus'; teks: string }
export function diffBaris(a: string, b: string): BarisDiff[] {
  const A = a.split('\n'), B = b.split('\n');
  // LCS klasik; cap agar dokumen raksasa tidak meledak.
  if (A.length * B.length > 2_000_000) {
    return [
      ...A.map((teks) => ({ jenis: 'hapus' as const, teks })),
      ...B.map((teks) => ({ jenis: 'tambah' as const, teks })),
    ];
  }
  const dp: number[][] = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) {
    for (let j = B.length - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const hasil: BarisDiff[] = [];
  let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { hasil.push({ jenis: 'sama', teks: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { hasil.push({ jenis: 'hapus', teks: A[i] }); i++; }
    else { hasil.push({ jenis: 'tambah', teks: B[j] }); j++; }
  }
  while (i < A.length) hasil.push({ jenis: 'hapus', teks: A[i++] });
  while (j < B.length) hasil.push({ jenis: 'tambah', teks: B[j++] });
  return hasil;
}

/** HTML -> Markdown dasar (heading, paragraf, daftar, tautan,
 *  gambar, tebal/miring/kode, kutip, tabel sederhana, pre). */
export function htmlKeMarkdown(html: string): string {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '');
  const decode = (t: string) => t
    .replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"').replaceAll('&#39;', "'");
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, isi) =>
    `\n\n\`\`\`\n${decode(isi.replace(/<[^>]+>/g, '')).trim()}\n\`\`\`\n\n`);
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, isi) =>
    `\n\n${'#'.repeat(Number(n))} ${isi.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*>/gi, '![$2]($1)');
  s = s.replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*>/gi, '![$1]($2)');
  s = s.replace(/<img[^>]*src="([^"]*)"[^>]*>/gi, '![]($1)');
  s = s.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, url, isi) =>
    `[${isi.replace(/<[^>]+>/g, '').trim()}](${url})`);
  s = s.replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, '*$2*');
  s = s.replace(/<code>([\s\S]*?)<\/code>/gi, '`$1`');
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, isi) =>
    `\n- ${isi.replace(/<[^>]+>/g, '').trim()}`);
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, isi) =>
    `\n\n${isi.replace(/<[^>]+>/g, '').trim().split('\n').map((b: string) => `> ${b}`).join('\n')}\n\n`);
  s = s.replace(/<hr[^>]*>/gi, '\n\n---\n\n');
  s = s.replace(/<br[^>]*>/gi, '\n');
  s = s.replace(/<\/(p|div|section|article|ul|ol|table|tr)>/gi, '\n\n');
  s = s.replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, (_, isi) => `| ${isi.replace(/<[^>]+>/g, '').trim()} `);
  s = decode(s.replace(/<[^>]+>/g, ''));
  return s.split('\n').map((b) => b.replace(/[ \t]+$/, ''))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
