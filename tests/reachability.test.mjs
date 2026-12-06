// Tes logika Pemeriksa Keterjangkauan Situs (#171).
// Semua fetch di-inject (mock), jadi tidak ada request jaringan sungguhan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTargetUrl,
  probeReachability,
  probeRedirect,
  probeFavicon,
  queryDoH,
  queryInternetDB,
  buildCurlCommand,
} from '../src/lib/sec-pipeline/reachability.ts';

test('normalizeTargetUrl: tambah https://, tolak skema lain & kredensial', () => {
  const a = normalizeTargetUrl('example.com');
  assert.equal(a.ok, true);
  if (a.ok) {
    assert.equal(a.value.url, 'https://example.com/');
    assert.equal(a.value.wasNormalized, true);
  }
  const b = normalizeTargetUrl('http://situs.test:8080/jalan?x=1');
  assert.equal(b.ok, true);
  if (b.ok) assert.equal(b.value.wasNormalized, false);
  assert.equal(normalizeTargetUrl('').ok, false);
  assert.equal(normalizeTargetUrl('ftp://example.com').ok, false);
  assert.equal(normalizeTargetUrl('https://user:pass@example.com').ok, false);
  assert.equal(normalizeTargetUrl('javascript:alert(1)').ok, false);
  const spaced = normalizeTargetUrl('  example.com  ');
  assert.equal(spaced.ok, true);
  if (spaced.ok) assert.equal(spaced.value.url, 'https://example.com/');
});

test('probeReachability: 2 percobaan, tercepat menang; opsi no-cors + omit dipakai', async () => {
  const seen = [];
  let call = 0;
  const fakeFetch = async (_url, init) => {
    seen.push(init ?? {});
    call += 1;
    if (call === 1) {
      await new Promise((r) => setTimeout(r, 30));
      return { type: 'opaque' };
    }
    await new Promise((r) => setTimeout(r, 5));
    return { type: 'opaque' };
  };
  const res = await probeReachability('https://example.com/', { fetchImpl: fakeFetch });
  assert.equal(res.up, true);
  assert.ok(res.ms !== null && res.ms < 30, `ms tercepat < 30, dapat ${res.ms}`);
  assert.equal(res.attempts.length, 2);
  assert.equal(seen.length, 2);
  for (const init of seen) {
    assert.equal(init.method, 'HEAD');
    assert.equal(init.mode, 'no-cors');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert.equal(init.cache, 'no-store');
  }
});

test('probeReachability: semua percobaan gagal -> down', async () => {
  const res = await probeReachability('https://down.test/', {
    fetchImpl: async () => { throw new Error('Failed to fetch'); },
  });
  assert.deepEqual(res, { up: false, ms: null, attempts: [null, null] });
});

test('probeReachability: timeout 8 detik via AbortController (signal diteruskan)', async () => {
  let gotSignal;
  const res = await probeReachability('https://lambat.test/', {
    timeoutMs: 50,
    attempts: 1,
    fetchImpl: async (_u, init) => {
      gotSignal = init?.signal;
      await new Promise((_, rej) => {
        init?.signal?.addEventListener('abort', () => rej(new Error('aborted')));
      });
      return { type: 'opaque' };
    },
  });
  assert.equal(res.up, false);
  assert.ok(gotSignal instanceof AbortSignal);
});

test('probeRedirect: opaqueredirect = ada redirect; resolve lain = tidak; reject = tidak bisa dipastikan', async () => {
  const seen = [];
  const redir = await probeRedirect('https://example.com/', {
    fetchImpl: async (u, init) => {
      seen.push(init);
      return { type: 'opaqueredirect' };
    },
  });
  assert.deepEqual(redir, { redirect: true, checked: true });
  // mode HARUS cors (no-cors + manual throw di browser nyata — lihat lib).
  assert.equal(seen[0].mode, 'cors');
  assert.equal(seen[0].redirect, 'manual');
  assert.equal(seen[0].credentials, 'omit');
  const biasa = await probeRedirect('https://example.com/', {
    fetchImpl: async () => ({ type: 'cors' }),
  });
  assert.deepEqual(biasa, { redirect: false, checked: true });
  const gagal = await probeRedirect('https://down.test/', {
    fetchImpl: async () => { throw new Error('x'); },
  });
  assert.deepEqual(gagal, { redirect: false, checked: false });
});

test('probeFavicon: onload -> ada + dimensi; onerror -> tidak ada', async () => {
  const ok = await probeFavicon('https://example.com', {
    newImage: () => {
      const img = { naturalWidth: 32, naturalHeight: 32 };
      let onload = null;
      Object.defineProperty(img, 'onload', { set: (f) => { onload = f; } });
      Object.defineProperty(img, 'src', {
        set: () => { setTimeout(() => onload?.(), 0); },
      });
      return img;
    },
  });
  assert.deepEqual(ok, { exists: true, width: 32, height: 32 });

  const tidak = await probeFavicon('https://example.com', {
    newImage: () => {
      const img = {};
      let onerror = null;
      Object.defineProperty(img, 'onerror', { set: (f) => { onerror = f; } });
      Object.defineProperty(img, 'src', {
        set: () => { setTimeout(() => onerror?.(), 0); },
      });
      return img;
    },
  });
  assert.deepEqual(tidak, { exists: false, width: null, height: null });
});

test('queryDoH: Cloudflare dulu; fallback ke Google bila CF gagal; NXDOMAIN dikenali', async () => {
  const cfBody = {
    Status: 0,
    Answer: [
      { name: 'example.com.', type: 1, TTL: 300, data: '93.184.216.34' },
      { name: 'example.com.', type: 1, TTL: 300, data: '93.184.216.35' },
    ],
  };
  const urls = [];
  const res = await queryDoH('example.com', 'A', {
    fetchImpl: async (u) => {
      urls.push(u);
      return { ok: true, json: async () => cfBody };
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.source, 'cloudflare');
  assert.equal(res.status, 0);
  assert.equal(res.answers.length, 2);
  assert.equal(res.answers[0].data, '93.184.216.34');
  assert.ok(urls[0].startsWith('https://cloudflare-dns.com/dns-query?name=example.com&type=1'));

  const nx = await queryDoH('tidak-ada.test', 'A', {
    fetchImpl: async () => ({ ok: true, json: async () => ({ Status: 3 }) }),
  });
  assert.equal(nx.ok, true);
  assert.equal(nx.status, 3);
  assert.equal(nx.answers.length, 0);

  let calls = 0;
  const fb = await queryDoH('example.com', 'AAAA', {
    fetchImpl: async (u) => {
      calls += 1;
      if (u.includes('cloudflare-dns.com')) throw new Error('CF down');
      return { ok: true, json: async () => ({ Status: 0, Answer: [] }) };
    },
  });
  assert.equal(fb.ok, true);
  assert.equal(fb.source, 'google');
  assert.equal(calls, 2);
});

test('queryInternetDB: 200 -> data; 404 -> null; gagal -> null', async () => {
  const ok = await queryInternetDB('93.184.216.34', {
    fetchImpl: async (u) => {
      assert.ok(u.startsWith('https://internetdb.shodan.io/93.184.216.34'));
      return {
        ok: true,
        json: async () => ({
          ip: '93.184.216.34',
          ports: [80, 443],
          hostnames: ['example.com'],
          cpes: ['cpe:/a:apache:http_server:2.4'],
          tags: ['cloud'],
          vulns: ['CVE-2021-12345'],
        }),
      };
    },
  });
  assert.deepEqual(ok, {
    ip: '93.184.216.34',
    ports: [80, 443],
    hostnames: ['example.com'],
    cpes: ['cpe:/a:apache:http_server:2.4'],
    tags: ['cloud'],
    vulns: ['CVE-2021-12345'],
  });
  const notFound = await queryInternetDB('10.0.0.1', {
    fetchImpl: async () => ({ ok: false, status: 404 }),
  });
  assert.equal(notFound, null);
  const err = await queryInternetDB('10.0.0.1', {
    fetchImpl: async () => { throw new Error('net'); },
  });
  assert.equal(err, null);
});

test('buildCurlCommand: escape tanda petik tunggal', () => {
  assert.equal(buildCurlCommand('https://example.com/'), "curl -sIL 'https://example.com/'");
  assert.equal(
    buildCurlCommand("https://example.com/a'b"),
    "curl -sIL 'https://example.com/a'\\''b'"
  );
});
