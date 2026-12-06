// Utilitas bersama seccore (Go standar — boleh memakai encoding/json).
package seccore

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
)

// maskSecret menyamarkan nilai: 4 karakter pertama + "****" + 4 terakhir
// (nilai pendek: 2 + "****" + 2; <= 6 karakter: "********").
// Cerminan seclite/textutil.go — diduplikasi agar seccore tidak menarik
// paket seclite (beserta rules.json embed-nya) ke dalam biner.
func maskSecret(v string) string {
	n := len(v)
	switch {
	case n <= 6:
		return "********"
	case n <= 12:
		return v[:2] + "****" + v[n-2:]
	default:
		return v[:4] + "****" + v[n-4:]
	}
}

// maskEmail menyamarkan local-part email: a***@domain.
func maskEmail(v string) string {
	at := strings.Index(v, "@")
	if at <= 1 {
		return maskSecret(v)
	}
	return v[:1] + "***" + v[at:]
}

// truncate memotong string ke n rune + "…" bila lebih panjang.
func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n]) + "…"
}

// sha256Hex menghitung hex SHA-256 dari byte (untuk fingerprint sertifikat).
func sha256Hex(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

// quoteJSON mengembalikan string sebagai literal JSON (dengan tanda kutip).
func quoteJSON(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}

// parseOptions membaca options JSON (boleh kosong) menjadi map.
func parseOptions(optionsJSON string) map[string]any {
	m := map[string]any{}
	if strings.TrimSpace(optionsJSON) == "" {
		return m
	}
	_ = json.Unmarshal([]byte(optionsJSON), &m)
	return m
}

func optBool(opts map[string]any, key string, def bool) bool {
	if v, ok := opts[key]; ok {
		if b, ok := v.(bool); ok {
			return b
		}
	}
	return def
}

func optString(opts map[string]any, key, def string) string {
	if v, ok := opts[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return def
}
