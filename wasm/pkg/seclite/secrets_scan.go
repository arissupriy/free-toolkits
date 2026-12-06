// #157 Local Secret & API Key Scanner (sec-lite, TinyGo).
// Jebakan 4 (binding): mesin RE2 buatan tangan + aturan kustom —
// TIDAK PERNAH impor gitleaks (aplikasi CLI, >7 MB, gagal di TinyGo).
package seclite

import (
	_ "embed"
	"regexp"
	"sort"
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

//go:embed rules.json
var secretRulesJSON string

type secretRule struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Pattern  string  `json:"pattern"`
	Group    int     `json:"group"`
	Severity string  `json:"severity"`
	Entropy  float64 `json:"entropy"`
	Desc     string  `json:"desc"`
	Fix      string  `json:"fix"`
	re       *regexp.Regexp
}

var cachedSecretRules []secretRule

// loadSecretRules memuat + mengompilasi aturan dari rules.json (sekali).
// Aturan dengan pola tidak valid dilewati agar satu aturan rusak tidak
// menggagalkan seluruh pemindai.
func loadSecretRules() []secretRule {
	if cachedSecretRules != nil {
		return cachedSecretRules
	}
	var raw []secretRule
	// Parser JSON minimal di options.go (parseFlatOptions tidak cocok untuk
	// array objek) — gunakan parser ringan di bawah ini.
	raw = parseSecretRules(secretRulesJSON)
	out := make([]secretRule, 0, len(raw))
	for _, r := range raw {
		re, err := regexp.Compile(r.Pattern)
		if err != nil {
			continue
		}
		r.re = re
		if r.Group < 0 {
			r.Group = 0
		}
		out = append(out, r)
	}
	cachedSecretRules = out
	return out
}

type secretMatch struct {
	rule   secretRule
	value  string
	line   int
	col    int
	start  int // offset byte absolut awal match (untuk redaksi)
	end    int
	masked string
}

// ScanSecrets memindai input baris demi baris dengan mesin RE2 (linear).
func ScanSecrets(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	if len(strings.TrimSpace(string(input))) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	rules := loadSecretRules()
	text := string(input)
	lines := strings.Split(text, "\n")

	var matches []secretMatch
	// Rentang yang sudah terpakai per baris (hindari duplikat tumpang tindih).
	used := map[int][][2]int{}
	lineOffset := 0
	for li, line := range lines {
		for _, rule := range rules {
			locs := rule.re.FindAllStringSubmatchIndex(line, -1)
			for _, loc := range locs {
				gi := rule.Group * 2
				if gi+1 >= len(loc) || loc[gi] < 0 {
					continue
				}
				val := line[loc[gi]:loc[gi+1]]
				if isAllowlisted(val) {
					continue
				}
				if rule.Entropy > 0 && shannonEntropy(val) < rule.Entropy {
					continue
				}
				s, e := loc[gi], loc[gi+1]
				overlap := false
				for _, u := range used[li] {
					if s < u[1] && e > u[0] {
						overlap = true
						break
					}
				}
				if overlap {
					continue
				}
				used[li] = append(used[li], [2]int{s, e})
				matches = append(matches, secretMatch{
					rule:   rule,
					value:  val,
					line:   li + 1,
					col:    s + 1,
					start:  lineOffset + s,
					end:    lineOffset + e,
					masked: maskSecret(val),
				})
			}
		}
		lineOffset += len(line) + 1
	}

	// Urutkan berdasarkan posisi kemunculan.
	sort.Slice(matches, func(i, j int) bool {
		if matches[i].line != matches[j].line {
			return matches[i].line < matches[j].line
		}
		return matches[i].col < matches[j].col
	})

	findings := make([]secmodel.SecurityFinding, 0, len(matches))
	for _, m := range matches {
		findings = append(findings, secmodel.SecurityFinding{
			ID:             "SEC-" + m.rule.ID,
			Severity:       secmodel.SecSeverity(m.rule.Severity),
			Title:          m.rule.Name + " terdeteksi",
			Description:    m.rule.Desc,
			Location:       &secmodel.FindingLocation{Line: m.line, Column: m.col},
			EvidenceMasked: m.masked,
			Remediation:    m.rule.Fix,
		})
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID:          "SEC-NONE",
			Severity:    secmodel.SevPass,
			Title:       "Tidak ada secret terdeteksi",
			Description: "Tidak ditemukan pola kunci/API yang dikenali pada masukan ini.",
			Remediation: "Tetap simpan secret di secret manager dan jangan commit ke repositori.",
		})
	}

	// Teks yang sudah diredaksi (penggantian dari akhir ke awal agar offset tetap).
	redacted := text
	for i := len(matches) - 1; i >= 0; i-- {
		m := matches[i]
		redacted = redacted[:m.start] + "[REDACTED_" + m.rule.ID + "]" + redacted[m.end:]
	}

	// Ringkasan per tipe untuk tabel UI.
	typeCounts := map[string]any{}
	for _, m := range matches {
		if c, ok := typeCounts[m.rule.Name].(int); ok {
			typeCounts[m.rule.Name] = c + 1
		} else {
			typeCounts[m.rule.Name] = 1
		}
	}
	metaMatches := make([]interface{}, 0, len(matches))
	for _, m := range matches {
		metaMatches = append(metaMatches, map[string]interface{}{
			"id": m.rule.ID, "type": m.rule.Name, "line": m.line, "column": m.col,
			"length": len(m.value), "masked": m.masked,
			"entropy": round1(shannonEntropy(m.value)),
		})
	}
	meta := map[string]interface{}{
		"total":       len(matches),
		"redacted":    redacted,
		"matches":     metaMatches,
		"typeCounts":  typeCounts,
		"rulesLoaded": len(rules),
	}
	return secmodel.NewReport("secret-scan", findings, meta), nil
}

func round1(f float64) float64 {
	return float64(int(f*10+0.5)) / 10
}

// parseSecretRules — parser JSON minimal khusus rules.json (array objek
// string/angka). Cukup untuk file aturan yang kita kendalikan sendiri.
func parseSecretRules(src string) []secretRule {
	var rules []secretRule
	dec := &jsonScanner{s: src}
	dec.skipWS()
	if !dec.consume('[') {
		return nil
	}
	for {
		dec.skipWS()
		if dec.consume(']') {
			break
		}
		if dec.consume(',') {
			continue
		}
		obj := dec.parseObject()
		if obj == nil {
			break
		}
		r := secretRule{
			ID:       obj["id"],
			Name:     obj["name"],
			Pattern:  obj["pattern"],
			Severity: obj["severity"],
			Desc:     obj["desc"],
			Fix:      obj["fix"],
		}
		if v, ok := obj["group"]; ok {
			r.Group = atoiSafe(v)
		}
		if v, ok := obj["entropy"]; ok {
			r.Entropy = atofSafe(v)
		}
		rules = append(rules, r)
	}
	return rules
}

// jsonScanner — pemindai JSON minimal (string + number + objek/array dangkal).
type jsonScanner struct {
	s string
	i int
}

func (d *jsonScanner) skipWS() {
	for d.i < len(d.s) {
		c := d.s[d.i]
		if c == ' ' || c == '\t' || c == '\n' || c == '\r' {
			d.i++
		} else {
			break
		}
	}
}

func (d *jsonScanner) consume(c byte) bool {
	if d.i < len(d.s) && d.s[d.i] == c {
		d.i++
		return true
	}
	return false
}

func (d *jsonScanner) parseString() string {
	if !d.consume('"') {
		return ""
	}
	var b strings.Builder
	for d.i < len(d.s) {
		c := d.s[d.i]
		d.i++
		if c == '"' {
			return b.String()
		}
		if c == '\\' && d.i < len(d.s) {
			esc := d.s[d.i]
			d.i++
			switch esc {
			case 'n':
				b.WriteByte('\n')
			case 't':
				b.WriteByte('\t')
			case 'r':
				b.WriteByte('\r')
			case 'u':
				// \uXXXX — cukup untuk pola ASCII; karakter non-ASCII
				// di aturan kita tidak dipakai.
				if d.i+4 <= len(d.s) {
					d.i += 4
				}
				b.WriteByte('?')
			default:
				b.WriteByte(esc)
			}
			continue
		}
		b.WriteByte(c)
	}
	return b.String()
}

func (d *jsonScanner) parseValue() string {
	d.skipWS()
	if d.i < len(d.s) && d.s[d.i] == '"' {
		return d.parseString()
	}
	start := d.i
	for d.i < len(d.s) {
		c := d.s[d.i]
		if c == ',' || c == '}' || c == ']' || c == ' ' || c == '\n' || c == '\t' || c == '\r' {
			break
		}
		d.i++
	}
	return d.s[start:d.i]
}

// parseObject mengembalikan map kunci->nilai string (nilai non-string
// dikembalikan sebagai teks mentahnya).
func (d *jsonScanner) parseObject() map[string]string {
	if !d.consume('{') {
		return nil
	}
	obj := map[string]string{}
	for {
		d.skipWS()
		if d.consume('}') {
			return obj
		}
		if d.consume(',') {
			continue
		}
		key := d.parseString()
		d.skipWS()
		d.consume(':')
		val := d.parseValue()
		obj[key] = val
	}
}

func atoiSafe(s string) int {
	n := 0
	neg := false
	for i := 0; i < len(s); i++ {
		c := s[i]
		if i == 0 && c == '-' {
			neg = true
			continue
		}
		if c < '0' || c > '9' {
			break
		}
		n = n*10 + int(c-'0')
	}
	if neg {
		return -n
	}
	return n
}

func atofSafe(s string) float64 {
	neg := false
	if strings.HasPrefix(s, "-") {
		neg = true
		s = s[1:]
	}
	intPart := 0.0
	fracPart := 0.0
	div := 1.0
	seenDot := false
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c == '.' {
			seenDot = true
			continue
		}
		if c < '0' || c > '9' {
			break
		}
		if seenDot {
			fracPart = fracPart*10 + float64(c-'0')
			div *= 10
		} else {
			intPart = intPart*10 + float64(c-'0')
		}
	}
	v := intPart + fracPart/div
	if neg {
		return -v
	}
	return v
}
