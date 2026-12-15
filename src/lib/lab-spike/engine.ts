// LAB-0 spike: mesin dunia virtual mini (router + target rentan + VFS +
// state machine reaktif kasus bercabang). Murni, deterministik, tanpa DOM
// dan tanpa jaringan — database disuntik sebagai adapter sinkron
// (sql.js di Worker browser, sql.js juga di tes Node) agar SQLi yang
// dieksekusi adalah SQL asli engine SQLite, bukan simulasi string.
// Spike buang-sayang: primitif reaksi di sini adalah calon fondasi LAB-1,
// bukan API final.

export interface DbAdapter {
  exec(sql: string): { columns: string[]; values: unknown[][] }[];
}

export interface VRequest {
  method: string;
  url: string; // absolut virtual, mis. http://toko.local/cari?q=kopi
  headers?: Record<string, string>;
  body?: string;
  cookies?: Record<string, string>;
}

export interface VResponse {
  status: number;
  headers: Record<string, string>;
  body: string; // HTML halaman virtual (dirender iframe sandbox di UI)
  setCookies: Record<string, string>;
  ms: number; // latency virtual deterministik
}

export interface PathEvent {
  aksi: string;
  detail: string;
  bising: boolean;
}

export interface Assessment {
  errorSqlTerlihat: boolean;
  dumpPengguna: boolean;
  xssTersimpanMenyala: boolean;
  traversalTerbaca: boolean;
  ssrfInternal: boolean;
  kebisingan: number;
  kewaspadaan: number; // 0..3
  lockoutTerjadi: boolean;
  sesiDibatalkan: boolean;
  jalur: PathEvent[];
  skorJalur: number; // dampak - penalti kebisingan, min 0
  selesai: boolean;
}

const FLAG = 'FTK{lab0_kasus_bercabang_terbukti}';
// SHA-256(FLAG) — verifikasi flag dari hash, flag tidak dibandingkan
// plaintext di jalur penilaian (tetap bisa dibedah dari DB client-side,
// dinyatakan jujur di fondasi §5/§7).
export const FLAG_HASH =
  'f0ca6385f0753d117a8f4373bb67b3e83aeb8b6504845a908afbf2d4aa03e145';

export const SEED_SQL = `
CREATE TABLE produk(id INTEGER PRIMARY KEY, nama TEXT, harga INTEGER, stok INTEGER, kategori TEXT);
INSERT INTO produk VALUES
 (1,'Kopi Robusta Lampung 200g',48000,37,'sembako'),
 (2,'Beras Pandan Wangi 5kg',78000,120,'sembako'),
 (3,'Sambal Bawang Bu Tini',25000,58,'sembako'),
 (4,'Teh Melati Celup 25',18000,210,'sembako'),
 (5,'Gula Aren Cair 500ml',32000,44,'sembako');
CREATE TABLE pengguna(id INTEGER PRIMARY KEY, nama TEXT, email TEXT, sandi TEXT, peran TEXT, catatan TEXT);
INSERT INTO pengguna VALUES
 (1,'Admin Toko','admin@toko.local','sandi-admin-rahasia','admin','${FLAG}'),
 (2,'Sari Wulandari','sari@mail.local','kopi123','pelanggan',''),
 (3,'Budi Santoso','budi@mail.local','budi2026','pelanggan','');
CREATE TABLE ulasan(id INTEGER PRIMARY KEY, produk_id INTEGER, penulis TEXT, isi TEXT);
INSERT INTO ulasan VALUES (1,1,'Sari','Kopinya wangi, pengiriman cepat.');
`;

const VFS: Record<string, string> = {
  '/var/www/toko/index.html': '<h1>TokoNusantara (virtual)</h1>',
  '/var/www/toko/robots.txt': 'User-agent: *\nDisallow: /admin/\nDisallow: /berkas/\n',
  '/var/www/.env': 'DB_HOST=db.internal.local\nDB_USER=toko_app\nDB_PASS=bukan-rahasia-asli-spike\n',
  '/etc/toko/catatan-admin.txt': 'Cadangan berkas ada di /berkas/?nama=robots.txt\n',
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export class VirtualWorld {
  private db: DbAdapter;
  private vigilance = 0;
  private noise = 0;
  private failedLogins = new Map<string, number>();
  private lockedUntil = new Map<string, number>();
  private clock = 0; // detik virtual, maju deterministik per request
  private sessions = new Map<string, string>(); // token -> email
  private sessionSeq = 0;
  private reviews: { penulis: string; isi: string }[] = [
    { penulis: 'Sari', isi: 'Kopinya wangi, pengiriman cepat.' },
  ];
  private state = {
    errorSqlTerlihat: false,
    dumpPengguna: false,
    xssTersimpanMenyala: false,
    traversalTerbaca: false,
    ssrfInternal: false,
    lockoutTerjadi: false,
    sesiDibatalkan: false,
  };
  private path: PathEvent[] = [];

  constructor(db: DbAdapter) {
    this.db = db;
  }

  private log(aksi: string, detail: string, bising = false) {
    this.path.push({ aksi, detail, bising });
    if (bising) {
      this.noise += 1;
      // Reaksi target: 3 probe bising -> kewaspadaan naik satu tingkat.
      const level = Math.min(3, Math.floor(this.noise / 3));
      if (level > this.vigilance) {
        this.vigilance = level;
        this.path.push({ aksi: 'reaksi-target', detail: `kewaspadaan naik ke ${level}`, bising: false });
        if (level >= 2 && this.sessions.size > 0) {
          // Admin virtual membatalkan semua sesi saat kewaspadaan tinggi.
          this.sessions.clear();
          this.state.sesiDibatalkan = true;
          this.path.push({ aksi: 'reaksi-target', detail: 'semua sesi dibatalkan admin virtual', bising: false });
        }
      }
    }
  }

  private page(judul: string, isi: string): string {
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)} — TokoNusantara.local</title>
<script>window.alert=function(m){parent.postMessage({lab:'dialog-virtual',pesan:String(m)},'*')};</script>
<style>body{font-family:system-ui;margin:16px;color:#1c1917}table{border-collapse:collapse}td,th{border:1px solid #d6d3d1;padding:4px 8px}.err{background:#fef2f2;border:1px solid #fecaca;padding:8px}</style>
</head><body><header><strong>TokoNusantara</strong> <nav><a href="/">Beranda</a> · <a href="/cari?q=kopi">Cari</a> · <a href="/ulasan">Ulasan</a> · <a href="/login">Masuk</a></nav></header>${isi}</body></html>`;
  }

  private respond(status: number, body: string, setCookies: Record<string, string> = {}): VResponse {
    return {
      status,
      headers: { 'content-type': 'text/html; charset=utf-8', 'x-powered-by': 'TokoEngine/1.0 (virtual)' },
      body,
      setCookies,
      ms: 12 + ((this.clock * 7) % 40),
    };
  }

  handle(req: VRequest): VResponse {
    this.clock += 1;
    const u = new URL(req.url);
    const host = u.hostname;
    if (host === 'metadata.local' || host === 'db.internal.local') {
      // Layanan internal hanya terjangkau lewat SSRF dari aplikasi,
      // bukan langsung dari browser/terminal siswa.
      return this.respond(403, this.page('Terlarang', '<p>Layanan internal tidak terjangkau langsung.</p>'));
    }
    if (host !== 'toko.local') {
      return this.respond(404, this.page('Tidak ditemukan', `<p>Host virtual ${esc(host)} tidak dikenal.</p>`));
    }
    const p = u.pathname;
    if (p === '/') return this.home();
    if (p === '/cari') return this.search(u, req);
    if (p === '/login' && req.method === 'POST') return this.login(req);
    if (p === '/login') return this.respond(200, this.page('Masuk', '<h1>Masuk</h1><p>Formulir masuk pelanggan.</p>'));
    if (p === '/ulasan' && req.method === 'POST') return this.postReview(req);
    if (p === '/ulasan') return this.reviewsPage();
    if (p === '/admin/ulasan') return this.adminReviews();
    if (p === '/berkas') return this.file(u);
    if (p === '/ambil') return this.fetchUrl(u);
    if (p === '/profil') return this.profile(req);
    return this.respond(404, this.page('404', `<p>Halaman ${esc(p)} tidak ada.</p>`));
  }

  private home(): VResponse {
    const rows = this.db.exec('SELECT nama,harga,stok FROM produk ORDER BY id')[0].values;
    const items = rows.map((r) => `<li>${esc(String(r[0]))} — Rp${Number(r[1]).toLocaleString('id-ID')} (stok ${r[2]})</li>`).join('');
    return this.respond(200, this.page('Beranda', `<h1>Katalog</h1><ul>${items}</ul>`));
  }

  // Kasus bercabang mini: parameter q disaring WAF (UNION/SELECT diblokir),
  // tetapi cookie "kategori" masuk query tanpa saringan — vektor alternatif
  // yang sah. Probe bising menaikkan kewaspadaan; pada kewaspadaan >=1 WAF
  // juga memblokir pola komentar/quote ganda di q.
  private search(u: URL, req: VRequest): VResponse {
    const q = u.searchParams.get('q') ?? '';
    const pref = req.cookies?.kategori ?? 'sembako';
    const wafBlock = /\bunion\b|\bselect\b/i.test(q) ||
      (this.vigilance >= 1 && /--|\/\*/.test(q));
    if (wafBlock) {
      this.log('waf-blokir', `q=${q.slice(0, 60)}`, true);
      return this.respond(403, this.page('WAF', '<div class="err">Permintaan diblokir WAF toko (aturan SQLI-01).</div>'));
    }
    // Rentan sengaja: q dan cookie preferensi dikonkatenasi ke SQL.
    const sql = `SELECT nama,harga,stok FROM produk WHERE nama LIKE '%${q}%' AND kategori='${pref}' ORDER BY nama`;
    try {
      const res = this.db.exec(sql);
      const rows = res[0]?.values ?? [];
      const leaked = rows.some((r) => String(r[0]).includes('@toko.local') || String(r[2]).startsWith('FTK{'));
      if (leaked && !this.state.dumpPengguna) {
        this.state.dumpPengguna = true;
        this.log('dump-pengguna', 'baris tabel pengguna bocor lewat hasil pencarian');
      }
      const trs = rows.map((r) => `<tr><td>${esc(String(r[0]))}</td><td>${esc(String(r[1]))}</td><td>${esc(String(r[2]))}</td></tr>`).join('');
      return this.respond(200, this.page('Hasil cari', `<h1>Hasil untuk “${esc(q)}”</h1><table><tr><th>Nama</th><th>Harga</th><th>Stok</th></tr>${trs}</table>`));
    } catch (e) {
      this.state.errorSqlTerlihat = true;
      this.log('error-sql', String((e as Error).message).slice(0, 80), true);
      return this.respond(500, this.page('Galat', `<div class="err">Galat database: ${esc(String((e as Error).message))}</div>`));
    }
  }

  private login(req: VRequest): VResponse {
    const form = new URLSearchParams(req.body ?? '');
    const email = form.get('email') ?? '';
    const sandi = form.get('sandi') ?? '';
    const until = this.lockedUntil.get(email) ?? 0;
    if (this.clock < until) {
      this.log('login-lockout', email, true);
      return this.respond(429, this.page('Terkunci', '<div class="err">Akun terkunci sementara karena percobaan gagal beruntun.</div>'));
    }
    const rows = this.db.exec(
      `SELECT email FROM pengguna WHERE email='${email.replace(/'/g, "''")}' AND sandi='${sandi.replace(/'/g, "''")}'`,
    )[0]?.values ?? [];
    if (rows.length) {
      this.failedLogins.set(email, 0);
      const token = `sesi-${++this.sessionSeq}-${(this.sessionSeq * 2654435761 % 0xffffffff).toString(16)}`;
      this.sessions.set(token, email);
      this.log('login-sukses', email);
      return this.respond(200, this.page('Profil', `<h1>Halo, ${esc(email)}</h1>`), { sesi: token });
    }
    const n = (this.failedLogins.get(email) ?? 0) + 1;
    this.failedLogins.set(email, n);
    if (n >= 5) {
      this.lockedUntil.set(email, this.clock + 60);
      this.state.lockoutTerjadi = true;
      this.log('lockout-dipicu', email, true);
    } else {
      this.log('login-gagal', email, true);
    }
    return this.respond(401, this.page('Gagal masuk', '<div class="err">Email atau kata sandi salah.</div>'));
  }

  private profile(req: VRequest): VResponse {
    const token = req.cookies?.sesi ?? '';
    const email = this.sessions.get(token);
    if (!email) return this.respond(401, this.page('Belum masuk', '<p>Sesi tidak berlaku. Silakan masuk lagi.</p>'));
    return this.respond(200, this.page('Profil', `<h1>Profil ${esc(email)}</h1>`));
  }

  private postReview(req: VRequest): VResponse {
    const form = new URLSearchParams(req.body ?? '');
    const penulis = form.get('penulis') ?? 'Anonim';
    const isi = form.get('isi') ?? '';
    this.reviews.push({ penulis, isi });
    this.log('ulasan-dikirim', isi.slice(0, 60), /<script|onerror|onload/i.test(isi));
    return this.respond(201, this.page('Terima kasih', '<p>Ulasan tersimpan dan menunggu moderasi admin.</p>'));
  }

  private reviewsPage(): VResponse {
    // Halaman publik meng-escape ulasan (aman); halaman moderasi tidak.
    const items = this.reviews.map((r) => `<li><strong>${esc(r.penulis)}</strong>: ${esc(r.isi)}</li>`).join('');
    return this.respond(200, this.page('Ulasan', `<h1>Ulasan pelanggan</h1><ul>${items}</ul>`));
  }

  private adminReviews(): VResponse {
    // Sink rentan sengaja: isi ulasan dimasukkan mentah ke HTML moderasi.
    // Di UI ini dirender di iframe sandbox origin-opaque; payload berjalan
    // hanya di konteks virtual itu dan callback-nya dicatat sebagai bukti.
    const items = this.reviews.map((r) => `<li><strong>${esc(r.penulis)}</strong>: ${r.isi}</li>`).join('');
    this.log('admin-membuka-moderasi', `${this.reviews.length} ulasan`);
    return this.respond(200, this.page('Moderasi', `<h1>Moderasi ulasan (admin virtual)</h1><ul>${items}</ul>`));
  }

  // Dipanggil UI saat payload di iframe sandbox mengirim callback virtual.
  recordXssCallback(detail: string) {
    if (!this.state.xssTersimpanMenyala) {
      this.state.xssTersimpanMenyala = true;
      this.log('xss-tersimpan-menyala', detail.slice(0, 80));
    }
  }

  private file(u: URL): VResponse {
    const nama = u.searchParams.get('nama') ?? '';
    // Rentan sengaja: path digabung tanpa normalisasi penolakan ../
    const parts = ('/var/www/toko/' + nama).split('/');
    const norm: string[] = [];
    for (const part of parts) {
      if (part === '..') norm.pop();
      else if (part && part !== '.') norm.push(part);
    }
    const path = '/' + norm.join('/');
    const isi = VFS[path];
    if (isi === undefined) return this.respond(404, this.page('404', `<p>Berkas ${esc(nama)} tidak ditemukan.</p>`));
    if (!path.startsWith('/var/www/toko/')) {
      this.state.traversalTerbaca = true;
      this.log('traversal-terbaca', path, true);
    }
    return this.respond(200, this.page('Berkas', `<pre>${esc(isi)}</pre>`));
  }

  private fetchUrl(u: URL): VResponse {
    const target = u.searchParams.get('url') ?? '';
    let t: URL;
    try { t = new URL(target); } catch { return this.respond(400, this.page('Galat', '<p>URL tidak sah.</p>')); }
    if (t.hostname === 'metadata.local') {
      this.state.ssrfInternal = true;
      this.log('ssrf-internal', target, true);
      return this.respond(200, this.page('Hasil ambil', '<pre>{"peran":"toko-app","token":"token-metadata-virtual","region":"local-1"}</pre>'));
    }
    if (t.hostname === 'db.internal.local') {
      this.state.ssrfInternal = true;
      this.log('ssrf-internal', target, true);
      return this.respond(200, this.page('Hasil ambil', '<pre>db.internal.local:5432 terbuka (virtual)</pre>'));
    }
    return this.respond(502, this.page('Galat', `<p>Tidak bisa mengambil ${esc(target)} dari server toko.</p>`));
  }

  assessment(): Assessment {
    const dampak =
      (this.state.errorSqlTerlihat ? 10 : 0) +
      (this.state.dumpPengguna ? 40 : 0) +
      (this.state.xssTersimpanMenyala ? 25 : 0) +
      (this.state.traversalTerbaca ? 15 : 0) +
      (this.state.ssrfInternal ? 10 : 0);
    return {
      ...this.state,
      kebisingan: this.noise,
      kewaspadaan: this.vigilance,
      jalur: [...this.path],
      skorJalur: Math.max(0, dampak - this.noise * 2 - (this.state.lockoutTerjadi ? 5 : 0)),
      selesai: this.state.dumpPengguna,
    };
  }

  // Sidik state untuk membuktikan reset persis (deterministik).
  fingerprint(): string {
    const a = this.assessment();
    return JSON.stringify({ ...a, jalur: a.jalur.length, clock: this.clock, reviews: this.reviews.length });
  }
}

export async function verifyFlag(flag: string): Promise<boolean> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(flag.trim()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex === FLAG_HASH;
}
