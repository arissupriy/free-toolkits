// JWT client (#50) — jose 6.2.19, local-only, zero-upload.
// Decode tanpa kunci; verifikasi hanya dengan kunci yang ditempel
// pengguna (HMAC secret, SPKI PEM, atau JWK). Algoritma "none" SELALU
// ditolak secara eksplisit. createRemoteJWKSet TIDAK PERNAH dipakai
// (melanggar CSP connect-src 'self' + prinsip zero-upload).
import { decodeJwt, decodeProtectedHeader, jwtVerify, importSPKI, importJWK } from 'jose';

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
}

export type KeyInput =
  | { kind: 'hmac'; secret: string }
  | { kind: 'spki'; pem: string }
  | { kind: 'jwk'; json: string };

export interface JwtSegments {
  parts: [string, string, string];
  headerB64: string;
  payloadB64: string;
  signatureB64: string;
}

// segmentToken memecah token menjadi 3 bagian base64url untuk
// pewarnaan header.payload.signature di UI.
export function segmentToken(token: string, locale: 'id' | 'en' = 'id'): JwtSegments {
  const t = token.trim();
  if (!t) throw new Error(locale === 'en' ? 'Empty token — paste a JWT token first.' : 'Token kosong — tempel token JWT dulu.');
  const parts = t.split('.');
  if (parts.length !== 3) {
    throw new Error(locale === 'en' ? 'Invalid JWT token — it must have 3 parts (header.payload.signature).' : 'Token JWT tidak valid — harus punya 3 bagian (header.payload.signature).');
  }
  return { parts: parts as [string, string, string], headerB64: parts[0], payloadB64: parts[1], signatureB64: parts[2] };
}

// decodeToken membaca header + payload tanpa kunci (inspeksi instan).
export function decodeToken(token: string, locale: 'id' | 'en' = 'id'): JwtDecoded {
  segmentToken(token, locale); // validasi struktur dulu
  try {
    const header = decodeProtectedHeader(token) as Record<string, unknown>;
    const payload = decodeJwt(token) as Record<string, unknown>;
    return { header, payload };
  } catch {
    throw new Error(locale === 'en' ? 'Invalid JWT token — check the token again.' : 'Token JWT tidak valid — periksa kembali tokennya.');
  }
}

function mapVerifyError(e: unknown, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const code = (e as { code?: string })?.code ?? '';
  const msg = e instanceof Error ? e.message : String(e);
  if (code === 'ERR_JWT_EXPIRED' || /expired/i.test(msg)) return en ? 'The token has expired (the exp claim is in the past).' : 'Token sudah kedaluwarsa (klaim exp sudah lewat).';
  if (code === 'ERR_JWT_NOT_ACTIVE' || /not active|before/i.test(msg)) return en ? 'The token is not yet valid (the nbf claim is still in the future).' : 'Token belum berlaku (klaim nbf masih di masa depan).';
  if (/signature verification failed/i.test(msg)) return en ? 'The signature does not match the key provided.' : 'Tanda tangan tidak cocok dengan kunci yang diberikan.';
  if (/invalid/i.test(msg)) return en ? 'Invalid token — check the token format and its key.' : 'Token tidak valid — periksa format token dan kuncinya.';
  return en ? `Verification failed: ${msg}` : `Verifikasi gagal: ${msg}`;
}

// verifyToken memverifikasi tanda tangan. Mengembalikan valid:false
// (bukan throw) agar UI bisa menampilkan alasannya dengan ramah.
export async function verifyToken(
  token: string,
  key: KeyInput,
  locale: 'id' | 'en' = 'id',
): Promise<{ valid: true; header: Record<string, unknown>; payload: Record<string, unknown> } | { valid: false; error: string }> {
  let header: Record<string, unknown>;
  try {
    header = decodeProtectedHeader(token) as Record<string, unknown>;
  } catch {
    return { valid: false, error: locale === 'en' ? 'Invalid JWT token — check the token again.' : 'Token JWT tidak valid — periksa kembali tokennya.' };
  }
  const alg = String(header.alg ?? '');
  // Tolak "none" secara eksplisit — token tanpa tanda tangan tidak
  // pernah bisa dianggap terverifikasi, apa pun kuncinya.
  if (alg === 'none' || alg === '') {
    return { valid: false, error: locale === 'en' ? 'The "none" algorithm is rejected — an unsigned token cannot be verified.' : 'Algoritma "none" ditolak — token tanpa tanda tangan tidak bisa diverifikasi.' };
  }
  let keyObj: Parameters<typeof jwtVerify>[1];
  try {
    if (key.kind === 'hmac') {
      if (!key.secret.trim()) return { valid: false, error: locale === 'en' ? 'Empty HMAC key — paste the secret first.' : 'Kunci HMAC kosong — tempel secret-nya dulu.' };
      keyObj = new TextEncoder().encode(key.secret);
    } else if (key.kind === 'spki') {
      if (!key.pem.trim()) return { valid: false, error: locale === 'en' ? 'Empty public key (PEM) — paste the SPKI key first.' : 'Kunci publik (PEM) kosong — tempel kunci SPKI dulu.' };
      keyObj = await importSPKI(key.pem, alg);
    } else {
      if (!key.json.trim()) return { valid: false, error: locale === 'en' ? 'Empty JWK — paste the JWK JSON first.' : 'JWK kosong — tempel JSON JWK dulu.' };
      const jwk = JSON.parse(key.json) as Record<string, unknown>;
      keyObj = await importJWK(jwk, alg);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { valid: false, error: locale === 'en' ? `The key cannot be used (${alg}): ${msg}` : `Kunci tidak bisa dipakai (${alg}): ${msg}` };
  }
  try {
    const { payload, protectedHeader } = await jwtVerify(token, keyObj);
    return { valid: true, header: protectedHeader as Record<string, unknown>, payload: payload as Record<string, unknown> };
  } catch (e) {
    return { valid: false, error: mapVerifyError(e, locale) };
  }
}

export interface ClaimInfo {
  value: number;
  status: 'valid' | 'expired' | 'not-yet-valid';
  label: string;
}

export interface ClaimCheck {
  exp?: ClaimInfo;
  nbf?: ClaimInfo;
  iat?: { value: number; label: string };
}

function fmtTime(unixSec: number, locale: 'id' | 'en' = 'id'): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(unixSec * 1000));
}

// checkClaims menilai klaim waktu secara lokal (tanpa jaringan).
export function checkClaims(payload: Record<string, unknown>, locale: 'id' | 'en' = 'id'): ClaimCheck {
  const now = Math.floor(Date.now() / 1000);
  const out: ClaimCheck = {};
  const exp = payload.exp;
  if (typeof exp === 'number') {
    out.exp = {
      value: exp,
      status: exp < now ? 'expired' : 'valid',
      label: fmtTime(exp, locale),
    };
  }
  const nbf = payload.nbf;
  if (typeof nbf === 'number') {
    out.nbf = {
      value: nbf,
      status: nbf > now ? 'not-yet-valid' : 'valid',
      label: fmtTime(nbf, locale),
    };
  }
  const iat = payload.iat;
  if (typeof iat === 'number') {
    out.iat = { value: iat, label: fmtTime(iat, locale) };
  }
  return out;
}
