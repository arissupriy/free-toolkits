// RETRO-13 — model presentasi murni 4 tool developer B sisa.
// Kontrak mesin beku (R-05): semua fungsi di sini hanya mengolah hasil
// yang sudah dihitung mesin (next-runs cron, request cURL terurai,
// input/output format, pasangan karakter↔entitas) menjadi tampilan.

// ---------- code-minifier-beautifier: batang rasio + diff ----------

export interface SizeRatio {
  inPct: number; // lebar batang masuk (% dari yang terbesar)
  outPct: number;
  deltaPct: number; // perubahan ukuran hasil thd masuk (negatif = hemat)
  saved: boolean;
}

export function sizeRatio(inBytes: number, outBytes: number): SizeRatio {
  const max = Math.max(inBytes, outBytes, 1);
  return {
    inPct: Math.round((inBytes / max) * 1000) / 10,
    outPct: Math.round((outBytes / max) * 1000) / 10,
    deltaPct: inBytes > 0 ? Math.round(((outBytes - inBytes) / inBytes) * 1000) / 10 : 0,
    saved: outBytes < inBytes,
  };
}

export interface DiffLine {
  kind: 'same' | 'del' | 'ins';
  text: string;
}
export interface LineDiff {
  lines: DiffLine[];
  added: number;
  removed: number;
  truncated: number; // baris tengah yang disembunyikan karena plafon tampil
}

// Diff baris jujur tanpa LCS: potong awalan/akhiran baris yang sama,
// tengahnya tampil sebagai hapus lalu tambah. Untuk beautify/minify
// (hampir semua baris berubah) ini setara tampilan diff penuh, dan
// tidak pernah mengarang pasangan baris yang tidak ada.
export function lineDiff(before: string, after: string, cap = 240): LineDiff {
  const a = before.split('\n');
  const b = after.split('\n');
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  ) tail++;
  const del = a.slice(head, a.length - tail);
  const ins = b.slice(head, b.length - tail);
  const lines: DiffLine[] = [];
  for (let i = 0; i < head; i++) lines.push({ kind: 'same', text: a[i] });
  // Plafon hanya untuk blok tengah; konteks sama di ujung tetap utuh
  // bila kecil, ikut terpotong bila raksasa.
  const mid: DiffLine[] = [
    ...del.map((text) => ({ kind: 'del' as const, text })),
    ...ins.map((text) => ({ kind: 'ins' as const, text })),
  ];
  let truncated = 0;
  if (mid.length > cap) {
    const half = Math.floor(cap / 2);
    truncated = mid.length - cap;
    lines.push(...mid.slice(0, half), ...mid.slice(mid.length - (cap - half)));
  } else {
    lines.push(...mid);
  }
  for (let i = a.length - tail; i < a.length; i++) lines.push({ kind: 'same', text: a[i] });
  return { lines, added: ins.length, removed: del.length, truncated };
}

// ---------- cron-parser: linimasa 7 hari dari next-runs ----------

export interface CronDay {
  dayOffset: number; // 0 = hari ini (di zona terpilih)
  startMs: number; // awal hari lokal (epoch ms) untuk label tanggal
  runs: { ms: number; frac: number }[]; // frac = posisi dalam hari 0..1
}
export interface CronTimeline {
  days: CronDay[]; // selalu 7
  beyond: number; // jadwal terhitung yang jatuh di luar jendela 7 hari
  total: number;
}

const DAY_MS = 86400000;

// Mengelompokkan next-runs yang SUDAH dihitung mesin ke 7 hari lokal
// mulai hari ini. Offset zona tetap (sama seperti mesin: DST tidak
// diikuti) sehingga titik selalu cocok persis dengan daftar jadwal.
export function cronTimeline(nextRuns: number[], nowMs: number, tzOffsetMin: number): CronTimeline {
  const off = tzOffsetMin * 60000;
  const startDay = Math.floor((nowMs + off) / DAY_MS);
  const days: CronDay[] = Array.from({ length: 7 }, (_, i) => ({
    dayOffset: i,
    startMs: (startDay + i) * DAY_MS - off,
    runs: [],
  }));
  let beyond = 0;
  for (const ms of nextRuns) {
    const idx = Math.floor((ms + off) / DAY_MS) - startDay;
    if (idx < 0 || idx >= 7) {
      beyond++;
      continue;
    }
    const frac = (((ms + off) % DAY_MS) + DAY_MS) % DAY_MS / DAY_MS;
    days[idx].runs.push({ ms, frac });
  }
  return { days, beyond, total: nextRuns.length };
}

// ---------- curl-converter: inspektor request + pancar ulang kode ----------

export interface CurlHeaderKV {
  name: string;
  value: string;
}
export interface CurlRequestModel {
  method: string;
  url: string;
  headers: CurlHeaderKV[];
  body: string;
  hasBody: boolean;
  followRedirects: boolean;
  insecure: boolean;
}

// jsStr meniru jsStr mesin (json.Marshal Go): JSON.stringify plus
// escape HTML < > & yang dilakukan encoder Go secara bawaan.
export function jsStr(s: string): string {
  return JSON.stringify(s)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

// goQuote meniru strconv.Quote untuk masukan wajar: kutip ganda,
// escape kontrol, karakter tak-tercetak jadi \x/\u; Unicode tercetak
// (huruf, tanda baca, simbol, emoji) dipertahankan apa adanya.
export function goQuote(s: string): string {
  let out = '"';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    switch (ch) {
      case '"': out += '\\"'; continue;
      case '\\': out += '\\\\'; continue;
      case '\n': out += '\\n'; continue;
      case '\r': out += '\\r'; continue;
      case '\t': out += '\\t'; continue;
      case '\u0007': out += '\\a'; continue;
      case '\b': out += '\\b'; continue;
      case '\f': out += '\\f'; continue;
      case '\u000b': out += '\\v'; continue;
    }
    if (cp < 0x20 || cp === 0x7f) {
      out += '\\x' + cp.toString(16).padStart(2, '0');
    } else if (/[\p{L}\p{M}\p{N}\p{P}\p{S} ]/u.test(ch)) {
      out += ch;
    } else if (cp <= 0xffff) {
      out += '\\u' + cp.toString(16).padStart(4, '0');
    } else {
      out += '\\U' + cp.toString(16).padStart(8, '0');
    }
  }
  return out + '"';
}

// emitFetch/emitGo mereplikasi genFetch/genGo mesin persis untuk
// request tanpa auth Basic & tanpa form multipart (dua hal itu tidak
// ikut dalam output mesin, jadi inspektor menguncinya — lihat UI).
export function emitFetch(req: CurlRequestModel): string {
  let s = `const res = await fetch(${jsStr(req.url)}, {\n`;
  s += `  method: ${jsStr(req.method)},\n`;
  if (req.headers.length > 0) {
    s += '  headers: {\n';
    for (const h of req.headers) s += `    ${jsStr(h.name)}: ${jsStr(h.value)},\n`;
    s += '  },\n';
  }
  if (req.hasBody) s += `  body: ${jsStr(req.body)},\n`;
  if (req.followRedirects) s += '  redirect: "follow",\n';
  s += '});\n';
  return s;
}

export function emitGo(req: CurlRequestModel): string {
  let s = 'package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"\n';
  if (req.insecure) s += '\t"crypto/tls"\n';
  s += '\t"strings"\n)\n\nfunc main() {\n';
  if (req.hasBody) s += `\tbody := strings.NewReader(${goQuote(req.body)})\n`;
  s += `\treq, err := http.NewRequest(${goQuote(req.method)}, ${goQuote(req.url)}, ${req.hasBody ? 'body' : 'nil'})\n`;
  s += '\tif err != nil {\n\t\tpanic(err)\n\t}\n';
  for (const h of req.headers) s += `\treq.Header.Set(${goQuote(h.name)}, ${goQuote(h.value)})\n`;
  if (req.insecure) {
    s += '\t// -k: melewati verifikasi TLS (tidak aman — hanya untuk pengujian lokal).\n';
    s += '\tclient := &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}}\n';
  } else {
    s += '\tclient := http.DefaultClient\n';
  }
  s += '\tresp, err := client.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer resp.Body.Close()\n\tdata, _ := io.ReadAll(resp.Body)\n\tfmt.Println(resp.Status)\n\tfmt.Println(string(data))\n}\n';
  return s;
}

// ---------- html-entities: rincian per karakter ----------

export interface EntityPair {
  char: string; // karakter asli (satu code point / hasil decode)
  entity: string; // bentuk entitasnya, mis. &amp; / &#x1F600;
  count: number;
}

// Pasangan unik karakter↔entitas dari input & output mesin.
// Encode: pindai output untuk entitas, petakan balik ke karakter.
// Decode: pindai input untuk entitas, petakan ke karakter hasil.
// Tanpa tabel entitas sendiri: karakter diturunkan dari pasangan
// posisional yang dibuktikan output mesin — entitas bernama yang
// tak dikenal bentuknya tetap ditampilkan apa adanya dari teks.
const ENTITY_RE = /&(?:#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g;

export function entityPairs(input: string, output: string, encode: boolean): EntityPair[] {
  const map = new Map<string, EntityPair>();
  const add = (char: string, entity: string) => {
    const key = entity + '\u0000' + char;
    const hit = map.get(key);
    if (hit) hit.count++;
    else map.set(key, { char, entity, count: 1 });
  };
  if (encode) {
    // Jalan sejajar input vs output: karakter yang berubah jadi
    // entitas adalah yang posisinya digantikan pola &...; di output.
    const inChars = [...input];
    let i = 0; // indeks code point input
    let j = 0; // indeks unit UTF-16 output
    while (i < inChars.length && j < output.length) {
      const ch = inChars[i];
      // '&' tidak pernah lolos apa adanya saat encode — bila output di
      // posisi ini berbentuk entitas, itu hasil encode-nya (kasus input
      // literal "&amp;" -> "&amp;amp;" yang ambigu bagi jalan sejajar).
      if (ch === '&') {
        ENTITY_RE.lastIndex = j;
        const m = ENTITY_RE.exec(output);
        if (m && m.index === j) {
          add(ch, m[0]);
          i++;
          j += m[0].length;
          continue;
        }
      }
      if (output.startsWith(ch, j)) {
        i++;
        j += ch.length;
        continue;
      }
      ENTITY_RE.lastIndex = j;
      const m = ENTITY_RE.exec(output);
      if (m && m.index === j) {
        add(ch, m[0]);
        i++;
        j += m[0].length;
        continue;
      }
      // Tak sejajar (seharusnya tak terjadi pada output mesin):
      // berhenti daripada mengarang pasangan.
      break;
    }
  } else {
    // Decode: entitas di input; karakternya dari jalan sejajar output.
    const outChars = [...output];
    let i = 0; // indeks unit UTF-16 input
    let k = 0; // indeks code point output
    let j = 0; // indeks unit UTF-16 output
    while (i < input.length && k < outChars.length) {
      ENTITY_RE.lastIndex = i;
      const m = ENTITY_RE.exec(input);
      if (m && m.index === i && output.startsWith(m[0], j)) {
        // Entitas tak dikenal dibiarkan mesin apa adanya — lewati utuh.
        i += m[0].length;
        k += [...m[0]].length;
        j += m[0].length;
        continue;
      }
      if (m && m.index === i) {
        add(outChars[k], m[0]);
        i += m[0].length;
        j += outChars[k].length;
        k++;
        continue;
      }
      const ch = String.fromCodePoint(input.codePointAt(i)!);
      if (outChars[k] === ch) {
        i += ch.length;
        j += ch.length;
        k++;
        continue;
      }
      break;
    }
  }
  return [...map.values()];
}
