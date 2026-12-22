// Markdown client (#53) — jalur bersama dengan #35 (marked 18 +
// DOMPurify 3.5): marked.parse -> DOMPurify.sanitize -> innerHTML.
// TIDAK PERNAH merender raw HTML tanpa sanitasi. Tautan di preview
// selalu target=_blank + rel="noopener noreferrer" (hook DOMPurify).
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: false });

// parseMarkdown mengubah Markdown GFM menjadi HTML mentah (BELUM
// aman untuk innerHTML — selalu lewat sanitizeHtml dulu). Murni,
// bisa diuji di Node.
export function parseMarkdown(md: string): string {
  if (!md.trim()) return '';
  return marked.parse(md) as string;
}

let relHookInstalled = false;

// sanitizeHtml membersihkan HTML hasil marked: semua <script>,
// event handler (onerror dsb.), dan javascript: URL dibuang.
// Hook menambahkan target/rel aman pada setiap tautan.
export function sanitizeHtml(html: string): string {
  if (!relHookInstalled) {
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName === 'A') {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    });
    relHookInstalled = true;
  }
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}

// Gambar remote (http/https/protocol-relative) diblokir secara
// bawaan demi privasi: memuatnya akan memberi tahu server gambar
// alamat IP + waktu buka (pola tracking pixel). CSP situs juga
// sudah melarang img-src remote; blokir eksplisit ini memberi
// placeholder + pemberitahuan, bukan gambar rusak diam-diam.
// Opt-in pengguna hanya berlaku untuk HTML ekspor/salin —
// pratinjau di situs ini tetap tidak memuat remote (CSP tidak
// dilonggarkan).
function placeholderGambar(locale: 'id' | 'en'): string {
  const teks = locale === 'en' ? 'Remote image blocked for privacy' : 'Gambar remote diblokir demi privasi';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="120">'
    + '<rect width="480" height="120" fill="#e5e7eb"/>'
    + '<text x="240" y="64" text-anchor="middle" font-family="sans-serif" '
    + `font-size="15" fill="#374151">${teks}</text></svg>`);
}

export function blokirGambarRemote(html: string, locale: 'id' | 'en' = 'id'): { html: string; diblokir: number } {
  let diblokir = 0;
  const hasil = html.replace(
    /<img\b[^>]*\bsrc\s*=\s*("([^"]*)"|'([^']*)')[^>]*>/gi,
    (tag, _q, dq, sq) => {
      const src = (dq ?? sq ?? '').trim();
      if (!/^(https?:)?\/\//i.test(src)) return tag;
      diblokir++;
      const alt = /\balt\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? '';
      const label = locale === 'en' ? 'remote image blocked for privacy' : 'gambar remote diblokir demi privasi';
      return `<img src="${placeholderGambar(locale)}" alt="${alt ? `${alt} — ` : ''}${label}" data-remote-diblokir="1">`;
    },
  );
  return { html: hasil, diblokir };
}

export interface HasilRenderMarkdown {
  html: string;
  gambarDiblokir: number;
}

export function renderMarkdownInfo(
  md: string, opsi: { izinkanRemote?: boolean; locale?: 'id' | 'en' } = {},
): HasilRenderMarkdown {
  const bersih = sanitizeHtml(parseMarkdown(md));
  if (opsi.izinkanRemote) return { html: bersih, gambarDiblokir: 0 };
  const { html, diblokir } = blokirGambarRemote(bersih, opsi.locale ?? 'id');
  return { html, gambarDiblokir: diblokir };
}

// renderMarkdown: parse + sanitize + blokir gambar remote,
// siap untuk innerHTML preview.
export function renderMarkdown(md: string): string {
  return renderMarkdownInfo(md).html;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const EXPORT_CSS = [
  'body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.6;max-width:760px;margin:2rem auto;padding:0 1rem;color:#1d1d1f}',
  'pre{background:#f5f5f7;padding:1rem;border-radius:8px;overflow:auto}',
  'code{font-family:ui-monospace,Menlo,Consolas,monospace}',
  'table{border-collapse:collapse}td,th{border:1px solid #d2d2d7;padding:.4rem .8rem}',
  'a{color:#0066cc}',
].join('\n');

// buildExportHtml membungkus HTML yang SUDAH disanitasi ke dokumen
// .html mandiri untuk diunduh. Judul di-escape.
export function buildExportHtml(title: string, sanitizedBodyHtml: string, locale: 'id' | 'en' = 'id'): string {
  return `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"><title>${escapeHtml(title || (locale === 'en' ? 'Document' : 'Dokumen'))}</title><style>${EXPORT_CSS}</style></head><body>${sanitizedBodyHtml}</body></html>`;
}
