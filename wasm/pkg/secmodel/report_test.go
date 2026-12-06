package secmodel

import (
	"strings"
	"testing"
)

func TestScoreFromFindings(t *testing.T) {
	cases := []struct {
		name  string
		sevs  []SecSeverity
		score int
		grade string
	}{
		{"sempurna", []SecSeverity{SevPass, SevInfo}, 100, "A+"},
		{"satu low", []SecSeverity{SevLow}, 95, "A+"},
		{"satu medium", []SecSeverity{SevMedium}, 90, "A"},
		{"satu high", []SecSeverity{SevHigh}, 85, "B"},
		{"satu critical", []SecSeverity{SevCritical}, 75, "C"},
		{"dua critical", []SecSeverity{SevCritical, SevCritical}, 50, "F"},
		{"campuran", []SecSeverity{SevHigh, SevMedium, SevLow}, 70, "C"},
		{"kosong", nil, 100, "A+"},
	}
	for _, c := range cases {
		var fs []SecurityFinding
		for _, s := range c.sevs {
			fs = append(fs, SecurityFinding{Severity: s})
		}
		score, grade := ScoreFromFindings(fs)
		if score != c.score || grade != c.grade {
			t.Errorf("%s: got (%d,%s), want (%d,%s)", c.name, score, grade, c.score, c.grade)
		}
	}
}

func TestSummarize(t *testing.T) {
	fs := []SecurityFinding{
		{Severity: SevCritical}, {Severity: SevHigh}, {Severity: SevHigh},
		{Severity: SevPass}, {Severity: SevInfo},
	}
	s := Summarize(fs)
	if s.Critical != 1 || s.High != 2 || s.Pass != 1 || s.Info != 1 || s.Medium != 0 {
		t.Errorf("summary salah: %+v", s)
	}
}

func TestEscapeJSON(t *testing.T) {
	cases := []struct{ in, want string }{
		{`a"b\c`, `"a\"b\\c"`},
		{"baris\nbaru", `"baris\nbaru"`},
		{"tab\there", `"tab\there"`},
		{"<script>alert(1)</script>", `"<script>alert(1)</script>"`},
		{"kontrol\x01\x1f", `"kontrol\u0001\u001f"`},
		{"unicode é", `"unicode é"`},
		{"", `""`},
	}
	for _, c := range cases {
		if got := escapeJSON(c.in); got != c.want {
			t.Errorf("escapeJSON(%q) = %s, want %s", c.in, got, c.want)
		}
	}
}

func TestMarshalReport(t *testing.T) {
	r := NewReport("headers-audit", []SecurityFinding{
		{
			ID: "HDR-CSP-MISSING", Title: "CSP tidak ada", Severity: SevHigh,
			StandardRef:    "OWASP ASVS 14.4.1",
			Location:       &FindingLocation{Field: "Content-Security-Policy"},
			EvidenceMasked: "header tidak ditemukan",
			Description:    "Tidak ada CSP.",
			Remediation:    "Tambahkan CSP.",
			FixSnippet:     "Content-Security-Policy: default-src 'self'",
		},
		{ID: "HDR-XSS-ABSENT", Title: "X-XSS-Protection absen", Severity: SevPass,
			Description: "Benar — header ini deprecated.", Remediation: "Jangan kirim header ini."},
	}, map[string]any{"headersParsed": 12, "grade": "x", "ok": true, "tags": []string{"a", "b"}})
	out := string(MarshalReport(r))
	// JSON valid secara struktural: cek substring kunci (urutan map tidak dijamin).
	for _, want := range []string{
		`"tool":"headers-audit"`, `"grade":"B"`, `"score":85`,
		`"critical":0`, `"high":1`, `"pass":1`,
		`"id":"HDR-CSP-MISSING"`, `"severity":"high"`,
		`"standardRef":"OWASP ASVS 14.4.1"`,
		`"location":{"field":"Content-Security-Policy"}`,
		`"fixSnippet":"Content-Security-Policy: default-src 'self'"`,
		`"headersParsed":12`, `"ok":true`,
	} {
		if !strings.Contains(out, want) {
			t.Errorf("output tidak mengandung %s\noutput: %s", want, out)
		}
	}
	// Lokasi harus hilang bila nil; standardRef hilang bila kosong.
	if strings.Contains(out, `"location":{"field":"Content-Security-Policy"},"evidenceMasked":"header tidak ditemukan","description":"Tidak ada CSP.","remediation":"Tambahkan CSP.","fixSnippet"`) == false {
		t.Errorf("urutan field temuan pertama berubah: %s", out)
	}
	if strings.Count(out, `"location"`) != 1 {
		t.Errorf("location harus muncul 1x, output: %s", out)
	}
}
