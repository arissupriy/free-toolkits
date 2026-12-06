// #161 Log & Config PII / Secret Redactor (sec-lite, TinyGo).
// Pola RE2 linear O(n) + pola kustom dari pengguna.
package seclite

import (
	"regexp"
	"sort"
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

type piiPattern struct {
	ID       string
	Label    string
	Regex    string
	Group    int // grup yang diredaksi (0 = seluruh match)
	Severity secmodel.SecSeverity
	Check    func(value string) bool // nil = selalu redaksi
	re       *regexp.Regexp
}

var piiPatterns = []piiPattern{
	{ID: "JWT", Label: "JWT", Regex: `eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`, Severity: secmodel.SevMedium},
	{ID: "PRIVATE_KEY", Label: "Private Key PEM", Regex: `-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----`, Severity: secmodel.SevCritical},
	{ID: "CREDIT_CARD", Label: "Kartu kredit", Regex: `\b(?:\d[ -]?){13,19}\b`, Severity: secmodel.SevHigh, Check: luhnCheck},
	{ID: "EMAIL", Label: "Email", Regex: `[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}`, Severity: secmodel.SevLow},
	{ID: "IP", Label: "Alamat IP", Regex: `\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b`, Severity: secmodel.SevLow},
	{ID: "IPV6", Label: "Alamat IPv6", Regex: `\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b`, Severity: secmodel.SevLow},
	{ID: "PHONE_ID", Label: "Nomor telepon", Regex: `\+?62[ -]?8\d{2}[ -]?\d{3,4}[ -]?\d{3,4}`, Severity: secmodel.SevLow},
	{ID: "PHONE_INTL", Label: "Nomor telepon", Regex: `\+\d{1,3}[ -]?\(?\d{1,4}\)?[ -]?\d{3,4}[ -]?\d{4}`, Severity: secmodel.SevLow},
	{ID: "PASSWORD", Label: "Password", Regex: `(?i)(password|passwd|pwd|secret|api[_-]?key|token)\s*[=:]\s*[^\s,;'""]+`, Group: 0, Severity: secmodel.SevMedium},
	{ID: "AWS_KEY", Label: "AWS Access Key", Regex: `AKIA[0-9A-Z]{16}`, Severity: secmodel.SevCritical},
	{ID: "GITHUB_PAT", Label: "GitHub PAT", Regex: `(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}`, Severity: secmodel.SevCritical},
}

func init() {
	for i := range piiPatterns {
		piiPatterns[i].re = regexp.MustCompile(piiPatterns[i].Regex)
	}
}

// luhnCheck memvalidasi nomor kartu dengan algoritma Luhn.
func luhnCheck(value string) bool {
	digits := make([]byte, 0, len(value))
	for i := 0; i < len(value); i++ {
		if value[i] >= '0' && value[i] <= '9' {
			digits = append(digits, value[i]-'0')
		}
	}
	if len(digits) < 13 || len(digits) > 19 {
		return false
	}
	sum := 0
	alt := false
	for i := len(digits) - 1; i >= 0; i-- {
		d := int(digits[i])
		if alt {
			d *= 2
			if d > 9 {
				d -= 9
			}
		}
		sum += d
		alt = !alt
	}
	return sum%10 == 0
}

type piiMatch struct {
	pat   piiPattern
	start int
	end   int
}

// RedactPII meredaksi PII/rahasia dari teks dan mengembalikan laporan
// berisi teks teredaksi + hitungan per jenis.
func RedactPII(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	if len(strings.TrimSpace(string(input))) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	text := string(input)

	// Pola kustom: "NAMA=REGEX" per baris (opsi custom).
	var custom []piiPattern
	customSkipped := 0
	if raw, ok := opts["custom"]; ok && strings.TrimSpace(raw) != "" {
		for _, line := range strings.Split(raw, "\n") {
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			eq := strings.Index(line, "=")
			if eq <= 0 {
				customSkipped++
				continue
			}
			name := strings.ToUpper(strings.TrimSpace(line[:eq]))
			pat := strings.TrimSpace(line[eq+1:])
			re, err := regexp.Compile(pat)
			if err != nil || name == "" {
				customSkipped++
				continue
			}
			custom = append(custom, piiPattern{ID: name, Label: "Pola kustom " + name, Regex: pat, Severity: secmodel.SevMedium, re: re})
		}
	}

	patterns := append(append([]piiPattern{}, piiPatterns...), custom...)

	var matches []piiMatch
	for _, pat := range patterns {
		locs := pat.re.FindAllStringIndex(text, -1)
		for _, loc := range locs {
			val := text[loc[0]:loc[1]]
			if pat.Check != nil && !pat.Check(val) {
				continue
			}
			// Pola PASSWORD mencakup "kunci=nilai": redaksi hanya nilainya.
			if pat.ID == "PASSWORD" {
				eq := strings.IndexAny(val, "=:")
				if eq >= 0 {
					vstart := eq + 1
					for vstart < len(val) && (val[vstart] == ' ' || val[vstart] == '"' || val[vstart] == '\'') {
						vstart++
					}
					matches = append(matches, piiMatch{pat: pat, start: loc[0] + vstart, end: loc[1]})
					continue
				}
			}
			matches = append(matches, piiMatch{pat: pat, start: loc[0], end: loc[1]})
		}
	}
	// Urutkan; untuk tumpang tindih, pola yang lebih dulu (lebih spesifik)
	// menang, dan untuk awal yang sama, match terpanjang menang.
	sort.Slice(matches, func(i, j int) bool {
		if matches[i].start != matches[j].start {
			return matches[i].start < matches[j].start
		}
		return (matches[i].end - matches[i].start) > (matches[j].end - matches[j].start)
	})
	var kept []piiMatch
	lastEnd := -1
	for _, m := range matches {
		if m.start < lastEnd {
			continue
		}
		kept = append(kept, m)
		lastEnd = m.end
	}

	// Bangun teks teredaksi.
	var sb strings.Builder
	counts := map[string]any{}
	typesSeen := map[string]piiPattern{}
	pos := 0
	for _, m := range kept {
		sb.WriteString(text[pos:m.start])
		sb.WriteString("[REDACTED_" + m.pat.ID + "]")
		pos = m.end
		if c, ok := counts[m.pat.ID].(int); ok {
			counts[m.pat.ID] = c + 1
		} else {
			counts[m.pat.ID] = 1
		}
		typesSeen[m.pat.ID] = m.pat
	}
	sb.WriteString(text[pos:])
	redacted := sb.String()

	findings := []secmodel.SecurityFinding{}
	if len(kept) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID:          "PII-NONE",
			Severity:    secmodel.SevPass,
			Title:       "Tidak ada PII atau rahasia terdeteksi",
			Description: "Tidak ditemukan pola email, IP, nomor telepon, kartu, JWT, atau kredensial pada masukan ini.",
			Remediation: "Tetap jalankan redaksi sebelum membagikan log ke pihak ketiga.",
		})
	} else {
		for id, pat := range typesSeen {
			n, _ := counts[id].(int)
			line, col := lineColAt(input, keptFirstStart(kept, id))
			findings = append(findings, secmodel.SecurityFinding{
				ID:             "PII-" + id,
				Severity:       pat.Severity,
				Title:          itoa(n) + " × " + pat.Label + " diredaksi",
				Description:    "Ditemukan " + itoa(n) + " kemunculan " + pat.Label + " dan diganti dengan [REDACTED_" + id + "].",
				Location:       &secmodel.FindingLocation{Line: line, Column: col},
				EvidenceMasked: "[REDACTED_" + id + "]",
				Remediation:    "Periksa hasil redaksi sebelum dibagikan; pastikan tidak ada pola kustom yang terlewat.",
			})
		}
		sort.Slice(findings, func(i, j int) bool { return findings[i].ID < findings[j].ID })
	}

	meta := map[string]any{
		"redacted":        redacted,
		"totalRedactions": len(kept),
		"counts":          counts,
		"customSkipped":   customSkipped,
	}
	return secmodel.NewReport("pii-redact", findings, meta), nil
}

func keptFirstStart(kept []piiMatch, id string) int {
	for _, m := range kept {
		if m.pat.ID == id {
			return m.start
		}
	}
	return 0
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	var buf [20]byte
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
