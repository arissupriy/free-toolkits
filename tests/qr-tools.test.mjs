// Tes Node Sprint ARC-5 (Kategori 6): pasangan QR #96/#97.
// Jalankan: node --test tests/qr-tools.test.mjs
// Mencakup: payload Wi-Fi byte-exact (Jebakan 12), vCard CRLF +
// folding 75 OKTET UTF-8 tanpa membelah multibyte (Jebakan 13),
// batas kapasitas v40 per level dibuktikan ulang dengan pustaka
// situs (Jebakan 14), klasifikasi hasil pindai (Jebakan 9: tidak
// pernah ada tautan otomatis untuk skema berbahaya), dan round-trip
// penuh: encoder #96 (qrcode-generator) -> PNG -> decoder #97
// (zxing-wasm reader, BarcodeDetector absen di Node = jalur
// fallback yang teruji).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import zlib from 'node:zlib';

import {
  QR_CAPACITY_BYTES, utf8ByteLength, encodeQrMatrix, QrCapacityError,
} from '../src/lib/qr-pipeline/qr-core.ts';
import {
  escapeWifiValue, buildWifiPayload, escapeVCardValue, foldVCardLine,
  buildVCard, buildMecard,
} from '../src/lib/qr-pipeline/payloads.ts';
import { parseScanResult } from '../src/lib/qr-pipeline/scan-parse.ts';

// ---------- Kapasitas (Jebakan 14) ----------

test('kapasitas v40 persis seperti terbukti empiris di konsep §6.A', () => {
  assert.deepEqual(QR_CAPACITY_BYTES, { L: 2953, M: 2331, Q: 1663, H: 1273 });
});

test('utf8ByteLength menghitung byte, bukan unit UTF-16', () => {
  assert.equal(utf8ByteLength('abc'), 3);
  assert.equal(utf8ByteLength('é'), 2);
  assert.equal(utf8ByteLength('€'), 3);
  assert.equal(utf8ByteLength('😀'), 4);
  assert.equal(utf8ByteLength(''), 0);
});

for (const [level, cap] of Object.entries(QR_CAPACITY_BYTES)) {
  test(`batas kapasitas level ${level}: ${cap} byte muat (versi 40), ${cap + 1} ditolak`, () => {
    const m = encodeQrMatrix('A'.repeat(cap), level);
    assert.equal(m.version, 40);
    assert.equal(m.size, 177);
    assert.throws(
      () => encodeQrMatrix('A'.repeat(cap + 1), level),
      (e) => e instanceof QrCapacityError && e.bytes === cap + 1 && e.capacity === cap && e.level === level,
    );
  });
}

test('kapasitas dihitung per byte UTF-8: karakter multibyte memakan anggaran byte', () => {
  // 'é' = 2 byte. 1476 * 2 = 2952 <= 2953 (L) muat; 1477 * 2 = 2954 ditolak.
  const m = encodeQrMatrix('é'.repeat(1476), 'L');
  assert.equal(m.version, 40);
  assert.throws(() => encodeQrMatrix('é'.repeat(1477), 'L'), QrCapacityError);
});

test('matriks QR valid: pola finder gelap di tiga sudut, quiet module terang', () => {
  const m = encodeQrMatrix('https://arc.ai.id', 'M');
  assert.equal(m.size, m.modules.length);
  // Sudut kiri-atas finder: (0,0) gelap, (1,1) terang, (3,3) gelap.
  assert.equal(m.modules[0][0], true);
  assert.equal(m.modules[1][1], false);
  assert.equal(m.modules[3][3], true);
  // Kanan-atas dan kiri-bawah juga gelap di sudut luarnya.
  assert.equal(m.modules[0][m.size - 1], true);
  assert.equal(m.modules[m.size - 1][0], true);
});

// ---------- Payload Wi-Fi (Jebakan 12) ----------

test('wifi: payload dasar WPA persis format de-facto ZXing', () => {
  assert.equal(
    buildWifiPayload({ ssid: 'RumahKu', password: 'rahasia123', security: 'WPA', hidden: false }),
    'WIFI:T:WPA;S:RumahKu;P:rahasia123;;',
  );
});

test('wifi: escaping satu lintasan untuk \\ ; , : " — backslash tidak ter-double-escape', () => {
  assert.equal(escapeWifiValue('a\\b'), 'a\\\\b');
  assert.equal(escapeWifiValue('a;b,c:d"e'), 'a\\;b\\,c\\:d\\"e');
  // Kombinasi terburuk: backslash tepat sebelum titik koma.
  assert.equal(escapeWifiValue('\\;'), '\\\\\\;');
  const p = buildWifiPayload({ ssid: 'Net;Work\\: "X"', password: 'p;a,s:s\\w"d', security: 'WPA', hidden: true });
  assert.equal(p, 'WIFI:T:WPA;S:Net\\;Work\\\\\\: \\"X\\";P:p\\;a\\,s\\:s\\\\w\\"d;H:true;;');
});

test('wifi: nopass menghilangkan field P: sama sekali; WEP dipertahankan', () => {
  assert.equal(
    buildWifiPayload({ ssid: 'Kafe', password: '', security: 'nopass', hidden: false }),
    'WIFI:T:nopass;S:Kafe;;',
  );
  assert.equal(
    buildWifiPayload({ ssid: 'Lama', password: 'abcde', security: 'WEP', hidden: false }),
    'WIFI:T:WEP;S:Lama;P:abcde;;',
  );
});

test('wifi: H: hanya muncul bila hidden; T tidak pernah WPA2/WPA3', () => {
  const visible = buildWifiPayload({ ssid: 'X', password: 'y', security: 'WPA', hidden: false });
  assert.ok(!visible.includes('H:'));
  const hidden = buildWifiPayload({ ssid: 'X', password: 'y', security: 'WPA', hidden: true });
  assert.ok(hidden.includes('H:true'));
  assert.ok(!/WPA2|WPA3/.test(hidden));
});

// ---------- vCard (Jebakan 13) ----------

test('vcard: escaping nilai \\\\ \\\\n , ; persis RFC', () => {
  assert.equal(escapeVCardValue('a\\b'), 'a\\\\b');
  assert.equal(escapeVCardValue('a,b;c'), 'a\\,b\\;c');
  assert.equal(escapeVCardValue('satu\ndua'), 'satu\\ndua');
});

test('vcard: folding pada 75 OKTET — baris ASCII panjang dilipat dengan CRLF + spasi', () => {
  const line = 'NOTE:' + 'x'.repeat(100); // 105 oktet
  const folded = foldVCardLine(line);
  const parts = folded.split('\r\n');
  assert.equal(parts.length, 2);
  assert.equal(new TextEncoder().encode(parts[0]).length, 75);
  assert.ok(parts[1].startsWith(' '));
  assert.equal(new TextEncoder().encode(parts[1]).length, 105 - 75 + 1);
  // Membuka lipatan mengembalikan baris asal persis.
  assert.equal(folded.replaceAll('\r\n ', ''), line);
});

test('vcard: folding TIDAK membelah karakter multibyte di batas 75 oktet', () => {
  // 74 oktet ASCII + 'é' (2 oktet) = karakter ke-76 oktet tidak boleh terbelah.
  const line = 'FN:' + 'a'.repeat(71) + 'é' + 'b'.repeat(10);
  const folded = foldVCardLine(line);
  const parts = folded.split('\r\n');
  assert.equal(parts.length, 2);
  const enc = new TextEncoder();
  assert.ok(enc.encode(parts[0]).length <= 75, 'baris pertama <= 75 oktet');
  assert.ok(!parts[0].includes('é'), 'é utuh pindah ke baris lipatan, tidak terbelah');
  assert.ok(parts[1].startsWith(' é'));
  assert.equal(folded.replaceAll('\r\n ', ''), line);
});

test('vcard 3.0: fixture kontak lengkap byte-exact (CRLF di semua akhir baris)', () => {
  const card = buildVCard({
    fullName: 'Budi Santoso', firstName: 'Budi', lastName: 'Santoso',
    org: 'PT Contoh', title: 'Teknisi', phone: '+62215550123', cellPhone: '+6281234567890',
    email: 'budi@contoh.id', url: 'https://contoh.id',
    street: 'Jl. Merdeka 1', city: 'Jakarta', region: 'DKI Jakarta', zip: '10110', country: 'Indonesia',
    note: '',
  }, '3.0');
  const expected = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Santoso;Budi;;;',
    'FN:Budi Santoso',
    'ORG:PT Contoh',
    'TITLE:Teknisi',
    'TEL;TYPE=WORK,VOICE:+62215550123',
    'TEL;TYPE=CELL,VOICE:+6281234567890',
    'EMAIL:budi@contoh.id',
    'URL:https://contoh.id',
    'ADR:;;Jl. Merdeka 1;Jakarta;DKI Jakarta;10110;Indonesia',
    'END:VCARD',
    '',
  ].join('\r\n');
  assert.equal(card, expected);
  assert.ok(!/[^\r]\n/.test(card), 'tidak ada LF telanjang');
});

test('vcard: field kosong tidak ditulis; nama satu kata tetap menghasilkan N dan FN', () => {
  const card = buildVCard({
    fullName: 'Madonna', firstName: '', lastName: '', org: '', title: '', phone: '',
    cellPhone: '', email: '', url: '', street: '', city: '', region: '', zip: '', country: '', note: '',
  }, '3.0');
  assert.equal(card, 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Madonna;;;;\r\nFN:Madonna\r\nEND:VCARD\r\n');
});

test('vcard 4.0: VERSION:4.0 dan tipe huruf kecil', () => {
  const card = buildVCard({
    fullName: 'Ani', firstName: 'Ani', lastName: '', org: '', title: '', phone: '+62123',
    cellPhone: '', email: 'ani@contoh.id', url: '', street: '', city: '', region: '', zip: '', country: '', note: '',
  }, '4.0');
  assert.ok(card.includes('VERSION:4.0\r\n'));
  assert.ok(card.includes('TEL;TYPE=work,voice:+62123\r\n'));
  assert.ok(card.includes('EMAIL:ani@contoh.id\r\n'));
});

test('mecard: format ringkas dengan escaping yang sama', () => {
  assert.equal(
    buildMecard({ fullName: 'Budi Santoso', phone: '+6281234567890', email: 'budi@contoh.id', url: '', org: '' }),
    'MECARD:N:Budi Santoso;TEL:+6281234567890;EMAIL:budi@contoh.id;;',
  );
});

// ---------- Klasifikasi hasil pindai (Jebakan 9) ----------

test('scan: URL http/https -> kind url dengan action hanya berupa href aman', () => {
  const p = parseScanResult('https://contoh.id/path?q=1', 'QRCode');
  assert.equal(p.kind, 'url');
  assert.equal(p.action?.href, 'https://contoh.id/path?q=1');
});

test('scan: javascript:/data:/vbscript:/file: TIDAK PERNAH menjadi tautan', () => {
  for (const raw of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:msgbox', 'file:///etc/passwd']) {
    const p = parseScanResult(raw, 'QRCode');
    assert.equal(p.kind, 'unsafe-url', raw);
    assert.equal(p.action, null, raw);
  }
});

test('scan: payload Wi-Fi diuraikan menjadi rincian (dengan unescape), tanpa action sambung', () => {
  const p = parseScanResult('WIFI:T:WPA;S:Net\\;Work;P:p\\:ss;H:true;;', 'QRCode');
  assert.equal(p.kind, 'wifi');
  assert.equal(p.action, null);
  const fields = Object.fromEntries(p.fields.map((f) => [f.label, f.value]));
  assert.equal(fields['SSID'], 'Net;Work');
  assert.equal(fields['Kata sandi'], 'p:ss');
  assert.equal(fields['Keamanan'], 'WPA');
  assert.equal(fields['SSID tersembunyi'], 'Ya');
});

test('scan: tel:/mailto:/sms: diuraikan; action hanya untuk skema aman itu', () => {
  const tel = parseScanResult('tel:+6281234567890', 'QRCode');
  assert.equal(tel.kind, 'tel');
  assert.equal(tel.action?.href, 'tel:+6281234567890');
  const mail = parseScanResult('mailto:budi@contoh.id?subject=Halo%20Dunia', 'QRCode');
  assert.equal(mail.kind, 'email');
  assert.equal(Object.fromEntries(mail.fields.map((f) => [f.label, f.value]))['Subjek'], 'Halo Dunia');
  const sms = parseScanResult('SMSTO:+62812:Isi pesan', 'QRCode');
  assert.equal(sms.kind, 'sms');
});

test('scan: vCard dikenali dan FN/ORG/TEL tampil sebagai field', () => {
  const p = parseScanResult('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Budi Santoso\r\nORG:PT Contoh\r\nTEL;TYPE=CELL:+62812\r\nEND:VCARD', 'QRCode');
  assert.equal(p.kind, 'vcard');
  const fields = Object.fromEntries(p.fields.map((f) => [f.label, f.value]));
  assert.equal(fields['Nama'], 'Budi Santoso');
  assert.equal(fields['Organisasi'], 'PT Contoh');
});

test('scan: barcode 1D -> kind product; teks biasa -> kind text; keduanya tanpa action', () => {
  const ean = parseScanResult('5901234123457', 'EAN13');
  assert.equal(ean.kind, 'product');
  assert.equal(ean.action, null);
  const txt = parseScanResult('halo dunia, ini teks biasa', 'QRCode');
  assert.equal(txt.kind, 'text');
  assert.equal(txt.action, null);
});

// ---------- Round-trip encoder #96 -> decoder #97 (zxing-wasm) ----------

// Encoder PNG minimal (grayscale 8-bit) — hanya untuk fixture tes.
const crcTable = [];
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function qrToPngBytes(text, level = 'M', scale = 6, margin = 4) {
  const m = encodeQrMatrix(text, level);
  const size = (m.size + margin * 2) * scale;
  const px = new Uint8Array(size * size).fill(255);
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (!m.modules[r][c]) continue;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      px[((r + margin) * scale + y) * size + (c + margin) * scale + x] = 0;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 0;
  const raw = Buffer.alloc(size * (size + 1));
  for (let y = 0; y < size; y++) { raw[y * (size + 1)] = 0; Buffer.from(px.buffer, y * size, size).copy(raw, y * (size + 1) + 1); }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

let readBarcodesFn = null;
async function decodePng(bytes) {
  if (!readBarcodesFn) {
    const mod = await import('zxing-wasm/reader');
    const wasmBinary = readFileSync(new URL('../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', import.meta.url));
    await mod.prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });
    readBarcodesFn = mod.readBarcodes;
  }
  return readBarcodesFn(new Uint8Array(bytes), { tryHarder: true });
}

test('round-trip: setiap jenis payload #96 terdekode zxing persis sama', async () => {
  const payloads = [
    'https://arc.ai.id/tools/qr-code-generator/',
    'Teks bebas dengan émoji 😀 dan aksen é',
    buildWifiPayload({ ssid: 'Net;Work', password: 'p:ss\\word', security: 'WPA', hidden: true }),
    buildVCard({
      fullName: 'Budi Santoso', firstName: 'Budi', lastName: 'Santoso', org: 'PT Contoh', title: '',
      phone: '', cellPhone: '+6281234567890', email: 'budi@contoh.id', url: '',
      street: '', city: 'Jakarta', region: '', zip: '', country: '', note: '',
    }, '3.0'),
    'mailto:budi@contoh.id?subject=Halo',
    'tel:+6281234567890',
  ];
  for (const payload of payloads) {
    const results = await decodePng(qrToPngBytes(payload));
    assert.equal(results.length, 1, `satu hasil untuk ${payload.slice(0, 30)}`);
    assert.equal(results[0].format, 'QRCode');
    assert.equal(results[0].text, payload);
    assert.equal(results[0].isValid, true);
  }
});

test('round-trip: fixture barcode EAN-13 & Code 128 terdekode reader', async () => {
  const ean = await decodePng(readFileSync(new URL('./fixtures/ean13-barcode.png', import.meta.url)));
  assert.equal(ean.length, 1);
  assert.equal(ean[0].format, 'EAN13');
  assert.equal(ean[0].text, '5901234123457');
  const c128 = await decodePng(readFileSync(new URL('./fixtures/code128-barcode.png', import.meta.url)));
  assert.equal(c128.length, 1);
  assert.equal(c128[0].format, 'Code128');
  assert.equal(c128[0].text, 'FREE-TOOLKITS-97');
});

test('round-trip: gambar tanpa barcode menghasilkan array kosong, bukan error', async () => {
  const results = await decodePng(qrToPngBytesBlank());
  assert.deepEqual(results, []);
  function qrToPngBytesBlank() {
    const size = 64;
    const px = new Uint8Array(size * size).fill(255);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 0;
    const raw = Buffer.alloc(size * (size + 1));
    for (let y = 0; y < size; y++) { raw[y * (size + 1)] = 0; Buffer.from(px.buffer, y * size, size).copy(raw, y * (size + 1) + 1); }
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0)),
    ]);
  }
});
