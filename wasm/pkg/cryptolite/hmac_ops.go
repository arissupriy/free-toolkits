// #62 HMAC Generator & Verifier (konsep §2, RFC 2104 + RFC 4231).
// HMAC-SHA-256/384/512, HMAC-SHA-3 256/512, HMAC-SHA-1 (label lawas).
// Verifikasi memakai hmac.Equal (constant-time). Kunci: teks / hex /
// Base64 / dibuat acak 32 byte (crypto/rand).
package cryptolite

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/sha3"
	"crypto/sha512"
	"encoding/base64"
	"encoding/hex"
	"hash"
	"strconv"
	"strings"
)

type hmacAlgo struct {
	id     string
	legacy bool
	newFn  func() hash.Hash
}

var hmacAlgos = []hmacAlgo{
	{id: "sha256", newFn: func() hash.Hash { return sha256.New() }},
	{id: "sha384", newFn: func() hash.Hash { return sha512.New384() }},
	{id: "sha512", newFn: func() hash.Hash { return sha512.New() }},
	{id: "sha3-256", newFn: func() hash.Hash { return sha3.New256() }},
	{id: "sha3-512", newFn: func() hash.Hash { return sha3.New512() }},
	{id: "sha1", legacy: true, newFn: func() hash.Hash { return sha1.New() }},
}

func findHMACAlgo(id string) (hmacAlgo, bool) {
	for _, a := range hmacAlgos {
		if a.id == id {
			return a, true
		}
	}
	return hmacAlgo{}, false
}

// decodeKey mengubah kunci dari format yang dipilih menjadi byte.
func decodeKey(key, format string) ([]byte, error) {
	switch strings.ToLower(format) {
	case "hex":
		b, err := hex.DecodeString(strings.TrimSpace(key))
		if err != nil {
			return nil, validationFailed("Kunci hex tidak valid — hanya karakter 0-9a-f dengan panjang genap.")
		}
		return b, nil
	case "base64":
		b, err := decodeBase64Loose(strings.TrimSpace(key))
		if err != nil {
			return nil, validationFailed("Kunci Base64 tidak valid.")
		}
		return b, nil
	default: // "text"
		return []byte(key), nil
	}
}

// decodeBase64Loose menerima Base64 standar (dengan/tanpa padding)
// maupun URL-safe.
func decodeBase64Loose(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	if b, err := base64.StdEncoding.DecodeString(s); err == nil {
		return b, nil
	}
	if b, err := base64.URLEncoding.DecodeString(s); err == nil {
		return b, nil
	}
	if b, err := base64.RawStdEncoding.DecodeString(s); err == nil {
		return b, nil
	}
	return base64.RawURLEncoding.DecodeString(s)
}

// decodeExpected mengubah HMAC tempelan menjadi byte: hex bila seluruhnya
// karakter hex dan panjang genap, selain itu Base64.
func decodeExpected(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	isHex := len(s) > 0 && len(s)%2 == 0
	if isHex {
		for i := 0; i < len(s); i++ {
			c := s[i]
			if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F') {
				isHex = false
				break
			}
		}
	}
	if isHex {
		return hex.DecodeString(s)
	}
	return decodeBase64Loose(s)
}

// HMAC menghitung (dan bila mode=verify, memverifikasi) HMAC dari input.
// opts: algo, keyFormat (text|hex|base64), key, mode (generate|verify),
// expected. Output JSON berisi hex + Base64 + match bila verify.
func HMAC(input []byte, opts map[string]string) ([]byte, error) {
	algoID := strings.ToLower(optString(opts, "algo", "sha256"))
	algo, ok := findHMACAlgo(algoID)
	if !ok {
		return nil, validationFailed("Algoritma HMAC tidak dikenal: " + algoID + " — pakai sha256, sha384, sha512, sha3-256, sha3-512, atau sha1.")
	}
	key, err := decodeKey(optString(opts, "key", ""), optString(opts, "keyFormat", "text"))
	if err != nil {
		return nil, err
	}
	if len(key) == 0 {
		return nil, validationFailed("Kunci HMAC kosong — isi kunci atau buat kunci acak.")
	}
	if len(input) == 0 {
		return nil, validationFailed("Pesan kosong — isi pesan yang ingin di-HMAC.")
	}
	mac := hmac.New(algo.newFn, key)
	mac.Write(input)
	sum := mac.Sum(nil)
	var sb strings.Builder
	sb.WriteString(`{"tool":"hmac-generator","algo":`)
	sb.WriteString(quoteJSON(algo.id))
	sb.WriteString(`,"hex":`)
	sb.WriteString(quoteJSON(hex.EncodeToString(sum)))
	sb.WriteString(`,"b64":`)
	sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(sum)))
	if algo.legacy {
		sb.WriteString(`,"legacy":true`)
	}
	if strings.ToLower(optString(opts, "mode", "generate")) == "verify" {
		expected := strings.TrimSpace(optString(opts, "expected", ""))
		if expected == "" {
			return nil, validationFailed("Mode verifikasi butuh HMAC yang diharapkan — tempel nilainya.")
		}
		want, err := decodeExpected(expected)
		if err != nil {
			return nil, validationFailed("HMAC yang diharapkan bukan hex/Base64 yang valid.")
		}
		match := hmac.Equal(sum, want)
		sb.WriteString(`,"match":`)
		if match {
			sb.WriteString("true")
		} else {
			sb.WriteString("false")
		}
	}
	sb.WriteString(`,"inputBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// HMACRandomKey membuat kunci acak 32 byte (crypto/rand) — hex + Base64.
func HMACRandomKey() ([]byte, error) {
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		return nil, internalError("Gagal membuat kunci acak.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"hmac-generator","keyHex":`)
	sb.WriteString(quoteJSON(hex.EncodeToString(key)))
	sb.WriteString(`,"keyBase64":`)
	sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(key)))
	sb.WriteString(`,"keyBytes":32}`)
	return []byte(sb.String()), nil
}
