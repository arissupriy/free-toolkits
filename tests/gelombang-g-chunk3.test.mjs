// Tes chunk 3 Gelombang G-poles: metadata input registry + tanggal tambah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = join(root, 'src/content/tools');
const slugs = readdirSync(toolsDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
const registry = slugs.map((slug) => ({ slug, ...JSON.parse(readFileSync(join(toolsDir, `${slug}.json`), 'utf8')) }));
const INPUTS = ['file', 'teks', 'formulir', 'kamera', 'perangkat', 'simulasi'];

test('metadata input: setiap tool terklasifikasi satu tipe masukan utama yang sah', () => {
  for (const t of registry) assert.ok(INPUTS.includes(t.input), `${t.slug}: input "${t.input}" tidak sah`);
  // Setiap tipe benar-benar terpakai (bukan enum mati).
  for (const kind of INPUTS) assert.ok(registry.some((t) => t.input === kind), `tipe ${kind} tidak terpakai`);
  // Lab selalu simulasi; tool berkonfigurasi image/pdf selalu file.
  for (const t of registry) {
    if (t.category === 'Lab Keamanan') assert.equal(t.input, 'simulasi', t.slug);
    // base64-to-image memakai pipeline image tapi masukan utamanya teks base64.
    if ((t.image || t.pdf) && t.slug !== 'base64-to-image') assert.equal(t.input, 'file', t.slug);
  }
});

test('tool-dates.json: tepat satu tanggal tambah per tool registry', () => {
  const dates = JSON.parse(readFileSync(join(root, 'src/generated/tool-dates.json'), 'utf8'));
  assert.deepEqual(Object.keys(dates).sort(), [...slugs].sort());
  for (const [slug, d] of Object.entries(dates)) assert.match(d, /^\d{4}-\d{2}-\d{2}$/, slug);
});

import { detectLicense, goModules, npmLicenses } from '../scripts/generate-licenses.mjs';

test('licenses.txt: setiap dependensi runtime + modul Go terdaftar dengan versi', () => {
  const txt = readFileSync(join(root, 'public/licenses.txt'), 'utf8');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const name of Object.keys(pkg.dependencies)) assert.ok(txt.includes(`${name} `), `${name} hilang`);
  for (const m of goModules(readFileSync(join(root, 'wasm/go.mod'), 'utf8'))) {
    assert.ok(txt.includes(`${m.name} ${m.version}`), `${m.name} hilang`);
  }
  for (const f of readdirSync(join(root, 'public/licenses'))) {
    assert.ok(txt.includes(`/licenses/${f}`), `${f} hilang`);
  }
});

test('deteksi lisensi dari teks LICENSE + fallback metadata jujur', () => {
  assert.equal(detectLicense('Permission is hereby granted, free of charge, to any person'), 'MIT');
  assert.equal(detectLicense('Apache License\nVersion 2.0'), 'Apache-2.0');
  assert.equal(detectLicense('Redistribution and use in source and binary forms'), 'BSD-2-Clause');
  assert.equal(detectLicense('teks acak'), null);
  const rows = npmLicenses({ dependencies: { a: '1', b: '1' } },
    (n) => (n === 'a' ? { version: '1.2.3' } : null), () => null);
  assert.equal(rows[0].license, 'tidak dinyatakan di metadata paket');
  assert.match(rows[1].license, /tidak terbaca lokal/);
});

test('benchmark.json: bertanggal, ber-perangkat, median konsisten dengan jalan mentah', () => {
  const data = JSON.parse(readFileSync(join(root, 'src/data/benchmark.json'), 'utf8'));
  assert.ok(data.tanggal && data.tanggalIso, 'tanggal ukur wajib ada');
  assert.ok(data.perangkat.cpu && data.browser.versi, 'perangkat/browser wajib dinyatakan');
  assert.ok(data.hasil.length >= 4);
  for (const h of data.hasil) {
    const sorted = [...h.runs].sort((a, b) => a - b);
    assert.equal(h.medianMs, sorted[Math.floor(sorted.length / 2)], `${h.id}: median harus dari jalan mentah`);
    assert.ok(h.medianMs > 0);
  }
});
