#!/usr/bin/env node
// Kompilasi folder di wasm/tools/ menjadi public/wasm/<name>.wasm.
// Compiler per tool dibaca dari wasm/tools/<name>/tool.json ("tinygo" | "go").
// Jangan campur wasm_exec.js: Go standar dan TinyGo punya import object berbeda.
//
// Cache inkremental (2026-12-15): modul yang inputnya tidak berubah dilewati.
// Kunci cache = hash isi: source modul + pkg bersama yang benar-benar
// diimpor (transitif) + go.mod/go.sum + tool.json + versi compiler +
// versi/flag wasm-opt + isi skrip ini. search.wasm ikut meng-hash
// index.bin hasil build-search-index, jadi perubahan registri pencarian
// otomatis membangun ulang search saja. Cache di .cache/ (tidak di-commit);
// output lama hanya dipakai bila sha256-nya cocok dengan catatan cache.
// Paksa bangun semua: node scripts/build-wasm.mjs --force
// (gerbang milestone). Lihat status tanpa membangun: --check.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const toolsDir = path.join(root, 'wasm', 'tools');
const pkgDir = path.join(root, 'wasm', 'pkg');
const outDir = path.join(root, 'public', 'wasm');
const cacheFile = path.join(root, '.cache', 'wasm-build-cache.json');

const tc = path.join(homedir(), '.local', 'toolchains');
const goBin = process.env.GO_BIN || (existsSync(path.join(tc, 'go', 'bin', 'go')) ? path.join(tc, 'go', 'bin', 'go') : 'go');
const tinygoBin = process.env.TINYGO_BIN || (existsSync(path.join(tc, 'tinygo', 'bin', 'tinygo')) ? path.join(tc, 'tinygo', 'bin', 'tinygo') : 'tinygo');
const wasmOptBin = path.join(root, 'node_modules', 'binaryen', 'bin', 'wasm-opt');

function run(cmd, args, opts = {}) {
  console.log('+', cmd, args.join(' '));
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
}
function versionOf(cmd, args) {
  try { return execFileSync(cmd, args, { encoding: 'utf8' }).trim().split('\n')[0]; }
  catch { return `${cmd} (versi tidak terbaca)`; }
}

// --- Hash input -------------------------------------------------------------
function hashFileInto(h, label, file) {
  h.update(label); h.update('\0');
  h.update(readFileSync(file)); h.update('\0');
}
function walkFiles(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, base, out);
    else if (!e.name.endsWith('_test.go')) out.push(path.relative(base, p));
  }
  return out;
}
// Paket pkg/ yang diimpor modul, transitif antar-paket lokal.
export function localPkgDeps(name) {
  const seen = new Set();
  const queue = [path.join(toolsDir, name)];
  const re = /fee-toolkits\/wasm\/pkg\/([A-Za-z0-9_-]+)/g;
  while (queue.length) {
    const dir = queue.pop();
    for (const rel of walkFiles(dir)) {
      if (!rel.endsWith('.go')) continue;
      const src = readFileSync(path.join(dir, rel), 'utf8');
      for (const m of src.matchAll(re)) {
        if (!seen.has(m[1])) { seen.add(m[1]); queue.push(path.join(pkgDir, m[1])); }
      }
    }
  }
  return [...seen].sort();
}
let compilerVersions = null;
function versions() {
  if (!compilerVersions) compilerVersions = {
    go: versionOf(goBin, ['version']),
    tinygo: versionOf(tinygoBin, ['version']),
    wasmOpt: existsSync(wasmOptBin) ? versionOf(wasmOptBin, ['--version']) : 'tidak terpasang',
    script: createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
  };
  return compilerVersions;
}
export function moduleInputHash(name, cfg) {
  const h = createHash('sha256');
  const v = versions();
  h.update(JSON.stringify({
    compiler: cfg.compiler,
    compilerVersion: cfg.compiler === 'go' ? v.go : v.tinygo,
    wasmOpt: cfg.wasmOpt ? `${cfg.wasmOpt}|${v.wasmOpt}|sign-ext,mutable-globals,nontrapping-float-to-int,bulk-memory` : null,
    script: v.script,
    goflags: process.env.GOFLAGS ?? '',
  }));
  for (const f of ['go.mod', 'go.sum']) hashFileInto(h, `wasm/${f}`, path.join(root, 'wasm', f));
  const dir = path.join(toolsDir, name);
  for (const rel of walkFiles(dir)) hashFileInto(h, `tools/${name}/${rel}`, path.join(dir, rel));
  for (const pkg of localPkgDeps(name)) {
    const pd = path.join(pkgDir, pkg);
    for (const rel of walkFiles(pd)) hashFileInto(h, `pkg/${pkg}/${rel}`, path.join(pd, rel));
  }
  return h.digest('hex');
}
function loadCache() {
  try { return JSON.parse(readFileSync(cacheFile, 'utf8')); } catch { return {}; }
}
function saveCache(cache) {
  mkdirSync(path.dirname(cacheFile), { recursive: true });
  const tmp = cacheFile + '.tmp';
  writeFileSync(tmp, JSON.stringify(cache, null, 2) + '\n');
  renameSync(tmp, cacheFile);
}

// --- Build ------------------------------------------------------------------
function main() {
  const force = process.argv.includes('--force') || process.env.FTK_WASM_FORCE === '1';
  const checkOnly = process.argv.includes('--check');
  const t0 = Date.now();
  mkdirSync(outDir, { recursive: true });

  // Indeks pencarian harus segar sebelum search.wasm meng-embed-nya (//go:embed).
  // index.bin ikut ter-hash, jadi search hanya dibangun ulang bila indeks berubah.
  run(process.execPath, [path.join(root, 'scripts', 'build-search-index.mjs')]);

  // Salin kedua glue script dengan nama berbeda.
  const goroot = execFileSync(goBin, ['env', 'GOROOT'], { encoding: 'utf8' }).trim();
  copyFileSync(path.join(goroot, 'lib', 'wasm', 'wasm_exec.js'), path.join(outDir, 'wasm_exec_go.js'));
  const tinygoRoot = execFileSync(tinygoBin, ['env', 'TINYGOROOT'], { encoding: 'utf8' }).trim();
  copyFileSync(path.join(tinygoRoot, 'targets', 'wasm_exec.js'), path.join(outDir, 'wasm_exec_tinygo.js'));
  console.log('glue: wasm_exec_go.js + wasm_exec_tinygo.js');

  const MIB = 1024 * 1024;
  const manifest = {};
  const cache = loadCache();
  let built = 0, skipped = 0;
  for (const name of readdirSync(toolsDir).sort()) {
    const dir = path.join(toolsDir, name);
    if (!statSync(dir).isDirectory()) continue;
    const cfg = JSON.parse(readFileSync(path.join(dir, 'tool.json'), 'utf8'));
    const inputHash = moduleInputHash(name, cfg);
    const entry = cache[name];
    const cachedOut = entry ? path.join(outDir, entry.output) : null;
    const cacheHit = !force && entry && entry.inputHash === inputHash && existsSync(cachedOut)
      && createHash('sha256').update(readFileSync(cachedOut)).digest('hex') === entry.outputHash;
    if (checkOnly) {
      console.log(`${name}: ${cacheHit ? 'LEWATI (cache)' : 'BANGUN'} input=${inputHash.slice(0, 12)}`);
      if (cfg.domain || cfg.hashed) manifest[name] = entry?.output ?? '(belum ada)';
      continue;
    }
    const tMod = Date.now();
    let finalOut;
    if (cacheHit) {
      finalOut = cachedOut;
      skipped++;
      console.log(`${name}: dilewati (cache, input tidak berubah) -> ${entry.output}`);
    } else {
      built++;
      const out = path.join(outDir, `${name}.wasm`);
      if (cfg.compiler === 'go') {
        run(goBin, ['build', '-trimpath', '-ldflags=-s -w', '-o', out, `./tools/${name}`],
          { cwd: path.join(root, 'wasm'), env: { ...process.env, GOOS: 'js', GOARCH: 'wasm' } });
      } else if (cfg.compiler === 'tinygo') {
        run(tinygoBin, ['build', '-o', out, '-target', 'wasm', '-no-debug', '-opt=z', `./tools/${name}`],
          { cwd: path.join(root, 'wasm') });
      } else {
        throw new Error(`${name}: compiler tidak dikenal "${cfg.compiler}"`);
      }
      // Post-proses wasm-opt (tool.json "wasmOpt": "O2"|"Os"|"Oz") — dibutuhkan
      // pdf-core agar lolos gerbang 21 MiB. PENTING: hanya flag fitur eksplisit
      // yang dipakai Go; --all-features membuat Binaryen menulis import section
      // yang ditolak V8 ("unknown import kind"). Terverifikasi via harness Node.
      if (cfg.wasmOpt) {
        if (!existsSync(wasmOptBin)) throw new Error(`${name}: wasmOpt "${cfg.wasmOpt}" diminta tapi binaryen tidak terpasang (npm i -D binaryen)`);
        const optimized = out + '.opt';
        run(wasmOptBin, [out, `-${cfg.wasmOpt}`,
          '--enable-sign-ext', '--enable-mutable-globals', '--enable-nontrapping-float-to-int', '--enable-bulk-memory',
          '-o', optimized]);
        renameSync(optimized, out);
        console.log(`${name}: wasm-opt -${cfg.wasmOpt} diterapkan`);
      }
      finalOut = out;
      if (cfg.domain || cfg.hashed) {
        // Bersihkan hash lama modul ini agar public/wasm tidak menumpuk file basi.
        for (const f of readdirSync(outDir)) {
          if (f !== name + '.wasm' && f.startsWith(name + '.') && f.endsWith('.wasm')) {
            try { unlinkSync(path.join(outDir, f)); } catch {}
          }
        }
        const hash = createHash('sha256').update(readFileSync(out)).digest('hex').slice(0, 8);
        const hashed = path.join(outDir, `${name}.${hash}.wasm`);
        renameSync(out, hashed);
        finalOut = hashed;
        console.log(`${name}: domain module -> ${name}.${hash}.wasm`);
      }
    }
    if (cfg.domain || cfg.hashed) manifest[name] = path.basename(finalOut);
    const kb = statSync(finalOut).size / 1024;
    const target = cfg.gateMiB ? cfg.gateMiB * 1024 : cfg.compiler === 'tinygo' ? 500 : 5 * 1024;
    console.log(`${name}.wasm (${cfg.compiler}): ${kb.toFixed(1)} KB${kb > target ? `  WARNING melewati target ${target} KB` : ''} [${((Date.now() - tMod) / 1000).toFixed(1)}s]`);
    // Gerbang keras per modul (tool.json "gateMiB", mis. pdf-core < 21 MiB —
    // keputusan Aris 2026-12-05, lihat docs/plans/02 delta 9) menggantikan
    // batas generik 25 MiB Cloudflare.
    const gateBytes = (cfg.gateMiB ?? 25) * MIB;
    if (kb * 1024 > gateBytes) throw new Error(`${name}.wasm (${(kb / 1024).toFixed(2)} MiB) melewati gerbang keras ${cfg.gateMiB ?? 25} MiB`);
    // Gerbang Brotli (tool.json "brotliGateKB", mis. dev-lite — delta 03-05):
    // yang diunduh browser adalah ukuran terkompresi, jadi gerbangnya Brotli.
    // Pada cache hit byte-nya terbukti identik (sha256), gerbang sudah lolos
    // saat dibangun; tidak diulang.
    if (cfg.brotliGateKB && !cacheHit) {
      const brKB = brotliCompressSync(readFileSync(finalOut)).length / 1024;
      console.log(`${name}.wasm Brotli: ${brKB.toFixed(1)} KB (target ${cfg.brotliTargetKB ?? cfg.brotliGateKB} KB)`);
      if (brKB > cfg.brotliGateKB) throw new Error(`${name}.wasm Brotli ${brKB.toFixed(1)} KB melewati gerbang keras ${cfg.brotliGateKB} KB`);
    }
    cache[name] = {
      inputHash,
      output: path.basename(finalOut),
      outputHash: createHash('sha256').update(readFileSync(finalOut)).digest('hex'),
    };
    saveCache(cache);
  }
  if (checkOnly) return;
  const genDir = path.join(root, 'src', 'generated');
  mkdirSync(genDir, { recursive: true });
  writeFileSync(path.join(genDir, 'wasm-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('wasm-manifest.json:', manifest);
  console.log(`build-wasm selesai: ${built} dibangun, ${skipped} dilewati (cache), total ${((Date.now() - t0) / 1000).toFixed(1)}s${force ? ' [--force]' : ''}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
