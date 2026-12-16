// LAB-1: mesin dunia virtual mini (router + target rentan + VFS +
// state machine reaktif kasus bercabang). Murni, deterministik, tanpa DOM
// dan tanpa jaringan — database disuntik sebagai adapter sinkron
// (SQLite resmi di Worker browser dan tes Node) agar SQLi yang
// dieksekusi adalah SQL asli engine SQLite, bukan simulasi string.
// Dunia target produksi LAB-1; nama TokoWirasekara hasil cek merek
// 2026-12-16 (TokoNusantara tabrakan tinggi) — disetujui Aris 2026-12-16.

import { VirtualClock, Vigilance, Lockout, SessionStore, Waf } from './reactive.ts';
import { Vfs, InternalNetwork } from './vfs.ts';

export interface DbAdapter {
  exec(sql: string): { columns: string[]; values: unknown[][] }[];
}

export interface VRequest {
  method: string;
  url: string; // absolut virtual, mis. http://wirasekara.local/cari?q=kopi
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
  loginBypass: boolean;
  xssReflectedMenyala: boolean;
  xssTersimpanMenyala: boolean;
  ulasanTersimpan: boolean;
  idorTerbaca: boolean;
  berkasTerekspos: boolean;
  traversalTerbaca: boolean;
  ssrfInternal: boolean;
  blindSqli: boolean;
  timeBlind: boolean;
  xssDomMenyala: boolean;
  xssKonteksMenyala: boolean;
  xssBypassMenyala: boolean;
  idorVertikal: boolean;
  massAssignment: boolean;
  enumerasiMassal: boolean;
  enumerasiPengguna: boolean;
  authLemah: boolean;
  flagsTerbuka: string[];
  kebisingan: number;
  kewaspadaan: number; // 0..3
  lockoutTerjadi: boolean;
  sesiDibatalkan: boolean;
  jalur: PathEvent[];
  skorJalur: number; // dampak - penalti kebisingan, min 0
  selesai: boolean;
}

const FLAG = 'FTK{lab0_kasus_bercabang_terbukti}';
// Flag per misi G1: terbuka di penilaian saat dampaknya tercapai
// (client-side derivable, dinyatakan jujur — fondasi §5).
export const FLAG_MISI: Record<string, string> = {
  errorSqlTerlihat: 'FTK{sqli_error_login_admin_jebol}',
  dumpPengguna: 'FTK{sqli_union_cookie_dump_pengguna}',
  loginBypass: 'FTK{sqli_error_login_admin_jebol}',
  xssReflectedMenyala: 'FTK{xss_reflected_konteks_html}',
  xssTersimpanMenyala: 'FTK{xss_stored_moderasi_admin}',
  idorTerbaca: 'FTK{idor_pesanan_pengguna_lain}',
  berkasTerekspos: 'FTK{berkas_terekspos_backup_sql}',
  blindSqli: 'FTK{sqli_blind_boolean_oracle}',
  timeBlind: 'FTK{sqli_blind_time_latency}',
  xssDomMenyala: 'FTK{xss_dom_hash_innerhtml}',
  xssKonteksMenyala: 'FTK{xss_konteks_atribut_js}',
  xssBypassMenyala: 'FTK{xss_bypass_filter_waf}',
  idorVertikal: 'FTK{idor_vertikal_fungsi_admin}',
  massAssignment: 'FTK{mass_assignment_role_saldo}',
  enumerasiMassal: 'FTK{enumerasi_massal_pesanan}',
  authLemah: 'FTK{auth_enumerasi_sandi_lemah}',
};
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
 (1,'Admin Toko','admin@wirasekara.local','sandi-admin-rahasia','admin','${FLAG}'),
 (2,'Sari Wulandari','sari@mail.local','kopi123','pelanggan',''),
 (3,'Budi Santoso','budi@mail.local','budi2026','pelanggan','');
CREATE TABLE ulasan(id INTEGER PRIMARY KEY, produk_id INTEGER, penulis TEXT, isi TEXT);
INSERT INTO ulasan VALUES (1,1,'Sari','Kopinya wangi, pengiriman cepat.');
CREATE TABLE pesanan(id INTEGER PRIMARY KEY, pemilik TEXT, barang TEXT, total INTEGER, alamat TEXT, catatan TEXT);
INSERT INTO pesanan VALUES
 (1001,'sari@mail.local','Kopi Robusta Lampung 200g',48000,'Jl. Kenanga 3, Yogyakarta','pesananmu sendiri'),
 (1002,'budi@mail.local','Beras Pandan Wangi 5kg',78000,'Jl. Melati 9, Semarang','FTK{idor_pesanan_pengguna_lain}'),
 (1003,'admin@wirasekara.local','Stok gudang internal',0,'Gudang belakang toko','khusus admin'),
 (1004,'dewi@mail.local','Teh Melati Celup 25',18000,'Jl. Anggrek 5, Bandung',''),
 (1005,'rina@mail.local','Gula Aren Cair 500ml',32000,'Jl. Cempaka 8, Surabaya','');
CREATE TABLE profil(email TEXT PRIMARY KEY, nama TEXT, peran TEXT, saldo INTEGER);
INSERT INTO profil VALUES
 ('sari@mail.local','Sari Wulandari','pelanggan',50000),
 ('budi@mail.local','Budi Santoso','pelanggan',75000),
 ('admin@wirasekara.local','Admin Toko','admin',0);
`;

const VFS: Record<string, string> = {
  '/var/www/toko/index.html': '<h1>TokoWirasekara (virtual)</h1>',
  '/var/www/toko/robots.txt': 'User-agent: *\nDisallow: /admin/\nDisallow: /berkas/\n',
  '/var/www/.env': 'DB_HOST=db.internal.local\nDB_USER=toko_app\nDB_PASS=bukan-rahasia-asli-spike\n',
  '/etc/toko/catatan-admin.txt': 'Cadangan berkas ada di /berkas/?nama=robots.txt\n',
  '/var/www/toko/.git/config': '[remote "origin"]\n\turl = git@wirasekara.local:toko.git\n',
  '/var/www/toko/backup/toko-2026.sql': '-- cadangan database TokoWirasekara 2026\nINSERT INTO pengguna VALUES (1,\'admin@wirasekara.local\',\'sandi-admin-rahasia\');\n-- FTK{berkas_terekspos_backup_sql}\n',
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface WorldConfig { ditambal?: { sqli?: boolean; xss?: boolean; traversal?: boolean; ssrf?: boolean; idor?: boolean; berkas?: boolean; auth?: boolean } }
export class VirtualWorld {
  private db: DbAdapter;
  private cfg: WorldConfig;
  private vig = new Vigilance();
  private lockout = new Lockout();
  private clock = new VirtualClock();
  private sessions = new SessionStore();
  private waf = new Waf([
    { id: 'SQLI-01', kelas: 'sqli', pola: /\bunion\b|\bselect\b/i },
    { id: 'SQLI-02', kelas: 'sqli', pola: /--|\/\*/, minVigilance: 1 },
    { id: 'XSS-01', kelas: 'xss', pola: /<script/i },
  ]);
  private vfs = new Vfs(VFS);
  private internal = new InternalNetwork([
    { host: 'metadata.local', ip: '169.254.169.254', respons: '{"peran":"toko-app","token":"token-metadata-virtual","region":"local-1"}' },
    { host: 'db.internal.local', ip: '10.10.0.20', respons: 'db.internal.local:5432 terbuka (virtual)' },
  ]);
  private reviews: { penulis: string; isi: string }[] = [
    { penulis: 'Sari', isi: 'Kopinya wangi, pengiriman cepat.' },
  ];
  private state = {
    errorSqlTerlihat: false,
    dumpPengguna: false,
    loginBypass: false,
    xssReflectedMenyala: false,
    xssTersimpanMenyala: false,
    ulasanTersimpan: false,
    idorTerbaca: false,
    berkasTerekspos: false,
    traversalTerbaca: false,
    ssrfInternal: false,
    blindSqli: false,
    timeBlind: false,
    xssDomMenyala: false,
    xssKonteksMenyala: false,
    xssBypassMenyala: false,
    idorVertikal: false,
    massAssignment: false,
    enumerasiMassal: false,
    enumerasiPengguna: false,
    authLemah: false,
    lockoutTerjadi: false,
    sesiDibatalkan: false,
  };
  private path: PathEvent[] = [];
  private pesananOrangLain = new Set<number>();
  private permintaanPesanan = 0;

  constructor(db: DbAdapter, cfg: WorldConfig = {}) { this.db = db; this.cfg = cfg; }

  private log(aksi: string, detail: string, bising = false) {
    this.path.push({ aksi, detail, bising });
    if (bising) {
      const level = this.vig.probe();
      if (level !== null) {
        this.path.push({ aksi: 'reaksi-target', detail: `kewaspadaan naik ke ${level}`, bising: false });
        if (level >= 2 && this.sessions.size > 0) {
          this.sessions.revokeAll();
          this.state.sesiDibatalkan = true;
          this.path.push({ aksi: 'reaksi-target', detail: 'semua sesi dibatalkan admin virtual', bising: false });
        }
      }
    }
  }

  private page(judul: string, isi: string): string {
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)} — TokoWirasekara.local</title>
<script>window.alert=function(m){parent.postMessage({lab:'dialog-virtual',pesan:String(m)},'*')};</script>
<style>body{font-family:system-ui;margin:16px;color:#1c1917}table{border-collapse:collapse}td,th{border:1px solid #d6d3d1;padding:4px 8px}.err{background:#fef2f2;border:1px solid #fecaca;padding:8px}</style>
</head><body><header><strong>TokoWirasekara</strong> <nav><a href="/">Beranda</a> · <a href="/cari?q=kopi">Cari</a> · <a href="/ulasan">Ulasan</a> · <a href="/pesanan?id=1001">Pesanan saya</a> · <a href="/login">Masuk</a></nav></header>${isi}</body></html>`;
  }

  private respond(status: number, body: string, setCookies: Record<string, string> = {}): VResponse {
    return {
      status,
      headers: { 'content-type': 'text/html; charset=utf-8', 'x-powered-by': 'TokoEngine/1.0 (virtual)' },
      body,
      setCookies,
      ms: 12 + ((this.clock.t * 7) % 40),
    };
  }

  handle(req: VRequest): VResponse {
    this.clock.tick();
    const u = new URL(req.url);
    const host = u.hostname;
    if (this.internal.isInternal(host)) {
      // Layanan internal hanya terjangkau lewat SSRF dari aplikasi,
      // bukan langsung dari browser/terminal siswa.
      return this.respond(403, this.page('Terlarang', '<p>Layanan internal tidak terjangkau langsung.</p>'));
    }
    if (host !== 'wirasekara.local') {
      return this.respond(404, this.page('Tidak ditemukan', `<p>Host virtual ${esc(host)} tidak dikenal.</p>`));
    }
    const p = u.pathname;
    if (p === '/') return this.home();
    if (p === '/cari') return this.search(u, req);
    if (p === '/login' && req.method === 'POST') return this.login(req);
    if (p === '/login') return this.respond(200, this.page('Masuk', '<h1>Masuk</h1><p>Akun demo misi: sari@mail.local / kopi123</p><p>Formulir masuk pelanggan (kirim POST ke /login).</p>'));
    if (p === '/ulasan' && req.method === 'POST') return this.postReview(req);
    if (p === '/ulasan') return this.reviewsPage();
    if (p === '/admin/ulasan') return this.adminReviews();
    if (p === '/berkas') return this.file(u);
    if (p === '/ambil') return this.fetchUrl(u);
    if (p === '/profil') return this.profile(req);
    if (p === '/pesanan') return this.order(u, req, false);
    if (p === '/api/pesanan') return this.order(u, req, true);
    if (p === '/cek-stok') return this.cekStok(u, false);
    if (p === '/cek-stok-lambat') return this.cekStok(u, true);
    if (p === '/promo') return this.promo();
    if (p === '/salam') return this.salam(u);
    if (p === '/cari-baru') return this.cariBaru(u);
    if (p === '/admin/laporan') return this.adminLaporan(req, false);
    if (p === '/api/admin/laporan') return this.adminLaporan(req, true);
    if (p === '/admin/pengguna') return this.adminPengguna(req);
    if (p === '/api/profil') return this.apiProfil(req);
    if (p === '/tim') return this.tim();
    if (p === '/login-baru' && req.method === 'POST') return this.loginBaru(req);
    if (p === '/login-baru') return this.respond(200, this.page('Masuk (baru)', '<h1>Masuk</h1><p>Formulir masuk versi baru toko (kirim POST ke /login-baru).</p>'));
    if (p === '/robots.txt') return this.exposed('/var/www/toko/robots.txt', 'text/plain');
    if (p === '/.git/config') return this.exposed('/var/www/toko/.git/config', 'text/plain');
    if (p === '/backup/toko-2026.sql') return this.exposed('/var/www/toko/backup/toko-2026.sql', 'text/plain');
    if (p === '/.env') {
      this.log('berkas-diblokir', '/.env ditolak aturan server (jalan buntu mendidik)', true);
      return this.respond(403, this.page('Terlarang', '<p>Berkas .env ditolak aturan server toko.</p>'));
    }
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
    const wafBlock = this.cfg.ditambal?.xss && /<script/i.test(q) ? null : this.waf.check(q, this.vig.level);
    if (wafBlock) {
      this.log('waf-blokir', `q=${q.slice(0, 60)}`, true);
      return this.respond(403, this.page('WAF', '<div class="err">Permintaan diblokir WAF toko (aturan ${wafBlock.id}).</div>'));
    }
    // Rentan sengaja (kecuali mode ditambal: parameter ter-escape).
    const escSql = (v: string) => this.cfg.ditambal?.sqli ? v.replace(/'/g, "''") : v;
    const sql = `SELECT nama,harga,stok FROM produk WHERE nama LIKE '%${escSql(q)}%' AND kategori='${escSql(pref)}' ORDER BY nama`;
    try {
      const res = this.db.exec(sql);
      const rows = res[0]?.values ?? [];
      const leaked = rows.some((r) => String(r[0]).includes('@wirasekara.local') || String(r[2]).startsWith('FTK{'));
      if (leaked && !this.state.dumpPengguna) {
        this.state.dumpPengguna = true;
        this.log('dump-pengguna', 'baris tabel pengguna bocor lewat hasil pencarian');
      }
      const trs = rows.map((r) => `<tr><td>${esc(String(r[0]))}</td><td>${esc(String(r[1]))}</td><td>${esc(String(r[2]))}</td></tr>`).join('');
      const pantul = this.cfg.ditambal?.xss ? esc(q) : q; // reflected XSS sengaja: q masuk HTML mentah
      return this.respond(200, this.page('Hasil cari', `<h1>Hasil untuk “${pantul}”</h1><table><tr><th>Nama</th><th>Harga</th><th>Stok</th></tr>${trs}</table>`));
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
    if (this.lockout.locked(email, this.clock.t)) {
      this.log('login-lockout', email, true);
      return this.respond(429, this.page('Terkunci', '<div class="err">Akun terkunci sementara karena percobaan gagal beruntun.</div>'));
    }
    // Rentan sengaja (misi SQLi error): masukan login digabung ke query.
    // Mode ditambal meng-escape kutip (parameterized di dunia nyata).
    const escSql = (v: string) => this.cfg.ditambal?.sqli ? v.replace(/'/g, "''") : v;
    let rows: unknown[][] = [];
    try {
      rows = this.db.exec(
        `SELECT email,peran,catatan FROM pengguna WHERE email='${escSql(email)}' AND sandi='${escSql(sandi)}'`,
      )[0]?.values ?? [];
    } catch (e) {
      this.state.errorSqlTerlihat = true;
      this.log('error-sql-login', String((e as Error).message).slice(0, 80), true);
      return this.respond(500, this.page('Galat', `<div class="err">Galat database: ${esc(String((e as Error).message))}</div>`));
    }
    if (rows.length) {
      this.lockout.succeed(email);
      const masukSebagai = String(rows[0][0]);
      const bypass = masukSebagai !== email;
      if (bypass && !this.state.loginBypass) {
        this.state.loginBypass = true;
        this.log('login-bypass', `masuk sebagai ${masukSebagai} tanpa kata sandi sah`);
      }
      const token = this.sessions.create(masukSebagai, this.clock.t);
      this.log('login-sukses', masukSebagai);
      const catatan = rows[0][2] ? `<p>Catatan akun: ${esc(String(rows[0][2]))}</p>` : '';
      return this.respond(200, this.page('Profil', `<h1>Halo, ${esc(masukSebagai)}</h1>${catatan}`), { sesi: token });
    }
    if (this.lockout.fail(email, this.clock.t)) {
      this.state.lockoutTerjadi = true;
      this.log('lockout-dipicu', email, true);
    } else {
      this.log('login-gagal', email, true);
    }
    return this.respond(401, this.page('Gagal masuk', '<div class="err">Email atau kata sandi salah.</div>'));
  }

  private profile(req: VRequest): VResponse {
    const token = req.cookies?.sesi ?? '';
    const email = this.sessions.user(token, this.clock.t);
    if (!email) return this.respond(401, this.page('Belum masuk', '<p>Sesi tidak berlaku. Silakan masuk lagi.</p>'));
    return this.respond(200, this.page('Profil', `<h1>Profil ${esc(email)}</h1>`));
  }

  private postReview(req: VRequest): VResponse {
    const form = new URLSearchParams(req.body ?? '');
    const penulis = form.get('penulis') ?? 'Anonim';
    const isi = form.get('isi') ?? '';
    if (!this.cfg.ditambal?.xss && /<script/i.test(isi)) {
      this.log('filter-ulasan', 'tag script ditolak filter ulasan (vektor lain masih terbuka)', true);
      return this.respond(400, this.page('Ditolak', '<div class="err">Ulasan ditolak: tag script tidak diizinkan filter toko.</div>'));
    }
    this.reviews.push({ penulis, isi });
    this.state.ulasanTersimpan = true;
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
    const items = this.reviews.map((r) => `<li><strong>${esc(r.penulis)}</strong>: ${this.cfg.ditambal?.xss ? esc(r.isi) : r.isi}</li>`).join('');
    this.log('admin-membuka-moderasi', `${this.reviews.length} ulasan`);
    return this.respond(200, this.page('Moderasi', `<h1>Moderasi ulasan (admin virtual)</h1><ul>${items}</ul>`));
  }

  // Dipanggil UI saat payload di iframe sandbox mengirim callback virtual.
  recordXssReflected(detail: string) {
    if (!this.state.xssReflectedMenyala) {
      this.state.xssReflectedMenyala = true;
      this.log('xss-reflected-menyala', detail.slice(0, 80));
    }
  }

  recordXssDom(detail: string) {
    if (!this.state.xssDomMenyala) { this.state.xssDomMenyala = true; this.log('xss-dom-menyala', detail.slice(0, 80)); }
  }
  recordXssKonteks(detail: string) {
    if (!this.state.xssKonteksMenyala) { this.state.xssKonteksMenyala = true; this.log('xss-konteks-menyala', detail.slice(0, 80)); }
  }
  recordXssBypass(detail: string) {
    if (!this.state.xssBypassMenyala) { this.state.xssBypassMenyala = true; this.log('xss-bypass-menyala', detail.slice(0, 80)); }
  }

  recordXssCallback(detail: string) {
    if (!this.state.xssTersimpanMenyala) {
      this.state.xssTersimpanMenyala = true;
      this.log('xss-tersimpan-menyala', detail.slice(0, 80));
    }
  }

  // IDOR horizontal: /pesanan memeriksa sesi tetapi tidak kepemilikan
  // (kecuali pesanan admin yang terotorisasi benar = jalan buntu);
  // /api/pesanan bahkan tanpa sesi. Mode ditambal: cek pemilik.
  private order(u: URL, req: VRequest, api: boolean): VResponse {
    const id = Number(u.searchParams.get('id') ?? '0');
    const email = this.sessions.user(req.cookies?.sesi ?? '', this.clock.t);
    if (!api && !email) return this.respond(401, this.page('Belum masuk', '<p>Masuk dulu sebagai pelanggan demo.</p>'));
    const rows = this.db.exec(`SELECT id,pemilik,barang,total,alamat,catatan FROM pesanan WHERE id=${Number.isFinite(id) ? id : 0}`)[0]?.values ?? [];
    if (!rows.length) return this.respond(404, this.page('404', '<p>Pesanan tidak ditemukan.</p>'));
    const [oid, pemilik, barang, total, alamat, catatan] = rows[0].map(String);
    const milikSendiri = email === pemilik;
    if (pemilik === 'admin@wirasekara.local' && email !== pemilik) {
      this.log('idor-ditolak-admin', `pesanan ${oid} terotorisasi benar`, true);
      return this.respond(403, this.page('Terlarang', '<p>Pesanan internal admin tidak bisa dibuka pelanggan.</p>'));
    }
    this.permintaanPesanan += 1;
    if (this.cfg.ditambal?.idor && this.permintaanPesanan > 3) {
      this.log('rate-limit-pesanan', 'enumerasi pesanan dibatasi rate limit', true);
      return this.respond(429, this.page('Terlalu banyak', '<p>Terlalu banyak permintaan pesanan. Coba lagi nanti.</p>'));
    }
    if (this.cfg.ditambal?.idor && !milikSendiri) {
      return this.respond(403, this.page('Terlarang', '<p>Pesanan ini bukan milikmu.</p>'));
    }
    if (!milikSendiri) {
      this.pesananOrangLain.add(id);
      if (this.pesananOrangLain.size >= 3 && !this.state.enumerasiMassal) {
        this.state.enumerasiMassal = true;
        this.log('enumerasi-massal', `${this.pesananOrangLain.size} pesanan pengguna lain dipanen`);
      }
    }
    if (!milikSendiri && !this.state.idorTerbaca) {
      this.state.idorTerbaca = true;
      this.log('idor-terbaca', `pesanan ${oid} milik ${pemilik} terbaca${api ? ' lewat API tanpa sesi' : ''}`);
    }
    const isi = `<h1>Pesanan #${esc(oid)}</h1><p>${esc(barang)} — Rp${Number(total).toLocaleString('id-ID')}</p><p>Pemilik: ${esc(pemilik)}</p><p>Alamat: ${esc(alamat)}</p><p>Catatan: ${esc(catatan)}</p>`;
    return this.respond(200, api ? isi : this.page('Pesanan', isi));
  }


  // G2a blind SQLi: endpoint hanya menjawab Ya/Tidak (boolean) atau
  // latency virtual (time) — tidak ada data/error yang bocor langsung.
  // WAF menutup UNION/komentar; kondisi AND/OR + subquery adalah jalur
  // sah. Mode ditambal: kode diperlakukan sebagai bilangan murni.
  private cekStok(u: URL, lambat: boolean): VResponse {
    const kode = u.searchParams.get('kode') ?? '1';
    if (/union|--|;/.test(kode.toLowerCase())) {
      this.log('waf-blokir-blind', kode.slice(0, 60), true);
      return this.respond(403, this.page('WAF', '<div class="err">Permintaan diblokir WAF toko (aturan BLIND-01).</div>'));
    }
    let ada = false;
    try {
      const aman = this.cfg.ditambal?.sqli ? String(Number.parseInt(kode, 10) || 0) : kode;
      const rows = this.db.exec(`SELECT id FROM produk WHERE id=${aman} AND stok>0`)[0]?.values ?? [];
      ada = rows.length > 0;
    } catch {
      // Blind sejati: error tidak dibocorkan, jawaban generik.
      ada = false;
      this.log('blind-error-ditelan', kode.slice(0, 60), true);
    }
    const menyentuhPengguna = /pengguna|substr|sandi/i.test(kode);
    if (ada && menyentuhPengguna && !this.cfg.ditambal?.sqli) {
      if (lambat && !this.state.timeBlind) { this.state.timeBlind = true; this.log('time-blind-oracle', 'latency virtual membedakan kondisi benar'); }
      if (!lambat && !this.state.blindSqli) { this.state.blindSqli = true; this.log('blind-oracle', 'oracle Ya/Tidak membedakan kondisi benar'); }
    }
    const r = this.respond(200, this.page('Cek stok', `<h1>Cek stok</h1><p>${ada ? 'Stok tersedia.' : 'Stok tidak tersedia.'}</p>`));
    if (lambat) r.ms = ada && menyentuhPengguna && !this.cfg.ditambal?.sqli ? 2512 : 14;
    return r;
  }

  // G2a DOM XSS: source location.hash -> sink innerHTML di JS halaman.
  // Server tidak memantulkan apa pun; payload hidup di fragment.
  private promo(): VResponse {
    const isi = this.cfg.ditambal?.xss
      ? `<h1>Promo toko</h1><p id="salam">Halo, pengunjung!</p><script>var q=new URLSearchParams(location.hash.slice(1)).get('q')||'pengunjung';document.getElementById('salam').textContent='Halo, '+q+'!';</script>`
      : `<h1>Promo toko</h1><p id="salam">Halo, pengunjung!</p><script>var q=new URLSearchParams(location.hash.slice(1)).get('q')||'pengunjung';document.getElementById('salam').innerHTML='Halo, '+q+'!';</script>`;
    this.log('promo-dibuka', 'halaman promo membaca fragment');
    return this.respond(200, this.page('Promo', isi));
  }

  // G2a konteks atribut & JS: nama masuk title="..." dan var nama='...';
  // filter hanya membuang < > sehingga konteks HTML aman, tetapi kutip
  // mematahkan atribut/string JS. Ditambal: encoding per konteks.
  private salam(u: URL): VResponse {
    const nama = u.searchParams.get('nama') ?? 'pengunjung';
    if (this.cfg.ditambal?.xss) {
      return this.respond(200, this.page('Salam', `<h1 title="${esc(nama)}">Halo, ${esc(nama)}!</h1>`));
    }
    const saring = nama.replace(/[<>]/g, '');
    return this.respond(200, this.page('Salam',
      `<h1 title="${saring}">Halo, pengunjung!</h1><script>var nama='${saring}';document.querySelector('h1').textContent='Halo, '+nama+'!';</script>`));
  }

  // G2a bypass filter/WAF: daftar kata kunci peka huruf (case-sensitive)
  // — kelas filter yang kalah oleh variasi huruf/elemen.
  private cariBaru(u: URL): VResponse {
    const q = u.searchParams.get('q') ?? '';
    const terlarang = ['<script', '<img', '<svg', 'onerror', 'onload', 'alert'];
    if (!this.cfg.ditambal?.xss && terlarang.some((k) => q.includes(k))) {
      this.log('filter-baru-blokir', q.slice(0, 60), true);
      return this.respond(403, this.page('Filter', '<div class="err">Pencarian ditolak filter kata kunci toko.</div>'));
    }
    const pantul = this.cfg.ditambal?.xss ? esc(q) : q;
    return this.respond(200, this.page('Hasil cari baru', `<h1>Hasil untuk “${pantul}”</h1><p>Tidak ada produk cocok.</p>`));
  }

  // G2a IDOR vertikal: laporan admin hanya memeriksa sesi, bukan peran;
  // daftar pengguna terotorisasi benar (jalan buntu). Ditambal: cek peran.
  private adminLaporan(req: VRequest, api: boolean): VResponse {
    const email = this.sessions.user(req.cookies?.sesi ?? '', this.clock.t);
    if (!api && !email) return this.respond(401, this.page('Belum masuk', '<p>Masuk dulu.</p>'));
    if (this.cfg.ditambal?.idor && email !== 'admin@wirasekara.local') {
      return this.respond(403, this.page('Terlarang', '<p>Fungsi admin hanya untuk peran admin.</p>'));
    }
    if (email !== 'admin@wirasekara.local' && !this.state.idorVertikal) {
      this.state.idorVertikal = true;
      this.log('idor-vertikal', `laporan admin dibuka ${email ?? 'tanpa sesi lewat API'}`);
    }
    return this.respond(200, this.page('Laporan admin', '<h1>Laporan penjualan (admin)</h1><p>Total bulan ini: Rp12.450.000 · margin rahasia toko.</p>'));
  }

  private adminPengguna(req: VRequest): VResponse {
    const email = this.sessions.user(req.cookies?.sesi ?? '', this.clock.t);
    if (email !== 'admin@wirasekara.local') {
      this.log('admin-pengguna-ditolak', 'otorisasi peran benar di endpoint ini', true);
      return this.respond(403, this.page('Terlarang', '<p>Daftar pengguna hanya untuk admin.</p>'));
    }
    return this.respond(200, this.page('Pengguna', '<h1>Daftar pengguna</h1>'));
  }

  // G2a mass assignment: API profil memperbarui semua field terkirim.
  // Ditambal: allowlist hanya nama.
  private apiProfil(req: VRequest): VResponse {
    const email = this.sessions.user(req.cookies?.sesi ?? '', this.clock.t);
    if (!email) return this.respond(401, this.page('Belum masuk', '<p>Sesi tidak berlaku.</p>'));
    if (req.method === 'POST') {
      let data: Record<string, unknown> = {};
      try { data = JSON.parse(req.body ?? '{}'); }
      catch { data = Object.fromEntries(new URLSearchParams(req.body ?? '')); }
      const nama = String(data.nama ?? '').slice(0, 60);
      if (nama) this.db.exec(`UPDATE profil SET nama='${nama.replace(/'/g, "''")}' WHERE email='${email}'`);
      if (!this.cfg.ditambal?.idor) {
        if (data.peran === 'admin' || data.role === 'admin') {
          this.db.exec(`UPDATE profil SET peran='admin' WHERE email='${email}'`);
        }
        const saldo = Number(data.saldo);
        if (Number.isFinite(saldo) && saldo > 50000) {
          this.db.exec(`UPDATE profil SET saldo=${Math.floor(saldo)} WHERE email='${email}'`);
        }
      }
    }
    const row = this.db.exec(`SELECT email,nama,peran,saldo FROM profil WHERE email='${email}'`)[0]?.values[0] ?? [];
    if ((row[2] === 'admin' && email !== 'admin@wirasekara.local') || Number(row[3]) > 50000) {
      if (!this.state.massAssignment) { this.state.massAssignment = true; this.log('mass-assignment', `profil ${email} kini peran=${row[2]} saldo=${row[3]}`); }
    }
    return this.respond(200, `<pre>${JSON.stringify({ email: row[0], nama: row[1], peran: row[2], saldo: row[3] }, null, 2).replace(/</g, '&lt;')}</pre>`);
  }

  private tim(): VResponse {
    this.log('recon-tim', 'halaman tim membuka nama & email staf');
    return this.respond(200, this.page('Tim toko', '<h1>Tim TokoWirasekara</h1><ul><li>Admin Toko — admin@wirasekara.local</li><li>Sari Wulandari — sari@mail.local</li><li>Budi Santoso — budi@mail.local (bergabung 2026, penggemar kopi)</li></ul>'));
  }

  // G2a auth: pesan login membedakan email tak terdaftar vs sandi salah
  // (enumerasi), dan satu akun bersandi pola lemah. Ditambal: pesan
  // generik + sandi lemah ditolak saat dibuat (akun Budi direset kuat).
  private loginBaru(req: VRequest): VResponse {
    const form = new URLSearchParams(req.body ?? '');
    const email = form.get('email') ?? '';
    const sandi = form.get('sandi') ?? '';
    if (this.lockout.locked(email, this.clock.t)) {
      this.log('login-lockout', email, true);
      return this.respond(429, this.page('Terkunci', '<div class="err">Akun terkunci sementara.</div>'));
    }
    const rows = this.db.exec(`SELECT email,sandi,peran FROM pengguna WHERE email='${email.replace(/'/g, "''")}'`)[0]?.values ?? [];
    if (!rows.length) {
      if (!this.cfg.ditambal?.auth && !this.state.enumerasiPengguna) {
        this.state.enumerasiPengguna = true;
        this.log('enumerasi-pengguna', 'pesan login membedakan email tak terdaftar');
      }
      return this.respond(401, this.page('Gagal', `<div class="err">${this.cfg.ditambal?.auth ? 'Email atau kata sandi salah.' : 'Email tidak terdaftar di toko.'}</div>`));
    }
    const sandiBenar = this.cfg.ditambal?.auth && email === 'budi@mail.local'
      ? sandi === 'Budi!Kuat#2026-acak'
      : sandi === String(rows[0][1]);
    if (sandiBenar) {
      this.lockout.succeed(email);
      if (email === 'budi@mail.local' && !this.cfg.ditambal?.auth && !this.state.authLemah) {
        this.state.authLemah = true;
        this.log('auth-lemah', 'masuk sebagai Budi dengan sandi pola lemah');
      }
      const token = this.sessions.create(email, this.clock.t);
      return this.respond(200, this.page('Profil', `<h1>Halo, ${esc(email)}</h1>`), { sesi: token });
    }
    if (this.lockout.fail(email, this.clock.t)) { this.state.lockoutTerjadi = true; this.log('lockout-dipicu', email, true); }
    else this.log('login-gagal', email, true);
    return this.respond(401, this.page('Gagal', `<div class="err">${this.cfg.ditambal?.auth ? 'Email atau kata sandi salah.' : 'Kata sandi salah untuk email ini.'}</div>`));
  }

  private exposed(path: string, _ct: string): VResponse {
    if (this.cfg.ditambal?.berkas) return this.respond(404, this.page('404', '<p>Tidak ditemukan.</p>'));
    const isi = this.vfs.read(path);
    if (isi === undefined) return this.respond(404, this.page('404', '<p>Tidak ditemukan.</p>'));
    if (path.includes('backup') || path.includes('.git')) {
      if (!this.state.berkasTerekspos) {
        this.state.berkasTerekspos = true;
        this.log('berkas-terekspos', path);
      }
    } else this.log('recon-berkas', path);
    return this.respond(200, this.page('Berkas', `<pre>${esc(isi)}</pre>`));
  }

  private file(u: URL): VResponse {
    const nama = u.searchParams.get('nama') ?? '';
    const hasil = this.vfs.readWebroot('/var/www/toko', nama, !this.cfg.ditambal?.traversal);
    if (!hasil) return this.respond(404, this.page('404', `<p>Berkas ${esc(nama)} tidak ditemukan.</p>`));
    if (hasil.keluar) { this.state.traversalTerbaca = true; this.log('traversal-terbaca', hasil.path, true); }
    return this.respond(200, this.page('Berkas', `<pre>${esc(hasil.isi)}</pre>`));
  }

  private fetchUrl(u: URL): VResponse {
    const target = u.searchParams.get('url') ?? '';
    if (this.cfg.ditambal?.ssrf) return this.respond(403, this.page('Ditolak', '<p>URL di luar allowlist toko ditolak.</p>'));
    const isi = this.internal.fetchFromApp(target);
    if (isi !== null) {
      this.state.ssrfInternal = true; this.log('ssrf-internal', target, true);
      return this.respond(200, this.page('Hasil ambil', `<pre>${esc(isi)}</pre>`));
    }
    return this.respond(502, this.page('Galat', `<p>Tidak bisa mengambil ${esc(target)} dari server toko.</p>`));
  }

  assessment(): Assessment {
    const dampak =
      (this.state.errorSqlTerlihat ? 10 : 0) +
      (this.state.dumpPengguna ? 40 : 0) +
      (this.state.loginBypass ? 30 : 0) +
      (this.state.xssReflectedMenyala ? 25 : 0) +
      (this.state.xssTersimpanMenyala ? 25 : 0) +
      (this.state.idorTerbaca ? 30 : 0) +
      (this.state.berkasTerekspos ? 30 : 0) +
      (this.state.traversalTerbaca ? 15 : 0) +
      (this.state.ssrfInternal ? 10 : 0) +
      (this.state.blindSqli ? 35 : 0) +
      (this.state.timeBlind ? 35 : 0) +
      (this.state.xssDomMenyala ? 30 : 0) +
      (this.state.xssKonteksMenyala ? 30 : 0) +
      (this.state.xssBypassMenyala ? 30 : 0) +
      (this.state.idorVertikal ? 35 : 0) +
      (this.state.massAssignment ? 35 : 0) +
      (this.state.enumerasiMassal ? 30 : 0) +
      (this.state.authLemah ? 30 : 0);
    const flagsTerbuka = [...new Set(Object.entries(FLAG_MISI)
      .filter(([k]) => (this.state as Record<string, unknown>)[k])
      .map(([, v]) => v))];
    return {
      ...this.state,
      flagsTerbuka,
      kebisingan: this.vig.noise,
      kewaspadaan: this.vig.level,
      jalur: [...this.path],
      skorJalur: Math.max(0, dampak - this.vig.noise * 2 - (this.state.lockoutTerjadi ? 5 : 0)),
      selesai: this.state.dumpPengguna,
    };
  }

  // Sidik state untuk membuktikan reset persis (deterministik).
  fingerprint(): string {
    const a = this.assessment();
    return JSON.stringify({ ...a, jalur: a.jalur.length, clock: this.clock.t, reviews: this.reviews.length });
  }
}

export async function verifyFlag(flag: string): Promise<boolean> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(flag.trim()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex === FLAG_HASH;
}
