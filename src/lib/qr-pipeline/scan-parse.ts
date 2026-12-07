// Klasifikasi hasil pindai #97 — Jebakan 9: hasil pindai adalah DATA
// MUSUH (quishing). Fungsi ini murni dan menentukan SATU-SATUNYA
// tindakan yang boleh ditawarkan UI:
// - http:/https: yang lolos parse URL -> action "Buka tautan" (klik
//   eksplisit pengguna; TIDAK PERNAH auto-navigasi).
// - tel:/mailto:/sms: -> action sejenis untuk skema aman itu.
// - javascript:/data:/vbscript:/file: dan skema tak dikenal ->
//   action null, ditampilkan sebagai teks biasa selamanya.
// - Wi-Fi/vCard -> diuraikan menjadi field berlabel, tanpa action
//   (browser tidak bisa — dan tidak boleh — menyambungkan otomatis).

export interface ScanField {
  label: string;
  value: string;
}

export type ScanKind =
  | 'url' | 'unsafe-url' | 'wifi' | 'vcard' | 'tel' | 'sms' | 'email' | 'geo' | 'product' | 'text';

export interface ParsedScan {
  kind: ScanKind;
  /** Judul kartu hasil (label jenis payload, Bahasa Indonesia). */
  title: string;
  fields: ScanField[];
  /** Teks mentah apa adanya — selalu ditampilkan di kartu. */
  raw: string;
  /** Tindakan eksplisit yang aman, atau null. href TIDAK PERNAH
   *  berasal dari skema berbahaya. */
  action: { label: string; href: string } | null;
}

const DANGEROUS_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:', 'blob:'];

/** Urai field payload bergaya WIFI:/MECARD: pasangan K:V; dengan
 *  escape backslash (\x -> x), satu lintasan. */
function parseKeyValuePayload(body: string): Map<string, string> {
  const out = new Map<string, string>();
  let i = 0;
  while (i < body.length) {
    // Baca kunci sampai ':' yang tidak di-escape.
    let key = '';
    while (i < body.length && body[i] !== ':') {
      if (body[i] === '\\' && i + 1 < body.length) { key += body[i + 1]; i += 2; }
      else { key += body[i]; i++; }
    }
    i++; // lewati ':'
    let value = '';
    while (i < body.length && body[i] !== ';') {
      if (body[i] === '\\' && i + 1 < body.length) { value += body[i + 1]; i += 2; }
      else { value += body[i]; i++; }
    }
    i++; // lewati ';'
    if (key) out.set(key.toUpperCase(), value);
  }
  return out;
}

function parseWifi(raw: string): ParsedScan {
  const kv = parseKeyValuePayload(raw.slice('WIFI:'.length));
  const fields: ScanField[] = [];
  if (kv.has('S')) fields.push({ label: 'SSID', value: kv.get('S')! });
  if (kv.has('T')) fields.push({ label: 'Keamanan', value: kv.get('T')! });
  if (kv.has('P')) fields.push({ label: 'Kata sandi', value: kv.get('P')! });
  if (kv.has('H')) fields.push({ label: 'SSID tersembunyi', value: kv.get('H')!.toLowerCase() === 'true' ? 'Ya' : 'Tidak' });
  return { kind: 'wifi', title: 'Jaringan Wi-Fi', fields, raw, action: null };
}

function parseVCard(raw: string): ParsedScan {
  // Buka lipatan (CRLF + spasi/tab) sebelum mengurai baris.
  const unfolded = raw.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const fields: ScanField[] = [];
  const labelFor: Record<string, string> = {
    FN: 'Nama', N: 'Nama (terstruktur)', ORG: 'Organisasi', TITLE: 'Jabatan',
    EMAIL: 'Email', URL: 'URL', ADR: 'Alamat', NOTE: 'Catatan',
  };
  for (const line of unfolded.split(/\r\n|\n/)) {
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const name = line.slice(0, colon).split(';')[0].toUpperCase();
    const value = line.slice(colon + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
    if (name === 'TEL') fields.push({ label: 'Telepon', value });
    else if (labelFor[name] && value) fields.push({ label: labelFor[name], value });
  }
  return { kind: 'vcard', title: 'Kontak (vCard)', fields, raw, action: null };
}

export function parseScanResult(text: string, format: string): ParsedScan {
  const raw = text;
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  // Barcode 1D dari engine mana pun -> hasil produk/barcode biasa.
  if (format && format !== 'QRCode') {
    return {
      kind: 'product',
      title: `Barcode ${format}`,
      fields: [{ label: 'Format', value: format }, { label: 'Isi', value: raw }],
      raw,
      action: null,
    };
  }

  if (lower.startsWith('wifi:')) return parseWifi(trimmed);
  if (lower.startsWith('begin:vcard')) return parseVCard(trimmed);

  if (lower.startsWith('tel:')) {
    const number = trimmed.slice(4);
    return {
      kind: 'tel', title: 'Nomor telepon',
      fields: [{ label: 'Nomor', value: number }],
      raw, action: { label: `Panggil ${number}`, href: `tel:${number}` },
    };
  }
  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    const rest = trimmed.slice(lower.startsWith('smsto:') ? 6 : 4);
    const [number, ...restParts] = rest.split(':');
    const fields: ScanField[] = [{ label: 'Nomor', value: number }];
    if (restParts.length) fields.push({ label: 'Pesan', value: restParts.join(':') });
    return { kind: 'sms', title: 'SMS', fields, raw, action: { label: `Kirim SMS ke ${number}`, href: `sms:${number}` } };
  }
  if (lower.startsWith('mailto:')) {
    const rest = trimmed.slice(7);
    const [address, query] = rest.split('?');
    const fields: ScanField[] = [{ label: 'Email', value: address }];
    if (query) {
      const params = new URLSearchParams(query);
      if (params.get('subject')) fields.push({ label: 'Subjek', value: params.get('subject')! });
      if (params.get('body')) fields.push({ label: 'Isi', value: params.get('body')! });
    }
    return { kind: 'email', title: 'Email', fields, raw, action: { label: `Kirim email ke ${address}`, href: trimmed } };
  }
  if (lower.startsWith('geo:')) {
    return {
      kind: 'geo', title: 'Lokasi (geo:)',
      fields: [{ label: 'Koordinat', value: trimmed.slice(4) }],
      raw, action: null,
    };
  }

  // Skema berbahaya: teks selamanya, tanpa tautan (Jebakan 9).
  if (DANGEROUS_SCHEMES.some((s) => lower.startsWith(s))) {
    return { kind: 'unsafe-url', title: 'Tautan tidak aman (ditampilkan sebagai teks)', fields: [], raw, action: null };
  }

  // URL http/https hanya bila benar-benar lolos parse URL.
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return {
          kind: 'url', title: 'Tautan web',
          fields: [{ label: 'Tujuan', value: trimmed }],
          raw, action: { label: 'Buka tautan', href: trimmed },
        };
      }
    } catch { /* jatuh ke teks */ }
  }

  return { kind: 'text', title: 'Teks', fields: [], raw, action: null };
}
