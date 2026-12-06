package devlite

import (
	"encoding/json/v2"
	"regexp"
	"strings"
	"unicode/utf8"
)

// Regex RE2 (#47 mode Go): stdlib regexp Go menjamin waktu linear O(n)
// (anti-ReDoS secara matematis) — berbeda dengan RegExp JS yang bisa
// catastrophic backtracking. Sintaks RE2: tanpa lookahead/backreference;
// pola seperti itu ditolak Compile dengan pesan yang jelas.
//
// Posisi start/end dihitung per rune (bukan byte) agar cocok dengan
// posisi kursor editor dan string JS.

type re2Group struct {
	Start int    `json:"start"`
	End   int    `json:"end"`
	Text  string `json:"text"`
}

type re2Match struct {
	Start  int         `json:"start"`
	End    int         `json:"end"`
	Text   string      `json:"text"`
	Groups []*re2Group `json:"groups"`
}

type re2Result struct {
	Matches []re2Match `json:"matches"`
	Count   int        `json:"count"`
}

// byteToRune mengubah offset byte menjadi offset rune.
func byteToRune(s string, b int) int {
	if b < 0 {
		return -1
	}
	if b > len(s) {
		b = len(s)
	}
	return utf8.RuneCountInString(s[:b])
}

// RegexRE2 menjalankan pola pada input. flags: g = semua match,
// i = case-insensitive, m = multiline, s = dotall (u implisit di Go).
// replaceMode=true: kembalikan teks hasil ReplaceAll (referensi grup $1,
// $2, ... seperti Go); output mode match adalah JSON re2Result.
func RegexRE2(input []byte, pattern, flags, replace string, replaceMode bool) ([]byte, map[string]any, error) {
	if strings.TrimSpace(pattern) == "" {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Pola regex kosong — tulis pola dulu."}
	}
	var prefix string
	if strings.Contains(flags, "i") {
		prefix += "i"
	}
	if strings.Contains(flags, "m") {
		prefix += "m"
	}
	if strings.Contains(flags, "s") {
		prefix += "s"
	}
	pat := pattern
	if prefix != "" {
		pat = "(?" + prefix + ")" + pattern
	}
	re, err := regexp.Compile(pat)
	if err != nil {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Pola regex tidak valid: " + err.Error()}
	}
	s := string(input)
	global := strings.Contains(flags, "g")

	if replaceMode {
		var out string
		var n int
		if global {
			out = re.ReplaceAllString(s, replace)
			n = len(re.FindAllStringIndex(s, -1))
		} else {
			loc := re.FindStringSubmatchIndex(s)
			if loc == nil {
				out = s
				n = 0
			} else {
				var b strings.Builder
				b.WriteString(s[:loc[0]])
				b.Write(re.ExpandString(nil, replace, s, loc))
				b.WriteString(s[loc[1]:])
				out = b.String()
				n = 1
			}
		}
		return []byte(out), map[string]any{"count": n, "mode": "replace", "engine": "re2"}, nil
	}

	limit := 1
	if global {
		limit = -1
	}
	raw := re.FindAllStringSubmatchIndex(s, limit)
	matches := make([]re2Match, 0, len(raw))
	for _, loc := range raw {
		m := re2Match{
			Start:  byteToRune(s, loc[0]),
			End:    byteToRune(s, loc[1]),
			Text:   s[loc[0]:loc[1]],
			Groups: make([]*re2Group, 0, len(loc)/2),
		}
		for i := 0; i+1 < len(loc); i += 2 {
			if loc[i] < 0 {
				m.Groups = append(m.Groups, nil)
				continue
			}
			m.Groups = append(m.Groups, &re2Group{
				Start: byteToRune(s, loc[i]),
				End:   byteToRune(s, loc[i+1]),
				Text:  s[loc[i]:loc[i+1]],
			})
		}
		matches = append(matches, m)
	}
	out, err := json.Marshal(re2Result{Matches: matches, Count: len(matches)})
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
	}
	return out, map[string]any{"count": len(matches), "mode": "match", "engine": "re2"}, nil
}
