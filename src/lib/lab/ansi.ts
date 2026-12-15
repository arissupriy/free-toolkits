// LAB G1: renderer ANSI SGR -> HTML aman (home-built, CSP-safe).
// Terminal virtual memancarkan kode warna ANSI sungguhan; UI mengubahnya
// jadi span berkelas. Teks selalu di-escape dulu — payload tidak bisa
// menyuntikkan markup lewat keluaran terminal.

export const ANSI = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
  blue: '\x1b[34m', magenta: '\x1b[35m', cyan: '\x1b[36m',
  brightRed: '\x1b[91m', brightGreen: '\x1b[92m', brightYellow: '\x1b[93m',
  brightCyan: '\x1b[96m',
} as const;

const KELAS: Record<string, string> = {
  '1': 'ansi-bold', '2': 'ansi-dim',
  '31': 'ansi-red', '32': 'ansi-green', '33': 'ansi-yellow',
  '34': 'ansi-blue', '35': 'ansi-magenta', '36': 'ansi-cyan',
  '91': 'ansi-bright-red', '92': 'ansi-bright-green',
  '93': 'ansi-bright-yellow', '96': 'ansi-bright-cyan',
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Ubah teks ber-ANSI jadi HTML span; kode tak dikenal dibuang. */
export function ansiToHtml(text: string): string {
  let html = '';
  let open = 0;
  const parts = text.split(/(\x1b\[[0-9;]*m)/g);
  for (const part of parts) {
    const m = part.match(/^\x1b\[([0-9;]*)m$/);
    if (!m) { html += esc(part); continue; }
    const codes = (m[1] || '0').split(';');
    for (const code of codes) {
      if (code === '0' || code === '') {
        html += '</span>'.repeat(open); open = 0;
      } else if (KELAS[code]) {
        html += `<span class="${KELAS[code]}">`; open += 1;
      }
    }
  }
  html += '</span>'.repeat(open);
  return html;
}

/** Warna status HTTP: 2xx hijau, 3xx cyan, 4xx kuning, 5xx merah. */
export function warnaStatus(status: number): string {
  if (status >= 500) return ANSI.brightRed;
  if (status >= 400) return ANSI.brightYellow;
  if (status >= 300) return ANSI.brightCyan;
  return ANSI.brightGreen;
}
