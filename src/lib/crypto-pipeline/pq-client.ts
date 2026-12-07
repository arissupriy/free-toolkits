// Klien Tier-3 JS #61 Post-Quantum — @noble/post-quantum 0.7.1 dimuat
// malas (dynamic import, pola yang sama dengan prettier di
// dev-pipeline/format-engine.ts): chunk ESM same-origin hanya diunduh
// saat tool dipakai. Hanya entry point ml-kem.js dan ml-dsa.js yang
// diimpor — TIDAK PERNAH ml_kem512 (tool hanya menawarkan 768/1024).
//
// Kenapa JS, bukan wasm (delta 04-19): kode FIPS ML-DSA/ML-KEM Go
// tidak bisa diproses wasm-opt Binaryen di VM build (satu fungsi
// 25.009 locals → OOM), jadi #61 pindah ke pustaka JS teraudit ini.
// Kebenarannya dibuktikan tes tests/pq-client.test.mjs terhadap
// vektor resmi ACVP FIPS 203/204 (tests/fixtures/pq-acvp.json).
//
// Rahasia (seed, kunci privat, shared secret) hanya hidup sebagai
// Uint8Array di memori halaman pemanggil — modul ini tidak menyimpan,
// tidak me-log, dan tidak menyentuh storage apa pun.

export type PqScheme = 'mlkem768' | 'mlkem1024' | 'mldsa44' | 'mldsa65' | 'mldsa87';

export interface PqKeypair {
  scheme: PqScheme;
  kind: 'kem' | 'dsa';
  /** Seed pembentuk kunci (64 byte KEM, 32 byte DSA) — inilah yang
   * ditampilkan sebagai "kunci privat (seed)" dan dapat mengunduh. */
  seed: Uint8Array;
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

export interface PqSizes {
  seedBytes: number;
  publicKeyBytes: number;
  secretKeyBytes: number;
  cipherTextBytes?: number;
  signatureBytes?: number;
}

type KemModule = typeof import('@noble/post-quantum/ml-kem.js');
type DsaModule = typeof import('@noble/post-quantum/ml-dsa.js');

let kemMod: KemModule | null = null;
let dsaMod: DsaModule | null = null;

async function loadKem(): Promise<KemModule> {
  kemMod ??= await import('@noble/post-quantum/ml-kem.js');
  return kemMod;
}

async function loadDsa(): Promise<DsaModule> {
  dsaMod ??= await import('@noble/post-quantum/ml-dsa.js');
  return dsaMod;
}

export function isKemScheme(scheme: PqScheme): boolean {
  return scheme === 'mlkem768' || scheme === 'mlkem1024';
}

async function kemFor(scheme: PqScheme) {
  const m = await loadKem();
  if (scheme === 'mlkem768') return m.ml_kem768;
  if (scheme === 'mlkem1024') return m.ml_kem1024;
  // mlkem512 SENGAJA tidak dipetakan: tool tidak menawarkannya.
  throw new Error(`Skema KEM tidak dikenal: ${scheme}`);
}

async function dsaFor(scheme: PqScheme) {
  const m = await loadDsa();
  if (scheme === 'mldsa44') return m.ml_dsa44;
  if (scheme === 'mldsa65') return m.ml_dsa65;
  if (scheme === 'mldsa87') return m.ml_dsa87;
  throw new Error(`Skema DSA tidak dikenal: ${scheme}`);
}

/** Ukuran resmi dari field `lengths` pustaka saat runtime — tidak
 * pernah di-hardcode di UI. */
export async function pqSizes(scheme: PqScheme): Promise<PqSizes> {
  if (isKemScheme(scheme)) {
    const k = await kemFor(scheme);
    return {
      seedBytes: k.lengths.seed ?? 0,
      publicKeyBytes: k.lengths.publicKey ?? 0,
      secretKeyBytes: k.lengths.secretKey ?? 0,
      cipherTextBytes: k.lengths.cipherText,
    };
  }
  const d = await dsaFor(scheme);
  return {
    seedBytes: d.lengths.seed ?? 0,
    publicKeyBytes: d.lengths.publicKey ?? 0,
    secretKeyBytes: d.lengths.secretKey ?? 0,
    signatureBytes: d.lengths.signature,
  };
}

/** Buat pasangan kunci dari seed acak CSPRNG (getRandomValues). */
export async function pqKeygen(scheme: PqScheme): Promise<PqKeypair> {
  const sizes = await pqSizes(scheme);
  const seed = new Uint8Array(sizes.seedBytes);
  crypto.getRandomValues(seed);
  if (isKemScheme(scheme)) {
    const { secretKey, publicKey } = (await kemFor(scheme)).keygen(seed);
    return { scheme, kind: 'kem', seed, publicKey, secretKey };
  }
  const { secretKey, publicKey } = (await dsaFor(scheme)).keygen(seed);
  return { scheme, kind: 'dsa', seed, publicKey, secretKey };
}

export async function pqEncaps(
  scheme: PqScheme,
  publicKey: Uint8Array,
): Promise<{ cipherText: Uint8Array; sharedSecret: Uint8Array }> {
  return (await kemFor(scheme)).encapsulate(publicKey);
}

export async function pqDecaps(
  scheme: PqScheme,
  cipherText: Uint8Array,
  secretKey: Uint8Array,
): Promise<Uint8Array> {
  return (await kemFor(scheme)).decapsulate(cipherText, secretKey);
}

export async function pqSign(
  scheme: PqScheme,
  message: Uint8Array,
  secretKey: Uint8Array,
  context: Uint8Array,
): Promise<Uint8Array> {
  return (await dsaFor(scheme)).sign(message, secretKey, { context });
}

/** Verifikasi tidak pernah melempar ke pemanggil: input cacat = tidak
 * valid (pustaka melempar pada argumen malformed). */
export async function pqVerify(
  scheme: PqScheme,
  signature: Uint8Array,
  message: Uint8Array,
  publicKey: Uint8Array,
  context: Uint8Array,
): Promise<boolean> {
  try {
    return (await dsaFor(scheme)).verify(signature, message, publicKey, { context });
  } catch {
    return false;
  }
}
