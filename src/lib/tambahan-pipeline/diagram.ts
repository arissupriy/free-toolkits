// diagram-mermaid + graphviz (TAM-6, spec §5.3.3/§5.3.4):
// helper murni bersama — contoh, cap berlabel, sanitasi SVG
// hasil (tanpa script/foreignObject/handler/referensi
// eksternal dari input pengguna), baris error, dimensi SVG.
// Engine: mermaid 12.4.1 MIT (chunk lazy per jenis diagram,
// ELK dikecualikan di build — delta D-6) dan
// @hpcc-js/wasm-graphviz 1.32.1 (wrapper Apache-2.0,
// Graphviz 16.1.2 EPL-2.0) di Web Worker.
export const CAP_KODE_CHARS = 100_000;
export const WARN_KODE_CHARS = 20_000;
export const WARN_KODE_BARIS = 500;

export interface ContohDiagram { nama: string; kode: string }

export const CONTOH_MERMAID: ContohDiagram[] = [
  { nama: 'Flowchart', kode: `flowchart TD
  Mulai([Mulai]) --> Input[/Input data/]
  Input --> Valid{Valid?}
  Valid -- Ya --> Proses[Proses & simpan]
  Valid -- Tidak --> Input
  Proses --> Selesai([Selesai])` },
  { nama: 'Sequence', kode: `sequenceDiagram
  actor Pengguna
  participant Web
  participant API
  Pengguna->>Web: Klik Simpan
  Web->>API: POST /data
  API-->>Web: 201 Created
  Web-->>Pengguna: Tampilkan sukses` },
  { nama: 'Gantt', kode: `gantt
  title Rencana Rilis
  dateFormat YYYY-MM-DD
  section Pengembangan
  Fitur inti :a1, 2026-12-15, 10d
  Pengujian  :after a1, 5d
  section Rilis
  Deploy     :2027-01-05, 1d` },
  { nama: 'ER diagram', kode: `erDiagram
  PELANGGAN ||--o{ PESANAN : membuat
  PESANAN ||--|{ ITEM : berisi
  PRODUK ||--o{ ITEM : dipesan
  PELANGGAN {
    int id PK
    string nama
  }` },
  { nama: 'Class', kode: `classDiagram
  class Kendaraan {
    +String merek
    +jalan()
  }
  class Mobil {
    +int pintu
  }
  Kendaraan <|-- Mobil` },
  { nama: 'State', kode: `stateDiagram-v2
  [*] --> Draf
  Draf --> Ditinjau: kirim
  Ditinjau --> Draf: revisi
  Ditinjau --> Terbit: setujui
  Terbit --> [*]` },
];

export const CONTOH_GRAPHVIZ: ContohDiagram[] = [
  { nama: 'Dependensi', kode: `digraph dependensi {
  rankdir=LR;
  node [shape=box, style="rounded,filled", fillcolor="#ede9fe"];
  "web" -> "api";
  "api" -> "database";
  "api" -> "cache";
  "web" -> "cdn";
}` },
  { nama: 'Pohon organisasi', kode: `digraph organisasi {
  node [shape=box, style="rounded,filled", fillcolor="#ede9fe"];
  "Direktur" -> "Manajer Produk";
  "Direktur" -> "Manajer Teknik";
  "Manajer Teknik" -> "Tim Backend";
  "Manajer Teknik" -> "Tim Frontend";
}` },
  { nama: 'State machine', kode: `digraph status {
  rankdir=LR;
  node [shape=circle, style=filled, fillcolor="#ede9fe"];
  draf -> ditinjau [label="kirim"];
  ditinjau -> draf [label="revisi"];
  ditinjau -> terbit [label="setujui"];
}` },
  { nama: 'Graf tak berarah', kode: `graph pertemanan {
  node [shape=ellipse, style=filled, fillcolor="#ede9fe"];
  Ani -- Budi;
  Ani -- Citra;
  Budi -- Dodi;
  Citra -- Dodi;
}` },
];

export const ENGINE_GRAPHVIZ = ['dot', 'neato', 'fdp', 'circo', 'twopi'] as const;

/** Layout ELK tidak ditawarkan (delta D-6): deteksi permintaan eksplisit. */
export function memintaElk(kode: string): boolean {
  return /layout\s*:\s*['"]?elk/i.test(kode) || /%%\{\s*init[^}]*elk/i.test(kode);
}

export function periksaKode(kode: string): { error?: string; peringatan?: string } {
  if (!kode.trim()) return { error: 'Kode kosong — tulis diagram atau pilih contoh.' };
  if (kode.length > CAP_KODE_CHARS)
    return { error: `Kode ${kode.length.toLocaleString('id-ID')} karakter melebihi cap ${CAP_KODE_CHARS.toLocaleString('id-ID')} — pecah diagramnya agar tab tidak beku.` };
  const baris = kode.split('\n').length;
  if (kode.length > WARN_KODE_CHARS || baris > WARN_KODE_BARIS)
    return { peringatan: `Diagram besar (${baris} baris) — render bisa lambat di HP; pratinjau valid terakhir tetap ditampilkan bila gagal.` };
  return {};
}

/** Ambil nomor baris (1-based) dari pesan error engine bila ada. */
export function barisError(pesan: string): number | null {
  const m = pesan.match(/line\s+(\d+)/i) || pesan.match(/baris\s+(\d+)/i)
    || pesan.match(/:(\d+)(?::\d+)?\b/);
  return m ? Number(m[1]) : null;
}

/**
 * Sanitasi SVG hasil render sebelum ditampilkan/diekspor:
 * buang script/foreignObject/iframe/object/embed/image,
 * atribut on*, href non-fragment, url() eksternal, @import.
 * Label berbahaya dari input tidak boleh lolos sebagai HTML.
 */
export function sanitasiSvg(svg: string): string {
  let s = svg;
  // Label HTML Mermaid hidup di foreignObject: ubah jadi
  // <text> SVG polos (teks saja, ter-escape) agar label
  // tetap tampil tanpa passthrough HTML dari input.
  s = s.replace(/<foreignObject\b([^>]*)>([\s\S]*?)<\/foreignObject>/gi,
    (_m, attrs, isi) => {
      const ambil = (n: string) => Number(attrs.match(new RegExp(n + '="([\\d.]+)"'))?.[1] ?? 0);
      const teks = isi.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (!teks) return '';
      const x = ambil('x') + ambil('width') / 2;
      const y = ambil('y') + ambil('height') / 2;
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif" font-size="14">${teks}</text>`;
    });
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|image|a)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|image|link|meta|base)\b[^>]*\/?>/gi, '');
  s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/\s(?:xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi,
    (m, _q, dq, sq) => ((dq ?? sq ?? '').startsWith('#') ? m : ''));
  s = s.replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
  s = s.replace(/@import[^;]+;/gi, '');
  s = s.replace(/javascript\s*:/gi, '');
  return s;
}

export function dimensiSvg(svg: string): { lebar: number; tinggi: number } {
  const vb = svg.match(/viewBox\s*=\s*"([\d.\-\s]+)"/);
  if (vb) {
    const p = vb[1].trim().split(/\s+/).map(Number);
    if (p.length === 4 && p[2] > 0 && p[3] > 0)
      return { lebar: Math.round(p[2]), tinggi: Math.round(p[3]) };
  }
  const w = svg.match(/\bwidth\s*=\s*"([\d.]+)/);
  const h = svg.match(/\bheight\s*=\s*"([\d.]+)/);
  return { lebar: w ? Math.round(Number(w[1])) : 800, tinggi: h ? Math.round(Number(h[1])) : 600 };
}

export function formatUkuran(n: number): string {
  return n >= 1048576 ? `${(n / 1048576).toFixed(2).replace('.', ',')} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;
}
