// Handler re2-replace — mode RE2 tool #74. Semantik RE2 (konsep
// §2 #74 + Jebakan 8/9/13): pola dengan lookahead/lookbehind/
// backreference/atomic group DITOLAK di muka dengan kode
// PATTERN_UNSUPPORTED_IN_RE2 — bukan dibiarkan gagal sebagai error
// regexp generik. Penggantian memakai sintaks Go Expand
// ($1/${name}); $& TIDAK didukung RE2 dan tetap literal. RE2
// linear-time: mode ini tidak butuh timeout (berbeda dengan mode
// JavaScript yang berjalan di Worker dengan watchdog — Jebakan 10).
//
// Opsi TXT-2: flags (subset i/m/s → awalan grup inline (?ims)),
// wholeWord (pola dibungkus \b(?:…)\b — grup non-tangkap sehingga
// nomor grup pengguna tidak bergeser), samples (maks 3 pasangan
// match→pengganti hasil Expand untuk pratinjau UI, masing-masing
// dipotong 200 rune).
package textlite

import (
	"regexp"
	"strconv"
	"strings"
)

// unsupportedConstruct memindai pola untuk konstruksi non-RE2.
// Mengembalikan nama konstruksi (Indonesia) atau "" bila bersih.
// Backreference di dalam kelas karakter diabaikan (di sana \1 bukan
// backreference); (?<name>…) grup bernama DIDUKUNG Go/RE2 sehingga
// hanya (?<= dan (?<! yang dianggap lookbehind.
func unsupportedConstruct(p string) string {
	inClass := false
	for i := 0; i < len(p); i++ {
		c := p[i]
		if c == '\\' && i+1 < len(p) {
			n := p[i+1]
			if !inClass && n >= '1' && n <= '9' {
				return "backreference \\" + string(n)
			}
			i++
			continue
		}
		if c == '[' {
			inClass = true
			continue
		}
		if c == ']' {
			inClass = false
			continue
		}
		if c == '(' && !inClass {
			rest := p[i:]
			switch {
			case strings.HasPrefix(rest, "(?="):
				return "lookahead (?=…)"
			case strings.HasPrefix(rest, "(?!"):
				return "lookahead negatif (?!…)"
			case strings.HasPrefix(rest, "(?<="):
				return "lookbehind (?<=…)"
			case strings.HasPrefix(rest, "(?<!"):
				return "lookbehind negatif (?<!…)"
			case strings.HasPrefix(rest, "(?>"):
				return "atomic group (?>…)"
			}
		}
	}
	return ""
}

// flagPrefix memvalidasi opsi flags (hanya i, m, s — kemampuan RE2
// yang ditawarkan UI #74) dan menyusun awalan grup inline.
func flagPrefix(flags string) (string, error) {
	seen := map[byte]bool{}
	for i := 0; i < len(flags); i++ {
		switch flags[i] {
		case 'i', 'm', 's':
			seen[flags[i]] = true
		default:
			return "", validationFailed("flag RE2 tidak dikenal: " + string(flags[i]) + " (yang didukung: i, m, s)")
		}
	}
	if len(seen) == 0 {
		return "", nil
	}
	var sb strings.Builder
	sb.WriteString("(?")
	for _, f := range []byte{'i', 'm', 's'} {
		if seen[f] {
			sb.WriteByte(f)
		}
	}
	sb.WriteString(")")
	return sb.String(), nil
}

func truncateRunes(s string, max int) string {
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	return string(r[:max]) + "…"
}

// Re2Replace: opsi pattern, replacement, flags, wholeWord.
func Re2Replace(input []byte, opts map[string]string) ([]byte, error) {
	pattern := optString(opts, "pattern", "")
	replacement := optString(opts, "replacement", "")
	if pattern == "" {
		return nil, validationFailed("pola regex kosong")
	}
	if bad := unsupportedConstruct(pattern); bad != "" {
		return nil, &CodedError{
			Code:    "PATTERN_UNSUPPORTED_IN_RE2",
			Message: "Pola memakai " + bad + " yang tidak didukung RE2. RE2 (mesin regex Go) tidak mendukung lookahead, lookbehind, backreference, dan atomic group — gunakan mode JavaScript untuk pola ini.",
		}
	}
	prefix, err := flagPrefix(optString(opts, "flags", ""))
	if err != nil {
		return nil, err
	}
	effective := pattern
	if optBool(opts, "wholeWord", false) {
		effective = `\b(?:` + effective + `)\b`
	}
	re, err := regexp.Compile(prefix + effective)
	if err != nil {
		return nil, &CodedError{Code: "INVALID_REGEX", Message: "Pola tidak valid: " + err.Error()}
	}
	text := string(input)
	locs := re.FindAllStringSubmatchIndex(text, -1)
	result := re.ReplaceAllString(text, replacement)

	var sb strings.Builder
	sb.Grow(len(result) + 128)
	sb.WriteString(`{"tool":"re2-replace","result":`)
	sb.WriteString(quoteJSON(result))
	sb.WriteString(`,"matches":`)
	sb.WriteString(strconv.Itoa(len(locs)))
	sb.WriteString(`,"samples":[`)
	n := len(locs)
	if n > 3 {
		n = 3
	}
	for i := 0; i < n; i++ {
		if i > 0 {
			sb.WriteString(",")
		}
		expanded := re.ExpandString(nil, replacement, text, locs[i])
		sb.WriteString(`{"match":`)
		sb.WriteString(quoteJSON(truncateRunes(text[locs[i][0]:locs[i][1]], 200)))
		sb.WriteString(`,"replacement":`)
		sb.WriteString(quoteJSON(truncateRunes(string(expanded), 200)))
		sb.WriteString(`}`)
	}
	sb.WriteString(`]}`)
	return []byte(sb.String()), nil
}
