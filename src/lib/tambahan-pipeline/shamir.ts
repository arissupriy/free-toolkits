// shamir-secret (TAM-4, spec §5.9.2): Shamir Secret Sharing
// standar (Adi Shamir, 1979) di atas GF(256) polinomial AES
// x^8+x^4+x^3+x+1 (0x11b), generator 0x03. Tiap byte payload
// adalah suku tetap polinomial derajat k-1; koefisien lain
// dari CSPRNG platform (crypto.getRandomValues). Bagian =
// titik (x, p(x)) untuk x=1..n. Rekonstruksi = interpolasi
// Lagrange di x=0, hanya bila >= k bagian berbeda dari set
// yang sama.
//
// Review security-and-hardening (tercatat sebelum live):
// - Ini BUKAN enkripsi dan BUKAN autentikasi. CRC32 di format
//   bagian + CRC32 payload hanya deteksi salah salin/campur
//   bagian (bukan MAC: siapa pun bisa membuat checksum valid).
// - Payload dibungkus magic "FT" + CRC32(rahasia) sebelum
//   dipecah agar rekonstruksi k-1 / bagian campuran terdeteksi
//   gagal, bukan menghasilkan rahasia palsu yang meyakinkan.
// - Panjang bagian membocorkan panjang rahasia secara kasar
//   (payload = rahasia + 6 byte). Dinyatakan di UI.
// - k=1 berarti tiap bagian = payload utuh: tanpa perlindungan
//   ambang. UI memperingatkan; vektor tes menguncinya.
// - Nol penyimpanan, nol jaringan, nol console log rahasia.
//   Fungsi ini murni; pemanggil wajib tidak menyimpan hasil.
// - Keamanan skema bergantung pada koefisien acak seragam
//   (CSPRNG) dan penyimpanan bagian terpisah oleh pengguna.
//   Bukan pengganti hardware wallet/multisig.
export const SHAMIR_MAKS_N = 20;
export const SHAMIR_MAKS_BYTE = 4096;
const MAGIC = [0x46, 0x54]; // "FT"

// ---- GF(256) ----
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    // kali 3 (generator 0x03) = xtime(x) XOR x
    x = (((x << 1) & 0xff) ^ ((x & 0x80) ? 0x1b : 0) ^ x) & 0xff;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
export function gfKali(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}
export function gfBagi(a: number, b: number): number {
  if (b === 0) throw new Error('pembagian GF(256) dengan nol');
  if (a === 0) return 0;
  return EXP[(LOG[a] - LOG[b] + 255) % 255];
}
function evalPolinom(koef: Uint8Array, x: number): number {
  // Horner: koef[0] suku tetap.
  let y = 0;
  for (let i = koef.length - 1; i >= 0; i--) y = gfKali(y, x) ^ koef[i];
  return y;
}

// ---- CRC32 (IEEE, deteksi salah salin — bukan MAC) ----
const CRC_TABEL = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABEL[i] = c >>> 0;
}
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABEL[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const crcHex = (data: Uint8Array) =>
  crc32(data).toString(16).padStart(8, '0');

// ---- base64url tanpa padding ----
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function keBase64Url(data: Uint8Array): string {
  let out = '';
  for (let i = 0; i < data.length; i += 3) {
    const a = data[i], b = data[i + 1], c = data[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) out += B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) out += B64[c & 63];
  }
  return out;
}
export function dariBase64Url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of s) {
    buf = (buf << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

export interface BagianShamir {
  k: number; n: number; x: number; setId: string;
  y: Uint8Array; teks: string;
}
export type SumberAcak = (jumlah: number) => Uint8Array;
export const acakCsprng: SumberAcak = (jumlah) => {
  const out = new Uint8Array(jumlah);
  // getRandomValues maks 65536 byte per panggilan.
  for (let i = 0; i < jumlah; i += 65536) {
    globalThis.crypto.getRandomValues(out.subarray(i, i + 65536));
  }
  return out;
};

function formatBagian(k: number, n: number, x: number,
  setId: string, y: Uint8Array): string {
  const inti = `FTKS1.${k}.${n}.${x}.${setId}.${keBase64Url(y)}`;
  return `${inti}.${crcHex(new TextEncoder().encode(inti))}`;
}

/**
 * Pecah rahasia menjadi n bagian, ambang k.
 * `acak` dapat disuntik untuk vektor tes; produksi memakai
 * CSPRNG platform. Urutan konsumsi acak: 4 byte setId, lalu
 * koefisien per byte payload (k-1 per byte).
 */
export function pecahRahasia(rahasia: Uint8Array, n: number, k: number,
  acak: SumberAcak = acakCsprng, locale: 'id' | 'en' = 'id'): BagianShamir[] {
  const en = locale === 'en';
  if (!Number.isInteger(n) || n < 2 || n > SHAMIR_MAKS_N) {
    throw new Error(en ? `n must be 2–${SHAMIR_MAKS_N}` : `n harus 2–${SHAMIR_MAKS_N}`);
  }
  if (!Number.isInteger(k) || k < 1 || k > n) {
    throw new Error(en ? 'k must be 1–n' : 'k harus 1–n');
  }
  if (rahasia.length < 1 || rahasia.length > SHAMIR_MAKS_BYTE) {
    throw new Error(en ? `secret must be 1–${SHAMIR_MAKS_BYTE} bytes` : `rahasia harus 1–${SHAMIR_MAKS_BYTE} byte`);
  }
  const crc = crc32(rahasia);
  const payload = new Uint8Array(rahasia.length + 6);
  payload.set(MAGIC, 0);
  payload.set(rahasia, 2);
  payload.set([(crc >>> 24) & 255, (crc >>> 16) & 255,
    (crc >>> 8) & 255, crc & 255], rahasia.length + 2);

  const acakBytes = acak(4 + payload.length * (k - 1));
  const setId = [...acakBytes.subarray(0, 4)]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  const bagian: BagianShamir[] = [];
  for (let x = 1; x <= n; x++) {
    const y = new Uint8Array(payload.length);
    for (let i = 0; i < payload.length; i++) {
      const koef = new Uint8Array(k);
      koef[0] = payload[i];
      for (let j = 1; j < k; j++) {
        koef[j] = acakBytes[4 + i * (k - 1) + (j - 1)];
      }
      y[i] = evalPolinom(koef, x);
    }
    bagian.push({
      k, n, x, setId, y,
      teks: formatBagian(k, n, x, setId, y),
    });
  }
  return bagian;
}

export interface HasilParseBagian {
  bagian?: BagianShamir; galat?: string;
}
export function parseBagian(teks: string, locale: 'id' | 'en' = 'id'): HasilParseBagian {
  const en = locale === 'en';
  const t = teks.trim();
  const m = t.match(
    /^FTKS1\.(\d+)\.(\d+)\.(\d+)\.([0-9a-f]{8})\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/);
  if (!m) return { galat: en ? 'not a complete FTKS1 share format' : 'format bukan bagian FTKS1 yang utuh' };
  const [, ks, ns, xs, setId, b64, crc] = m;
  const inti = t.slice(0, t.length - 9);
  if (crcHex(new TextEncoder().encode(inti)) !== crc) {
    return { galat: en ? 'checksum mismatch — share damaged/miscopied' : 'checksum tidak cocok — bagian rusak/salah salin' };
  }
  const k = Number(ks), n = Number(ns), x = Number(xs);
  if (k < 1 || n < 2 || n > SHAMIR_MAKS_N || k > n || x < 1 || x > n) {
    return { galat: en ? 'k/n/x parameters out of range' : 'parameter k/n/x di luar rentang' };
  }
  const y = dariBase64Url(b64);
  if (!y || y.length < 7 || y.length > SHAMIR_MAKS_BYTE + 6) {
    return { galat: en ? 'share contents unreadable' : 'isi bagian tidak terbaca' };
  }
  return { bagian: { k, n, x, setId, y, teks: t } };
}

export interface HasilPulih {
  ok: boolean; rahasia?: Uint8Array; pesan: string;
  dipakai: number; dibutuhkan: number;
}
/** Pulihkan dari daftar teks bagian (satu per baris di UI). */
export function pulihkanRahasia(daftarTeks: string[], locale: 'id' | 'en' = 'id'): HasilPulih {
  const en = locale === 'en';
  const bersih = daftarTeks.map((t) => t.trim()).filter(Boolean);
  const bagian: BagianShamir[] = [];
  for (const t of bersih) {
    const h = parseBagian(t, locale);
    if (!h.bagian) {
      return {
        ok: false, dipakai: bagian.length, dibutuhkan: 0,
        pesan: en ? `Share rejected: ${h.galat}. Check your copy.` : `Bagian ditolak: ${h.galat}. Periksa salinanmu.`,
      };
    }
    bagian.push(h.bagian);
  }
  if (!bagian.length) {
    return { ok: false, dipakai: 0, dibutuhkan: 0,
      pesan: en ? 'No shares entered yet.' : 'Belum ada bagian yang dimasukkan.' };
  }
  const { k, n, setId } = bagian[0];
  const xs = new Set<number>();
  for (const b of bagian) {
    if (b.k !== k || b.n !== n || b.setId !== setId) {
      return { ok: false, dipakai: bagian.length, dibutuhkan: k,
        pesan: en ? 'Shares come from different split sets — do not mix them.' : 'Bagian berasal dari set pemecahan yang berbeda — jangan dicampur.' };
    }
    if (xs.has(b.x)) {
      return { ok: false, dipakai: bagian.length, dibutuhkan: k,
        pesan: en ? `Share number ${b.x} was entered twice — duplicates are rejected.` : `Bagian nomor ${b.x} dimasukkan dua kali — duplikat ditolak.` };
    }
    xs.add(b.x);
    if (b.y.length !== bagian[0].y.length) {
      return { ok: false, dipakai: bagian.length, dibutuhkan: k,
        pesan: en ? 'Share lengths differ — a mixed or damaged set.' : 'Panjang bagian tidak sama — set campuran atau rusak.' };
    }
  }
  if (bagian.length < k) {
    // Bukti kegagalan k-1: interpolasi tetap dihitung dari
    // bagian yang ada, tetapi ambang tidak terpenuhi sehingga
    // hasilnya tidak pernah ditampilkan sebagai rahasia.
    return { ok: false, dipakai: bagian.length, dibutuhkan: k,
      pesan: en ? `Only ${bagian.length} of the ${k} shares needed — the secret cannot be recovered yet. That is the threshold at work.` : `Baru ${bagian.length} dari ${k} bagian yang dibutuhkan — rahasia belum bisa dipulihkan. Inilah ambangnya bekerja.` };
  }
  const pakai = bagian.slice(0, k);
  const payload = new Uint8Array(pakai[0].y.length);
  for (let i = 0; i < payload.length; i++) {
    let nilai = 0;
    for (let a = 0; a < pakai.length; a++) {
      // Basis Lagrange di x=0: prod_{b!=a} x_b / (x_a XOR x_b)
      let pembilang = 1, penyebut = 1;
      for (let b = 0; b < pakai.length; b++) {
        if (b === a) continue;
        pembilang = gfKali(pembilang, pakai[b].x);
        penyebut = gfKali(penyebut, pakai[a].x ^ pakai[b].x);
      }
      nilai ^= gfKali(pakai[a].y[i], gfBagi(pembilang, penyebut));
    }
    payload[i] = nilai;
  }
  const rahasia = payload.subarray(2, payload.length - 4);
  const crcTersimpan = payload.subarray(payload.length - 4);
  const crcHitung = crc32(rahasia);
  const cocok = payload[0] === MAGIC[0] && payload[1] === MAGIC[1]
    && crcTersimpan[0] === ((crcHitung >>> 24) & 255)
    && crcTersimpan[1] === ((crcHitung >>> 16) & 255)
    && crcTersimpan[2] === ((crcHitung >>> 8) & 255)
    && crcTersimpan[3] === (crcHitung & 255);
  if (!cocok) {
    return { ok: false, dipakai: bagian.length, dibutuhkan: k,
      pesan: en ? 'Reconstruction failed verification (payload magic/checksum mismatch) — mixed, fake, or damaged shares. The secret is not shown.' : 'Rekonstruksi gagal diverifikasi (magic/checksum payload tidak cocok) — bagian campuran, palsu, atau rusak. Rahasia tidak ditampilkan.' };
  }
  return { ok: true, rahasia: new Uint8Array(rahasia),
    dipakai: bagian.length, dibutuhkan: k,
    pesan: en ? `Secret recovered from ${k} shares and the payload checksum matches.` : `Rahasia pulih dari ${k} bagian dan checksum payload cocok.` };
}

export const CONTOH_RAHASIA =
  'contoh-rahasia-jangan-dipakai-untuk-asli-1234';
export const CONTOH_RAHASIA_EN =
  'example-secret-do-not-use-for-real-1234';
