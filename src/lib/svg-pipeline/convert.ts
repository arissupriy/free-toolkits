// Konversi format SVG untuk #110: JSX (via parser pohon XML — BUKAN regex
// buta atas string mentah; lihat catatan di bawah), Data URI (utf8/base64),
// deteksi referensi eksternal, dan perencanaan ukuran PNG dengan kebijakan
// sisi terpanjang 8192px (delta 07-10 — kebijakan tool, BUKAN batas
// browser, U6).
//
// Catatan parser: rencana awal menyebut DOMParser, tetapi DOMParser tidak
// tersedia di gerbang tes Node repo ini dan #110 dilarang menarik SVGO
// (delta 07-06: SVGO hanya di #109). Jadi lib ini membawa parser XML
// pohon kecil yang ketat (tokenizer + pohon; nilai atribut berkuotasi,
// komentar, CDATA, dan entitas ditangani sebagai struktur — persis kasus
// yang membuat regex buta berbahaya) dan transformasi berjalan di atas
// pohon itu. Keterbatasan yang dinyatakan: DTD internal dibuang, instruksi
// proses selain prolog XML dibuang, entitas kustom DTD tidak diperluas.

// ---------------------------------------------------------------- parser

export type SvgNode =
  | { type: 'element'; name: string; attrs: Array<[string, string]>; children: SvgNode[] }
  | { type: 'text'; value: string }
  | { type: 'comment'; value: string }
  | { type: 'cdata'; value: string };

export type SvgElement = Extract<SvgNode, { type: 'element' }>;

export interface SvgDocument {
  root: SvgElement;
  children: SvgNode[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    if (body.startsWith('#')) {
      const code = parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return NAMED_ENTITIES[body] ?? m;
  });
}

export function parseSvgDocument(input: string): SvgDocument {
  const text = input.replace(/^﻿/, '');
  let i = 0;
  const len = text.length;
  const fail = (msg: string): never => {
    throw new Error(`SVG tidak dapat diurai pada posisi ${i}: ${msg}`);
  };
  const skipWs = () => { while (i < len && /\s/.test(text[i])) i++; };

  function parseNodes(closeName: string | null): SvgNode[] {
    const nodes: SvgNode[] = [];
    while (i < len) {
      if (text.startsWith('</', i)) {
        const m = /^<\/\s*([A-Za-z_][\w:.-]*)\s*>/.exec(text.slice(i));
        if (!m) fail('tag penutup rusak');
        if (closeName === null) fail(`tag penutup </${m[1]}> tanpa pembuka`);
        if (m[1] !== closeName) fail(`tag penutup </${m[1]}> tidak cocok dengan <${closeName}>`);
        i += m[0].length;
        return nodes;
      }
      if (text.startsWith('<!--', i)) {
        const end = text.indexOf('-->', i + 4);
        if (end < 0) fail('komentar tidak ditutup');
        nodes.push({ type: 'comment', value: text.slice(i + 4, end) });
        i = end + 3;
        continue;
      }
      if (text.startsWith('<![CDATA[', i)) {
        const end = text.indexOf(']]>', i + 9);
        if (end < 0) fail('CDATA tidak ditutup');
        nodes.push({ type: 'cdata', value: text.slice(i + 9, end) });
        i = end + 3;
        continue;
      }
      if (text.startsWith('<?', i)) {
        const end = text.indexOf('?>', i + 2);
        if (end < 0) fail('instruksi proses tidak ditutup');
        i = end + 2; // prolog/instruksi proses: dibuang (dinyatakan di header)
        continue;
      }
      if (text.startsWith('<!', i)) {
        // DOCTYPE / deklarasi: lewati sampai '>' dengan kedalaman [ ] DTD.
        let depth = 0;
        let j = i + 2;
        while (j < len) {
          if (text[j] === '[') depth++;
          else if (text[j] === ']') depth--;
          else if (text[j] === '>' && depth === 0) break;
          j++;
        }
        if (j >= len) fail('deklarasi <!…> tidak ditutup');
        i = j + 1;
        continue;
      }
      if (text[i] === '<') {
        nodes.push(parseElement());
        continue;
      }
      const next = text.indexOf('<', i);
      const raw = text.slice(i, next < 0 ? len : next);
      nodes.push({ type: 'text', value: decodeEntities(raw) });
      i = next < 0 ? len : next;
    }
    if (closeName !== null) fail(`elemen <${closeName}> tidak ditutup`);
    return nodes;
  }

  function parseElement(): SvgElement {
    const m = /^<\s*([A-Za-z_][\w:.-]*)/.exec(text.slice(i));
    if (!m) fail('nama elemen tidak sah');
    const name = m[1];
    i += m[0].length;
    const attrs: Array<[string, string]> = [];
    for (;;) {
      skipWs();
      if (i >= len) fail(`tag <${name}> tidak ditutup`);
      if (text.startsWith('/>', i)) {
        i += 2;
        return { type: 'element', name, attrs, children: [] };
      }
      if (text[i] === '>') {
        i += 1;
        const children = parseNodes(name);
        return { type: 'element', name, attrs, children };
      }
      const am = /^([A-Za-z_][\w:.-]*)/.exec(text.slice(i));
      if (!am) fail(`atribut pada <${name}> tidak sah`);
      const attrName = am[1];
      i += am[0].length;
      skipWs();
      let value = '';
      if (text[i] === '=') {
        i += 1;
        skipWs();
        const q = text[i];
        if (q !== '"' && q !== "'") fail(`nilai atribut ${attrName} harus berkuotasi`);
        const end = text.indexOf(q, i + 1);
        if (end < 0) fail(`nilai atribut ${attrName} tidak ditutup`);
        value = decodeEntities(text.slice(i + 1, end));
        i = end + 1;
      }
      attrs.push([attrName, value]);
    }
  }

  const children = parseNodes(null);
  const root = children.find((n): n is SvgElement => n.type === 'element');
  if (!root || root.name !== 'svg') {
    throw new Error('Dokumen ini bukan SVG: elemen akar <svg> tidak ditemukan.');
  }
  return { root, children };
}

export function getAttr(el: SvgElement, name: string): string | undefined {
  return el.attrs.find(([n]) => n === name)?.[1];
}

export function walkElements(node: SvgNode, fn: (el: SvgElement) => void): void {
  if (node.type !== 'element') return;
  fn(node);
  node.children.forEach((c) => walkElements(c, fn));
}

// ------------------------------------------------- deteksi referensi luar

export interface ExternalRef {
  kind: string;
  detail: string;
}

const isExternalUrl = (v: string): boolean => /^(https?:)?\/\//i.test(v.trim());
const isNonLocalRef = (v: string): boolean => {
  const t = v.trim();
  return t !== '' && !t.startsWith('#') && !/^data:/i.test(t);
};

/**
 * Temuan yang WAJIB tampil sebelum konversi (Jebakan 8): SVG yang dirender
 * sebagai gambar (<img>/canvas) tidak memuat sumber eksternal dan tidak
 * menjalankan skrip — referensi di bawah membuat hasil berbeda diam-diam
 * bila tidak diperingatkan.
 */
export function findExternalRefs(doc: SvgDocument): ExternalRef[] {
  const out: ExternalRef[] = [];
  const checkStyleText = (css: string, where: string) => {
    if (/@import/i.test(css)) out.push({ kind: 'css-import', detail: `@import di ${where} tidak dimuat dalam mode gambar` });
    const urls = css.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi) ?? [];
    for (const u of urls) {
      const target = u.replace(/url\(\s*['"]?/i, '').replace(/['"]?\s*\)$/, '');
      if (isNonLocalRef(target)) out.push({ kind: 'css-url', detail: `url(${target}) di ${where} tidak dimuat dalam mode gambar` });
    }
  };
  walkElements(doc.root, (el) => {
    const href = getAttr(el, 'href') ?? getAttr(el, 'xlink:href');
    if ((el.name === 'image' || el.name === 'use') && href && isNonLocalRef(href)) {
      out.push({
        kind: el.name === 'image' ? 'image-external' : 'use-external',
        detail: `<${el.name}> merujuk "${href}" — tidak akan tampil pada hasil PNG/gambar`,
      });
    }
    if (el.name === 'script') {
      out.push({ kind: 'script', detail: '<script> tidak pernah berjalan dalam mode gambar & dibuang JSX aman' });
    }
    if (el.name === 'link' && href && isExternalUrl(href)) {
      out.push({ kind: 'link-external', detail: `<link> merujuk "${href}" — tidak dimuat dalam mode gambar` });
    }
    if (el.name === 'foreignObject') {
      out.push({ kind: 'foreign-object', detail: '<foreignObject> (HTML di dalam SVG) sering tidak dirender jalur gambar/canvas' });
    }
    const styleAttr = getAttr(el, 'style');
    if (styleAttr) checkStyleText(styleAttr, `atribut style <${el.name}>`);
    if (el.name === 'style') {
      const css = el.children.map((c) => (c.type === 'text' || c.type === 'cdata' ? c.value : '')).join('');
      checkStyleText(css, 'elemen <style>');
    }
  });
  return out;
}

// ------------------------------------------------------------------- JSX

export interface JsxChange {
  from: string;
  to: string;
  count: number;
}

const ATTR_RENAMES: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  'xlink:href': 'href',
  'xml:space': 'xmlSpace',
};

function camelCase(name: string): string {
  return name.replace(/-([a-zA-Z])/g, (_, ch: string) => ch.toUpperCase());
}

export function jsxAttrName(name: string): string {
  if (ATTR_RENAMES[name]) return ATTR_RENAMES[name];
  if (name.startsWith('data-') || name.startsWith('aria-')) return name;
  if (name.includes('-')) return camelCase(name);
  return name;
}

function styleToObject(style: string): string {
  const parts: string[] = [];
  for (const decl of style.split(';')) {
    const t = decl.trim();
    if (!t) continue;
    const colon = t.indexOf(':');
    if (colon < 0) continue;
    const prop = t.slice(0, colon).trim();
    const value = t.slice(colon + 1).trim();
    let key: string;
    if (prop.startsWith('--')) key = JSON.stringify(prop);
    else if (prop.startsWith('-webkit-')) key = 'Webkit' + camelCase(prop.slice(8)).replace(/^./, (ch) => ch.toUpperCase());
    else if (prop.startsWith('-moz-')) key = 'Moz' + camelCase(prop.slice(5)).replace(/^./, (ch) => ch.toUpperCase());
    else if (prop.startsWith('-ms-')) key = 'ms' + camelCase(prop.slice(4)).replace(/^./, (ch) => ch.toUpperCase());
    else key = camelCase(prop);
    const val = /^-?\d+(\.\d+)?$/.test(value) ? value : JSON.stringify(value);
    parts.push(`${key}: ${val}`);
  }
  return `{{ ${parts.join(', ')} }}`;
}

const escapeAttr = (v: string): string => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function svgToJsx(doc: SvgDocument): { jsx: string; changes: JsxChange[] } {
  const counts = new Map<string, JsxChange>();
  const bump = (from: string, to: string) => {
    const key = `${from}→${to}`;
    const cur = counts.get(key);
    if (cur) cur.count++;
    else counts.set(key, { from, to, count: 1 });
  };

  const renderAttrs = (el: SvgElement): string => {
    const out: string[] = [];
    for (const [rawName, value] of el.attrs) {
      if (rawName === 'xmlns:xlink') {
        bump('xmlns:xlink', '(dibuang — href JSX tidak butuh deklarasi xlink)');
        continue;
      }
      if (rawName === 'style') {
        bump('style="…"', 'style={{ … }}');
        out.push(`style=${styleToObject(value)}`);
        continue;
      }
      const name = jsxAttrName(rawName);
      if (name !== rawName) bump(rawName, name);
      // String atribut JSX sah untuk semua karakter kecuali " itu sendiri;
      // hanya nilai ber-" yang perlu wadah ekspresi.
      if (value.includes('"')) out.push(`${name}={${JSON.stringify(value)}}`);
      else out.push(`${name}="${escapeAttr(value)}"`);
    }
    return out.length ? ' ' + out.join(' ') : '';
  };

  const renderNode = (node: SvgNode, depth: number): string[] => {
    const pad = '  '.repeat(depth);
    if (node.type === 'comment') {
      bump('<!-- … -->', '{/* … */}');
      return [`${pad}{/* ${node.value.replace(/\*\//g, '* /').trim()} */}`];
    }
    if (node.type === 'cdata') return [`${pad}{${JSON.stringify(node.value)}}`];
    if (node.type === 'text') {
      const t = node.value.trim();
      if (!t) return [];
      if (/[{}<>]/.test(t)) return [`${pad}{${JSON.stringify(t)}}`];
      return [`${pad}${t.replace(/&/g, '&amp;')}`];
    }
    const attrs = renderAttrs(node);
    const kids = node.children.flatMap((c) => renderNode(c, depth + 1));
    const onlyText = node.children.length > 0 && node.children.every((c) => c.type === 'text');
    if (node.children.length === 0) return [`${pad}<${node.name}${attrs} />`];
    if (onlyText) {
      const t = node.children.map((c) => (c.type === 'text' ? c.value : '')).join('').trim();
      if (!t) return [`${pad}<${node.name}${attrs} />`];
      const body = /[{}<>]/.test(t) ? `{${JSON.stringify(t)}}` : t.replace(/&/g, '&amp;');
      return [`${pad}<${node.name}${attrs}>${body}</${node.name}>`];
    }
    return [`${pad}<${node.name}${attrs}>`, ...kids, `${pad}</${node.name}>`];
  };

  const jsx = renderNode(doc.root, 0).join('\n');
  return { jsx, changes: [...counts.values()].sort((a, b) => b.count - a.count) };
}

// --------------------------------------------------------------- Data URI

export function svgToDataUri(svg: string, encoding: 'utf8' | 'base64'): string {
  if (encoding === 'base64') {
    const bytes = new TextEncoder().encode(svg);
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    return `data:image/svg+xml;base64,${btoa(bin)}`;
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Balikkan Data URI (kedua encoding) ke teks SVG asal — untuk tes & bukti. */
export function dataUriToSvg(uri: string): string {
  const comma = uri.indexOf(',');
  if (comma < 0) throw new Error('Data URI tidak sah: koma pemisah tidak ada.');
  const meta = uri.slice(0, comma);
  const payload = uri.slice(comma + 1);
  if (/;base64/i.test(meta)) {
    const bin = atob(payload);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return decodeURIComponent(payload);
}

// ------------------------------------------------------------ ukuran PNG

/** Kebijakan tool (delta 07-10): sisi terpanjang ekspor PNG. */
export const PNG_MAX_SIDE = 8192;

export interface SvgIntrinsic {
  width?: number;
  height?: number;
  viewBox?: { w: number; h: number };
}

const parseLength = (v: string | undefined): number | undefined => {
  if (!v) return undefined;
  const m = /^(\d+(?:\.\d+)?)(px)?$/.exec(v.trim());
  return m ? Number(m[1]) : undefined;
};

export function intrinsicSize(doc: SvgDocument): SvgIntrinsic {
  const width = parseLength(getAttr(doc.root, 'width'));
  const height = parseLength(getAttr(doc.root, 'height'));
  let viewBox: SvgIntrinsic['viewBox'];
  const vb = getAttr(doc.root, 'viewBox');
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      viewBox = { w: parts[2], h: parts[3] };
    }
  }
  return { width, height, viewBox };
}

export type PngRequest =
  | { mode: 'scale'; scale: number }
  | { mode: 'width'; width: number }
  | { mode: 'height'; height: number }
  | { mode: 'explicit'; width: number; height: number };

export type PngPlan =
  | { ok: true; width: number; height: number; baseWidth: number; baseHeight: number }
  | { ok: false; error: string };

export function planPngSize(intr: SvgIntrinsic, req: PngRequest): PngPlan {
  let baseW = intr.width;
  let baseH = intr.height;
  if ((baseW === undefined || baseH === undefined) && intr.viewBox) {
    if (baseW === undefined && baseH === undefined) {
      baseW = intr.viewBox.w;
      baseH = intr.viewBox.h;
    } else if (baseW === undefined) {
      baseW = (baseH! / intr.viewBox.h) * intr.viewBox.w;
    } else {
      baseH = (baseW / intr.viewBox.w) * intr.viewBox.h;
    }
  }
  let w: number;
  let h: number;
  if (req.mode === 'explicit') {
    if (!(req.width > 0) || !(req.height > 0)) {
      return { ok: false, error: 'Lebar dan tinggi target harus lebih besar dari 0.' };
    }
    w = Math.round(req.width);
    h = Math.round(req.height);
    baseW = baseW ?? w;
    baseH = baseH ?? h;
  } else {
    if (baseW === undefined || baseH === undefined || baseW <= 0 || baseH <= 0) {
      return {
        ok: false,
        error: 'SVG ini tidak punya width/height maupun viewBox yang sah, jadi ukuran dasarnya tidak diketahui. Tetapkan lebar & tinggi target secara eksplisit.',
      };
    }
    if (req.mode === 'scale') {
      if (!(req.scale > 0)) return { ok: false, error: 'Skala harus lebih besar dari 0.' };
      w = Math.round(baseW * req.scale);
      h = Math.round(baseH * req.scale);
    } else if (req.mode === 'width') {
      if (!(req.width > 0)) return { ok: false, error: 'Lebar target harus lebih besar dari 0.' };
      w = Math.round(req.width);
      h = Math.round((req.width / baseW) * baseH);
    } else {
      if (!(req.height > 0)) return { ok: false, error: 'Tinggi target harus lebih besar dari 0.' };
      h = Math.round(req.height);
      w = Math.round((req.height / baseH) * baseW);
    }
  }
  w = Math.max(1, w);
  h = Math.max(1, h);
  const longest = Math.max(w, h);
  if (longest > PNG_MAX_SIDE) {
    return {
      ok: false,
      error: `Ukuran hasil ${w}×${h}px melewati batas sisi terpanjang ${PNG_MAX_SIDE}px. Ini KEBIJAKAN TOOL (delta 07-10), bukan klaim batas browser — kecilkan skala/target agar sisi terpanjang ≤ ${PNG_MAX_SIDE}px.`,
    };
  }
  return { ok: true, width: w, height: h, baseWidth: Math.round(baseW!), baseHeight: Math.round(baseH!) };
}
