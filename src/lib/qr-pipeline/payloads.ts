// Pembangun payload #96 — Wi-Fi (format de-facto ZXing), vCard
// (RFC 2426 untuk 3.0 / RFC 6350 untuk 4.0), dan MECARD.
// Semua fungsi murni dan teruji byte-exact di tests/qr-tools.test.mjs.
//
// Jebakan 12: payload Wi-Fi TIDAK mengenal T:WPA2/T:WPA3 — hanya
// WPA/WEP/nopass. Lima karakter wajib di-escape di S:/P: —
// \ ; , : " — dengan backslash PERTAMA (di sini: satu lintasan per
// karakter, jadi double-escape mustahil).
// Jebakan 13: baris vCard diakhiri CRLF dan dilipat pada 75 OKTET
// UTF-8 (bukan 75 karakter), tanpa membelah karakter multibyte.

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface WifiForm {
  ssid: string;
  password: string;
  security: WifiSecurity;
  hidden: boolean;
}

const WIFI_ESCAPABLE = new Set(['\\', ';', ',', ':', '"']);

/** Escape satu nilai Wi-Fi/MECARD dalam SATU lintasan. */
export function escapeWifiValue(value: string): string {
  let out = '';
  for (const ch of value) out += WIFI_ESCAPABLE.has(ch) ? '\\' + ch : ch;
  return out;
}

/**
 * Payload Wi-Fi persis format de-facto ZXing:
 * WIFI:T:<WPA|WEP|nopass>;S:<ssid>;[P:<password>;][H:true;];
 * Untuk nopass field P: dihilangkan sama sekali; H: hanya bila hidden.
 */
export function buildWifiPayload(form: WifiForm): string {
  let out = `WIFI:T:${form.security};S:${escapeWifiValue(form.ssid)};`;
  if (form.security !== 'nopass') out += `P:${escapeWifiValue(form.password)};`;
  if (form.hidden) out += 'H:true;';
  return out + ';';
}

// ---------- vCard ----------

export interface VCardForm {
  fullName: string;
  firstName: string;
  lastName: string;
  org: string;
  title: string;
  phone: string;
  cellPhone: string;
  email: string;
  url: string;
  street: string;
  city: string;
  region: string;
  zip: string;
  country: string;
  note: string;
}

/** Escape nilai vCard: \ -> \\, newline -> \n, , -> \,, ; -> \; (satu lintasan). */
export function escapeVCardValue(value: string): string {
  let out = '';
  for (const ch of value) {
    if (ch === '\\') out += '\\\\';
    else if (ch === '\n') out += '\\n';
    else if (ch === ',') out += '\\,';
    else if (ch === ';') out += '\\;';
    else if (ch === '\r') continue;
    else out += ch;
  }
  return out;
}

const utf8 = new TextEncoder();
const FOLD_LIMIT = 75; // oktet per baris fisik (RFC 2426/6350)

/**
 * Lipat satu baris logis vCard: baris fisik pertama maks 75 oktet,
 * kelanjutannya diawali satu spasi (jadi maks 74 oktet isi) dan
 * dipisah CRLF. Iterasi per CODE POINT agar karakter multibyte tidak
 * pernah terbelah di batas lipatan.
 */
export function foldVCardLine(line: string): string {
  if (utf8.encode(line).length <= FOLD_LIMIT) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = FOLD_LIMIT;
  for (const ch of line) {
    const len = utf8.encode(ch).length;
    if (currentBytes + len > limit) {
      parts.push(current);
      current = '';
      currentBytes = 0;
      limit = FOLD_LIMIT - 1; // ruang untuk spasi awal baris lanjutan
    }
    current += ch;
    currentBytes += len;
  }
  if (current) parts.push(current);
  return parts.join('\r\n ');
}

/**
 * Bangun vCard lengkap: baris-baris CRLF (termasuk CRLF penutup),
 * field kosong tidak ditulis, setiap baris logis dilipat 75 oktet.
 * N selalu ditulis (turunan nama tampilan bila nama depan/belakang
 * kosong) karena FN/N adalah field wajib format ini.
 */
export function buildVCard(form: VCardForm, version: '3.0' | '4.0'): string {
  const e = escapeVCardValue;
  const lines: string[] = ['BEGIN:VCARD', `VERSION:${version}`];
  // Bila nama depan/belakang tidak diisi, nama lengkap menjadi
  // komponen keluarga N (konvensi umum generator vCard).
  const nLast = form.lastName || (form.firstName ? '' : form.fullName);
  lines.push(`N:${e(nLast)};${e(form.firstName)};;;`);
  lines.push(`FN:${e(form.fullName)}`);
  if (form.org) lines.push(`ORG:${e(form.org)}`);
  if (form.title) lines.push(`TITLE:${e(form.title)}`);
  const workType = version === '3.0' ? 'WORK,VOICE' : 'work,voice';
  const cellType = version === '3.0' ? 'CELL,VOICE' : 'cell,voice';
  if (form.phone) lines.push(`TEL;TYPE=${workType}:${e(form.phone)}`);
  if (form.cellPhone) lines.push(`TEL;TYPE=${cellType}:${e(form.cellPhone)}`);
  if (form.email) lines.push(`EMAIL:${e(form.email)}`);
  if (form.url) lines.push(`URL:${e(form.url)}`);
  if (form.street || form.city || form.region || form.zip || form.country) {
    lines.push(`ADR:;;${e(form.street)};${e(form.city)};${e(form.region)};${e(form.zip)};${e(form.country)}`);
  }
  if (form.note) lines.push(`NOTE:${e(form.note)}`);
  lines.push('END:VCARD');
  return lines.map(foldVCardLine).join('\r\n') + '\r\n';
}

// ---------- MECARD ----------

export interface MecardForm {
  fullName: string;
  phone: string;
  email: string;
  url: string;
  org: string;
}

/** MECARD ringkas (dukungan lebih sempit dari vCard — dilabeli di UI). */
export function buildMecard(form: MecardForm): string {
  const e = escapeWifiValue;
  let out = `MECARD:N:${e(form.fullName)};`;
  if (form.org) out += `ORG:${e(form.org)};`;
  if (form.phone) out += `TEL:${e(form.phone)};`;
  if (form.email) out += `EMAIL:${e(form.email)};`;
  if (form.url) out += `URL:${e(form.url)};`;
  return out + ';';
}
