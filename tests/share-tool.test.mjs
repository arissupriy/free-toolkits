// Tombol bagikan tool (perintah Aris 2026-12-24): setiap halaman tool
// ID+EN punya affordance share dekat judul DAN bilah ajakan sesudah
// workspace, URL yang dibagikan = URL kanonis locale halaman itu,
// tautan jaringan langsung tanpa SDK/tracking, label per locale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://arc.ai.id';

function toolPages(prefix) {
  const dir = join(root, 'dist', prefix, 'tools');
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

for (const [prefix, label, copyLabel] of [
  ['', 'Bagikan tool ini', 'Salin tautan'],
  ['en', 'Share this tool', 'Copy link'],
]) {
  test(`share tool ${prefix || 'id'}: semua halaman tool punya tombol + bilah, URL kanonis locale`, () => {
    const slugs = toolPages(prefix);
    assert.ok(slugs.length > 0, 'tidak ada halaman tool di dist');
    for (const slug of slugs) {
      const file = join(root, 'dist', prefix, 'tools', slug, 'index.html');
      assert.ok(existsSync(file), `${file} tidak ada`);
      const html = readFileSync(file, 'utf8');
      const path = `${prefix ? '/en' : ''}/tools/${slug}/`;
      const url = SITE + path;
      // Dua penempatan: header (dekat judul) + bar (sesudah workspace).
      assert.equal((html.match(/data-share-variant="header"/g) || []).length, 1,
        `${path}: affordance header tidak tepat satu`);
      assert.equal((html.match(/data-share-variant="bar"/g) || []).length, 1,
        `${path}: bilah sesudah workspace tidak tepat satu`);
      // URL kanonis locale persis, dua kali (header + bar).
      assert.equal(html.split(`data-share-url="${url}"`).length - 1, 2,
        `${path}: data-share-url bukan ${url} x2`);
      assert.ok(html.includes(label), `${path}: label "${label}" tidak ada`);
      assert.ok(html.includes(copyLabel), `${path}: label salin "${copyLabel}" tidak ada`);
      // Tautan jaringan langsung, URL ter-encode, tanpa SDK.
      const enc = encodeURIComponent(url);
      for (const host of ['wa.me', 'twitter.com/intent/tweet', 't.me/share/url', 'facebook.com/sharer']) {
        assert.ok(html.includes(host) && html.includes(enc),
          `${path}: tautan ${host} dengan URL ter-encode tidak ada`);
      }
      // Canonical halaman sendiri tetap locale ini (bukan locale lain).
      assert.ok(html.includes(`rel="canonical" href="${url}"`) || html.includes(`href="${url}" rel="canonical"`),
        `${path}: canonical bukan ${url}`);
    }
  });
}
