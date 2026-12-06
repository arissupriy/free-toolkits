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

// renderMarkdown: parse + sanitize, siap untuk innerHTML preview.
export function renderMarkdown(md: string): string {
  return sanitizeHtml(parseMarkdown(md));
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
export function buildExportHtml(title: string, sanitizedBodyHtml: string): string {
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(title || 'Dokumen')}</title><style>${EXPORT_CSS}</style></head><body>${sanitizedBodyHtml}</body></html>`;
}
