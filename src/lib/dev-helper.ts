// dev-helper (Wave E): bundle helper developer murni.

export function slugDev(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
export function pesanCommit(jenis: string, scope: string, deskripsi: string, breaking = false): string {
  const d = deskripsi.trim().replace(/\.$/, '');
  const kepala = `${jenis}${scope.trim() ? `(${slugDev(scope)})` : ''}${breaking ? '!' : ''}: ${d.charAt(0).toLowerCase()}${d.slice(1)}`;
  return kepala;
}
export function namaBranch(jenis: string, deskripsi: string, tiket = ''): string {
  const awalan: Record<string, string> = {
    feat: 'feature', fix: 'fix', docs: 'docs', refactor: 'refactor',
    chore: 'chore', test: 'test', perf: 'perf', ci: 'ci',
  };
  return `${awalan[jenis] ?? jenis}/${tiket.trim() ? `${slugDev(tiket)}-` : ''}${slugDev(deskripsi)}`;
}

export const MIME: Record<string, string> = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', xml: 'application/xml', csv: 'text/csv', md: 'text/markdown',
  txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml',
  ico: 'image/x-icon', pdf: 'application/pdf', zip: 'application/zip',
  gz: 'application/gzip', tar: 'application/x-tar', mp3: 'audio/mpeg',
  wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm',
  mov: 'video/quicktime', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
  otf: 'font/otf', wasm: 'application/wasm', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  epub: 'application/epub+zip', apk: 'application/vnd.android.package-archive',
  bin: 'application/octet-stream', yaml: 'application/yaml', yml: 'application/yaml',
  toml: 'application/toml', sql: 'application/sql', sh: 'application/x-sh',
};
export function cariMime(kueri: string): [string, string][] {
  const q = kueri.trim().toLowerCase().replace(/^\./, '');
  return Object.entries(MIME).filter(([ext, mime]) => !q || ext.includes(q) || mime.includes(q));
}

export interface PolaRegex { nama: string; pola: string; contoh: string; catatan: string; namaEn: string; contohEn?: string; catatanEn: string }
export const POLA_REGEX: PolaRegex[] = [
  { nama: 'Email', pola: String.raw`^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`, contoh: 'aris@arc.ai.id', catatan: 'Validasi longgar; verifikasi sungguhan lewat email konfirmasi.', namaEn: 'Email', catatanEn: 'Loose validation; real verification goes through a confirmation email.' },
  { nama: 'Nomor HP Indonesia', pola: String.raw`^(?:\+62|62|0)8\d{7,12}$`, contoh: '081234567890', catatan: 'Tanpa spasi/strip; normalisasi dulu bila perlu.', namaEn: 'Indonesian mobile number', catatanEn: 'No spaces/dashes; normalize first if needed.' },
  { nama: 'NIK (16 digit)', pola: String.raw`^\d{16}$`, contoh: '3471011705900001', catatan: 'Hanya bentuk; struktur wilayah/tanggal perlu parser NIK.', namaEn: 'NIK (16 digits)', catatanEn: 'Shape only; region/date structure needs an NIK parser.' },
  { nama: 'NPWP 15/16 digit', pola: String.raw`^\d{15,16}$`, contoh: '123456789012345', catatan: 'Tanpa titik/strip.', namaEn: 'NPWP 15/16 digits', catatanEn: 'No dots/dashes.' },
  { nama: 'URL http(s)', pola: String.raw`^https?:\/\/[^\s/$.?#].[^\s]*$`, contoh: 'https://arc.ai.id/tools/', catatan: 'Longgar; gunakan URL parser untuk keputusan keamanan.', namaEn: 'http(s) URL', catatanEn: 'Loose; use a URL parser for security decisions.' },
  { nama: 'Slug', pola: String.raw`^[a-z0-9]+(?:-[a-z0-9]+)*$`, contoh: 'halo-dunia-2026', catatan: 'Huruf kecil, angka, strip tunggal.', namaEn: 'Slug', catatanEn: 'Lowercase letters, digits, single dashes.', contohEn: 'hello-world-2026' },
  { nama: 'Hex warna', pola: String.raw`^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$`, contoh: '#2563eb', catatan: '3/6/8 digit.', namaEn: 'Hex colour', catatanEn: '3/6/8 digits.' },
  { nama: 'UUID v4', pola: String.raw`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, contoh: '550e8400-e29b-41d4-a716-446655440000', catatan: 'Case-insensitive bila ditambah flag i.', namaEn: 'UUID v4', catatanEn: 'Case-insensitive when the i flag is added.' },
  { nama: 'IPv4', pola: String.raw`^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$`, contoh: '192.168.1.1', catatan: 'Oktet 0–255.', namaEn: 'IPv4', catatanEn: 'Octets 0–255.' },
  { nama: 'Tanggal ISO', pola: String.raw`^\d{4}-\d{2}-\d{2}$`, contoh: '2026-12-17', catatan: 'Bentuk saja; 2026-02-30 lolos pola ini.', namaEn: 'ISO date', catatanEn: 'Shape only; 2026-02-30 passes this pattern.' },
  { nama: 'Kata sandi kuat', pola: String.raw`^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$`, contoh: 'Kopi-Pahit-2026!', catatan: 'Minimal 12 + 4 kelas karakter.', namaEn: 'Strong password', catatanEn: 'At least 12 chars + 4 character classes.', contohEn: 'Bitter-Coffee-2026!' },
  { nama: 'Semver', pola: String.raw`^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$`, contoh: '1.2.3-beta.1+build.5', catatan: 'SemVer 2.0 longgar.', namaEn: 'Semver', catatanEn: 'Loose SemVer 2.0.' },
];

function nilaiSql(v: unknown): string {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  const s = String(v).trim();
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return s;
  return `'${s.replaceAll("'", "''")}'`;
}
export function jsonKeSqlInsert(json: string, tabel: string, locale: 'id' | 'en' = 'id'): string {
  const data = JSON.parse(json);
  const baris = Array.isArray(data) ? data : [data];
  if (!baris.length || typeof baris[0] !== 'object' || baris[0] === null) {
    throw new Error(locale === 'en' ? 'JSON must be an array of objects (or a single object).' : 'JSON harus array objek (atau satu objek).');
  }
  const kolom = [...new Set(baris.flatMap((b) => Object.keys(b as object)))];
  const namaTabel = /^[A-Za-z_][A-Za-z0-9_]*$/.test(tabel.trim()) ? tabel.trim() : (locale === 'en' ? 'table_name' : 'tabel');
  const nilai = baris.map((b) => `  (${kolom.map((k) => nilaiSql((b as Record<string, unknown>)[k])).join(', ')})`);
  return `INSERT INTO ${namaTabel} (${kolom.join(', ')})\nVALUES\n${nilai.join(',\n')};`;
}
export function csvKeSqlInsert(csv: string, tabel: string, locale: 'id' | 'en' = 'id'): string {
  const barisMentah = csv.trim().split(/\r?\n/).filter((b) => b.trim());
  if (barisMentah.length < 2) throw new Error(locale === 'en' ? 'CSV needs a header + at least one data row.' : 'CSV perlu header + minimal satu baris data.');
  const pisah = (b: string) => b.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ''));
  const header = pisah(barisMentah[0]).map((h) => slugDev(h).replaceAll('-', '_') || (locale === 'en' ? 'column' : 'kolom'));
  const objek = barisMentah.slice(1).map((b) => {
    const sel = pisah(b);
    return Object.fromEntries(header.map((h, i) => [h, sel[i] ?? '']));
  });
  return jsonKeSqlInsert(JSON.stringify(objek), tabel, locale);
}
export function daftarKeInClause(daftar: string): string {
  const item = daftar.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  return `IN (${item.map((s) => nilaiSql(s)).join(', ')})`;
}

// --- Jaringan ---
export function ipv4KeInt(ip: string): number | null {
  const bagian = ip.trim().split('.');
  if (bagian.length !== 4) return null;
  let n = 0;
  for (const b of bagian) {
    if (!/^\d+$/.test(b)) return null;
    const v = Number(b);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}
export function intKeIpv4(n: number): string {
  return [24, 16, 8, 0].map((geser) => Math.floor(n / 2 ** geser) % 256).join('.');
}
export interface Subnet { cidr: string; jaringan: string; broadcast: string; hostPertama: string; hostTerakhir: string; jumlahHost: number }
export function bagiSubnet(cidr: string, prefixBaru: number, locale: 'id' | 'en' = 'id'): Subnet[] {
  const m = /^([\d.]+)\/(\d{1,2})$/.exec(cidr.trim());
  if (!m) throw new Error(locale === 'en' ? 'Invalid CIDR format, e.g. 192.168.1.0/24.' : 'Format CIDR tidak valid, contoh 192.168.1.0/24.');
  const ip = ipv4KeInt(m[1]);
  const prefix = Number(m[2]);
  if (ip === null || prefix > 32) throw new Error(locale === 'en' ? 'Invalid address/prefix.' : 'Alamat/prefix tidak valid.');
  if (prefixBaru < prefix || prefixBaru > 32) throw new Error(locale === 'en' ? `The new prefix must be ${prefix}–32.` : `Prefix baru harus ${prefix}–32.`);
  const jumlah = 2 ** (prefixBaru - prefix);
  if (jumlah > 1024) throw new Error(locale === 'en' ? 'Too many subnets (>1024); raise the starting prefix.' : 'Terlalu banyak subnet (>1024); naikkan prefix awal.');
  const ukuran = 2 ** (32 - prefixBaru);
  const basis = Math.floor(ip / 2 ** (32 - prefix)) * 2 ** (32 - prefix);
  return Array.from({ length: jumlah }, (_, i) => {
    const awal = basis + i * ukuran;
    const akhir = awal + ukuran - 1;
    return {
      cidr: `${intKeIpv4(awal)}/${prefixBaru}`,
      jaringan: intKeIpv4(awal), broadcast: intKeIpv4(akhir),
      hostPertama: intKeIpv4(prefixBaru >= 31 ? awal : awal + 1),
      hostTerakhir: intKeIpv4(prefixBaru >= 31 ? akhir : akhir - 1),
      jumlahHost: prefixBaru >= 31 ? ukuran : ukuran - 2,
    };
  });
}
export function kembangkanIpv6(ip: string): string | null {
  let s = ip.trim().toLowerCase();
  if (!s.includes(':')) return null;
  if (s.includes('.')) { // IPv4-mapped di ekor
    const idx = s.lastIndexOf(':');
    const v4 = ipv4KeInt(s.slice(idx + 1));
    if (v4 === null) return null;
    s = `${s.slice(0, idx)}:${Math.floor(v4 / 65536).toString(16)}:${(v4 % 65536).toString(16)}`;
  }
  const [kiri, kanan] = s.split('::');
  let grup: string[];
  if (kanan !== undefined) {
    const a = kiri ? kiri.split(':') : [];
    const b = kanan ? kanan.split(':') : [];
    if (a.length + b.length > 8) return null;
    grup = [...a, ...Array(8 - a.length - b.length).fill('0'), ...b];
  } else {
    grup = s.split(':');
  }
  if (grup.length !== 8 || grup.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return grup.map((g) => g.padStart(4, '0')).join(':');
}
export function ringkasIpv6(ip: string): string | null {
  const penuh = kembangkanIpv6(ip);
  if (!penuh) return null;
  const grup = penuh.split(':').map((g) => parseInt(g, 16).toString(16));
  // Rangkaian nol terpanjang (>=2) jadi ::
  let terbaik = { awal: -1, panjang: 0 }, kini = { awal: -1, panjang: 0 };
  grup.forEach((g, i) => {
    if (g === '0') {
      if (kini.awal < 0) kini = { awal: i, panjang: 1 }; else kini.panjang++;
      if (kini.panjang > terbaik.panjang) terbaik = { ...kini };
    } else kini = { awal: -1, panjang: 0 };
  });
  if (terbaik.panjang < 2) return grup.join(':');
  const kiri = grup.slice(0, terbaik.awal).join(':');
  const kanan = grup.slice(terbaik.awal + terbaik.panjang).join(':');
  return `${kiri}::${kanan}`;
}

// --- Query string ---
export function parseQuery(qs: string): [string, string][] {
  const bersih = qs.trim().replace(/^\?/, '');
  const dariUrl = bersih.includes('://') ? (bersih.split('?')[1] ?? '') : bersih;
  return [...new URLSearchParams(dariUrl.split('#')[0]).entries()];
}
export function bangunQuery(pasangan: [string, string][]): string {
  const p = new URLSearchParams();
  pasangan.forEach(([k, v]) => { if (k.trim()) p.append(k.trim(), v); });
  return p.toString();
}

// --- Generator kode request (tanpa mengirim apa pun) ---
export interface OpsiRequest { metode: string; url: string; header: [string, string][]; body: string }
export function kodeRequest(o: OpsiRequest, gaya: 'fetch' | 'axios' | 'curl' | 'httpie', locale: 'id' | 'en' = 'id'): string {
  const metode = o.metode.toUpperCase();
  const adaBody = o.body.trim() !== '' && metode !== 'GET' && metode !== 'HEAD';
  const headerJson = o.header.filter(([k]) => k.trim());
  if (gaya === 'curl') {
    const baris = [`curl -X ${metode} '${o.url}'`];
    headerJson.forEach(([k, v]) => baris.push(`  -H '${k}: ${v}'`));
    if (adaBody) baris.push(`  -d '${o.body.replaceAll("'", "'\\''")}'`);
    return baris.join(' \\\n');
  }
  if (gaya === 'httpie') {
    const baris = [`http ${metode} '${o.url}'`];
    headerJson.forEach(([k, v]) => baris.push(`  '${k}:${v}'`));
    if (adaBody) baris.push(`  --raw '${o.body.replaceAll("'", "'\\''")}'`);
    return baris.join(' \\\n');
  }
  const headerObj = headerJson.length
    ? `,\n  headers: { ${headerJson.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`
    : '';
  if (gaya === 'axios') {
    return `import axios from 'axios';\n\nconst { data } = await axios({\n  method: '${metode.toLowerCase()}',\n  url: '${o.url}'${headerObj}${adaBody ? `,\n  data: ${o.body.trim()}` : ''}\n});\nconsole.log(data);`;
  }
  const v = locale === 'en' ? 'response' : 'respons';
  return `const ${v} = await fetch('${o.url}', {\n  method: '${metode}'${headerObj}${adaBody ? `,\n  body: JSON.stringify(${o.body.trim()})` : ''}\n});\nconst data = await ${v}.json();\nconsole.log(data);`;
}
