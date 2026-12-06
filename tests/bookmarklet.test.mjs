// Tes bookmarklet "Salin Header Halaman Ini" (#151).
// Menjalankan sumber bookmarklet di konteks vm dengan stub browser
// (fetch, clipboard, window, document) dan menegaskan perilaku:
// sukses menyalin header + membuka tool, gagal fetch -> alert tanpa buka,
// clipboard ditolak -> fallback textarea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rawSrc = readFileSync(join(root, 'src/lib/bookmarklet/headers-bookmarklet.js'), 'utf8');
const SITE = 'https://free-toolkits.aristengahan.workers.dev';
const src = rawSrc.replaceAll('__SITE__', SITE);
const TOOL_URL = `${SITE}/tools/headers-audit/?source=bookmarklet`;

// Header palsu dengan urutan yang ditentukan (mirip response.headers.forEach).
function fakeHeaders(pairs) {
  return {
    forEach(fn) {
      for (const [name, value] of pairs) fn(value, name);
    },
  };
}

function makeCtx({ fetchImpl, clipboardImpl, execCommandImpl } = {}) {
  const calls = { alerts: [], opened: [], copied: [], prompts: [], execCommands: 0, consoleLogs: [] };
  const sandbox = {
    location: { href: 'https://situs-contoh.test/halaman' },
    fetch: fetchImpl ?? (async () => ({
      headers: fakeHeaders([
        ['content-type', 'text/html; charset=utf-8'],
        ['x-contoh', 'ya'],
        ['strict-transport-security', 'max-age=31536000'],
      ]),
    })),
    navigator: {
      clipboard: {
        writeText: clipboardImpl ?? (async (t) => { calls.copied.push(t); }),
      },
    },
    document: {
      createElement: () => ({ style: {}, value: '', select() {} }),
      body: { appendChild() {}, removeChild() {} },
      execCommand: execCommandImpl ?? (() => { calls.execCommands += 1; return true; }),
    },
    alert: (m) => { calls.alerts.push(m); },
    console: { log: (...a) => { calls.consoleLogs.push(a); } },
  };
  sandbox.window = sandbox;
  sandbox.window.open = (url, target) => { calls.opened.push({ url, target }); };
  sandbox.window.prompt = (msg, def) => { calls.prompts.push({ msg, def }); return def; };
  vm.createContext(sandbox);
  return { sandbox, calls };
}

async function runBookmarklet(sandbox) {
  const result = vm.runInContext(src, sandbox);
  await result; // IIFE async
}

test('sumber bookmarklet: tanpa console.log, tanpa fetch absolut, placeholder SITE ada', () => {
  assert.ok(!rawSrc.includes('console.'), 'bookmarklet tidak boleh log ke console');
  assert.ok(rawSrc.includes('__SITE__'), 'placeholder __SITE__ harus ada untuk diganti saat render');
  assert.ok(rawSrc.includes("credentials: 'same-origin'"), 'fetch harus same-origin');
  assert.ok(rawSrc.includes('?source=bookmarklet'), 'URL tool harus membawa ?source=bookmarklet');
  assert.ok(!rawSrc.includes('http://') && !rawSrc.includes('https://'), 'sumber tidak boleh mengandung URL absolut (kecuali placeholder)');
  assert.ok(rawSrc.includes('location.href'), 'fetch harus ke halaman yang sedang dibuka');
});

test('sukses: header disalin ke clipboard dalam format Name: value, lalu tool dibuka', async () => {
  const { sandbox, calls } = makeCtx();
  await runBookmarklet(sandbox);
  assert.equal(calls.copied.length, 1);
  assert.equal(
    calls.copied[0],
    'content-type: text/html; charset=utf-8\nx-contoh: ya\nstrict-transport-security: max-age=31536000'
  );
  assert.equal(calls.alerts.length, 0);
  assert.deepEqual(calls.opened, [{ url: TOOL_URL, target: '_blank' }]);
  assert.equal(calls.consoleLogs.length, 0);
});

test('fetch gagal: alert jelas, clipboard tidak dipakai, tool tidak dibuka', async () => {
  const { sandbox, calls } = makeCtx({
    fetchImpl: async () => { throw new Error('NetworkError'); },
  });
  await runBookmarklet(sandbox);
  assert.equal(calls.alerts.length, 1);
  assert.match(calls.alerts[0], /tidak bisa mengambil header/i);
  assert.match(calls.alerts[0], /NetworkError/);
  assert.match(calls.alerts[0], /Cara manual/);
  assert.equal(calls.copied.length, 0);
  assert.equal(calls.opened.length, 0);
});

test('clipboard ditolak: fallback textarea + execCommand, tool tetap dibuka', async () => {
  const { sandbox, calls } = makeCtx({
    clipboardImpl: async () => { throw new Error('denied'); },
  });
  await runBookmarklet(sandbox);
  assert.equal(calls.copied.length, 0);
  assert.equal(calls.execCommands, 1);
  assert.equal(calls.alerts.length, 0);
  assert.deepEqual(calls.opened, [{ url: TOOL_URL, target: '_blank' }]);
});

test('header kosong: alert, tool tidak dibuka', async () => {
  const { sandbox, calls } = makeCtx({
    fetchImpl: async () => ({ headers: fakeHeaders([]) }),
  });
  await runBookmarklet(sandbox);
  assert.equal(calls.alerts.length, 1);
  assert.match(calls.alerts[0], /tidak mengembalikan header/i);
  assert.equal(calls.opened.length, 0);
});

test('href javascript: yang dirender: decode kembali ke sumber yang sama', () => {
  const href = 'javascript:' + encodeURIComponent(src);
  assert.ok(href.startsWith('javascript:'), 'href harus diawali javascript:');
  assert.equal(decodeURIComponent(href.slice('javascript:'.length)), src);
  // Karakter yang memecahkan URL javascript: tidak boleh muncul mentah di sumber.
  assert.ok(!src.includes('\u2028') && !src.includes('\u2029'), 'tanpa line separator unicode');
});
