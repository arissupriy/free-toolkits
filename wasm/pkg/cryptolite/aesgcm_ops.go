// #59 AES-GCM Text & File Encryptor / Decryptor (konsep §2, SP 800-38D).
// Format envelope v1 DIPIN (delta 04-09):
//
//	ftk1.<base64url(salt[16] || nonce[12] || ciphertext+tag[16])>
//
// Kunci dari password: PBKDF2-HMAC-SHA-256 600.000 iterasi (OWASP §1.D)
// memakai tanda tangan generik stdlib Go 1.27 crypto/pbkdf2 (hash
// PERTAMA, kembalikan ([]byte, error) — Jebakan 9). Atau kunci mentah
// 16/24/32 byte (hex/Base64) yang ditempel pengguna.
// Gagal autentikasi GCM TIDAK PERNAH dibedakan penyebabnya: satu kode
// WRONG_PASSWORD_OR_CORRUPT untuk password salah maupun data rusak.
package cryptolite

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"strconv"
	"strings"
	"unicode/utf8"
)

const envelopePrefix = "ftk1."
const pbkdf2Iterations = 600000
const aesSaltLen = 16
const aesNonceLen = 12 // 96-bit, standar GCM

func codedError(code, msg string) *CodedError {
	return &CodedError{Code: code, Message: msg}
}

// derivePasswordKey menurunkan kunci AES dari password + salt.
func derivePasswordKey(password string, salt []byte, keyBits int) ([]byte, error) {
	key, err := pbkdf2.Key(sha256.New, password, salt, pbkdf2Iterations, keyBits/8)
	if err != nil {
		return nil, internalError("Gagal menurunkan kunci dari password.")
	}
	return key, nil
}

// parseRawKey menerima kunci mentah hex atau Base64 (16/24/32 byte).
func parseRawKey(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil, validationFailed("Kunci mentah kosong — tempel kunci hex atau Base64 (16/24/32 byte).")
	}
	var key []byte
	if b, err := hex.DecodeString(s); err == nil && (len(b) == 16 || len(b) == 24 || len(b) == 32) {
		key = b
	} else if b, err := decodeBase64Loose(s); err == nil && (len(b) == 16 || len(b) == 24 || len(b) == 32) {
		key = b
	} else {
		return nil, validationFailed("Kunci mentah tidak valid — harus hex atau Base64 sepanjang 16, 24, atau 32 byte.")
	}
	return key, nil
}

// AESEncrypt mengenkripsi input (plaintext bytes) menjadi envelope ftk1.
// opts: keyMode (password|rawkey), password, rawKey, keySize (128|192|256,
// hanya mode password), outputMode (text|file — file mengembalikan
// envelope yang sama; pemisahan hanya untuk UI).
func AESEncrypt(input []byte, opts map[string]string) ([]byte, error) {
	if len(input) == 0 {
		return nil, validationFailed("Plaintext kosong — isi teks atau pilih file yang ingin dienkripsi.")
	}
	keyMode := strings.ToLower(optString(opts, "keyMode", "password"))
	salt := make([]byte, aesSaltLen)
	if _, err := rand.Read(salt); err != nil {
		return nil, internalError("Gagal membuat salt acak.")
	}
	var key []byte
	keyBits := 256
	if keyMode == "rawkey" {
		k, err := parseRawKey(optString(opts, "rawKey", ""))
		if err != nil {
			return nil, err
		}
		key = k
		keyBits = len(k) * 8
	} else {
		password := optString(opts, "password", "")
		if password == "" {
			return nil, validationFailed("Password kosong — isi password untuk menurunkan kunci.")
		}
		keyBits = optInt(opts, "keySize", 256)
		if keyBits != 128 && keyBits != 192 && keyBits != 256 {
			return nil, validationFailed("Ukuran kunci harus 128, 192, atau 256 bit.")
		}
		k, err := derivePasswordKey(password, salt, keyBits)
		if err != nil {
			return nil, err
		}
		key = k
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, internalError("Gagal membuat cipher AES.")
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, internalError("Gagal membuat GCM.")
	}
	nonce := make([]byte, aesNonceLen)
	if _, err := rand.Read(nonce); err != nil {
		return nil, internalError("Gagal membuat nonce acak.")
	}
	sealed := gcm.Seal(nil, nonce, input, nil)
	payload := make([]byte, 0, aesSaltLen+aesNonceLen+len(sealed))
	payload = append(payload, salt...)
	payload = append(payload, nonce...)
	payload = append(payload, sealed...)
	envelope := envelopePrefix + base64.RawURLEncoding.EncodeToString(payload)
	var sb strings.Builder
	sb.WriteString(`{"tool":"aes-gcm-encryptor","envelope":`)
	sb.WriteString(quoteJSON(envelope))
	sb.WriteString(`,"keyBits":`)
	sb.WriteString(strconv.Itoa(keyBits))
	sb.WriteString(`,"plainBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteString(`,"kdf":"pbkdf2-sha256-600k"}`)
	return []byte(sb.String()), nil
}

// AESDecrypt membuka envelope ftk1. Format selain ftk1 ditolak dengan
// INVALID_ENVELOPE; kegagalan autentikasi selalu WRONG_PASSWORD_OR_CORRUPT.
// opts: keyMode, password, rawKey, keySize (mode password),
// outputMode (text|file). Mode text mengembalikan field "text" (plaintext
// harus UTF-8 valid); mode file mengembalikan "dataBase64".
func AESDecrypt(input []byte, opts map[string]string) ([]byte, error) {
	envelope := strings.TrimSpace(string(input))
	if !strings.HasPrefix(envelope, envelopePrefix) {
		return nil, codedError("INVALID_ENVELOPE", "Format tidak dikenal — envelope tool ini selalu diawali \"ftk1.\". Tempel envelope hasil enkripsi tool ini.")
	}
	payload, err := base64.RawURLEncoding.DecodeString(strings.TrimPrefix(envelope, envelopePrefix))
	if err != nil {
		// Base64 dengan padding juga diterima (salin-tempel dari alat lain).
		payload, err = base64.URLEncoding.DecodeString(strings.TrimPrefix(envelope, envelopePrefix))
		if err != nil {
			return nil, codedError("INVALID_ENVELOPE", "Envelope rusak — bagian Base64URL tidak dapat dibaca.")
		}
	}
	if len(payload) < aesSaltLen+aesNonceLen+16 {
		return nil, codedError("INVALID_ENVELOPE", "Envelope terlalu pendek — salt, nonce, atau tag autentikasi hilang.")
	}
	salt := payload[:aesSaltLen]
	nonce := payload[aesSaltLen : aesSaltLen+aesNonceLen]
	sealed := payload[aesSaltLen+aesNonceLen:]
	keyMode := strings.ToLower(optString(opts, "keyMode", "password"))
	var key []byte
	keyBits := 256
	if keyMode == "rawkey" {
		k, err := parseRawKey(optString(opts, "rawKey", ""))
		if err != nil {
			return nil, err
		}
		key = k
		keyBits = len(k) * 8
	} else {
		password := optString(opts, "password", "")
		if password == "" {
			return nil, validationFailed("Password kosong — isi password yang dipakai saat enkripsi.")
		}
		keyBits = optInt(opts, "keySize", 256)
		if keyBits != 128 && keyBits != 192 && keyBits != 256 {
			return nil, validationFailed("Ukuran kunci harus 128, 192, atau 256 bit.")
		}
		k, err := derivePasswordKey(password, salt, keyBits)
		if err != nil {
			return nil, err
		}
		key = k
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, internalError("Gagal membuat cipher AES.")
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, internalError("Gagal membuat GCM.")
	}
	plain, err := gcm.Open(nil, nonce, sealed, nil)
	if err != nil {
		// JANGAN bedakan password salah vs data diubah (orakel).
		return nil, codedError("WRONG_PASSWORD_OR_CORRUPT", "Password salah atau data rusak / telah diubah.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"aes-gcm-encryptor","keyBits":`)
	sb.WriteString(strconv.Itoa(keyBits))
	sb.WriteString(`,"plainBytes":`)
	sb.WriteString(strconv.Itoa(len(plain)))
	if strings.ToLower(optString(opts, "outputMode", "text")) == "file" {
		sb.WriteString(`,"dataBase64":`)
		sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(plain)))
	} else {
		if !utf8.Valid(plain) {
			sb.WriteString(`,"binary":true,"dataBase64":`)
			sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(plain)))
		} else {
			sb.WriteString(`,"text":`)
			sb.WriteString(quoteJSON(string(plain)))
		}
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
