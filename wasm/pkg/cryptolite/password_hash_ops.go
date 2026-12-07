// #63 Bcrypt / Argon2id Hash Generator & Verifier (konsep §2).
// bcrypt: x/crypto/bcrypt, cost default 10 (rentang 4–31). Password
// >72 byte DITOLAK dengan PASSWORD_TOO_LONG sebelum hashing — tidak
// pernah dipotong diam-diam (Jebakan 6). Argon2id: parameter OWASP
// m=19456 KiB, t=2, p=1 (BUKAN opsi 2 GiB RFC 9106 — Jebakan 7),
// format PHC: $argon2id$v=19$m=19456,t=2,p=1$<salt-b64>$<hash-b64>
// (Base64 standar tanpa padding, sesuai spesifikasi PHC).
// Verifikasi memakai subtle.ConstantTimeCompare untuk Argon2id dan
// bcrypt.CompareHashAndPassword untuk bcrypt.
package cryptolite

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"strconv"
	"strings"

	"golang.org/x/crypto/argon2"
	"golang.org/x/crypto/bcrypt"
)

const bcryptMaxPasswordBytes = 72

// PasswordHash membuat hash password baru. Input bytes = password.
// opts: algo (argon2id|bcrypt), cost (bcrypt, default 10),
// memoryKiB (default 19456), time (default 2), threads (default 1),
// keyLen (default 32), saltLen (default 16).
func PasswordHash(input []byte, opts map[string]string) ([]byte, error) {
	password := input
	if len(password) == 0 {
		return nil, validationFailed("Password kosong — isi password yang ingin di-hash.")
	}
	algo := strings.ToLower(optString(opts, "algo", "argon2id"))
	switch algo {
	case "bcrypt":
		if len(password) > bcryptMaxPasswordBytes {
			return nil, codedError("PASSWORD_TOO_LONG", "Password bcrypt maksimal 72 byte (UTF-8) — password ini "+strconv.Itoa(len(password))+" byte. Pendekkan password atau pakai Argon2id.")
		}
		cost := optInt(opts, "cost", bcrypt.DefaultCost)
		if cost < bcrypt.MinCost || cost > bcrypt.MaxCost {
			return nil, validationFailed("Cost bcrypt harus antara 4 dan 31.")
		}
		hash, err := bcrypt.GenerateFromPassword(password, cost)
		if err != nil {
			return nil, internalError("Gagal membuat hash bcrypt.")
		}
		var sb strings.Builder
		sb.WriteString(`{"tool":"password-hash-generator","algo":"bcrypt","hash":`)
		sb.WriteString(quoteJSON(string(hash)))
		sb.WriteString(`,"cost":`)
		sb.WriteString(strconv.Itoa(cost))
		sb.WriteByte('}')
		return []byte(sb.String()), nil
	case "argon2id":
		mem := uint32(optInt(opts, "memoryKiB", 19456))
		time := uint32(optInt(opts, "time", 2))
		threads := uint8(optInt(opts, "threads", 1))
		keyLen := uint32(optInt(opts, "keyLen", 32))
		saltLen := optInt(opts, "saltLen", 16)
		if mem < 8 || time < 1 || threads < 1 || keyLen < 16 || saltLen < 8 {
			return nil, validationFailed("Parameter Argon2id di luar batas aman (memori ≥8 KiB, waktu ≥1, thread ≥1, kunci ≥16 byte, salt ≥8 byte).")
		}
		salt := make([]byte, saltLen)
		if _, err := rand.Read(salt); err != nil {
			return nil, internalError("Gagal membuat salt acak.")
		}
		sum := argon2.IDKey(password, salt, time, mem, threads, keyLen)
		phc := encodePHC(mem, time, threads, salt, sum)
		var sb strings.Builder
		sb.WriteString(`{"tool":"password-hash-generator","algo":"argon2id","hash":`)
		sb.WriteString(quoteJSON(phc))
		sb.WriteString(`,"memoryKiB":`)
		sb.WriteString(strconv.Itoa(int(mem)))
		sb.WriteString(`,"time":`)
		sb.WriteString(strconv.Itoa(int(time)))
		sb.WriteString(`,"threads":`)
		sb.WriteString(strconv.Itoa(int(threads)))
		sb.WriteByte('}')
		return []byte(sb.String()), nil
	default:
		return nil, validationFailed("Algoritma tidak dikenal: " + algo + " — pakai argon2id atau bcrypt.")
	}
}

// encodePHC merakit string PHC Argon2id.
func encodePHC(mem, time uint32, threads uint8, salt, sum []byte) string {
	b64 := base64.RawStdEncoding.EncodeToString
	var sb strings.Builder
	sb.WriteString("$argon2id$v=19$m=")
	sb.WriteString(strconv.Itoa(int(mem)))
	sb.WriteString(",t=")
	sb.WriteString(strconv.Itoa(int(time)))
	sb.WriteString(",p=")
	sb.WriteString(strconv.Itoa(int(threads)))
	sb.WriteString("$")
	sb.WriteString(b64(salt))
	sb.WriteString("$")
	sb.WriteString(b64(sum))
	return sb.String()
}

// parsePHC mengurai string PHC Argon2id menjadi parameter + salt + hash.
func parsePHC(s string) (mem, time uint32, threads uint8, salt, sum []byte, err error) {
	parts := strings.Split(s, "$")
	// ["", "argon2id", "v=19", "m=..,t=..,p=..", salt, hash]
	if len(parts) != 6 || parts[1] != "argon2id" || parts[2] != "v=19" {
		return 0, 0, 0, nil, nil, validationFailed("Format hash bukan PHC Argon2id ($argon2id$v=19$…) yang dikenal.")
	}
	for _, kv := range strings.Split(parts[3], ",") {
		pair := strings.SplitN(kv, "=", 2)
		if len(pair) != 2 {
			return 0, 0, 0, nil, nil, validationFailed("Parameter PHC tidak valid.")
		}
		n, convErr := strconv.Atoi(pair[1])
		if convErr != nil || n < 1 {
			return 0, 0, 0, nil, nil, validationFailed("Parameter PHC tidak valid.")
		}
		switch pair[0] {
		case "m":
			mem = uint32(n)
		case "t":
			time = uint32(n)
		case "p":
			threads = uint8(n)
		default:
			return 0, 0, 0, nil, nil, validationFailed("Parameter PHC tidak dikenal: " + pair[0])
		}
	}
	salt, err = base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return 0, 0, 0, nil, nil, validationFailed("Salt PHC bukan Base64 yang valid.")
	}
	sum, err = base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil {
		return 0, 0, 0, nil, nil, validationFailed("Hash PHC bukan Base64 yang valid.")
	}
	if mem == 0 || time == 0 || threads == 0 || len(salt) == 0 || len(sum) == 0 {
		return 0, 0, 0, nil, nil, validationFailed("Parameter PHC tidak lengkap.")
	}
	return mem, time, threads, salt, sum, nil
}

// PasswordVerify memverifikasi password terhadap hash tersimpan.
// Input bytes = password; opts: hash (string PHC Argon2id atau bcrypt).
// Algoritma dideteksi dari awalan hash.
func PasswordVerify(input []byte, opts map[string]string) ([]byte, error) {
	password := input
	stored := strings.TrimSpace(optString(opts, "hash", ""))
	if stored == "" {
		return nil, validationFailed("Hash kosong — tempel hash bcrypt atau PHC Argon2id yang ingin diverifikasi.")
	}
	var algo string
	var match bool
	switch {
	case strings.HasPrefix(stored, "$argon2id$"):
		mem, time, threads, salt, sum, err := parsePHC(stored)
		if err != nil {
			return nil, err
		}
		got := argon2.IDKey(password, salt, time, mem, threads, uint32(len(sum)))
		match = subtle.ConstantTimeCompare(got, sum) == 1
		algo = "argon2id"
	case strings.HasPrefix(stored, "$2a$"), strings.HasPrefix(stored, "$2b$"), strings.HasPrefix(stored, "$2y$"):
		if len(password) > bcryptMaxPasswordBytes {
			return nil, codedError("PASSWORD_TOO_LONG", "Password bcrypt maksimal 72 byte (UTF-8) — password ini "+strconv.Itoa(len(password))+" byte.")
		}
		err := bcrypt.CompareHashAndPassword([]byte(stored), password)
		if err != nil && err != bcrypt.ErrMismatchedHashAndPassword {
			return nil, validationFailed("Hash bcrypt tidak valid atau rusak.")
		}
		match = err == nil
		algo = "bcrypt"
	default:
		return nil, validationFailed("Format hash tidak dikenal — harus PHC Argon2id ($argon2id$…) atau bcrypt ($2a$/$2b$/$2y$…).")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"password-hash-generator","algo":`)
	sb.WriteString(quoteJSON(algo))
	sb.WriteString(`,"match":`)
	if match {
		sb.WriteString("true")
	} else {
		sb.WriteString("false")
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
