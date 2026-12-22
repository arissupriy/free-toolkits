// dokumen-pdf (Wave E): teks/PPTX -> blok semantik, blok -> HTML.
// Kesetiaan jujur: PPTX diambil teks per slide (judul + butir),
// TANPA posisi/animasi/grafik; XLSX tabel nilai tersimpan.
import type { Blok } from './tambahan-pipeline/office.ts';
import { decodeEntitas } from './tambahan-pipeline/office.ts';

export function teksKeBlok(teks: string): Blok[] {
  const blok: Blok[] = [];
  for (const paragraf of teks.replaceAll('\r\n', '\n').split(/\n\s*\n/)) {
    const bersih = paragraf.trim();
    if (!bersih) continue;
    const baris = bersih.split('\n').map((b) => b.trim()).filter(Boolean);
    const heading = /^(#{1,3})\s+(.+)$/.exec(baris[0]);
    if (heading && baris.length === 1) {
      blok.push({ jenis: 'judul', level: heading[1].length, runs: [{ teks: heading[2] }] });
    } else if (baris.every((b) => /^[-*•]\s+/.test(b))) {
      blok.push({
        jenis: 'daftar', terurut: false,
        items: baris.map((b) => ({ runs: [{ teks: b.replace(/^[-*•]\s+/, '') }], level: 0 })),
      });
    } else if (baris.every((b) => /^\d+[.)]\s+/.test(b))) {
      blok.push({
        jenis: 'daftar', terurut: true,
        items: baris.map((b) => ({ runs: [{ teks: b.replace(/^\d+[.)]\s+/, '') }], level: 0 })),
      });
    } else {
      blok.push({ jenis: 'paragraf', runs: [{ teks: baris.join(' ') }] });
    }
  }
  return blok;
}

/** Teks per slide dari XML slide PPTX (a:t), paragraf a:p = butir. */
export function teksSlidePptx(xml: string): string[] {
  const paragraf: string[] = [];
  for (const p of xml.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
    const teks = [...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
      .map((m) => decodeEntitas(m[1])).join('').trim();
    if (teks) paragraf.push(teks);
  }
  return paragraf;
}
export function slideKeBlok(slides: string[][]): Blok[] {
  const blok: Blok[] = [];
  slides.forEach((paragraf, i) => {
    blok.push({ jenis: 'judul', level: 2, runs: [{ teks: paragraf[0] ?? `Slide ${i + 1}` }] });
    const sisa = paragraf.slice(1);
    if (sisa.length) {
      blok.push({
        jenis: 'daftar', terurut: false,
        items: sisa.map((t) => ({ runs: [{ teks: t }], level: 0 })),
      });
    }
  });
  return blok;
}

const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function runsHtml(runs: { teks: string; bold?: boolean; italic?: boolean }[]): string {
  return runs.map((r) => {
    let t = esc(r.teks);
    if (r.bold) t = `<strong>${t}</strong>`;
    if (r.italic) t = `<em>${t}</em>`;
    return t;
  }).join('');
}
export function blokKeHtml(blok: Blok[], judul: string, locale: 'id' | 'en' = 'id'): string {
  const isi = blok.map((b) => {
    switch (b.jenis) {
      case 'judul': return `<h${Math.min(6, b.level + 1)}>${runsHtml(b.runs)}</h${Math.min(6, b.level + 1)}>`;
      case 'paragraf': return `<p>${runsHtml(b.runs)}</p>`;
      case 'kutipan': return `<blockquote>${runsHtml(b.runs)}</blockquote>`;
      case 'daftar': {
        const tag = b.terurut ? 'ol' : 'ul';
        return `<${tag}>${b.items.map((i) => `<li>${runsHtml(i.runs)}</li>`).join('')}</${tag}>`;
      }
      case 'tabel': return `<table>${b.baris.map((baris, ri) =>
        `<tr>${baris.map((sel) => `<${ri === 0 && b.header ? 'th' : 'td'}>${runsHtml(sel)}</${ri === 0 && b.header ? 'th' : 'td'}>`).join('')}</tr>`).join('')}</table>`;
      case 'gambar': return b.dataUri ? `<img src="${b.dataUri}" alt="${esc(b.alt)}">` : '';
      case 'garis': return '<hr>';
    }
  }).join('\n');
  return `<!doctype html>\n<html lang="${locale}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(judul)}</title>\n<style>body{font-family:system-ui,sans-serif;line-height:1.65;max-width:760px;margin:2rem auto;padding:0 1rem;color:#1d1d1f}table{border-collapse:collapse}td,th{border:1px solid #d2d2d7;padding:.4rem .7rem}img{max-width:100%}</style>\n</head>\n<body>\n<h1>${esc(judul)}</h1>\n${isi}\n</body>\n</html>`;
}
