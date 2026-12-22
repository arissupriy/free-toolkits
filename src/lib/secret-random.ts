// Secret & Random Generator (Wave F quick): semua dari Web Crypto
// CSPRNG (crypto.getRandomValues) dengan rejection sampling agar
// distribusi karakter seragam (tanpa bias modulo). Entropi dihitung
// jujur dari ruang hasil: byte acak = 8 bit/byte; string charset =
// panjang × log2(ukuran charset). Tidak disimpan ke mana pun.

export type JenisSecret = 'api-key' | 'hex' | 'base64url' | 'string' | 'pin' | 'uuid';

export interface HasilSecret {
  nilai: string;
  entropiBit: number;
}

export const CHARSET: Record<string, string> = {
  alfanumerik: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  huruf: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  angka: '0123456789',
  simbol: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}',
  // Tanpa karakter mirip (0/O, 1/l/I) untuk dibaca/diketik manusia.
  terbaca: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789',
};

type SumberByte = (n: number) => Uint8Array;

export const byteAcak: SumberByte = (n) => {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
};

/** Indeks seragam 0..maks-1 via rejection sampling. */
export function indeksAcak(maks: number, sumber: SumberByte = byteAcak): number {
  const batas = Math.floor(256 / maks) * maks;
  for (;;) {
    const b = sumber(1)[0];
    if (b < batas) return b % maks;
  }
}

export function stringAcak(panjang: number, charset: string, sumber: SumberByte = byteAcak): HasilSecret {
  let nilai = '';
  for (let i = 0; i < panjang; i++) nilai += charset[indeksAcak(charset.length, sumber)];
  return { nilai, entropiBit: panjang * Math.log2(charset.length) };
}

export function hexAcak(byte: number, sumber: SumberByte = byteAcak): HasilSecret {
  const nilai = [...sumber(byte)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { nilai, entropiBit: byte * 8 };
}

export function base64UrlAcak(byte: number, sumber: SumberByte = byteAcak): HasilSecret {
  const b = sumber(byte);
  let bin = '';
  b.forEach((x) => { bin += String.fromCharCode(x); });
  const nilai = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { nilai, entropiBit: byte * 8 };
}

export function uuidV4(sumber: SumberByte = byteAcak): HasilSecret {
  const b = sumber(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return {
    nilai: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`,
    entropiBit: 122, // 128 bit dikurangi bit versi/varian tetap
  };
}

export function buatSecret(
  jenis: JenisSecret,
  opsi: { panjang?: number; charset?: string; prefix?: string } = {},
  sumber: SumberByte = byteAcak,
): HasilSecret {
  const panjang = Math.min(512, Math.max(1, opsi.panjang ?? 32));
  switch (jenis) {
    case 'hex': return hexAcak(panjang, sumber);
    case 'base64url': return base64UrlAcak(panjang, sumber);
    case 'uuid': return uuidV4(sumber);
    case 'pin': return stringAcak(panjang, CHARSET.angka, sumber);
    case 'string': return stringAcak(panjang, CHARSET[opsi.charset ?? 'alfanumerik'] ?? CHARSET.alfanumerik, sumber);
    case 'api-key': {
      const inti = base64UrlAcak(panjang, sumber);
      const prefix = (opsi.prefix ?? 'sk').replace(/[^a-zA-Z0-9_-]/g, '') || 'sk';
      return { nilai: `${prefix}_${inti.nilai}`, entropiBit: inti.entropiBit };
    }
  }
}

export function labelKekuatan(bit: number, locale: 'id' | 'en' = 'id'): { label: string; persen: number } {
  const persen = Math.min(100, (bit / 256) * 100);
  const en = locale === 'en';
  if (bit < 40) return { label: en ? 'Weak — only for short-lived PINs/one-time codes' : 'Lemah — hanya untuk PIN/kode sekali pakai berumur pendek', persen };
  if (bit < 80) return { label: en ? 'Moderate — enough for short-lived tokens' : 'Sedang — cukup untuk token berumur pendek', persen };
  if (bit < 128) return { label: en ? 'Strong — fit for tokens/API keys' : 'Kuat — layak untuk token/API key', persen };
  return { label: en ? 'Very strong — on par with a cryptographic key' : 'Sangat kuat — setara kunci kriptografi', persen };
}
