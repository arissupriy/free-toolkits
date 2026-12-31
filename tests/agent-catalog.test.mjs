// Katalog skema agent (WebMCP Fase 0): dibangkitkan dinamis dari registry,
// jujur soal status eksposur. Jalankan: node --test tests/agent-catalog.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAgentCatalog, classifyAgentTool, PILOT_SLUGS } from '../scripts/generate-agent-catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(join(root, 'src/lib/site.ts'), 'utf8')
  .match(/export const SITE = '([^']+)'/)?.[1];
const slugs = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
const registry = slugs.map((slug) => ({
  slug, ...JSON.parse(readFileSync(join(root, `src/content/tools/${slug}.json`), 'utf8')),
}));
const enOverlay = Object.fromEntries(slugs.map((slug) => [slug,
  JSON.parse(readFileSync(join(root, `src/content/tools-en/${slug}.json`), 'utf8'))]));

before(() => {
  execFileSync('node', ['scripts/generate-agent-catalog.mjs'], { cwd: root, stdio: 'pipe' });
  execFileSync('node', ['scripts/generate-sitemap.mjs'], { cwd: root, stdio: 'pipe' });
});

test('katalog ID+EN: semua tool registry tepat sekali, hitungan dinamis', () => {
  for (const [file, locale] of [['public/agent-tools.json', 'id'], ['public/en/agent-tools.json', 'en']]) {
    assert.ok(existsSync(join(root, file)), `${file} harus dibangkitkan`);
    const cat = JSON.parse(readFileSync(join(root, file), 'utf8'));
    assert.equal(cat.locale, locale);
    assert.equal(cat.counts.tools, slugs.length);
    assert.equal(cat.tools.length, slugs.length);
    assert.equal(new Set(cat.tools.map((t) => t.slug)).size, slugs.length);
    assert.equal(cat.counts.pilot, PILOT_SLUGS.length + 1); // + Arena AI (enam fungsi arena_*)
    assert.equal(cat.counts.pilot + cat.counts.catalogOnly + cat.counts.notExposed, slugs.length);
    for (const t of cat.tools) {
      assert.equal(t.url, `${site}${locale === 'en' ? '/en' : ''}/tools/${t.slug}/`);
      assert.ok(t.agent.description.length <= 500, `${t.slug} deskripsi agent >500`);
      if (t.agent.action) assert.ok(t.agent.action.length <= 30, `${t.slug} nama aksi >30`);
    }
  }
});

test('pilot 10-20 tool teks/formulir: skema presisi + anotasi aman', () => {
  assert.ok(PILOT_SLUGS.length >= 10 && PILOT_SLUGS.length <= 20);
  const cat = buildAgentCatalog({ site, tools: registry, locale: 'id' });
  for (const slug of PILOT_SLUGS) {
    const t = cat.tools.find((x) => x.slug === slug);
    assert.ok(t, `${slug} hilang`);
    assert.ok(['teks', 'formulir'].includes(t.inputClass), `${slug} bukan teks/formulir`);
    assert.equal(t.agent.status, 'webmcp-pilot');
    assert.equal(t.agent.executableViaWebMcp, true);
    assert.equal(t.agent.schemaLevel, 'precise');
    assert.equal(t.agent.inputSchema.type, 'object');
    assert.equal(t.agent.outputSchema.type, 'object');
    assert.equal(t.agent.annotations.readOnlyHint, true);
    assert.equal(t.agent.annotations.consequentialHint, false);
    for (const [name, p] of Object.entries(t.agent.inputSchema.properties)) {
      assert.ok(name.length <= 30);
      assert.ok((p.description ?? '').length <= 150, `${slug}.${name} deskripsi parameter >150`);
    }
  }
});

test('batas eksposur: Lab/kamera/perangkat/kripto-rahasia tidak diekspos', () => {
  const bySlug = new Map(registry.map((t) => [t.slug, t]));
  for (const slug of ['aes-gcm-encryptor', 'password-generator', 'key-pair-generator',
    'bip39-mnemonic-generator', 'totp-generator', 'shamir-secret', 'jwt-signer',
    'pembaca-nik', 'format-npwp-kk']) {
    assert.equal(classifyAgentTool(bySlug.get(slug)).status, 'not-exposed', slug);
  }
  for (const t of registry.filter((x) => ['simulasi', 'kamera', 'perangkat'].includes(x.input))) {
    assert.equal(classifyAgentTool(t).status, 'not-exposed', t.slug);
    assert.equal(classifyAgentTool(t).executableViaWebMcp, false, t.slug);
  }
});

test('file: katalog-saja, base64 berplafon + ringkasan, belum executable', () => {
  const cat = buildAgentCatalog({ site, tools: registry, locale: 'en', enOverlay });
  const files = cat.tools.filter((t) => t.inputClass === 'file');
  assert.ok(files.length > 0);
  for (const t of files) {
    assert.equal(t.agent.status, 'catalog-only', t.slug);
    assert.equal(t.agent.executableViaWebMcp, false, t.slug);
    assert.ok(t.agent.limits.maxFileBytes > 0 && t.agent.limits.maxFileBytes <= 2_000_000);
    assert.ok(t.agent.limits.maxOutputChars <= 1500);
  }
  // Judul EN dari overlay, bukan registry ID.
  const sample = cat.tools.find((t) => t.slug === 'json-format');
  assert.equal(sample.title, enOverlay['json-format'].title);
});

test('llms.txt ID+EN menunjuk katalog skema agent', () => {
  assert.ok(readFileSync(join(root, 'public/llms.txt'), 'utf8').includes(`${site}/agent-tools.json`));
  assert.ok(readFileSync(join(root, 'public/en/llms.txt'), 'utf8').includes(`${site}/en/agent-tools.json`));
});
