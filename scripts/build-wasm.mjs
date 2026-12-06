#!/usr/bin/env node
// Kompilasi semua folder di wasm/tools/ menjadi public/wasm/<name>.wasm.
// Compiler per tool dibaca dari wasm/tools/<name>/tool.json ("tinygo" | "go").
// Jangan campur wasm_exec.js: Go standar dan TinyGo punya import object berbeda.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const toolsDir = path.join(root, 'wasm', 'tools');
const outDir = path.join(root, 'public', 'wasm');
mkdirSync(outDir, { recursive: true });

const tc = path.join(homedir(), '.local', 'toolchains');
const goBin = process.env.GO_BIN || (existsSync(path.join(tc, 'go', 'bin', 'go')) ? path.join(tc, 'go', 'bin', 'go') : 'go');
const tinygoBin = process.env.TINYGO_BIN || (existsSync(path.join(tc, 'tinygo', 'bin', 'tinygo')) ? path.join(tc, 'tinygo', 'bin', 'tinygo') : 'tinygo');

function run(cmd, args, opts = {}) {
  console.log('+', cmd, args.join(' '));
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
}

// Indeks pencarian harus segar sebelum search.wasm meng-embed-nya (//go:embed).
run(process.execPath, [path.join(root, 'scripts', 'build-search-index.mjs')]);

// Salin kedua glue script dengan nama berbeda.
const goroot = execFileSync(goBin, ['env', 'GOROOT'], { encoding: 'utf8' }).trim();
copyFileSync(path.join(goroot, 'lib', 'wasm', 'wasm_exec.js'), path.join(outDir, 'wasm_exec_go.js'));
const tinygoRoot = execFileSync(tinygoBin, ['env', 'TINYGOROOT'], { encoding: 'utf8' }).trim();
copyFileSync(path.join(tinygoRoot, 'targets', 'wasm_exec.js'), path.join(outDir, 'wasm_exec_tinygo.js'));
console.log('glue: wasm_exec_go.js + wasm_exec_tinygo.js');

const MIB = 1024 * 1024;
const manifest = {};
for (const name of readdirSync(toolsDir).sort()) {
  const dir = path.join(toolsDir, name);
  if (!statSync(dir).isDirectory()) continue;
  const cfg = JSON.parse(readFileSync(path.join(dir, 'tool.json'), 'utf8'));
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
    const wasmOpt = path.join(root, 'node_modules', 'binaryen', 'bin', 'wasm-opt');
    if (!existsSync(wasmOpt)) throw new Error(`${name}: wasmOpt "${cfg.wasmOpt}" diminta tapi binaryen tidak terpasang (npm i -D binaryen)`);
    const optimized = out + '.opt';
    run(wasmOpt, [out, `-${cfg.wasmOpt}`,
      '--enable-sign-ext', '--enable-mutable-globals', '--enable-nontrapping-float-to-int', '--enable-bulk-memory',
      '-o', optimized]);
    renameSync(optimized, out);
    console.log(`${name}: wasm-opt -${cfg.wasmOpt} diterapkan`);
  }
  let finalOut = out;
  if (cfg.domain || cfg.hashed) {
    // Bersihkan hash lama modul ini agar public/wasm tidak menumpuk file basi.
    for (const f of readdirSync(outDir)) {
      if (f !== name + '.wasm' && f.startsWith(name + '.') && f.endsWith('.wasm')) {
        try { (await import('node:fs')).unlinkSync(path.join(outDir, f)); } catch {}
      }
    }
    const hash = createHash('sha256').update(readFileSync(out)).digest('hex').slice(0, 8);
    const hashed = path.join(outDir, `${name}.${hash}.wasm`);
    renameSync(out, hashed);
    finalOut = hashed;
    manifest[name] = `${name}.${hash}.wasm`;
    console.log(`${name}: domain module -> ${name}.${hash}.wasm`);
  }
  const kb = statSync(finalOut).size / 1024;
  const target = cfg.gateMiB ? cfg.gateMiB * 1024 : cfg.compiler === 'tinygo' ? 500 : 5 * 1024;
  console.log(`${name}.wasm (${cfg.compiler}): ${kb.toFixed(1)} KB${kb > target ? `  WARNING melewati target ${target} KB` : ''}`);
  // Gerbang keras per modul (tool.json "gateMiB", mis. pdf-core < 21 MiB —
  // keputusan Aris 2026-12-05, lihat docs/plans/02 delta 9) menggantikan
  // batas generik 25 MiB Cloudflare.
  const gateBytes = (cfg.gateMiB ?? 25) * MIB;
  if (kb * 1024 > gateBytes) throw new Error(`${name}.wasm (${(kb / 1024).toFixed(2)} MiB) melewati gerbang keras ${cfg.gateMiB ?? 25} MiB`);
  // Gerbang Brotli (tool.json "brotliGateKB", mis. dev-lite — delta 03-05):
  // yang diunduh browser adalah ukuran terkompresi, jadi gerbangnya Brotli.
  if (cfg.brotliGateKB) {
    const brKB = brotliCompressSync(readFileSync(finalOut)).length / 1024;
    console.log(`${name}.wasm Brotli: ${brKB.toFixed(1)} KB (target ${cfg.brotliTargetKB ?? cfg.brotliGateKB} KB)`);
    if (brKB > cfg.brotliGateKB) throw new Error(`${name}.wasm Brotli ${brKB.toFixed(1)} KB melewati gerbang keras ${cfg.brotliGateKB} KB`);
  }
}
const genDir = path.join(root, 'src', 'generated');
mkdirSync(genDir, { recursive: true });
writeFileSync(path.join(genDir, 'wasm-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('wasm-manifest.json:', manifest);
