// Helper teks bersama untuk handler SEC-2 (tanpa fmt, tanpa encoding/json).
package seclite

import "math"

// lineColAt mengembalikan nomor baris (1-based) dan kolom (1-based, dalam byte)
// untuk offset byte absolut di dalam input.
func lineColAt(input []byte, offset int) (line, col int) {
	line, col = 1, 1
	if offset < 0 {
		offset = 0
	}
	if offset > len(input) {
		offset = len(input)
	}
	for i := 0; i < offset; i++ {
		if input[i] == '\n' {
			line++
			col = 1
		} else {
			col++
		}
	}
	return line, col
}

// shannonEntropy menghitung entropi Shannon (bit per karakter) dari string.
func shannonEntropy(s string) float64 {
	if len(s) == 0 {
		return 0
	}
	var freq [256]int
	for i := 0; i < len(s); i++ {
		freq[s[i]]++
	}
	entropy := 0.0
	n := float64(len(s))
	for _, c := range freq {
		if c == 0 {
			continue
		}
		p := float64(c) / n
		entropy -= p * math.Log2(p)
	}
	return entropy
}

// placeholderWords adalah kata penanda contoh yang membuat kandidat
// bukan secret sungguhan (Jebakan 4 — allowlist).
var placeholderWords = []string{
	"EXAMPLE", "YOUR_", "CHANGEME", "CHANGE_ME", "XXXX", "TODO", "PLACEHOLDER",
	"SAMPLE", "DEMO", "REDACTED", "FAKE", "TEST123",
}

// isAllowlisted mengembalikan true bila nilai mengandung penanda contoh.
func isAllowlisted(v string) bool {
	up := toUpperASCII(v)
	for _, w := range placeholderWords {
		if containsStr(up, w) {
			return true
		}
	}
	return false
}

// maskSecret menyamarkan nilai: 4 karakter pertama + "****" + 4 terakhir
// (untuk nilai pendek: 2 pertama + "****" + 2 terakhir; <= 6 karakter: "********").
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

// toUpperASCII mengubah a-z menjadi A-Z tanpa unicode.
func toUpperASCII(s string) string {
	b := []byte(s)
	for i, c := range b {
		if c >= 'a' && c <= 'z' {
			b[i] = c - 32
		}
	}
	return string(b)
}

func containsStr(s, sub string) bool {
	if len(sub) == 0 {
		return true
	}
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func hasPrefixStr(s, prefix string) bool {
	return len(s) >= len(prefix) && s[:len(prefix)] == prefix
}

func hasSuffixStr(s, suffix string) bool {
	return len(s) >= len(suffix) && s[len(s)-len(suffix):] == suffix
}

// stripComment memotong komentar "#" di luar tanda kutip (nginx/dockerfile).
func stripComment(line string) string {
	inSingle, inDouble := false, false
	for i := 0; i < len(line); i++ {
		switch line[i] {
		case '\'':
			if !inDouble {
				inSingle = !inSingle
			}
		case '"':
			if !inSingle {
				inDouble = !inDouble
			}
		case '#':
			if !inSingle && !inDouble {
				return line[:i]
			}
		}
	}
	return line
}
