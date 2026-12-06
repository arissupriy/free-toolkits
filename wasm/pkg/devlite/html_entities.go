package devlite

import (
	"fmt"
	"html"
	"strings"
)

// HTMLEntities meng-encode/decode entitas HTML memakai stdlib Go saja.
// TIDAK PERNAH memakai innerHTML/DOMParser (Jebakan 7): 100% aman dari XSS.
// mode encode: "minimal" (hanya &<>"') atau "all" (semua non-ASCII juga
// jadi &#x...;). Mengembalikan teks hasil + jumlah entitas yang diganti.
func HTMLEntities(input string, mode string, encode bool) (string, int) {
	if encode {
		if mode == "all" {
			var b strings.Builder
			count := 0
			for _, r := range input {
				switch r {
				case '<':
					b.WriteString("&lt;")
					count++
				case '>':
					b.WriteString("&gt;")
					count++
				case '&':
					b.WriteString("&amp;")
					count++
				case '\'':
					b.WriteString("&#39;")
					count++
				case '"':
					b.WriteString("&quot;")
					count++
				default:
					if r > 127 {
						fmt.Fprintf(&b, "&#x%X;", r)
						count++
					} else {
						b.WriteRune(r)
					}
				}
			}
			return b.String(), count
		}
		count := 0
		for _, r := range input {
			if strings.ContainsRune(`<>&'"`, r) {
				count++
			}
		}
		return html.EscapeString(input), count
	}
	return html.UnescapeString(input), countEntityRefs(input)
}

func isHexDigit(c byte) bool {
	return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')
}

func isASCIILetter(c byte) bool {
	return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}

// countEntityRefs menghitung referensi entitas &...; yang valid
// (&#123; desimal, &#x1F600; heksadesimal, &copy; bernama).
func countEntityRefs(s string) int {
	n := 0
	for i := 0; i < len(s); i++ {
		if s[i] != '&' {
			continue
		}
		j := i + 1
		if j < len(s) && s[j] == '#' {
			j++
			if j < len(s) && (s[j] == 'x' || s[j] == 'X') {
				j++
				for j < len(s) && isHexDigit(s[j]) {
					j++
				}
			} else {
				for j < len(s) && s[j] >= '0' && s[j] <= '9' {
					j++
				}
			}
		} else {
			for j < len(s) && (isASCIILetter(s[j]) || (s[j] >= '0' && s[j] <= '9')) {
				j++
			}
		}
		if j < len(s) && s[j] == ';' && j > i+1 {
			n++
			i = j
		}
	}
	return n
}
