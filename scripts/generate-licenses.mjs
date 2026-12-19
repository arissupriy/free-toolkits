// /licenses.txt agregat — dibangkitkan saat build dari metadata nyata:
// dependensi npm dari node_modules/<paket>/package.json (versi terpasang +
// field license; fallback deteksi berkas LICENSE paket), modul Go dari
// wasm/go.mod (lisensi dideteksi dari berkas LICENSE di module cache),
// aset vendor/model dari public/licenses/*.txt. Yang tidak terbaca lokal
// ditulis jujur, tidak ditebak.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Deteksi keluarga lisensi dari teks LICENSE (heuristik frasa baku). */
export function detectLicense(text) {
  const t = text.slice(0, 6000);
  if (/Apache License/i.test(t)) return 'Apache-2.0';
  if (/Mozilla Public License/i.test(t)) return 'MPL-2.0';
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(t)) return 'LGPL (lihat teks lisensi)';
  if (/GNU GENERAL PUBLIC LICENSE/i.test(t)) return 'GPL (lihat teks lisensi)';
  if (/Eclipse Public License/i.test(t)) return 'EPL (lihat teks lisensi)';
  if (/Permission is hereby granted, free of charge/i.test(t)) return 'MIT';
  if (/Redistribution and use in source and binary forms/i.test(t)) {
    return /Neither the name/i.test(t) ? 'BSD-3-Clause' : 'BSD-2-Clause';
  }
  if (/Permission to use, copy, modify, and\/or distribute/i.test(t)) return 'ISC';
  return null;
}

function licenseFileIn(dir) {
  if (!existsSync(dir)) return null;
  const name = readdirSync(dir).find((f) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(f));
  return name ? join(dir, name) : null;
}

export function npmLicenses(pkg, readMeta, detectFromDir) {
  return Object.keys(pkg.dependencies ?? {}).sort().map((name) => {
    const meta = readMeta(name);
    if (!meta) return { name, version: '?', license: 'tidak terbaca lokal (node_modules absen)' };
    let license = typeof meta.license === 'string' ? meta.license
      : Array.isArray(meta.licenses) ? meta.licenses.map((l) => l.type ?? l).join(' OR ')
      : meta.license?.type;
    if (!license) license = detectFromDir(name) ?? 'tidak dinyatakan di metadata paket';
    return { name, version: meta.version ?? '?', license };
  });
}

export function goModules(goModText) {
  const mods = [];
  for (const line of goModText.split('\n')) {
    const m = line.match(/^\t(\S+)\s+(v\S+?)(\s+\/\/ indirect)?\s*$/);
    if (m) mods.push({ name: m[1], version: m[2], indirect: Boolean(m[3]) });
  }
  return mods;
}

// Path module cache Go meng-escape huruf kapital menjadi !huruf-kecil.
export function goModCachePath(cache, name, version) {
  const esc = name.replace(/[A-Z]/g, (c) => '!' + c.toLowerCase());
  return join(cache, `${esc}@${version}`);
}

function main() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const npm = npmLicenses(pkg,
    (name) => {
      const p = join(root, 'node_modules', name, 'package.json');
      return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
    },
    (name) => {
      const f = licenseFileIn(join(root, 'node_modules', name));
      return f ? detectLicense(readFileSync(f, 'utf8')) : null;
    });

  const cache = process.env.GOMODCACHE || join(homedir(), 'go/pkg/mod');
  const go = goModules(readFileSync(join(root, 'wasm/go.mod'), 'utf8')).map((m) => {
    const f = licenseFileIn(goModCachePath(cache, m.name, m.version));
    const license = f ? (detectLicense(readFileSync(f, 'utf8')) ?? 'lihat berkas LICENSE modul')
      : 'tidak terbaca lokal (module cache absen)';
    return { ...m, license };
  });

  const vendor = readdirSync(join(root, 'public/licenses')).filter((f) => f.endsWith('.txt')).sort();

  const lines = [
    'free-toolkits — lisensi komponen pihak ketiga',
    '==============================================',
    '',
    'Berkas ini dibangkitkan saat build dari metadata dependensi yang',
    'benar-benar terpasang (package.json + node_modules, wasm/go.mod +',
    'module cache Go, dan public/licenses/). Teks lisensi lengkap aset',
    'vendor ada di /licenses/<nama>.txt. Kode free-toolkits sendiri',
    'bukan bagian dari daftar ini.',
    '',
    `Dependensi JavaScript/TypeScript (${npm.length} paket runtime)`,
    '--------------------------------------------------------------',
    ...npm.map((d) => `${d.name} ${d.version} — ${d.license}`),
    '',
    `Modul Go untuk WebAssembly (${go.length} modul, termasuk tidak langsung)`,
    '--------------------------------------------------------------',
    'Go standard library — BSD-3-Clause',
    ...go.map((d) => `${d.name} ${d.version} — ${d.license}${d.indirect ? ' (tidak langsung)' : ''}`),
    '',
    `Aset vendor & model (${vendor.length} berkas teks lisensi)`,
    '--------------------------------------------------------------',
    ...vendor.map((f) => `/licenses/${f}`),
    '',
  ];
  writeFileSync(join(root, 'public/licenses.txt'), lines.join('\n'));
  console.log(`licenses.txt: ${npm.length} paket npm + ${go.length} modul Go + ${vendor.length} aset vendor`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
