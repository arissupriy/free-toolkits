// JWT Signer (Wave C1) — menandatangani JWT lokal dengan jose 6.2.19
// (sudah dependensi jwt-decoder; diimpor dinamis agar chunk awal ringan).
// HS256/384/512 dari secret teks, RS256/ES256 dari private key PEM PKCS8.
// Algoritma "none" SELALU ditolak eksplisit: token tanpa tanda tangan
// adalah vektor serangan klasik, bukan fitur. Kunci tidak pernah
// meninggalkan perangkat (zero-upload).

export const ALG_DIDUKUNG = ['HS256', 'HS384', 'HS512', 'RS256', 'ES256'] as const;
export type AlgJwt = (typeof ALG_DIDUKUNG)[number];

export function isHmac(alg: string): boolean {
  return alg.startsWith('HS');
}

/** Validasi algoritma; "none" (segala kapitalisasi) ditolak dengan alasan edukatif. */
export function validasiAlg(alg: string): AlgJwt {
  if (alg.trim().toLowerCase() === 'none') {
    throw new Error(
      'Algoritma "none" ditolak: token tanpa tanda tangan bisa dipalsukan siapa pun. ' +
      'Pilih HS256 (secret) atau RS256/ES256 (private key).',
    );
  }
  if (!(ALG_DIDUKUNG as readonly string[]).includes(alg)) {
    throw new Error(`Algoritma "${alg}" tidak didukung. Pilihan: ${ALG_DIDUKUNG.join(', ')}.`);
  }
  return alg as AlgJwt;
}

/** Parse JSON editor dengan pesan ramah; harus objek (bukan array/skalar). */
export function parseObjekJson(teks: string, label: string): Record<string, unknown> {
  let v: unknown;
  try {
    v = JSON.parse(teks);
  } catch (e) {
    throw new Error(`${label} bukan JSON valid: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error(`${label} harus berupa objek JSON { ... }.`);
  }
  return v as Record<string, unknown>;
}

export interface PresetKlaim {
  id: string;
  label: string;
  /** detik dari sekarang untuk exp; null = tanpa exp */
  expDetik: number | null;
}

export const PRESET_KLAIM: PresetKlaim[] = [
  { id: '15m', label: '15 menit', expDetik: 15 * 60 },
  { id: '1j', label: '1 jam', expDetik: 3600 },
  { id: '1h', label: '1 hari', expDetik: 86400 },
  { id: '30h', label: '30 hari', expDetik: 30 * 86400 },
  { id: 'tanpa', label: 'Tanpa exp', expDetik: null },
];

/**
 * Terapkan klaim waktu standar ke payload: iat = sekarang, nbf = sekarang
 * (opsional), exp = sekarang + preset. Mengembalikan objek baru.
 */
export function terapkanKlaimWaktu(
  payload: Record<string, unknown>,
  preset: PresetKlaim,
  sekarangDetik: number,
  pakaiNbf = false,
): Record<string, unknown> {
  const hasil = { ...payload, iat: sekarangDetik };
  if (pakaiNbf) hasil.nbf = sekarangDetik;
  else delete hasil.nbf;
  if (preset.expDetik === null) delete hasil.exp;
  else hasil.exp = sekarangDetik + preset.expDetik;
  return hasil;
}

/** Header final: alg + typ selalu dari pilihan UI, kid opsional dari editor. */
export function bangunHeader(
  headerEditor: Record<string, unknown>,
  alg: AlgJwt,
): Record<string, unknown> {
  const { alg: _abaikan, ...sisa } = headerEditor;
  return { ...sisa, alg, typ: typeof sisa.typ === 'string' ? sisa.typ : 'JWT' };
}

export interface HasilTandaTangan {
  token: string;
  segmen: [string, string, string];
}

/**
 * Tandatangani JWT. secretOrPem: teks secret untuk HS*, PEM PKCS8
 * ("-----BEGIN PRIVATE KEY-----") untuk RS256/ES256.
 */
export async function tandaTanganiJwt(opts: {
  alg: string;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  secretOrPem: string;
}): Promise<HasilTandaTangan> {
  const alg = validasiAlg(opts.alg);
  const kunci = opts.secretOrPem.trim();
  if (!kunci) {
    throw new Error(isHmac(alg)
      ? 'Secret kosong — isi secret HMAC dulu (minimal beberapa karakter acak).'
      : 'Private key kosong — tempel PEM PKCS8 (-----BEGIN PRIVATE KEY-----).');
  }
  const { SignJWT, importPKCS8 } = await import('jose');
  const header = bangunHeader(opts.header, alg);
  let key: Uint8Array | CryptoKey;
  if (isHmac(alg)) {
    key = new TextEncoder().encode(kunci);
  } else {
    try {
      key = await importPKCS8(kunci, alg);
    } catch {
      throw new Error(
        `Private key tidak bisa dibaca untuk ${alg}. Pastikan formatnya PEM PKCS8 ` +
        '(-----BEGIN PRIVATE KEY-----) dan jenis kuncinya cocok (RSA untuk RS256, EC P-256 untuk ES256).',
      );
    }
  }
  const token = await new SignJWT(opts.payload)
    .setProtectedHeader(header as { alg: string })
    .sign(key);
  const segmen = token.split('.') as [string, string, string];
  return { token, segmen };
}

/** Peringatan kekuatan secret HMAC (edukatif, bukan pemblokir). */
export function nilaiSecret(secret: string, alg: string): string | null {
  if (!isHmac(alg)) return null;
  const bitMinimum = alg === 'HS512' ? 512 : alg === 'HS384' ? 384 : 256;
  const byte = new TextEncoder().encode(secret).length;
  if (byte * 8 < bitMinimum) {
    return `Secret hanya ${byte} byte; untuk ${alg} disarankan minimal ${bitMinimum / 8} byte acak agar tidak mudah ditebak.`;
  }
  return null;
}
