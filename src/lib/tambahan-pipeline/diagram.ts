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

export interface ContohDiagram { nama: string; kode: string; namaEn: string; kodeEn: string }

export const CONTOH_MERMAID: ContohDiagram[] = [
  { nama: 'Flowchart', kode: `flowchart TD
  Mulai([Mulai]) --> Input[/Input data/]
  Input --> Valid{Valid?}
  Valid -- Ya --> Proses[Proses & simpan]
  Valid -- Tidak --> Input
  Proses --> Selesai([Selesai])`, namaEn: 'Flowchart', kodeEn: `flowchart TD
  Start([Start]) --> Input[/Input data/]
  Input --> Valid{Valid?}
  Valid -- Yes --> Process[Process & save]
  Valid -- No --> Input
  Process --> Done([Done])` },
  { nama: 'Sequence', kode: `sequenceDiagram
  actor Pengguna
  participant Web
  participant API
  Pengguna->>Web: Klik Simpan
  Web->>API: POST /data
  API-->>Web: 201 Created
  Web-->>Pengguna: Tampilkan sukses`, namaEn: 'Sequence', kodeEn: `sequenceDiagram
  actor User
  participant Web
  participant API
  User->>Web: Click Save
  Web->>API: POST /data
  API-->>Web: 201 Created
  Web-->>User: Show success` },
  { nama: 'Gantt', kode: `gantt
  title Rencana Rilis
  dateFormat YYYY-MM-DD
  section Pengembangan
  Fitur inti :a1, 2026-12-15, 10d
  Pengujian  :after a1, 5d
  section Rilis
  Deploy     :2027-01-05, 1d`, namaEn: 'Gantt', kodeEn: `gantt
  title Release Plan
  dateFormat YYYY-MM-DD
  section Development
  Core features :a1, 2026-12-15, 10d
  Testing       :after a1, 5d
  section Release
  Deploy        :2027-01-05, 1d` },
  { nama: 'ER diagram', kode: `erDiagram
  PELANGGAN ||--o{ PESANAN : membuat
  PESANAN ||--|{ ITEM : berisi
  PRODUK ||--o{ ITEM : dipesan
  PELANGGAN {
    int id PK
    string nama
  }`, namaEn: 'ER diagram', kodeEn: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ITEM : contains
  PRODUCT ||--o{ ITEM : ordered_in
  CUSTOMER {
    int id PK
    string name
  }` },
  { nama: 'Class', kode: `classDiagram
  class Kendaraan {
    +String merek
    +jalan()
  }
  class Mobil {
    +int pintu
  }
  Kendaraan <|-- Mobil`, namaEn: 'Class', kodeEn: `classDiagram
  class Vehicle {
    +String brand
    +drive()
  }
  class Car {
    +int doors
  }
  Vehicle <|-- Car` },
  { nama: 'State', kode: `stateDiagram-v2
  [*] --> Draf
  Draf --> Ditinjau: kirim
  Ditinjau --> Draf: revisi
  Ditinjau --> Terbit: setujui
  Terbit --> [*]`, namaEn: 'State', kodeEn: `stateDiagram-v2
  [*] --> Draft
  Draft --> InReview: submit
  InReview --> Draft: revise
  InReview --> Published: approve
  Published --> [*]` },
];

export const CONTOH_GRAPHVIZ: ContohDiagram[] = [
  { nama: 'Dependensi', kode: `digraph dependensi {
  rankdir=LR;
  node [shape=box, style="rounded,filled", fillcolor="#ede9fe"];
  "web" -> "api";
  "api" -> "database";
  "api" -> "cache";
  "web" -> "cdn";
}`, namaEn: 'Dependencies', kodeEn: `digraph dependencies {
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
}`, namaEn: 'Org chart', kodeEn: `digraph org {
  node [shape=box, style="rounded,filled", fillcolor="#ede9fe"];
  "Director" -> "Product Manager";
  "Director" -> "Engineering Manager";
  "Engineering Manager" -> "Backend Team";
  "Engineering Manager" -> "Frontend Team";
}` },
  { nama: 'State machine', kode: `digraph status {
  rankdir=LR;
  node [shape=circle, style=filled, fillcolor="#ede9fe"];
  draf -> ditinjau [label="kirim"];
  ditinjau -> draf [label="revisi"];
  ditinjau -> terbit [label="setujui"];
}`, namaEn: 'State machine', kodeEn: `digraph status {
  rankdir=LR;
  node [shape=circle, style=filled, fillcolor="#ede9fe"];
  draft -> in_review [label="submit"];
  in_review -> draft [label="revise"];
  in_review -> published [label="approve"];
}` },
  { nama: 'Graf tak berarah', kode: `graph pertemanan {
  node [shape=ellipse, style=filled, fillcolor="#ede9fe"];
  Ani -- Budi;
  Ani -- Citra;
  Budi -- Dodi;
  Citra -- Dodi;
}`, namaEn: 'Undirected graph', kodeEn: `graph friends {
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

export function periksaKode(kode: string, locale: 'id' | 'en' = 'id'): { error?: string; peringatan?: string } {
  const en = locale === 'en';
  if (!kode.trim()) return { error: en ? 'Empty code — write a diagram or pick a sample.' : 'Kode kosong — tulis diagram atau pilih contoh.' };
  if (kode.length > CAP_KODE_CHARS)
    return { error: en
      ? `Code of ${kode.length.toLocaleString('en-US')} characters exceeds the ${CAP_KODE_CHARS.toLocaleString('en-US')} cap — split the diagram so the tab does not freeze.`
      : `Kode ${kode.length.toLocaleString('id-ID')} karakter melebihi cap ${CAP_KODE_CHARS.toLocaleString('id-ID')} — pecah diagramnya agar tab tidak beku.` };
  const baris = kode.split('\n').length;
  if (kode.length > WARN_KODE_CHARS || baris > WARN_KODE_BARIS)
    return { peringatan: en
      ? `Large diagram (${baris} lines) — rendering may be slow on a phone; the last valid preview stays shown if it fails.`
      : `Diagram besar (${baris} baris) — render bisa lambat di HP; pratinjau valid terakhir tetap ditampilkan bila gagal.` };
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

export function formatUkuran(n: number, locale: 'id' | 'en' = 'id'): string {
  if (n < 1048576) return `${Math.max(1, Math.round(n / 1024))} KB`;
  const mb = (n / 1048576).toFixed(2);
  return `${locale === 'en' ? mb : mb.replace('.', ',')} MB`;
}
