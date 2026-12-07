// Package textlite adalah logika murni Kategori 5 (ekstraksi #83,
// escape/unescape #85, baris #73, RE2 replace #74) untuk modul TinyGo
// text-lite. Tanpa pustaka JSON standar dan tanpa fmt (aturan repo) — parsing/
// serialisasi JSON ditulis manual mengikuti pola cryptolite/seclite.
// Tanpa syscall/js — murni Go.
//
// PERINGATAN Jebakan 13 (delta 05-14): regexp, sort, strings, strconv,
// net/netip importable di TinyGo tetapi TIDAK lulus tes penuh — setiap
// fungsi yang dipakai handler di sini dibuktikan oleh tes perilaku dari
// Node terhadap artefak Wasm (tests/textlite-wasm.test.mjs), bukan hanya
// go test di host.
package textlite

import (
	"strconv"
	"strings"
)

// CodedError: error dengan kode mesin yang stabil untuk UI.
type CodedError struct {
	Code    string
	Message string
}

func (e *CodedError) Error() string {
	var sb strings.Builder
	sb.WriteString(`{"code":`)
	sb.WriteString(quoteJSON(e.Code))
	sb.WriteString(`,"message":`)
	sb.WriteString(quoteJSON(e.Message))
	sb.WriteByte('}')
	return sb.String()
}

func validationFailed(msg string) *CodedError {
	return &CodedError{Code: "VALIDATION_FAILED", Message: msg}
}

func internalError(msg string) *CodedError {
	return &CodedError{Code: "INTERNAL_ERROR", Message: msg}
}

func invalidEscape(msg string) *CodedError {
	return &CodedError{Code: "INVALID_ESCAPE_SEQUENCE", Message: msg}
}

const hexLower = "0123456789abcdef"

func quoteJSON(s string) string {
	var sb strings.Builder
	sb.Grow(len(s) + 2)
	sb.WriteByte('"')
	for _, r := range s {
		switch r {
		case '"':
			sb.WriteString("\\\"")
		case '\\':
			sb.WriteString("\\\\")
		case '\n':
			sb.WriteString("\\n")
		case '\r':
			sb.WriteString("\\r")
		case '\t':
			sb.WriteString("\\t")
		case '\b':
			sb.WriteString("\\b")
		case '\f':
			sb.WriteString("\\f")
		default:
			if r < 0x20 {
				sb.WriteString("\\u00")
				sb.WriteByte(hexLower[byte(r)>>4])
				sb.WriteByte(hexLower[byte(r)&0x0f])
			} else {
				sb.WriteRune(r)
			}
		}
	}
	sb.WriteByte('"')
	return sb.String()
}

// parseFlatOptions mem-parsing objek JSON satu tingkat menjadi
// map[string]string (nilai boolean/angka disimpan apa adanya).
func parseFlatOptions(s string) map[string]string {
	out := map[string]string{}
	s = strings.TrimSpace(s)
	if len(s) < 2 || s[0] != '{' || s[len(s)-1] != '}' {
		return out
	}
	body := s[1 : len(s)-1]
	i := 0
	skipWS := func() {
		for i < len(body) && (body[i] == ' ' || body[i] == '\t' || body[i] == '\n' || body[i] == '\r') {
			i++
		}
	}
	readString := func() (string, bool) {
		if i >= len(body) || body[i] != '"' {
			return "", false
		}
		i++
		var sb strings.Builder
		for i < len(body) {
			c := body[i]
			if c == '"' {
				i++
				return sb.String(), true
			}
			if c == '\\' && i+1 < len(body) {
				n := body[i+1]
				switch n {
				case '"':
					sb.WriteByte('"')
					i += 2
				case '\\':
					sb.WriteByte('\\')
					i += 2
				case '/':
					sb.WriteByte('/')
					i += 2
				case 'n':
					sb.WriteByte('\n')
					i += 2
				case 'r':
					sb.WriteByte('\r')
					i += 2
				case 't':
					sb.WriteByte('\t')
					i += 2
				case 'b':
					sb.WriteByte('\b')
					i += 2
				case 'f':
					sb.WriteByte('\f')
					i += 2
				case 'u':
					if i+5 < len(body) {
						if v, err := strconv.ParseInt(body[i+2:i+6], 16, 32); err == nil {
							sb.WriteRune(rune(v))
							i += 6
							continue
						}
					}
					sb.WriteByte('u')
					i += 2
				default:
					sb.WriteByte(n)
					i += 2
				}
				continue
			}
			sb.WriteByte(c)
			i++
		}
		return "", false
	}
	for {
		skipWS()
		if i >= len(body) {
			break
		}
		key, ok := readString()
		if !ok {
			break
		}
		skipWS()
		if i >= len(body) || body[i] != ':' {
			break
		}
		i++
		skipWS()
		if i >= len(body) {
			break
		}
		if body[i] == '"' {
			val, ok := readString()
			if !ok {
				break
			}
			out[key] = val
		} else {
			start := i
			for i < len(body) && body[i] != ',' && body[i] != '}' {
				i++
			}
			out[key] = strings.TrimSpace(body[start:i])
		}
		skipWS()
		if i < len(body) && body[i] == ',' {
			i++
			continue
		}
		break
	}
	return out
}

func optString(m map[string]string, key, def string) string {
	if v, ok := m[key]; ok {
		return v
	}
	return def
}

func optBool(m map[string]string, key string, def bool) bool {
	if v, ok := m[key]; ok {
		return v == "true"
	}
	return def
}
