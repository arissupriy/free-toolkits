// Handler #85 String Escape / Unescape — target JSON (ditulis tangan
// RFC 8259 §7, Jebakan 15: JANGAN strconv.Quote untuk JSON), SQL per
// dialek (Jebakan 18: tanpa dialek = bug), Go (strconv persis),
// JavaScript (tiga gaya kutip), XML (5 entitas + numerik opsional).
// TANPA target HTML (→ #52) dan TANPA target URL (→ #51), delta 05-11d.
// Unescape selalu tepat SATU lapis; hasil yang masih mengandung escape
// ditandai residualEscape agar UI memperingatkan (Jebakan 18).
package textlite

import (
	"strconv"
	"strings"
	"unicode/utf8"
)

// EscapeCodec menjalankan escape/unescape untuk satu target.
// Opsi: target (json|sql|go|javascript|xml), mode (escape|unescape),
// dialect (standard|mysql|postgresql|sqlserver|sqlite — hanya sql),
// pgE (bool — PostgreSQL mode E'…'), jsQuote (single|double|template),
// goAscii (bool), xmlNumeric (bool).
func EscapeCodec(input []byte, opts map[string]string) ([]byte, error) {
	target := optString(opts, "target", "json")
	mode := optString(opts, "mode", "escape")
	dialect := optString(opts, "dialect", "standard")
	text := string(input)

	var out string
	var err error
	switch target {
	case "json":
		if mode == "escape" {
			out = escapeJSON(text)
		} else {
			out, err = unescapeJSON(text)
		}
	case "sql":
		switch dialect {
		case "standard", "sqlserver", "sqlite":
			if mode == "escape" {
				out = escapeSQLDoubling(text)
			} else {
				out = unescapeSQLDoubling(text)
			}
		case "mysql":
			if mode == "escape" {
				out = escapeMySQL(text)
			} else {
				out, err = unescapeMySQL(text)
			}
		case "postgresql":
			if optBool(opts, "pgE", false) {
				if mode == "escape" {
					out = escapePgE(text)
				} else {
					out, err = unescapePgE(text)
				}
			} else {
				// standard_conforming_strings=on: backslash literal,
				// hanya penggandaan apostrof.
				if mode == "escape" {
					out = escapeSQLDoubling(text)
				} else {
					out = unescapeSQLDoubling(text)
				}
			}
		default:
			return nil, validationFailed("Dialek SQL tidak dikenal: " + dialect)
		}
	case "go":
		if mode == "escape" {
			if optBool(opts, "goAscii", false) {
				out = strconv.QuoteToASCII(text)
			} else {
				out = strconv.Quote(text)
			}
		} else {
			out, err = unescapeGo(text)
		}
	case "javascript":
		style := optString(opts, "jsQuote", "double")
		if mode == "escape" {
			out, err = escapeJS(text, style)
		} else {
			out, err = unescapeJS(text)
		}
	case "xml":
		if mode == "escape" {
			out = escapeXML(text, optBool(opts, "xmlNumeric", false))
		} else {
			out, err = unescapeXML(text)
		}
	default:
		return nil, validationFailed("Target tidak dikenal: " + target)
	}
	if err != nil {
		return nil, err
	}

	var sb strings.Builder
	sb.WriteString(`{"tool":"escape-codec","target":`)
	sb.WriteString(quoteJSON(target))
	if target == "sql" {
		sb.WriteString(`,"dialect":`)
		sb.WriteString(quoteJSON(dialect))
	}
	sb.WriteString(`,"mode":`)
	sb.WriteString(quoteJSON(mode))
	sb.WriteString(`,"result":`)
	sb.WriteString(quoteJSON(out))
	sb.WriteString(`,"inputBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteString(`,"outputBytes":`)
	sb.WriteString(strconv.Itoa(len(out)))
	if mode == "unescape" && residualEscape(target, dialect, opts, out) {
		sb.WriteString(`,"residualEscape":true`)
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// residualEscape: apakah hasil unescape masih mengandung pola escape
// khas target (peringatan satu-lapis, Jebakan 18).
func residualEscape(target, dialect string, opts map[string]string, s string) bool {
	switch target {
	case "json", "go":
		return hasBackslashEscape(s, `\/bfnrtu0`)
	case "javascript":
		return hasBackslashEscape(s, `\/bfnrtux0$`+"'`")
	case "sql":
		if dialect == "mysql" || (dialect == "postgresql" && optBool(opts, "pgE", false)) {
			return hasBackslashEscape(s, `bfnrtx0'\\`)
		}
		return strings.Contains(s, "''")
	case "xml":
		return strings.Contains(s, "&amp;") || strings.Contains(s, "&lt;") ||
			strings.Contains(s, "&gt;") || strings.Contains(s, "&quot;") ||
			strings.Contains(s, "&apos;") || strings.Contains(s, "&#")
	}
	return false
}

func hasBackslashEscape(s, letters string) bool {
	for i := 0; i+1 < len(s); i++ {
		if s[i] == '\\' && strings.IndexByte(letters, s[i+1]) >= 0 {
			return true
		}
	}
	return false
}

// ---------- JSON (RFC 8259 §7, ditulis tangan) ----------

// escapeJSON: yang wajib hanya ", \, dan kontrol U+0000–U+001F.
// '/' TIDAK di-escape (opsional di RFC), non-ASCII dibiarkan UTF-8.
func escapeJSON(s string) string {
	var sb strings.Builder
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
	return sb.String()
}

// unescapeJSON membuka satu lapis escape JSON. Bila seluruh input
// terbungkus tanda kutip ganda, input diperlakukan sebagai literal
// string JSON lengkap dan diparse ketat; selain itu isi mentahnya
// yang diproses. Escape tidak sah / surrogate tunggal = error
// eksplisit, bukan tebakan.
func unescapeJSON(s string) (string, error) {
	body := s
	wrapped := len(s) >= 2 && s[0] == '"' && s[len(s)-1] == '"'
	if wrapped {
		body = s[1 : len(s)-1]
	}
	var sb strings.Builder
	i := 0
	for i < len(body) {
		c := body[i]
		if c == '"' && wrapped {
			// Kutip mentah (bukan \") di dalam literal lengkap = tidak valid.
			return "", invalidEscape("Kutip ganda mentah di dalam literal JSON — literal tidak valid.")
		}
		if c != '\\' {
			sb.WriteByte(c)
			i++
			continue
		}
		if i+1 >= len(body) {
			return "", invalidEscape("Backslash menggantung di akhir input.")
		}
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
		case 'b':
			sb.WriteByte('\b')
			i += 2
		case 'f':
			sb.WriteByte('\f')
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
		case 'u':
			r, adv, err := parseUnicodeEscape(body, i)
			if err != nil {
				return "", err
			}
			sb.WriteRune(r)
			i += adv
		default:
			return "", invalidEscape("Escape JSON tidak dikenal: \\" + string(n))
		}
	}
	return sb.String(), nil
}

// parseUnicodeEscape membaca \uXXXX pada posisi i (body[i]=='\\',
// body[i+1]=='u'), menggabungkan pasangan surrogate. Mengembalikan
// rune dan jumlah byte yang dikonsumsi.
func parseUnicodeEscape(body string, i int) (rune, int, error) {
	if i+6 > len(body) {
		return 0, 0, invalidEscape("Escape \\u terpotong.")
	}
	v, err := strconv.ParseUint(body[i+2:i+6], 16, 32)
	if err != nil {
		return 0, 0, invalidEscape("Escape \\u bukan heksadesimal yang valid.")
	}
	r := rune(v)
	if r >= 0xD800 && r <= 0xDBFF {
		// Surrogate tinggi: wajib diikuti \uDC00–\uDFFF.
		if i+12 <= len(body) && body[i+6] == '\\' && body[i+7] == 'u' {
			v2, err2 := strconv.ParseUint(body[i+8:i+12], 16, 32)
			if err2 == nil && v2 >= 0xDC00 && v2 <= 0xDFFF {
				return 0x10000 + ((r - 0xD800) << 10) + (rune(v2) - 0xDC00), 12, nil
			}
		}
		return 0, 0, invalidEscape("Surrogate tinggi tanpa pasangan surrogate rendah.")
	}
	if r >= 0xDC00 && r <= 0xDFFF {
		return 0, 0, invalidEscape("Surrogate rendah tanpa pasangan surrogate tinggi.")
	}
	return r, 6, nil
}

// ---------- SQL ----------

// escapeSQLDoubling: Standard / SQL Server / SQLite / PostgreSQL
// (standard_conforming_strings=on) — gandakan apostrof, backslash
// dibiarkan literal.
func escapeSQLDoubling(s string) string {
	return strings.ReplaceAll(s, "'", "''")
}

func unescapeSQLDoubling(s string) string {
	return strings.ReplaceAll(s, "''", "'")
}

// escapeMySQL: escape backslash aktif ala MySQL.
func escapeMySQL(s string) string {
	var sb strings.Builder
	for _, r := range s {
		switch r {
		case 0:
			sb.WriteString("\\0")
		case '\'':
			sb.WriteString("\\'")
		case '"':
			sb.WriteString("\\\"")
		case '\b':
			sb.WriteString("\\b")
		case '\n':
			sb.WriteString("\\n")
		case '\r':
			sb.WriteString("\\r")
		case '\t':
			sb.WriteString("\\t")
		case 0x1A:
			sb.WriteString("\\Z")
		case '\\':
			sb.WriteString("\\\\")
		default:
			sb.WriteRune(r)
		}
	}
	return sb.String()
}

// unescapeMySQL mengikuti semantik MySQL: escape yang tidak dikenal
// berarti karakter itu sendiri (\y → y); \% dan \_ dipertahankan
// sebagai \% / \_ (makna khusus LIKE).
func unescapeMySQL(s string) (string, error) {
	var sb strings.Builder
	i := 0
	for i < len(s) {
		c := s[i]
		if c != '\\' || i+1 >= len(s) {
			sb.WriteByte(c)
			i++
			continue
		}
		n := s[i+1]
		switch n {
		case '0':
			sb.WriteByte(0)
		case '\'':
			sb.WriteByte('\'')
		case '"':
			sb.WriteByte('"')
		case 'b':
			sb.WriteByte('\b')
		case 'n':
			sb.WriteByte('\n')
		case 'r':
			sb.WriteByte('\r')
		case 't':
			sb.WriteByte('\t')
		case 'Z':
			sb.WriteByte(0x1A)
		case '\\':
			sb.WriteByte('\\')
		case '%', '_':
			sb.WriteByte('\\')
			sb.WriteByte(n)
		default:
			sb.WriteByte(n)
		}
		i += 2
	}
	return sb.String(), nil
}

// escapePgE: PostgreSQL mode E'…' — backslash escape aktif.
func escapePgE(s string) string {
	var sb strings.Builder
	sb.WriteString("E'")
	for _, r := range s {
		switch r {
		case '\\':
			sb.WriteString("\\\\")
		case '\'':
			sb.WriteString("\\'")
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
			if r < 0x20 || r == 0x7F {
				sb.WriteString("\\x")
				sb.WriteByte(hexLower[byte(r)>>4])
				sb.WriteByte(hexLower[byte(r)&0x0f])
			} else {
				sb.WriteRune(r)
			}
		}
	}
	sb.WriteString("'")
	return sb.String()
}

// unescapePgE mem-parse escape E'…' PostgreSQL: \b \f \n \r \t,
// \xHH, \uXXXX, \UXXXXXXXX, \ooo (oktal), \\, \', dan escape tak
// dikenal = karakter itu sendiri (semantik PostgreSQL).
func unescapePgE(s string) (string, error) {
	// Terima literal lengkap E'…' (awalan E/e + kutip) atau isi mentah.
	if len(s) >= 3 && (s[0] == 'E' || s[0] == 'e') && s[1] == '\'' && s[len(s)-1] == '\'' {
		s = s[2 : len(s)-1]
	}
	var sb strings.Builder
	i := 0
	for i < len(s) {
		c := s[i]
		if c == '\'' && i+1 < len(s) && s[i+1] == '\'' {
			// '' juga escape kutip yang sah di literal E'…'.
			sb.WriteByte('\'')
			i += 2
			continue
		}
		if c != '\\' || i+1 >= len(s) {
			sb.WriteByte(c)
			i++
			continue
		}
		n := s[i+1]
		switch {
		case n == 'b':
			sb.WriteByte('\b')
			i += 2
		case n == 'f':
			sb.WriteByte('\f')
			i += 2
		case n == 'n':
			sb.WriteByte('\n')
			i += 2
		case n == 'r':
			sb.WriteByte('\r')
			i += 2
		case n == 't':
			sb.WriteByte('\t')
			i += 2
		case n == 'x':
			if i+4 > len(s) {
				return "", invalidEscape("Escape \\x PostgreSQL terpotong.")
			}
			v, err := strconv.ParseUint(s[i+2:i+4], 16, 32)
			if err != nil {
				return "", invalidEscape("Escape \\x PostgreSQL bukan heksadesimal yang valid.")
			}
			sb.WriteByte(byte(v))
			i += 4
		case n == 'u':
			if i+6 > len(s) {
				return "", invalidEscape("Escape \\u PostgreSQL terpotong.")
			}
			v, err := strconv.ParseUint(s[i+2:i+6], 16, 32)
			if err != nil {
				return "", invalidEscape("Escape \\u PostgreSQL bukan heksadesimal yang valid.")
			}
			sb.WriteRune(rune(v))
			i += 6
		case n == 'U':
			if i+10 > len(s) {
				return "", invalidEscape("Escape \\U PostgreSQL terpotong.")
			}
			v, err := strconv.ParseUint(s[i+2:i+10], 16, 32)
			if err != nil || v > 0x10FFFF {
				return "", invalidEscape("Escape \\U PostgreSQL di luar jangkauan Unicode.")
			}
			sb.WriteRune(rune(v))
			i += 10
		case n >= '0' && n <= '7':
			j := i + 1
			v := 0
			for j < len(s) && j < i+4 && s[j] >= '0' && s[j] <= '7' {
				v = v*8 + int(s[j]-'0')
				j++
			}
			sb.WriteByte(byte(v))
			i = j
		default:
			// Termasuk \\ dan \' — karakter itu sendiri.
			r, size := utf8.DecodeRuneInString(s[i+1:])
			sb.WriteRune(r)
			i += 1 + size
		}
	}
	return sb.String(), nil
}

// ---------- Go (strconv persis) ----------

// unescapeGo menerima literal lengkap hasil strconv.Quote (atau
// backtick raw string / char literal). Input tanpa kutip dibungkus
// kutip ganda dulu agar tempelan isi literal tetap bisa dibuka.
func unescapeGo(s string) (string, error) {
	candidate := s
	if len(s) == 0 || (s[0] != '"' && s[0] != '`' && s[0] != '\'') {
		candidate = "\"" + s + "\""
	}
	out, err := strconv.Unquote(candidate)
	if err != nil {
		return "", invalidEscape("Literal Go tidak valid: " + err.Error())
	}
	return out, nil
}

// ---------- JavaScript ----------

// escapeJS meng-escape isi string literal JS per gaya kutip.
// Hasilnya adalah ISI literal (tanpa kutip pembungkus) agar simetris
// dengan target lain; UI menampilkan kutipnya sebagai konteks.
func escapeJS(s string, style string) (string, error) {
	if style != "single" && style != "double" && style != "template" {
		return "", validationFailed("Gaya kutip JavaScript tidak dikenal: " + style)
	}
	var sb strings.Builder
	runes := []rune(s)
	for idx, r := range runes {
		switch r {
		case '\\':
			sb.WriteString("\\\\")
		case '\'':
			if style == "single" {
				sb.WriteString("\\'")
			} else {
				sb.WriteByte('\'')
			}
		case '"':
			if style == "double" {
				sb.WriteString("\\\"")
			} else {
				sb.WriteByte('"')
			}
		case '`':
			if style == "template" {
				sb.WriteString("\\`")
			} else {
				sb.WriteByte('`')
			}
		case '$':
			if style == "template" && idx+1 < len(runes) && runes[idx+1] == '{' {
				sb.WriteString("\\$")
			} else {
				sb.WriteByte('$')
			}
		case '\n':
			if style == "template" {
				sb.WriteByte('\n') // newline literal sah di template literal
			} else {
				sb.WriteString("\\n")
			}
		case '\r':
			sb.WriteString("\\r")
		case '\t':
			sb.WriteString("\\t")
		case '\b':
			sb.WriteString("\\b")
		case '\f':
			sb.WriteString("\\f")
		case '\v':
			sb.WriteString("\\v")
		case 0:
			// \0 ambigu bila diikuti digit — pakai \x00 pada kasus itu.
			if idx+1 < len(runes) && runes[idx+1] >= '0' && runes[idx+1] <= '9' {
				sb.WriteString("\\x00")
			} else {
				sb.WriteString("\\0")
			}
		case 0x2028:
			if style == "template" {
				sb.WriteRune(r)
			} else {
				sb.WriteString("\\u2028")
			}
		case 0x2029:
			if style == "template" {
				sb.WriteRune(r)
			} else {
				sb.WriteString("\\u2029")
			}
		default:
			if r < 0x20 || r == 0x7F {
				sb.WriteString("\\x")
				sb.WriteByte(hexLower[byte(r)>>4])
				sb.WriteByte(hexLower[byte(r)&0x0f])
			} else {
				sb.WriteRune(r)
			}
		}
	}
	return sb.String(), nil
}

// unescapeJS membuka satu lapis escape string JS mengikuti semantik
// ECMAScript: escape tak dikenal = karakter itu sendiri; \xHH,
// \uXXXX, \u{…} divalidasi ketat.
func unescapeJS(s string) (string, error) {
	var sb strings.Builder
	i := 0
	for i < len(s) {
		c := s[i]
		if c != '\\' {
			sb.WriteByte(c)
			i++
			continue
		}
		if i+1 >= len(s) {
			return "", invalidEscape("Backslash menggantung di akhir input.")
		}
		n := s[i+1]
		switch n {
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
		case 'v':
			sb.WriteByte('\v')
			i += 2
		case '0':
			if i+2 < len(s) && s[i+2] >= '0' && s[i+2] <= '9' {
				return "", invalidEscape("Escape oktal legacy (\\0 diikuti digit) tidak didukung.")
			}
			sb.WriteByte(0)
			i += 2
		case 'x':
			if i+4 > len(s) {
				return "", invalidEscape("Escape \\x terpotong.")
			}
			v, err := strconv.ParseUint(s[i+2:i+4], 16, 32)
			if err != nil {
				return "", invalidEscape("Escape \\x bukan heksadesimal yang valid.")
			}
			sb.WriteByte(byte(v))
			i += 4
		case 'u':
			if i+2 < len(s) && s[i+2] == '{' {
				end := strings.IndexByte(s[i:], '}')
				if end < 0 {
					return "", invalidEscape("Escape \\u{…} tidak ditutup.")
				}
				hex := s[i+3 : i+end]
				v, err := strconv.ParseUint(hex, 16, 32)
				if err != nil || v > 0x10FFFF {
					return "", invalidEscape("Escape \\u{…} di luar jangkauan Unicode.")
				}
				sb.WriteRune(rune(v))
				i += end + 1
			} else {
				r, adv, err := parseUnicodeEscape(s, i)
				if err != nil {
					return "", err
				}
				sb.WriteRune(r)
				i += adv
			}
		case '\n':
			i += 2 // line continuation: hilang
		case '\r':
			i += 2
			if i < len(s) && s[i] == '\n' {
				i++
			}
		default:
			// \\, \', \", \`, \$, dan identity escape lainnya.
			r, size := utf8.DecodeRuneInString(s[i+1:])
			sb.WriteRune(r)
			i += 1 + size
		}
	}
	return sb.String(), nil
}

// ---------- XML ----------

// escapeXML: 5 entitas bawaan. Dengan xmlNumeric, karakter di luar
// ASCII tercetak (kecuali tab/LF/CR) ditulis sebagai referensi
// numerik heksadesimal.
func escapeXML(s string, numeric bool) string {
	var sb strings.Builder
	for _, r := range s {
		switch r {
		case '&':
			sb.WriteString("&amp;")
		case '<':
			sb.WriteString("&lt;")
		case '>':
			sb.WriteString("&gt;")
		case '"':
			sb.WriteString("&quot;")
		case '\'':
			sb.WriteString("&apos;")
		default:
			if numeric && (r < 0x20 && r != '\t' && r != '\n' && r != '\r' || r > 0x7E) {
				sb.WriteString("&#x")
				sb.WriteString(strings.ToUpper(strconv.FormatInt(int64(r), 16)))
				sb.WriteByte(';')
			} else {
				sb.WriteRune(r)
			}
		}
	}
	return sb.String()
}

// unescapeXML membuka entitas bernama bawaan + referensi numerik.
// Entitas bernama tak dikenal = error eksplisit (bukan tebakan).
func unescapeXML(s string) (string, error) {
	var sb strings.Builder
	i := 0
	for i < len(s) {
		c := s[i]
		if c != '&' {
			sb.WriteByte(c)
			i++
			continue
		}
		semi := strings.IndexByte(s[i:], ';')
		if semi < 0 || semi > 12 {
			return "", invalidEscape("Referensi entitas XML tidak ditutup ';'.")
		}
		ent := s[i+1 : i+semi]
		switch ent {
		case "amp":
			sb.WriteByte('&')
		case "lt":
			sb.WriteByte('<')
		case "gt":
			sb.WriteByte('>')
		case "quot":
			sb.WriteByte('"')
		case "apos":
			sb.WriteByte('\'')
		default:
			if strings.HasPrefix(ent, "#x") || strings.HasPrefix(ent, "#X") {
				v, err := strconv.ParseUint(ent[2:], 16, 32)
				if err != nil || !validXMLChar(v) {
					return "", invalidEscape("Referensi numerik XML tidak valid: &" + ent + ";")
				}
				sb.WriteRune(rune(v))
			} else if strings.HasPrefix(ent, "#") {
				v, err := strconv.ParseUint(ent[1:], 10, 32)
				if err != nil || !validXMLChar(v) {
					return "", invalidEscape("Referensi numerik XML tidak valid: &" + ent + ";")
				}
				sb.WriteRune(rune(v))
			} else {
				return "", invalidEscape("Entitas XML tidak dikenal: &" + ent + "; (hanya 5 entitas bawaan + numerik yang didukung)")
			}
		}
		i += semi + 1
	}
	return sb.String(), nil
}

func validXMLChar(v uint64) bool {
	if v > 0x10FFFF || (v >= 0xD800 && v <= 0xDFFF) {
		return false
	}
	return v == 0x9 || v == 0xA || v == 0xD || v >= 0x20
}
