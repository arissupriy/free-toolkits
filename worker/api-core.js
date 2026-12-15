// Inti Worker API Game Nusantara GAM-3 (fondasi §5.2/§6):
// sinkronisasi save kode anonim di atas D1. JS polos tanpa
// bundler: deploy.py mengunggah api.js (entry, default export
// saja — workerd menolak named export non-handler, terbukti
// wrangler dev lokal) + api-core.js sebagai modul pendamping.
// Server = brankas blob opak: tidak men-dekompresi, tidak
// menjalankan logika game (spike GAM-0: gzip server dihindari).
//
// Kontrak /api/* (semua JSON, no-store + nosniff):
//   GET    /api/health                 publik, tanpa DB
//   GET    /api/auth/session           status + sitekey Turnstile
//   POST   /api/auth/create            {turnstileToken} -> kode sekali tampil + sesi
//   POST   /api/auth/redeem            {code, turnstileToken} -> sesi
//   POST   /api/auth/pair              {turnstileToken} (login) -> kode pairing 10 mnt
//   POST   /api/auth/pair/redeem       {pairCode, turnstileToken} -> sesi
//   POST   /api/auth/logout            hapus sesi + cookie
//   GET    /api/saves                  metadata save akun
//   GET    /api/saves/:gameId          blob + metadata / null
//   PUT    /api/saves/:gameId          {blob,saveVersion,clientSavedAtMs,deviceId,baseVersion}
//   DELETE /api/saves/:gameId          hapus satu save (berjenjang 1)
//   GET    /api/account/export         unduh JSON data akun
//   POST   /api/account/delete-saves   {confirm} hapus semua save (berjenjang 2)
//   POST   /api/account/delete         {code} re-autentikasi, hapus akun (berjenjang 3)
// Semua /api/* kecuali health wajib header X-GN-Client: 1; mutasi
// juga verifikasi Origin/Sec-Fetch-Site (CSRF, fondasi §5.1).
// Error: {error:{code,message}} Bahasa Indonesia; kegagalan kode
// selalu seragam (anti-enumerasi).

export const CAP_BLOB_BYTES = 64 * 1024;
export const CAP_AKUN_BYTES = 256 * 1024;
export const TTL_PAIR_MS = 10 * 60 * 1000;
export const TTL_SESI_MS = 90 * 24 * 3600 * 1000;
// gameId dikenal server (fondasi §6.2): game cloud-opsional baru
// wajib ditambahkan di sini + registry; tes GAM-3 meng-assert
// keduanya sinkron.
export const GAME_IDS = ['ular-klasik', 'warung-tycoon'];

const NAMA_COOKIE = '__Host-session';
const MAKS_BODY_BYTES = 128 * 1024;
const ALFABET32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford

// --- Util kripto/encoding ---

function acakBytes(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}
function hex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function base64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Base32 Crockford dari bytes (160-bit -> 32 karakter). */
function base32(bytes) {
  let bit = 0, nilai = 0, out = '';
  for (const b of bytes) {
    nilai = (nilai << 8) | b; bit += 8;
    while (bit >= 5) { out += ALFABET32[(nilai >>> (bit - 5)) & 31]; bit -= 5; }
  }
  if (bit > 0) out += ALFABET32[(nilai << (5 - bit)) & 31];
  return out;
}
function grupKode(kode, per = 4) {
  return kode.match(new RegExp(`.{1,${per}}`, 'g')).join('-');
}
/** Normalisasi kode masukan manusia; null bila bentuknya mustahil. */
export function normalisasiKode(teks, panjang) {
  if (typeof teks !== 'string') return null;
  const bersih = teks.toUpperCase().replace(/[-\s]/g, '')
    .replace(/O/g, '0').replace(/[IL]/g, '1');
  if (bersih.length !== panjang) return null;
  for (const c of bersih) if (!ALFABET32.includes(c)) return null;
  return bersih;
}
async function hmacHex(pepper, domain, nilai) {
  const kunci = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(pepper),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign(
    'HMAC', kunci, new TextEncoder().encode(`${domain}:${nilai}`));
  return hex(new Uint8Array(sig));
}

// --- Respons ---

function json(status, obj, headerEkstra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...headerEkstra,
    },
  });
}
function galat(status, code, message, headerEkstra) {
  return json(status, { error: { code, message } }, headerEkstra);
}
const galatKode = () => galat(401, 'kode_tidak_valid',
  'Kode tidak dikenali atau sudah kedaluwarsa. Periksa kembali kodenya.');
const galatLogin = () => galat(401, 'belum_masuk',
  'Kamu belum masuk. Masuk dengan kode sinkronisasi dulu.');

function cookieSesi(token, maksUsiaDetik) {
  return `${NAMA_COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maksUsiaDetik}`;
}
function bacaCookie(req, nama) {
  const mentah = req.headers.get('cookie') || '';
  for (const bagian of mentah.split(';')) {
    const i = bagian.indexOf('=');
    if (i > 0 && bagian.slice(0, i).trim() === nama) return bagian.slice(i + 1).trim();
  }
  return null;
}

// --- Rate limit aplikasi (jendela tetap, satu baris per kunci) ---

async function kenaRateLimit(env, kunciMentah, batas, jendelaDetik, sekarangMs) {
  const kunci = await hmacHex(env.SYNC_PEPPER, 'rate', kunciMentah);
  const jendelaMs = jendelaDetik * 1000;
  const awal = Math.floor(sekarangMs / jendelaMs) * jendelaMs;
  const baris = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
       window_start = excluded.window_start
     RETURNING count`,
  ).bind(kunci, awal).first();
  return baris.count > batas
    ? galat(429, 'terlalu_sering',
      'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.',
      { 'Retry-After': String(jendelaDetik) })
    : null;
}
const ipDari = (req) => req.headers.get('cf-connecting-ip') || 'tanpa-ip';

// --- Turnstile (hanya create/pair/redeem, fondasi §5.2) ---

async function verifikasiTurnstile(env, req, token, aksi) {
  // Bypass HANYA harness lokal: deploy.py menolak memasang var ini.
  if (env.TURNSTILE_DEV_BYPASS === '1') return true;
  if (!env.TURNSTILE_SECRET || typeof token !== 'string' || !token) return false;
  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET, response: token, remoteip: ipDari(req),
  });
  let data;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body: form });
    data = await r.json();
  } catch { return false; }
  if (!data?.success) return false;
  if (data.action && data.action !== aksi) return false;
  if (env.TURNSTILE_HOSTNAME && data.hostname !== env.TURNSTILE_HOSTNAME) return false;
  return true;
}
const galatTurnstile = () => galat(403, 'verifikasi_gagal',
  'Verifikasi anti-bot gagal. Muat ulang halaman lalu coba lagi.');

// --- Sesi ---

async function buatSesi(env, userId, sekarangMs) {
  const token = base64Url(acakBytes(32)); // 256-bit
  const hash = await hmacHex(env.SYNC_PEPPER, 'session', token);
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(hash, userId, sekarangMs, sekarangMs + TTL_SESI_MS, sekarangMs).run();
  return { token, hash };
}
async function sesiDariReq(env, req, sekarangMs) {
  const token = bacaCookie(req, NAMA_COOKIE);
  if (!token || token.length > 128) return null;
  const hash = await hmacHex(env.SYNC_PEPPER, 'session', token);
  const baris = await env.DB.prepare(
    `SELECT s.token_hash, s.user_id, s.expires_at, s.last_seen_at, u.created_at AS user_created_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
  ).bind(hash).first();
  if (!baris || baris.expires_at <= sekarangMs) return null;
  // Touch last_seen paling sering harian (fondasi §6.2).
  if (sekarangMs - baris.last_seen_at > 24 * 3600 * 1000) {
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?')
      .bind(sekarangMs, hash).run();
  }
  return { userId: baris.user_id, tokenHash: hash, userCreatedAt: baris.user_created_at };
}
function responsMasuk(status, obj, token) {
  return json(status, obj, { 'Set-Cookie': cookieSesi(token, TTL_SESI_MS / 1000) });
}

// --- Handler per rute ---

async function buatAkun(env, req, body, sekarangMs) {
  const kena = await kenaRateLimit(env, `create:${ipDari(req)}`, 5, 3600, sekarangMs);
  if (kena) return kena;
  if (!await verifikasiTurnstile(env, req, body.turnstileToken, 'create')) return galatTurnstile();
  const userId = hex(acakBytes(16));
  const kode = base32(acakBytes(20)); // 160-bit >= 128-bit fondasi
  const subject = await hmacHex(env.SYNC_PEPPER, 'sync-code', kode);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, created_at) VALUES (?, ?)').bind(userId, sekarangMs),
    env.DB.prepare(
      'INSERT INTO identities (provider, subject, user_id, created_at) VALUES (?, ?, ?, ?)',
    ).bind('sync-code', subject, userId, sekarangMs),
  ]);
  const sesi = await buatSesi(env, userId, sekarangMs);
  return responsMasuk(201, {
    syncCode: grupKode(kode),
    account: { createdAt: sekarangMs },
    peringatan: 'Kode ini hanya ditampilkan sekali. Simpan di tempat aman — kode hilang berarti save tersinkron tidak bisa dipulihkan.',
  }, sesi.token);
}

async function masukKode(env, req, body, sekarangMs) {
  const kena = await kenaRateLimit(env, `redeem:${ipDari(req)}`, 10, 600, sekarangMs);
  if (kena) return kena;
  if (!await verifikasiTurnstile(env, req, body.turnstileToken, 'redeem')) return galatTurnstile();
  const kode = normalisasiKode(body.code, 32);
  // Hash selalu dihitung (bentuk mustahil pun) agar waktu respons seragam.
  const subject = await hmacHex(env.SYNC_PEPPER, 'sync-code', kode ?? 'mustahil');
  const baris = kode && await env.DB.prepare(
    "SELECT user_id FROM identities WHERE provider = 'sync-code' AND subject = ?",
  ).bind(subject).first();
  if (!baris) return galatKode();
  const sesi = await buatSesi(env, baris.user_id, sekarangMs);
  return responsMasuk(200, { account: { masuk: true } }, sesi.token);
}

async function buatPair(env, req, body, sekarangMs, sesi) {
  const kena = await kenaRateLimit(env, `pair:${sesi.userId}`, 10, 3600, sekarangMs);
  if (kena) return kena;
  if (!await verifikasiTurnstile(env, req, body.turnstileToken, 'pair')) return galatTurnstile();
  const kode = [...acakBytes(10)].map((b) => ALFABET32[b & 31]).join(''); // 50-bit
  const hash = await hmacHex(env.SYNC_PEPPER, 'pair-code', kode);
  await env.DB.prepare(
    'INSERT INTO pair_codes (code_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  ).bind(hash, sesi.userId, sekarangMs, sekarangMs + TTL_PAIR_MS).run();
  return json(201, {
    pairCode: grupKode(kode, 5),
    expiresAt: sekarangMs + TTL_PAIR_MS,
    peringatan: 'Kode pairing sekali pakai, berlaku 10 menit. Masukkan di browser/perangkat lain.',
  });
}

async function masukPair(env, req, body, sekarangMs) {
  const kena = await kenaRateLimit(env, `pair-redeem:${ipDari(req)}`, 10, 600, sekarangMs);
  if (kena) return kena;
  if (!await verifikasiTurnstile(env, req, body.turnstileToken, 'redeem')) return galatTurnstile();
  const kode = normalisasiKode(body.pairCode, 10);
  const hash = await hmacHex(env.SYNC_PEPPER, 'pair-code', kode ?? 'mustahil');
  // Klaim atomik sekali pakai: UPDATE bersyarat, bukan baca-lalu-tulis.
  const klaim = kode && await env.DB.prepare(
    `UPDATE pair_codes SET used_at = ?
     WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?
     RETURNING user_id`,
  ).bind(sekarangMs, hash, sekarangMs).first();
  if (!klaim) return galatKode();
  const sesi = await buatSesi(env, klaim.user_id, sekarangMs);
  return responsMasuk(200, { account: { masuk: true } }, sesi.token);
}

function metaSave(baris) {
  return {
    gameId: baris.game_id, saveVersion: baris.save_version,
    clientSavedAtMs: baris.client_saved_at_ms,
    serverVersion: baris.server_version,
    serverUpdatedAt: baris.server_updated_at,
    deviceId: baris.device_id, blobBytes: baris.blob_bytes,
  };
}

async function putSave(env, req, body, sekarangMs, sesi, gameId) {
  if (!GAME_IDS.includes(gameId)) {
    return galat(404, 'game_tidak_dikenal', 'Game ini belum mendukung sinkronisasi.');
  }
  const kena = await kenaRateLimit(env, `put:${sesi.userId}`, 120, 3600, sekarangMs);
  if (kena) return kena;
  const { blob, saveVersion, clientSavedAtMs, deviceId, baseVersion } = body;
  if (typeof blob !== 'string' || !/^[A-Za-z0-9_-]+$/.test(blob) || blob.length % 4 === 1) {
    return galat(400, 'blob_tidak_valid', 'Data save tidak valid.');
  }
  const blobBytes = Math.floor((blob.length * 6) / 8);
  if (blobBytes > CAP_BLOB_BYTES) {
    return galat(413, 'blob_terlalu_besar',
      `Save melebihi batas ${CAP_BLOB_BYTES / 1024} KB per game.`);
  }
  if (!Number.isInteger(saveVersion) || saveVersion < 1 || saveVersion > 10000
    || !Number.isInteger(clientSavedAtMs) || clientSavedAtMs < 0
    || clientSavedAtMs > sekarangMs + 7 * 24 * 3600 * 1000
    || typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)
    || !Number.isInteger(baseVersion) || baseVersion < 0) {
    return galat(400, 'metadata_tidak_valid', 'Metadata save tidak valid.');
  }
  const ada = await env.DB.prepare(
    'SELECT * FROM saves WHERE user_id = ? AND game_id = ?',
  ).bind(sesi.userId, gameId).first();
  const versiKini = ada ? ada.server_version : 0;
  if (baseVersion !== versiKini) {
    return json(409, {
      error: { code: 'konflik', message: 'Progres tersinkron berubah dari perangkat lain.' },
      server: ada ? metaSave(ada) : null,
    });
  }
  const total = await env.DB.prepare(
    'SELECT COALESCE(SUM(blob_bytes), 0) AS total FROM saves WHERE user_id = ?',
  ).bind(sesi.userId).first();
  if (total.total - (ada?.blob_bytes ?? 0) + blobBytes > CAP_AKUN_BYTES) {
    return galat(413, 'akun_penuh',
      `Total save tersinkron melebihi batas ${CAP_AKUN_BYTES / 1024} KB per akun.`);
  }
  const versiBaru = versiKini + 1;
  if (!ada) {
    try {
      await env.DB.prepare(
        `INSERT INTO saves (user_id, game_id, blob, blob_bytes, save_version,
           client_saved_at_ms, server_version, server_updated_at, device_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(sesi.userId, gameId, blob, blobBytes, saveVersion,
        clientSavedAtMs, versiBaru, sekarangMs, deviceId).run();
    } catch {
      const kini = await env.DB.prepare(
        'SELECT * FROM saves WHERE user_id = ? AND game_id = ?',
      ).bind(sesi.userId, gameId).first();
      return json(409, {
        error: { code: 'konflik', message: 'Progres tersinkron berubah dari perangkat lain.' },
        server: kini ? metaSave(kini) : null,
      });
    }
  } else {
    const hasil = await env.DB.prepare(
      `UPDATE saves SET blob = ?, blob_bytes = ?, save_version = ?,
         client_saved_at_ms = ?, server_version = ?, server_updated_at = ?, device_id = ?
       WHERE user_id = ? AND game_id = ? AND server_version = ?`,
    ).bind(blob, blobBytes, saveVersion, clientSavedAtMs, versiBaru,
      sekarangMs, deviceId, sesi.userId, gameId, baseVersion).run();
    if (hasil.meta.changes !== 1) {
      const kini = await env.DB.prepare(
        'SELECT * FROM saves WHERE user_id = ? AND game_id = ?',
      ).bind(sesi.userId, gameId).first();
      return json(409, {
        error: { code: 'konflik', message: 'Progres tersinkron berubah dari perangkat lain.' },
        server: kini ? metaSave(kini) : null,
      });
    }
  }
  return json(200, { serverVersion: versiBaru, serverUpdatedAt: sekarangMs });
}

async function eksporAkun(env, sesi, sekarangMs) {
  const kena = await kenaRateLimit(env, `export:${sesi.userId}`, 20, 3600, sekarangMs);
  if (kena) return kena;
  const identitas = await env.DB.prepare(
    'SELECT provider, created_at FROM identities WHERE user_id = ? ORDER BY created_at',
  ).bind(sesi.userId).all();
  const saves = await env.DB.prepare(
    'SELECT * FROM saves WHERE user_id = ? ORDER BY game_id',
  ).bind(sesi.userId).all();
  return json(200, {
    dieksporPada: new Date(sekarangMs).toISOString(),
    akun: { dibuatPada: new Date(sesi.userCreatedAt).toISOString() },
    identitas: identitas.results.map((i) => ({
      provider: i.provider, dibuatPada: new Date(i.created_at).toISOString(),
    })),
    saves: saves.results.map((s) => ({
      ...metaSave(s), blob: s.blob, kodeCadangan: `GN1.${s.blob}`,
    })),
    catatan: 'Blob adalah envelope save terkompresi (sama dengan kode cadangan GN1 di dalam game).',
  }, { 'Content-Disposition': 'attachment; filename="free-toolkits-akun-game.json"' });
}

async function hapusAkun(env, req, body, sekarangMs, sesi) {
  const kena = await kenaRateLimit(env, `delete:${sesi.userId}`, 20, 3600, sekarangMs);
  if (kena) return kena;
  // Re-autentikasi (fondasi §10): kode sinkronisasi akun ini wajib.
  const kode = normalisasiKode(body.code, 32);
  const subject = await hmacHex(env.SYNC_PEPPER, 'sync-code', kode ?? 'mustahil');
  const cocok = kode && await env.DB.prepare(
    "SELECT 1 AS ok FROM identities WHERE provider = 'sync-code' AND subject = ? AND user_id = ?",
  ).bind(subject, sesi.userId).first();
  if (!cocok) return galatKode();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM saves WHERE user_id = ?').bind(sesi.userId),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(sesi.userId),
    env.DB.prepare('DELETE FROM pair_codes WHERE user_id = ?').bind(sesi.userId),
    env.DB.prepare('DELETE FROM identities WHERE user_id = ?').bind(sesi.userId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(sesi.userId),
  ]);
  return json(200, {
    terhapus: true,
    catatan: 'Akun dan save tersinkron dihapus dari database aktif. Salinan backup Time Travel D1 (jendela 7 hari paket gratis) ikut musnah sesudah jendelanya lewat.',
  }, { 'Set-Cookie': cookieSesi('', 0) });
}

// --- Router ---

async function bacaBody(req) {
  const teks = await req.text();
  if (teks.length > MAKS_BODY_BYTES) return { terlaluBesar: true };
  if (!teks) return { body: {} };
  try { return { body: JSON.parse(teks) }; } catch { return { rusak: true }; }
}

export async function tanganiApi(req, env, sekarangMs = Date.now()) {
  const url = new URL(req.url);
  const path = url.pathname;
  if (path === '/api/health' && req.method === 'GET') {
    return json(200, { ok: true, layanan: 'sinkronisasi-game-nusantara' });
  }
  if (req.headers.get('x-gn-client') !== '1') {
    return galat(403, 'klien_tidak_dikenal', 'Permintaan tidak dikenali.');
  }
  const mutasi = req.method !== 'GET';
  if (mutasi) {
    const origin = req.headers.get('origin');
    if (origin && origin !== url.origin) {
      return galat(403, 'origin_tidak_valid', 'Permintaan lintas situs ditolak.');
    }
    const fetchSite = req.headers.get('sec-fetch-site');
    if (fetchSite && fetchSite !== 'same-origin') {
      return galat(403, 'origin_tidak_valid', 'Permintaan lintas situs ditolak.');
    }
    const tipe = req.headers.get('content-type') || '';
    if (!tipe.startsWith('application/json')) {
      return galat(415, 'tipe_tidak_didukung', 'Kirim JSON.');
    }
  }
  if (!env.SYNC_PEPPER || !env.DB) {
    return galat(503, 'server_belum_siap', 'Sinkronisasi belum aktif di server ini.');
  }

  let body = {};
  if (mutasi) {
    const hasil = await bacaBody(req);
    if (hasil.terlaluBesar) return galat(413, 'body_terlalu_besar', 'Permintaan terlalu besar.');
    if (hasil.rusak || typeof hasil.body !== 'object' || hasil.body === null) {
      return galat(400, 'json_tidak_valid', 'Isi permintaan bukan JSON valid.');
    }
    body = hasil.body;
  }

  const sesi = await sesiDariReq(env, req, sekarangMs);
  const rute = `${req.method} ${path}`;
  const cocokSave = path.match(/^\/api\/saves\/([a-z0-9-]+)$/);

  switch (rute) {
    case 'GET /api/auth/session':
      return json(200, {
        masuk: Boolean(sesi),
        akun: sesi ? { dibuatPada: sesi.userCreatedAt } : null,
        turnstileSiteKey: env.TURNSTILE_SITE_KEY || null,
      });
    case 'POST /api/auth/create': return buatAkun(env, req, body, sekarangMs);
    case 'POST /api/auth/redeem': return masukKode(env, req, body, sekarangMs);
    case 'POST /api/auth/pair/redeem': return masukPair(env, req, body, sekarangMs);
    case 'POST /api/auth/logout': {
      if (sesi) {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
          .bind(sesi.tokenHash).run();
      }
      return json(200, { keluar: true }, { 'Set-Cookie': cookieSesi('', 0) });
    }
    default: break;
  }

  if (!sesi) return galatLogin();
  switch (rute) {
    case 'POST /api/auth/pair': return buatPair(env, req, body, sekarangMs, sesi);
    case 'GET /api/saves': {
      const baris = await env.DB.prepare(
        'SELECT * FROM saves WHERE user_id = ? ORDER BY game_id',
      ).bind(sesi.userId).all();
      return json(200, { saves: baris.results.map(metaSave) });
    }
    case 'GET /api/account/export': return eksporAkun(env, sesi, sekarangMs);
    case 'POST /api/account/delete-saves': {
      if (body.confirm !== 'HAPUS SAVE') {
        return galat(400, 'konfirmasi_kurang', 'Ketik HAPUS SAVE untuk mengonfirmasi.');
      }
      const hasil = await env.DB.prepare('DELETE FROM saves WHERE user_id = ?')
        .bind(sesi.userId).run();
      return json(200, { terhapus: hasil.meta.changes });
    }
    case 'POST /api/account/delete': return hapusAkun(env, req, body, sekarangMs, sesi);
    default: break;
  }
  if (cocokSave) {
    const gameId = cocokSave[1];
    if (req.method === 'GET') {
      const baris = await env.DB.prepare(
        'SELECT * FROM saves WHERE user_id = ? AND game_id = ?',
      ).bind(sesi.userId, gameId).first();
      return json(200, {
        save: baris ? { ...metaSave(baris), blob: baris.blob } : null,
      });
    }
    if (req.method === 'PUT') return putSave(env, req, body, sekarangMs, sesi, gameId);
    if (req.method === 'DELETE') {
      const hasil = await env.DB.prepare(
        'DELETE FROM saves WHERE user_id = ? AND game_id = ?',
      ).bind(sesi.userId, gameId).run();
      return json(200, { terhapus: hasil.meta.changes === 1 });
    }
  }
  return galat(404, 'rute_tidak_ada', 'Rute API tidak ditemukan.');
}

/** Pembersihan berkala (cron opsional, D-4 retensi 90 hari). */
export async function bersihkan(env, sekarangMs = Date.now()) {
  const batasAkun = sekarangMs - 90 * 24 * 3600 * 1000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(sekarangMs),
    env.DB.prepare('DELETE FROM pair_codes WHERE expires_at <= ?').bind(sekarangMs),
    env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?')
      .bind(sekarangMs - 2 * 3600 * 1000),
    // Akun tanpa save + tanpa aktivitas sesi 90 hari (D-4).
    env.DB.prepare(
      `DELETE FROM identities WHERE user_id IN (
         SELECT id FROM users WHERE created_at < ?
         AND id NOT IN (SELECT user_id FROM saves)
         AND id NOT IN (SELECT user_id FROM sessions WHERE last_seen_at >= ?))`,
    ).bind(batasAkun, batasAkun),
    env.DB.prepare(
      `DELETE FROM pair_codes WHERE user_id IN (
         SELECT id FROM users WHERE created_at < ?
         AND id NOT IN (SELECT user_id FROM saves)
         AND id NOT IN (SELECT user_id FROM sessions WHERE last_seen_at >= ?))`,
    ).bind(batasAkun, batasAkun),
    env.DB.prepare(
      `DELETE FROM sessions WHERE user_id IN (
         SELECT id FROM users WHERE created_at < ?
         AND id NOT IN (SELECT user_id FROM saves)
         AND id NOT IN (SELECT user_id FROM sessions WHERE last_seen_at >= ?))`,
    ).bind(batasAkun, batasAkun),
    env.DB.prepare(
      `DELETE FROM users WHERE created_at < ?
       AND id NOT IN (SELECT user_id FROM saves)
       AND id NOT IN (SELECT user_id FROM sessions WHERE last_seen_at >= ?)`,
    ).bind(batasAkun, batasAkun),
  ]);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await tanganiApi(req, env);
      } catch {
        return galat(500, 'galat_server', 'Terjadi galat di server. Coba lagi nanti.');
      }
    }
    // run_worker_first hanya /api/*; jalur ini jaring pengaman saja.
    return env.ASSETS.fetch(req);
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(bersihkan(env));
  },
};
