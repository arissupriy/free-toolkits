// Gerbang editor-grade (Aris 2026-12-17): studio berkanvas/grid wajib
// memakai shell editor bersama — top bar + fullscreen, rail, stage,
// inspector berpanel (sheet mobile), status bar. Tes statis atas source
// + dist bila ada; perilaku fullscreen/zoom dibuktikan screenshot CDP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const STUDIOS = [
  ['csv-studio', 'CsvStudioTool.astro'],
  ['photo-editor', 'PhotoEditorTool.astro'],
  ['social-image-maker', 'SocialImageMakerTool.astro'],
  ['screenshot-studio', 'ScreenshotStudioTool.astro'],
  ['dokumen-bisnis-umkm', 'DokumenBisnisUmkmTool.astro'],
  ['pdf-atur-halaman-pro', 'PdfAturHalamanProTool.astro'],
  ['audio-joiner-silence', 'AudioJoinerSilenceTool.astro'],
];

test('EditorChrome: fullscreen + fallback expanded + zoom + shortcut', () => {
  const s = read('src/components/ui/EditorChrome.astro');
  assert.match(s, /requestFullscreen/);
  assert.match(s, /ed-expanded/, 'fallback expanded wajib ada (iPhone Safari)');
  assert.match(s, /data-ed-fullscreen/);
  assert.match(s, /data-ed-zoom-in/);
  assert.match(s, /ed-dock/, 'dock panel mobile wajib ada');
  assert.match(s, /ed-statusbar/);
  assert.match(s, /@media \(max-width: 900px\)/);
  assert.ok(!s.includes(':global(.dark)'), 'is:global tidak boleh memuat :global() literal — aturan dark tidak pernah match');
});

for (const [slug, file] of STUDIOS) {
  test(`${slug}: shell editor + rail/stage/inspector + panel sheet`, () => {
    const s = read(`src/components/tools/${file}`);
    assert.match(s, /EditorChrome/, 'wajib memakai shell bersama');
    assert.match(s, /data-editor-root/);
    assert.match(s, /ed-layout/);
    assert.match(s, /data-editor-region="rail"/);
    assert.match(s, /data-editor-region="stage"/);
    assert.match(s, /data-editor-region="inspector"/);
    const panels = [...s.matchAll(/data-editor-panel=/g)].length;
    assert.ok(panels >= 2, `panel inspector >=2, dapat ${panels}`);
  });

  test(`${slug}: dist memuat tombol layar penuh`, () => {
    const dist = join(ROOT, 'dist/tools', slug, 'index.html');
    if (!existsSync(dist)) return; // suite source-only sebelum build
    const html = readFileSync(dist, 'utf8');
    assert.match(html, /Layar penuh/);
    assert.match(html, /data-editor-root/);
  });
}

test('aturan editor-grade tercatat di AGENTS.md', () => {
  assert.match(read('AGENTS.md'), /editor-grade/);
  assert.match(read('AGENTS.md'), /fullscreen workspace/);
});
