// Generator robots.txt (RFC 9309) + sitemap.xml (protokol
// sitemaps.org) #124 — JS murni + serializer XML lolos escape
// (delta 08-16f: engine generator internal situs TIDAK dipakai).
//
// ROBOTS (F22): grup = satu/lebih User-agent + rules Allow/Disallow;
// pencocokan LONGEST MATCH menurut pola (oktet), Allow menang pada
// seri; `*` wildcard, `$` jangkar akhir. Grup agen berbeda TIDAK
// digabung ke `*` — itu mengubah semantik. robots.txt BUKAN
// mekanisme otorisasi/keamanan (Jebakan 16).
//
// SITEMAP (F23): batas keras per berkas 50.000 URL dan 50 MB
// (52.428.800 byte) tidak terkompresi — melampaui berarti MEMBAGI
// menjadi beberapa sitemap + sitemap index (Jebakan 17). URL tidak
// sah DITANDAI per baris dan dikeluarkan dari XML — tidak pernah
// dibuang diam-diam.

export interface RobotsRule { type: 'allow' | 'disallow'; path: string }
export interface RobotsGroup { agents: string[]; rules: RobotsRule[]; crawlDelay?: number | null }

export function serializeRobots(groups: RobotsGroup[], sitemaps: string[] = []): string {
  const out: string[] = [];
  for (const g of groups) {
    for (const a of g.agents) out.push(`User-agent: ${a}`);
    for (const r of g.rules) out.push(`${r.type === 'allow' ? 'Allow' : 'Disallow'}: ${r.path}`);
    if (g.crawlDelay !== undefined && g.crawlDelay !== null) out.push(`Crawl-delay: ${g.crawlDelay}`);
    out.push('');
  }
  for (const s of sitemaps) out.push(`Sitemap: ${s}`);
  return out.join('\n').replace(/\n+$/, '\n');
}

/** Cocokkan satu pola rule terhadap path: `*` = urutan apa pun; `$` di akhir = jangkar akhir path. */
export function robotsPatternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const parts = body.split('*');
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === '') continue;
    if (i === 0) {
      if (!path.startsWith(part)) return false;
      pos = part.length;
    } else {
      const idx = path.indexOf(part, pos);
      if (idx === -1) return false;
      pos = idx + part.length;
    }
  }
  if (anchored) {
    const last = parts[parts.length - 1];
    return last === '' ? true : path.endsWith(last) && pos === path.length;
  }
  return true;
}

export interface RobotsMatch {
  allowed: boolean;
  /** Token agen grup yang terpilih ('*' untuk grup wildcard); null = tidak ada grup cocok. */
  matchedAgent: string | null;
  matchedRule: RobotsRule | null;
  matchedLength: number;
  explanation: string;
}

/**
 * Simulator RFC 9309: pilih grup untuk UA (token agen paling spesifik
 * yang muncul di string UA; '*' cocok untuk semua), lalu nilai path
 * dengan longest-match; Allow menang pada panjang seri.
 */
export function matchRobots(groups: RobotsGroup[], userAgent: string, path: string): RobotsMatch {
  const ua = userAgent.toLowerCase();
  let bestSpec = -1;
  let winners: { group: RobotsGroup; agent: string }[] = [];
  for (const g of groups) {
    for (const agent of g.agents) {
      const a = agent.trim().toLowerCase();
      if (!a) continue;
      const spec = a === '*' ? 0 : ua.includes(a) ? a.length : -1;
      if (spec > bestSpec) { bestSpec = spec; winners = [{ group: g, agent }]; }
      else if (spec === bestSpec && spec >= 0) winners.push({ group: g, agent });
    }
  }
  if (!winners.length) {
    return { allowed: true, matchedAgent: null, matchedRule: null, matchedLength: 0, explanation: 'Tidak ada grup yang cocok untuk user-agent ini — semua path diizinkan (robots.txt hanya membatasi agen yang disebut).' };
  }
  const agentLabel = winners[0].agent;
  let best: { rule: RobotsRule; len: number } | null = null;
  for (const { group } of winners) {
    for (const rule of group.rules) {
      if (!rule.path) continue;
      if (!robotsPatternMatches(rule.path, path)) continue;
      const len = new TextEncoder().encode(rule.path).length;
      if (!best || len > best.len || (len === best.len && rule.type === 'allow')) best = { rule, len };
    }
  }
  if (!best) {
    return { allowed: true, matchedAgent: agentLabel, matchedRule: null, matchedLength: 0, explanation: `Grup "${agentLabel}" berlaku, tetapi tidak ada rule yang cocok dengan path ini — diizinkan.` };
  }
  return {
    allowed: best.rule.type === 'allow',
    matchedAgent: agentLabel,
    matchedRule: best.rule,
    matchedLength: best.len,
    explanation: `Rule terpanjang yang cocok: ${best.rule.type === 'allow' ? 'Allow' : 'Disallow'}: ${best.rule.path} (${best.len} oktet)${best.rule.type === 'allow' ? '' : ''} — ${best.rule.type === 'allow' ? 'diizinkan' : 'diblokir'} untuk agen "${agentLabel}".`,
  };
}

// ————————————————— Sitemap —————————————————

export const SITEMAP_MAX_URLS = 50_000;
export const SITEMAP_MAX_BYTES = 52_428_800; // 50 MB tidak terkompresi (F23)
const SITEMAP_MAX_URL_CHARS = 2_048;

export interface SitemapUrlInput { loc: string; lastmod?: string; changefreq?: string; priority?: string }
export interface SitemapLineIssue { line: number; raw: string; issue: string }
export interface ParsedSitemapLines { urls: SitemapUrlInput[]; issues: SitemapLineIssue[] }

/** Parse baris input: `url` atau `url | lastmod | changefreq | priority`. */
export function parseSitemapLines(text: string): ParsedSitemapLines {
  const urls: SitemapUrlInput[] = [];
  const issues: SitemapLineIssue[] = [];
  const seen = new Set<string>();
  let host: string | null = null;
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  lines.forEach((rawLine, i) => {
    const lineNo = i + 1;
    const raw = rawLine.trim();
    if (!raw) return;
    const [locPart, lastmod, changefreq, priority] = raw.split('|').map((s) => s?.trim() ?? '');
    const loc = locPart;
    let parsed: URL | null = null;
    try { parsed = new URL(loc); } catch { parsed = null; }
    if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
      issues.push({ line: lineNo, raw, issue: 'Bukan URL absolut http(s) — dikeluarkan dari sitemap.' });
      return;
    }
    if (loc.length > SITEMAP_MAX_URL_CHARS) {
      issues.push({ line: lineNo, raw, issue: `URL melebihi ${SITEMAP_MAX_URL_CHARS} karakter — dikeluarkan dari sitemap.` });
      return;
    }
    if (seen.has(loc)) {
      issues.push({ line: lineNo, raw, issue: 'Duplikat — kemunculan kedua dikeluarkan.' });
      return;
    }
    if (host === null) host = parsed.host;
    else if (parsed.host !== host) {
      issues.push({ line: lineNo, raw, issue: `Host berbeda (${parsed.host} ≠ ${host}) — satu sitemap harus satu host; dikeluarkan.` });
      return;
    }
    seen.add(loc);
    const entry: SitemapUrlInput = { loc };
    if (lastmod) entry.lastmod = lastmod;
    if (changefreq) entry.changefreq = changefreq;
    if (priority) entry.priority = priority;
    urls.push(entry);
  });
  return { urls, issues };
}

export function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const URLSET_OPEN = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
const URLSET_CLOSE = '</urlset>\n';

function urlEntryXml(u: SitemapUrlInput): string {
  let s = `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n`;
  if (u.lastmod) s += `    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n`;
  if (u.changefreq) s += `    <changefreq>${escapeXml(u.changefreq)}</changefreq>\n`;
  if (u.priority) s += `    <priority>${escapeXml(u.priority)}</priority>\n`;
  return s + '  </url>\n';
}

export interface SitemapFile { name: string; xml: string; urlCount: number; bytes: number }
export interface BuiltSitemaps { files: SitemapFile[]; index: string | null; totalUrls: number }

/**
 * Bangun sitemap dari URL yang sudah tervalidasi, MEMBAGI berkas
 * pada batas keras protokol (50.000 URL / 52.428.800 byte per berkas)
 * dan menghasilkan sitemap index bila terbagi. Nama berkas index
 * memakai host URL pertama + /sitemap-N.xml.
 */
export function buildSitemaps(urls: SitemapUrlInput[]): BuiltSitemaps {
  const encoder = new TextEncoder();
  const overhead = encoder.encode(URLSET_OPEN + URLSET_CLOSE).length;
  const chunks: SitemapUrlInput[][] = [];
  let cur: SitemapUrlInput[] = [];
  let curBytes = overhead;
  for (const u of urls) {
    const b = encoder.encode(urlEntryXml(u)).length;
    if (cur.length >= SITEMAP_MAX_URLS || (cur.length > 0 && curBytes + b > SITEMAP_MAX_BYTES)) {
      chunks.push(cur); cur = []; curBytes = overhead;
    }
    cur.push(u); curBytes += b;
  }
  if (cur.length || !chunks.length) chunks.push(cur);
  const multi = chunks.length > 1;
  const files: SitemapFile[] = chunks.map((chunk, i) => {
    const xml = URLSET_OPEN + chunk.map(urlEntryXml).join('') + URLSET_CLOSE;
    return { name: multi ? `sitemap-${i + 1}.xml` : 'sitemap.xml', xml, urlCount: chunk.length, bytes: encoder.encode(xml).length };
  });
  let index: string | null = null;
  if (multi && urls.length) {
    const base = new URL(urls[0].loc);
    const items = files.map((f) => `  <sitemap>\n    <loc>${escapeXml(`${base.origin}/${f.name}`)}</loc>\n  </sitemap>\n`).join('');
    index = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}</sitemapindex>\n`;
  }
  return { files, index, totalUrls: urls.length };
}
