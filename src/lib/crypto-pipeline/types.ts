// Kontrak crypto-lite Kategori 4 (konsep §3B) — cerminan persis
// wasm/pkg/cryptolite/dispatch.go. Semua nilai dari pengguna dirender
// sebagai text node, TIDAK PERNAH innerHTML. Rahasia (kunci HMAC) tidak
// pernah disimpan (tanpa pengecualian localStorage di kategori ini)
// dan tidak pernah di-log.
export type CryptoLiteAction =
  | 'hash-all'
  | 'hash-stream-init'
  | 'hash-stream-update'
  | 'hash-stream-final'
  | 'hmac'
  | 'hmac-random-key'
  | 'base-codec'
  | 'uuid-bulk'
  | 'aes-encrypt'
  | 'aes-decrypt'
  | 'keygen'
  | 'password-hash'
  | 'password-verify'
  | 'bip39-generate'
  | 'bip39-validate'
  | 'bip39-seed'
  | 'totp-enroll'
  | 'totp-code'
  | 'totp-verify'
  | 'hotp-code'
  | 'hotp-verify'
  | 'totp-parse';

// Aksi modul crypto-heavy (CRY-3): #67 X.509/CSR, #69 SSH — worker
// terpisah (crypto-heavy-worker.ts), kontrak respons yang sama.
// #61 PQC BUKAN di sini: Tier-3 JS @noble/post-quantum (delta 04-19).
export type CryptoHeavyAction =
  | 'x509-decode'
  | 'ssh-inspect';

// Kode error yang dipin (delta 04-11) + kode generik pipeline.
export const CRYPTO_ERROR_CODES = [
  'VALIDATION_FAILED',
  'INTERNAL_ERROR',
  'INPUT_TOO_LARGE',
  'WRONG_PASSWORD_OR_CORRUPT',
  'INVALID_ENVELOPE',
  'PRIVATE_KEY_REJECTED',
  'INVALID_PEM',
  'PASSWORD_TOO_LONG',
  'INVALID_MNEMONIC',
] as const;
export type CryptoErrorCode = (typeof CRYPTO_ERROR_CODES)[number];

export interface CryptoRequest {
  action: CryptoLiteAction;
  inputBytes?: Uint8Array;
  optionsJson: string;
}

export interface HashRow {
  algo: string;
  hex: string;
  b64: string;
  legacy?: boolean;
}

export interface HashResult {
  tool: string;
  inputBytes: number;
  hashes: HashRow[];
  compare?: { algorithm: string; match: boolean };
  session?: string;
  bytes?: number;
}

export interface HmacResult {
  tool: string;
  algo: string;
  hex: string;
  b64: string;
  legacy?: boolean;
  match?: boolean;
  inputBytes: number;
  keyHex?: string;
  keyBase64?: string;
  keyBytes?: number;
}

export interface BaseResult {
  tool: string;
  variant: string;
  mode: string;
  result: string;
  binary?: boolean;
  inputBytes: number;
}

export interface UuidResult {
  tool: string;
  kind: string;
  count: number;
  duplicates: number;
  ids: string[];
}

export interface AesEncryptResult {
  tool: string;
  envelope: string;
  keyBits: number;
  plainBytes: number;
  kdf: string;
}

export interface AesDecryptResult {
  tool: string;
  keyBits: number;
  plainBytes: number;
  text?: string;
  dataBase64?: string;
  binary?: boolean;
}

export interface KeygenResult {
  tool: string;
  algo: string;
  bits?: number;
  curve?: string;
  publicPem: string;
  privatePem: string;
  publicJwk: string;
  privateJwk: string;
  openssh: string;
  fingerprint: string;
  spkiFingerprint: string;
}

export interface PasswordHashResult {
  tool: string;
  algo: string;
  hash?: string;
  cost?: number;
  memoryKiB?: number;
  time?: number;
  threads?: number;
  match?: boolean;
}

export interface Bip39GenerateResult {
  tool: string;
  mnemonic: string;
  words: string[];
  wordCount: number;
  entropyHex: string;
}

export interface Bip39ValidateResult {
  tool: string;
  wordCount: number;
  valid?: boolean;
  checksumOk?: boolean;
  unknownWord?: string;
  unknownIndex?: number;
  entropyHex?: string;
}

export interface Bip39SeedResult {
  tool: string;
  seedHex: string;
  wordCount: number;
}

export interface TotpEnrollResult {
  tool: string;
  secret: string;
  url: string;
  issuer: string;
  account: string;
  algo: string;
  digits: number;
  period: number;
}

export interface TotpCodeResult {
  tool: string;
  code: string;
  nextCode?: string;
  remaining?: number;
  period?: number;
  atUnix?: number;
  counter?: number;
}

export interface TotpVerifyResult {
  tool: string;
  match: boolean;
  window?: number;
  counter?: number;
}

export interface TotpParseResult {
  tool: string;
  type: string;
  issuer: string;
  account: string;
  secret: string;
  algo: string;
  digits: number;
  period?: number;
  counter?: number;
}

export interface X509FieldRow {
  label: string;
  value: string;
}

export interface X509Section {
  title: string;
  rows: X509FieldRow[];
}

export interface X509DecodeResult {
  tool: string;
  kind: 'certificate' | 'csr';
  summary: {
    subject: string;
    issuer?: string;
    notBefore?: string;
    notAfter?: string;
    keyInfo: string;
    signatureAlgorithm: string;
    serial?: string;
  };
  sections: X509Section[];
  fingerprints: { sha256: string; sha1: string };
}

export interface SshKeyResult {
  type: string;
  bits?: number;
  curve?: string;
  host?: string;
  comment?: string;
  fingerprint: string;
  fingerprintMd5: string;
  recognized: boolean;
  note?: string;
  blobBase64: string;
}

export interface SshInspectResult {
  tool: string;
  keys: SshKeyResult[];
}

export type CryptoResultData =
  | HashResult
  | HmacResult
  | BaseResult
  | UuidResult
  | AesEncryptResult
  | AesDecryptResult
  | KeygenResult
  | PasswordHashResult
  | Bip39GenerateResult
  | Bip39ValidateResult
  | Bip39SeedResult
  | TotpEnrollResult
  | TotpCodeResult
  | TotpVerifyResult
  | TotpParseResult
  | X509DecodeResult
  | SshInspectResult
  | Record<string, unknown>;

export interface CryptoJobResponse {
  jobId: string;
  ok: boolean;
  data?: CryptoResultData;
  code?: string;
  message?: string;
  elapsedMs?: number;
}
