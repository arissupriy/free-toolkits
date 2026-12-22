// Terjemahan EN pesan engine crypto-lite (Go): pesan sumber Bahasa
// Indonesia dari wasm/pkg/cryptolite diterjemahkan di sisi klien saat
// options.locale === 'en' (pola kamus i18n bertahap; kunci = string
// Indonesia sumber). Cakupan chunk D: aes/base/bip39/hash/hmac/keygen/
// checksum; chunk E menambah password-hash/totp/uuid/ssh/x509
// termasuk label di dalam data hasil. Pola berparameter memakai
// regex berurutan.
import type { CryptoJobResponse } from './types';

const EXACT: Record<string, string> = {
  // AES-GCM
  'Gagal menurunkan kunci dari password.': 'Failed to derive the key from the password.',
  'Kunci mentah kosong — tempel kunci hex atau Base64 (16/24/32 byte).':
    'Raw key is empty — paste a hex or Base64 key (16/24/32 bytes).',
  'Kunci mentah tidak valid — harus hex atau Base64 sepanjang 16, 24, atau 32 byte.':
    'Invalid raw key — it must be hex or Base64, 16, 24, or 32 bytes long.',
  'Plaintext kosong — isi teks atau pilih file yang ingin dienkripsi.':
    'Plaintext is empty — enter text or choose a file to encrypt.',
  'Gagal membuat salt acak.': 'Failed to generate a random salt.',
  'Password kosong — isi password untuk menurunkan kunci.':
    'Password is empty — enter a password to derive the key.',
  'Password kosong — isi password yang dipakai saat enkripsi.':
    'Password is empty — enter the password used when encrypting.',
  'Ukuran kunci harus 128, 192, atau 256 bit.': 'Key size must be 128, 192, or 256 bits.',
  'Gagal membuat cipher AES.': 'Failed to create the AES cipher.',
  'Gagal membuat GCM.': 'Failed to create GCM.',
  'Gagal membuat nonce acak.': 'Failed to generate a random nonce.',
  'Format tidak dikenal — envelope tool ini selalu diawali "ftk1.". Tempel envelope hasil enkripsi tool ini.':
    'Unknown format — this tool\'s envelopes always start with "ftk1.". Paste an envelope encrypted by this tool.',
  'Envelope rusak — bagian Base64URL tidak dapat dibaca.':
    'Corrupt envelope — the Base64URL part cannot be read.',
  'Envelope terlalu pendek — salt, nonce, atau tag autentikasi hilang.':
    'Envelope too short — the salt, nonce, or authentication tag is missing.',
  'Password salah atau data rusak / telah diubah.':
    'Wrong password, or the data is corrupt / has been modified.',
  // Base codec
  'Ascii85 tidak valid: grup terakhir hanya 1 karakter.':
    'Invalid Ascii85: the last group has only 1 character.',
  "Ascii85 tidak valid: karakter di luar rentang '!'..'u'.":
    "Invalid Ascii85: character outside the '!'..'u' range.",
  'Ascii85 tidak valid: nilai grup melebihi 32 bit.':
    'Invalid Ascii85: group value exceeds 32 bits.',
  'Z85 butuh panjang input kelipatan 4 byte — pad dulu bila perlu.':
    'Z85 needs an input length that is a multiple of 4 bytes — pad it first if needed.',
  'Z85 butuh panjang string kelipatan 5 karakter.':
    'Z85 needs a string length that is a multiple of 5 characters.',
  'Z85 tidak valid: karakter di luar alfabet Z85.':
    'Invalid Z85: character outside the Z85 alphabet.',
  'Z85 tidak valid: nilai grup melebihi 32 bit.':
    'Invalid Z85: group value exceeds 32 bits.',
  // BIP39
  'Entropi harus 128/160/192/224/256 bit.': 'Entropy must be 128/160/192/224/256 bits.',
  'Wordlist BIP39 tidak lengkap (bukan 2.048 kata).':
    'The BIP39 wordlist is incomplete (not 2,048 words).',
  'Jumlah kata harus 12, 15, 18, 21, atau 24.':
    'Word count must be 12, 15, 18, 21, or 24.',
  'Gagal membuat entropi acak.': 'Failed to generate random entropy.',
  'Mnemonic kosong — tempel frasa 12/15/18/21/24 kata.':
    'Mnemonic is empty — paste a 12/15/18/21/24-word phrase.',
  'Mnemonic kosong — buat atau tempel mnemonic dulu.':
    'Mnemonic is empty — generate or paste a mnemonic first.',
  'Gagal menurunkan seed BIP39.': 'Failed to derive the BIP39 seed.',
  'Checksum mnemonic tidak cocok — ada kata yang salah atau urutannya tertukar.':
    'Mnemonic checksum does not match — a word is wrong or out of order.',
  // Hash / checksum
  'Tidak bisa menebak algoritma dari hash yang ditempel (panjang hex tidak dikenal) — pilih algoritma secara manual (BLAKE3 / SHA-3).':
    'Cannot guess the algorithm from the pasted hash (unknown hex length) — choose the algorithm manually (BLAKE3 / SHA-3).',
  'Hash yang ditempel bukan hex yang valid.': 'The pasted hash is not valid hex.',
  'Tempel teks atau pilih file yang ingin dihitung hash-nya.':
    'Paste text or choose a file to hash.',
  'Sesi checksum tidak ditemukan — mulai ulang verifikasi file.':
    'Checksum session not found — restart the file verification.',
  // HMAC
  'Kunci hex tidak valid — hanya karakter 0-9a-f dengan panjang genap.':
    'Invalid hex key — only 0-9a-f characters with an even length.',
  'Kunci Base64 tidak valid.': 'Invalid Base64 key.',
  'Kunci HMAC kosong — isi kunci atau buat kunci acak.':
    'HMAC key is empty — enter a key or generate a random one.',
  'Pesan kosong — isi pesan yang ingin di-HMAC.':
    'Message is empty — enter the message to HMAC.',
  'Mode verifikasi butuh HMAC yang diharapkan — tempel nilainya.':
    'Verify mode needs the expected HMAC — paste its value.',
  'HMAC yang diharapkan bukan hex/Base64 yang valid.':
    'The expected HMAC is not valid hex/Base64.',
  'Gagal membuat kunci acak.': 'Failed to generate a random key.',
  // Keygen
  'Gagal membuat kunci Ed25519.': 'Failed to generate the Ed25519 key.',
  'Gagal membuat kunci ECDSA.': 'Failed to generate the ECDSA key.',
  'Ukuran RSA harus 2048, 3072, atau 4096 bit.':
    'RSA size must be 2048, 3072, or 4096 bits.',
  'Gagal membuat kunci RSA.': 'Failed to generate the RSA key.',
  'Gagal mengekspor kunci privat PKCS#8.': 'Failed to export the PKCS#8 private key.',
  'Gagal mengekspor kunci publik SPKI.': 'Failed to export the SPKI public key.',
  // Client-side (crypto-pipeline/client.ts)
  'File kosong — pilih file yang berisi data.': 'Empty file — choose a file that contains data.',
  'Sesi checksum tidak dibuat.': 'The checksum session was not created.',
  'Respons worker bukan JSON yang valid.': 'The worker response is not valid JSON.',
  // Password hash (chunk E)
  'Password kosong — isi password yang ingin di-hash.':
    'Password is empty — enter the password to hash.',
  'Cost bcrypt harus antara 4 dan 31.': 'Bcrypt cost must be between 4 and 31.',
  'Gagal membuat hash bcrypt.': 'Failed to generate the bcrypt hash.',
  'Parameter Argon2id di luar batas aman (memori ≥8 KiB, waktu ≥1, thread ≥1, kunci ≥16 byte, salt ≥8 byte).':
    'Argon2id parameters are outside the safe range (memory ≥8 KiB, time ≥1, threads ≥1, key ≥16 bytes, salt ≥8 bytes).',
  'Format hash bukan PHC Argon2id ($argon2id$v=19$…) yang dikenal.':
    'The hash format is not a recognized Argon2id PHC ($argon2id$v=19$…).',
  'Parameter PHC tidak valid.': 'Invalid PHC parameter.',
  'Salt PHC bukan Base64 yang valid.': 'The PHC salt is not valid Base64.',
  'Hash PHC bukan Base64 yang valid.': 'The PHC hash is not valid Base64.',
  'Parameter PHC tidak lengkap.': 'Incomplete PHC parameters.',
  'Hash kosong — tempel hash bcrypt atau PHC Argon2id yang ingin diverifikasi.':
    'Hash is empty — paste the bcrypt hash or Argon2id PHC to verify.',
  'Hash bcrypt tidak valid atau rusak.': 'The bcrypt hash is invalid or corrupt.',
  'Format hash tidak dikenal — harus PHC Argon2id ($argon2id$…) atau bcrypt ($2a$/$2b$/$2y$…).':
    'Unknown hash format — it must be an Argon2id PHC ($argon2id$…) or bcrypt ($2a$/$2b$/$2y$…).',
  // TOTP / HOTP (chunk E)
  'Secret kosong — tempel secret Base32 atau buat secret acak.':
    'Secret is empty — paste a Base32 secret or generate a random one.',
  'Secret bukan Base32 yang valid (alfabet A–Z dan 2–7).':
    'The secret is not valid Base32 (alphabet A–Z and 2–7).',
  'Secret bukan Base32 yang valid.': 'The secret is not valid Base32.',
  'Algoritma OTP harus SHA1, SHA256, atau SHA512.':
    'The OTP algorithm must be SHA1, SHA256, or SHA512.',
  'Digit OTP harus 6 atau 8.': 'OTP digits must be 6 or 8.',
  'Penerbit dan nama akun wajib diisi untuk membuat URI otpauth.':
    'Issuer and account name are required to create an otpauth URI.',
  'Periode TOTP harus antara 5 dan 300 detik.':
    'The TOTP period must be between 5 and 300 seconds.',
  'Gagal menghitung kode TOTP — periksa secret Base32.':
    'Failed to compute the TOTP code — check the Base32 secret.',
  'Gagal menghitung kode TOTP berikutnya.': 'Failed to compute the next TOTP code.',
  'Kode kosong — tempel kode yang ingin diverifikasi.':
    'Code is empty — paste the code to verify.',
  'Kode atau secret tidak valid untuk diverifikasi.':
    'The code or secret is not valid for verification.',
  'Counter HOTP tidak boleh negatif.': 'The HOTP counter must not be negative.',
  'Gagal menghitung kode HOTP — periksa secret Base32.':
    'Failed to compute the HOTP code — check the Base32 secret.',
  'URI harus diawali otpauth:// — tempel URI enrolmen yang lengkap.':
    'The URI must start with otpauth:// — paste the complete enrollment URI.',
  'URI otpauth tidak dapat diurai — periksa formatnya.':
    'The otpauth URI cannot be parsed — check its format.',
  // UUID bulk (chunk E)
  'Jumlah harus 1–10.000.': 'Count must be 1–10,000.',
  'Gagal membuat UUID v7.': 'Failed to generate UUID v7.',
  'Gagal membuat ULID.': 'Failed to generate ULID.',
  'Panjang NanoID harus 1–128.': 'NanoID length must be 1–128.',
  'Alfabet NanoID harus 1–255 karakter.': 'The NanoID alphabet must be 1–255 characters.',
  // SSH inspect (chunk E): error + note di dalam data hasil
  'Blok PUBLIC KEY tidak dapat diuraikan sebagai SPKI.':
    'The PUBLIC KEY block cannot be parsed as SPKI.',
  'Blok PUBLIC KEY tidak dapat dibaca (format PEM rusak).':
    'The PUBLIC KEY block cannot be read (corrupt PEM format).',
  'Input mengandung kunci privat — tool ini hanya menerima kunci publik. Kunci privat tidak pernah diproses atau disimpan di sini.':
    'The input contains a private key — this tool only accepts public keys. Private keys are never processed or stored here.',
  'Tipe kunci SPKI ini belum didukung untuk konversi ke format OpenSSH (yang didukung: Ed25519, RSA, ECDSA).':
    'This SPKI key type is not yet supported for conversion to OpenSSH format (supported: Ed25519, RSA, ECDSA).',
  'Tidak ada kunci publik SSH yang ditemukan. Tempel baris authorized_keys / known_hosts, atau kunci publik PEM (SPKI).':
    'No SSH public key found. Paste authorized_keys / known_hosts lines, or a PEM (SPKI) public key.',
  'Blob tidak diawali string tipe kunci — format tidak dikenal.':
    'The blob does not start with a key type string — unknown format.',
  'Tipe kunci keamanan (sk-*) dikenali namanya, tetapi struktur internalnya tidak sesuai format yang dikenal.':
    'Security key type (sk-*) recognized by name, but its internal structure does not match the known format.',
  'Tipe hibrida pasca-kuantum dikenali namanya, tetapi struktur internalnya tidak sesuai format yang dikenal.':
    'Post-quantum hybrid type recognized by name, but its internal structure does not match the known format.',
  'Tipe kunci tidak dikenal — sidik jari tetap dihitung dari blob apa adanya.':
    'Unknown key type — the fingerprint is still computed from the blob as-is.',
  'Struktur blob tidak sesuai format yang dikenal untuk tipe ini — sidik jari tetap dihitung dari blob apa adanya.':
    'The blob structure does not match the known format for this type — the fingerprint is still computed from the blob as-is.',
  // X.509 decode (chunk E): error + label pohon field di dalam data
  'Blok CSR ditemukan tetapi isinya bukan PKCS#10 yang valid.':
    'A CSR block was found but its contents are not valid PKCS#10.',
  'Input bukan sertifikat X.509 atau CSR yang valid (PEM/DER tidak dapat diuraikan).':
    'The input is not a valid X.509 certificate or CSR (PEM/DER cannot be parsed).',
  'Blok PEM ditemukan, tetapi bukan CERTIFICATE atau CERTIFICATE REQUEST.':
    'A PEM block was found, but it is not a CERTIFICATE or CERTIFICATE REQUEST.',
  'Blok PEM tidak dapat dibaca (format rusak).':
    'The PEM block cannot be read (corrupt format).',
  'Subjek': 'Subject',
  'Penerbit': 'Issuer',
  'Masa berlaku & seri': 'Validity & serial',
  'Kunci publik': 'Public key',
  'Nama Alternatif Subjek (SAN)': 'Subject Alternative Name (SAN)',
  'Ekstensi': 'Extensions',
  'Tanda tangan': 'Signature',
  'Tanda tangan CSR': 'CSR signature',
  'Atribut & ekstensi yang diminta': 'Requested attributes & extensions',
  'DN lengkap': 'Full DN',
  'Nama Umum (CN)': 'Common Name (CN)',
  'Organisasi (O)': 'Organization (O)',
  'Unit Organisasi (OU)': 'Organizational Unit (OU)',
  'Negara (C)': 'Country (C)',
  'Provinsi (ST)': 'State/Province (ST)',
  'Lokalitas (L)': 'Locality (L)',
  'Alamat Jalan': 'Street Address',
  'Kode Pos': 'Postal Code',
  'Nomor Seri DN': 'DN Serial Number',
  'Berlaku dari (UTC)': 'Valid from (UTC)',
  'Berlaku dari (WIB)': 'Valid from (WIB)',
  'Berlaku sampai (UTC)': 'Valid until (UTC)',
  'Berlaku sampai (WIB)': 'Valid until (WIB)',
  'Lama masa berlaku': 'Validity length',
  'Nomor seri': 'Serial number',
  'Versi': 'Version',
  'Algoritma': 'Algorithm',
  'Ukuran / kurva': 'Size / curve',
  'Status': 'Status',
  'Tidak ada ekstensi Subject Alternative Name': 'No Subject Alternative Name extension',
  'Tidak ada ekstensi yang ditampilkan': 'No extensions to show',
  'URL Sertifikat Penerbit (AIA)': 'Issuer Certificate URL (AIA)',
  'OID Kebijakan': 'Policy OID',
  'Algoritma tanda tangan': 'Signature algorithm',
  'Nilai tanda tangan (hex)': 'Signature value (hex)',
  'DNS yang diminta': 'Requested DNS',
  'IP yang diminta': 'Requested IP',
  'E-mail yang diminta': 'Requested e-mail',
  'URI yang diminta': 'Requested URI',
  'Hasil pemeriksaan tanda tangan': 'Signature check result',
  'Tidak valid — tanda tangan tidak cocok dengan kunci publik di dalam CSR ini':
    'Invalid — the signature does not match the public key inside this CSR',
  'Valid — tanda tangan cocok dengan kunci publik di dalam CSR ini (fakta kriptografi, bukan penilaian kepercayaan)':
    'Valid — the signature matches the public key inside this CSR (a cryptographic fact, not a trust assessment)',
  'CSR ini tidak meminta ekstensi tambahan (termasuk tanpa SAN)':
    'This CSR does not request additional extensions (including no SAN)',
  'Tidak dikenal': 'Unknown',
  'Bukan CA': 'Not a CA',
  'CA (batas jalur: tidak dibatasi)': 'CA (path length: unlimited)',
};

const PATTERNS: [RegExp, string][] = [
  [/^Varian tidak dikenal: (.+) — pakai base64, base64url, base32, base58, ascii85, atau z85\.$/,
    'Unknown variant: $1 — use base64, base64url, base32, base58, ascii85, or z85.'],
  [/^Varian tidak dikenal: (.+)$/, 'Unknown variant: $1'],
  [/^Tidak bisa mendekode sebagai (.+): input tidak valid\.$/,
    'Cannot decode as $1: invalid input.'],
  [/^Mode tidak dikenal: (.+) — pakai encode atau decode\.$/,
    'Unknown mode: $1 — use encode or decode.'],
  [/^Jumlah kata harus 12, 15, 18, 21, atau 24 — diterima (\d+) kata\.$/,
    'Word count must be 12, 15, 18, 21, or 24 — got $1 words.'],
  [/^Kata ke-(\d+) \("(.+)"\) tidak ada di wordlist BIP39 Inggris\.$/,
    'Word $1 ("$2") is not in the English BIP39 wordlist.'],
  [/^Algoritma tidak dikenal: (.+) — pakai ed25519, ecdsa-p256, ecdsa-p384, ecdsa-p521, atau rsa\.$/,
    'Unknown algorithm: $1 — use ed25519, ecdsa-p256, ecdsa-p384, ecdsa-p521, or rsa.'],
  [/^Algoritma HMAC tidak dikenal: (.+) — pakai sha256, sha384, sha512, sha3-256, sha3-512, atau sha1\.$/,
    'Unknown HMAC algorithm: $1 — use sha256, sha384, sha512, sha3-256, sha3-512, or sha1.'],
  [/^Algoritma tidak dikenal: (.+)$/, 'Unknown algorithm: $1'],
  [/^Aksi tidak dikenal: (.+)$/, 'Unknown action: $1'],
  [/^Input (.+) melebihi batas 25 MB\.$/, 'Input $1 exceeds the 25 MB limit.'],
  [/^File (.+) melebihi batas 25 MB\.$/, 'File $1 exceeds the 25 MB limit.'],
  [/^Password bcrypt maksimal 72 byte \(UTF-8\) — password ini (\d+) byte\. Pendekkan password atau pakai Argon2id\.$/,
    'Bcrypt passwords are at most 72 bytes (UTF-8) — this password is $1 bytes. Shorten the password or use Argon2id.'],
  [/^Password bcrypt maksimal 72 byte \(UTF-8\) — password ini (\d+) byte\.$/,
    'Bcrypt passwords are at most 72 bytes (UTF-8) — this password is $1 bytes.'],
  [/^Algoritma tidak dikenal: (.+) — pakai argon2id atau bcrypt\.$/,
    'Unknown algorithm: $1 — use argon2id or bcrypt.'],
  [/^Parameter PHC tidak dikenal: (.+)$/, 'Unknown PHC parameter: $1'],
  [/^Gagal membuat URI otpauth: (.+)$/, 'Failed to create the otpauth URI: $1'],
  [/^Jenis ID tidak dikenal: (.+) — pakai uuid4, uuid7, ulid, atau nanoid\.$/,
    'Unknown ID type: $1 — use uuid4, uuid7, ulid, or nanoid.'],
  [/^Tidak bisa membuat NanoID: (.+)$/, 'Cannot generate NanoID: $1'],
  [/^Aplikasi kunci keamanan: (.+)$/, 'Security key application: $1'],
  [/^(\d+) hari$/, '$1 days'],
  [/^CA \(batas jalur: (\d+)\)$/, 'CA (path length: $1)'],
  [/^(\d+) byte nilai DER$/, '$1 bytes of DER value'],
  [/^Ekstensi lain (.+) \(kritis\)$/, 'Other extension $1 (critical)'],
  [/^Ekstensi lain (.+)$/, 'Other extension $1'],
  [/^Ekstensi yang diminta (.+)$/, 'Requested extension $1'],
];

export function translateCryptoMessage(msg: string): string {
  if (EXACT[msg]) return EXACT[msg];
  for (const [re, rep] of PATTERNS) {
    if (re.test(msg)) return msg.replace(re, rep);
  }
  return msg;
}

// Terjemahkan message respons engine untuk locale en; locale lain
// (termasuk id) dikembalikan apa adanya.
// Label/note engine di dalam data hasil diterjemahkan terarah:
// judul/label pohon field X.509 + nilai status engine tertentu +
// note SSH. Nilai pengguna (DN, SAN, komentar kunci) tidak disentuh.
const ENGINE_VALUES = new Set([
  'Tidak ada ekstensi Subject Alternative Name',
  'Tidak ada ekstensi yang ditampilkan',
  'CSR ini tidak meminta ekstensi tambahan (termasuk tanpa SAN)',
  'Tidak valid — tanda tangan tidak cocok dengan kunci publik di dalam CSR ini',
  'Valid — tanda tangan cocok dengan kunci publik di dalam CSR ini (fakta kriptografi, bukan penilaian kepercayaan)',
  'Tidak dikenal', 'Bukan CA', 'CA (batas jalur: tidak dibatasi)',
]);
function localizeEngineValue(v: string): string {
  if (ENGINE_VALUES.has(v)) return translateCryptoMessage(v);
  // Nilai berparameter engine: "365 hari", "12 byte nilai DER",
  // "CA (batas jalur: 0)".
  if (/^\d+ (hari|byte nilai DER)$/.test(v) || /^CA \(batas jalur: \d+\)$/.test(v)) {
    return translateCryptoMessage(v);
  }
  return v;
}
function localizeData(data: CryptoJobResponse['data']): CryptoJobResponse['data'] {
  const d = data as Record<string, any>;
  if (d.tool === 'x509-csr-decoder') {
    return {
      ...d,
      summary: {
        ...d.summary,
        keyInfo: d.summary?.keyInfo === 'Tidak dikenal'
          ? translateCryptoMessage(d.summary.keyInfo) : d.summary?.keyInfo,
      },
      sections: (d.sections ?? []).map((sec: any) => ({
        ...sec,
        title: translateCryptoMessage(sec.title),
        rows: (sec.rows ?? []).map((r: any) => ({
          ...r,
          label: translateCryptoMessage(r.label),
          value: localizeEngineValue(r.value),
        })),
      })),
    } as CryptoJobResponse['data'];
  }
  if (d.tool === 'ssh-fingerprint-inspector') {
    return {
      ...d,
      keys: (d.keys ?? []).map((k: any) => ({
        ...k,
        note: k.note ? translateCryptoMessage(k.note) : k.note,
      })),
    } as CryptoJobResponse['data'];
  }
  return data;
}

export function localizeCryptoResponse(
  res: CryptoJobResponse,
  locale: unknown,
): CryptoJobResponse {
  if (locale !== 'en') return res;
  if (!res.ok) {
    return res.message
      ? { ...res, message: translateCryptoMessage(res.message) }
      : res;
  }
  // Hanya hasil berlabel engine (pohon X.509, note SSH) yang diurai;
  // data muatan pengguna (hasil decode base, mnemonic, teks) utuh.
  const tool = (res.data as { tool?: string } | undefined)?.tool;
  return res.data && (tool === 'x509-csr-decoder' || tool === 'ssh-fingerprint-inspector')
    ? { ...res, data: localizeData(res.data) as CryptoJobResponse['data'] }
    : res;
}
