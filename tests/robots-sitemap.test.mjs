// Tes #124: src/lib/devops-pipeline/robots-sitemap.ts.
// Aturan yang dikunci (konsep §2 #124, F22/F23, Jebakan 16/17):
// - Simulator RFC 9309: grup agen berbeda TIDAK tergabung ke '*';
//   LONGEST MATCH menang; Allow menang pada seri; '*' dan '$'
//   berperilaku pola.
// - Serialisasi mempertahankan grup terpisah.
// - Sitemap: escaping XML (& → &amp;), URL relatif & host campuran
//   DITANDAI dan dikeluarkan (tidak dibuang diam-diam), duplikat
//   ditandai; fixture 50.001 URL → PEMISAHAN + sitemap index,
//   bukan satu berkas tidak sah.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  serializeRobots, matchRobots, robotsPatternMatches,
  parseSitemapLines, buildSitemaps, escapeXml,
  SITEMAP_MAX_URLS, SITEMAP_MAX_BYTES,
} from '../src/lib/devops-pipeline/robots-sitemap.ts';

describe('robots (#124) — serialisasi grup terpisah', () => {
  it('grup agen berbeda dipertahankan terpisah (tidak digabung ke *)', () => {
    const txt = serializeRobots([
      { agents: ['Googlebot'], rules: [{ type: 'disallow', path: '/admin/' }] },
      { agents: ['*'], rules: [{ type: 'disallow', path: '/tmp/' }] },
    ], ['https://contoh.id/sitemap.xml']);
    assert.ok(txt.includes('User-agent: Googlebot'));
    assert.ok(txt.includes('User-agent: *'));
    assert.equal(txt.match(/User-agent:/g).length, 2);
    assert.ok(txt.includes('Sitemap: https://contoh.id/sitemap.xml'));
  });
});

describe('robots (#124) — simulator longest-match RFC 9309', () => {
  const groups = [
    { agents: ['Googlebot'], rules: [
      { type: 'disallow', path: '/' },
      { type: 'allow', path: '/publik/' },
      { type: 'disallow', path: '/publik/rahasia' },
    ] },
    { agents: ['*'], rules: [{ type: 'disallow', path: '/admin/' }] },
  ];
  it('agen spesifik memakai grupnya sendiri, bukan grup *', () => {
    const m = matchRobots(groups, 'Mozilla/5.0 (compatible; Googlebot/2.1)', '/admin/panel');
    assert.equal(m.matchedAgent, 'Googlebot');
    assert.equal(m.allowed, false); // Disallow: / pada grup Googlebot
  });
  it('agen lain jatuh ke grup *', () => {
    const m = matchRobots(groups, 'Bingbot/2.0', '/admin/panel');
    assert.equal(m.matchedAgent, '*');
    assert.equal(m.allowed, false);
    const ok = matchRobots(groups, 'Bingbot/2.0', '/artikel');
    assert.equal(ok.allowed, true);
  });
  it('longest match menang atas aturan yang lebih pendek', () => {
    const m = matchRobots(groups, 'Googlebot', '/publik/rahasia/x');
    assert.equal(m.allowed, false);
    assert.equal(m.matchedRule.path, '/publik/rahasia');
    const m2 = matchRobots(groups, 'Googlebot', '/publik/umum');
    assert.equal(m2.allowed, true);
    assert.equal(m2.matchedRule.path, '/publik/');
  });
  it('Allow menang pada seri panjang yang sama', () => {
    const g = [{ agents: ['*'], rules: [
      { type: 'disallow', path: '/sama' },
      { type: 'allow', path: '/sama' },
    ] }];
    assert.equal(matchRobots(g, 'ApaBot', '/sama').allowed, true);
  });
  it('pola * dan $ bekerja', () => {
    assert.ok(robotsPatternMatches('/*.php$', '/a/b.php'));
    assert.ok(!robotsPatternMatches('/*.php$', '/a/b.php?x=1'));
    assert.ok(robotsPatternMatches('/tmp/*', '/tmp/a/b'));
    assert.ok(!robotsPatternMatches('/tmp/', '/lain'));
    const g = [{ agents: ['*'], rules: [{ type: 'disallow', path: '/*.pdf$' }] }];
    assert.equal(matchRobots(g, 'Bot', '/dok.pdf').allowed, false);
    assert.equal(matchRobots(g, 'Bot', '/dok.pdf?dl=1').allowed, true);
  });
  it('Disallow: / memblokir semua untuk agennya (dasar peringatan keras UI)', () => {
    const g = [{ agents: ['*'], rules: [{ type: 'disallow', path: '/' }] }];
    assert.equal(matchRobots(g, 'Bot', '/apa-saja').allowed, false);
  });
});

describe('sitemap (#124) — parse, validasi, escaping', () => {
  it('escaping XML pada query string: & → &amp;', () => {
    assert.equal(escapeXml('a&b<c>d'), 'a&amp;b&lt;c&gt;d');
    const { urls, issues } = parseSitemapLines('https://contoh.id/cari?q=satu&hal=2');
    assert.equal(issues.length, 0);
    const { files } = buildSitemaps(urls);
    assert.ok(files[0].xml.includes('q=satu&amp;hal=2'));
    assert.ok(!files[0].xml.includes('q=satu&hal=2'));
  });
  it('URL relatif, duplikat, dan host campuran DITANDAI dan dikeluarkan — tidak diam-diam', () => {
    const text = [
      'https://contoh.id/a',
      '/relatif/path',
      'https://contoh.id/a',
      'https://lain.id/b',
      'bukan-url',
      'https://contoh.id/b | 2026-01-15 | weekly | 0.8',
    ].join('\n');
    const { urls, issues } = parseSitemapLines(text);
    assert.equal(urls.length, 2);
    assert.equal(issues.length, 4);
    assert.ok(issues.some((i) => /relatif|absolut/i.test(i.issue)));
    assert.ok(issues.some((i) => /duplikat/i.test(i.issue)));
    assert.ok(issues.some((i) => /host/i.test(i.issue)));
    const withFields = urls.find((u) => u.loc.endsWith('/b'));
    assert.equal(withFields.lastmod, '2026-01-15');
    assert.equal(withFields.changefreq, 'weekly');
    assert.equal(withFields.priority, '0.8');
  });
  it('elemen opsional hanya terbit bila diisi', () => {
    const { files } = buildSitemaps([{ loc: 'https://a.id/' }]);
    assert.ok(!files[0].xml.includes('lastmod'));
    assert.ok(!files[0].xml.includes('changefreq'));
    assert.ok(files[0].xml.includes('<loc>https://a.id/</loc>'));
  });
});

describe('sitemap (#124) — batas keras protokol (Jebakan 17)', () => {
  it('50.001 URL → terbagi + sitemap index; tidak ada berkas melampaui batas', () => {
    const urls = Array.from({ length: SITEMAP_MAX_URLS + 1 }, (_, i) => ({ loc: `https://contoh.id/halaman/${i}` }));
    const { files, index, totalUrls } = buildSitemaps(urls);
    assert.equal(totalUrls, 50_001);
    assert.equal(files.length, 2);
    assert.equal(files[0].urlCount, 50_000);
    assert.equal(files[1].urlCount, 1);
    assert.ok(index && index.includes('<sitemapindex'));
    assert.ok(index.includes('https://contoh.id/sitemap-1.xml'));
    assert.ok(index.includes('https://contoh.id/sitemap-2.xml'));
    for (const f of files) {
      assert.ok(f.urlCount <= SITEMAP_MAX_URLS);
      assert.ok(f.bytes <= SITEMAP_MAX_BYTES);
    }
  });
  it('tepat 50.000 URL tetap satu berkas tanpa index', () => {
    const urls = Array.from({ length: SITEMAP_MAX_URLS }, (_, i) => ({ loc: `https://contoh.id/h/${i}` }));
    const { files, index } = buildSitemaps(urls);
    assert.equal(files.length, 1);
    assert.equal(files[0].name, 'sitemap.xml');
    assert.equal(index, null);
  });
});
