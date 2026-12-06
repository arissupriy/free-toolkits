package seclite

import (
	"strings"
	"testing"

	"fee-toolkits/wasm/pkg/secmodel"
)

func findingByID(t *testing.T, r secmodel.SecAuditReport, id string) secmodel.SecurityFinding {
	t.Helper()
	for _, f := range r.Findings {
		if f.ID == id {
			return f
		}
	}
	t.Fatalf("temuan %s tidak ditemukan; temuan: %+v", id, r.Findings)
	return secmodel.SecurityFinding{}
}

func assertNoFinding(t *testing.T, r secmodel.SecAuditReport, id string) {
	t.Helper()
	for _, f := range r.Findings {
		if f.ID == id {
			t.Fatalf("temuan %s seharusnya tidak ada (severity %s)", id, f.Severity)
		}
	}
}

const goodHeaders = `HTTP/1.1 200 OK
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
`

// §8: header tanpa X-XSS-Protection → TIDAK ada penalti.
func TestHeadersAudit_NoXXSSProtection_NoPenalty(t *testing.T) {
	r, err := AuditHeaders([]byte(goodHeaders))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-XXS-ABSENT")
	if f.Severity != secmodel.SevPass {
		t.Errorf("X-XSS-Protection absen harus PASS, got %s", f.Severity)
	}
	if r.Score != 100 || r.Grade != "A+" {
		t.Errorf("skor harus 100/A+, got %d/%s", r.Score, r.Grade)
	}
}

// §8: X-XSS-Protection: 0 → juga PASS (bukan temuan).
func TestHeadersAudit_XXSSProtectionZero_Pass(t *testing.T) {
	r, err := AuditHeaders([]byte(goodHeaders + "X-XSS-Protection: 0\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-XXS-ZERO")
	if f.Severity != secmodel.SevPass {
		t.Errorf("X-XSS-Protection: 0 harus PASS, got %s", f.Severity)
	}
	assertNoFinding(t, r, "HDR-XXS-DEPRECATED")
}

// Jebakan 3 (binding): X-XSS-Protection: 1 / 1; mode=block → WARNING.
func TestHeadersAudit_XXSSProtectionOne_Warning(t *testing.T) {
	for _, v := range []string{"1", "1; mode=block"} {
		r, err := AuditHeaders([]byte(goodHeaders + "X-XSS-Protection: " + v + "\n"))
		if err != nil {
			t.Fatalf("err: %v", err)
		}
		f := findingByID(t, r, "HDR-XXS-DEPRECATED")
		if f.Severity != secmodel.SevMedium {
			t.Errorf("X-XSS-Protection: %s harus WARNING/medium, got %s", v, f.Severity)
		}
		if r.Score != 90 || r.Grade != "A" {
			t.Errorf("skor harus 90/A, got %d/%s", r.Score, r.Grade)
		}
	}
}

// §8: Server: nginx/1.24.0 → temuan fingerprint.
func TestHeadersAudit_ServerVersion_Fingerprint(t *testing.T) {
	r, err := AuditHeaders([]byte(goodHeaders + "Server: nginx/1.24.0\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-SERVER-VERSION")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("Server ber-versi harus medium, got %s", f.Severity)
	}
	if !strings.Contains(f.EvidenceMasked, "nginx") {
		t.Errorf("evidence harus menyebut nginx, got %q", f.EvidenceMasked)
	}
	// Server tanpa versi → info, bukan medium.
	r2, _ := AuditHeaders([]byte(goodHeaders + "Server: cloudflare\n"))
	f2 := findingByID(t, r2, "HDR-SERVER-NOVERSION")
	if f2.Severity != secmodel.SevInfo {
		t.Errorf("Server tanpa versi harus info, got %s", f2.Severity)
	}
	assertNoFinding(t, r2, "HDR-SERVER-VERSION")
}

func TestHeadersAudit_XPoweredBy_Leak(t *testing.T) {
	r, err := AuditHeaders([]byte(goodHeaders + "X-Powered-By: PHP/8.1.2\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-XPB-LEAK")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("X-Powered-By harus medium, got %s", f.Severity)
	}
}

func TestHeadersAudit_MissingCSP_High(t *testing.T) {
	// Hapus CSP dari goodHeaders.
	var lines []string
	for _, ln := range strings.Split(goodHeaders, "\n") {
		if strings.HasPrefix(ln, "Content-Security-Policy:") {
			continue
		}
		lines = append(lines, ln)
	}
	r, err := AuditHeaders([]byte(strings.Join(lines, "\n")))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-CSP-MISSING")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("CSP hilang harus high, got %s", f.Severity)
	}
	if f.FixSnippet == "" {
		t.Errorf("temuan CSP hilang harus membawa fixSnippet")
	}
}

func TestHeadersAudit_UnsafeInline_High(t *testing.T) {
	in := "Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nX-Content-Type-Options: nosniff\nX-Frame-Options: DENY\n"
	r, err := AuditHeaders([]byte(in))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-CSP-UNSAFE-INLINE")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("unsafe-inline harus high, got %s", f.Severity)
	}
}

func TestHeadersAudit_HSTSShort_Medium(t *testing.T) {
	in := "Strict-Transport-Security: max-age=86400\n"
	r, err := AuditHeaders([]byte(in))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "HDR-HSTS-SHORT")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("HSTS max-age pendek harus medium, got %s", f.Severity)
	}
}

func TestHeadersAudit_EmptyInput_ValidationError(t *testing.T) {
	_, err := AuditHeaders([]byte("   \n\n"))
	if err == nil {
		t.Fatalf("input kosong harus error")
	}
	ce, ok := err.(*CodedError)
	if !ok {
		t.Fatalf("error harus *CodedError, got %T", err)
	}
	if ce.Code != "VALIDATION_FAILED" {
		t.Errorf("code harus VALIDATION_FAILED, got %s", ce.Code)
	}
}

func TestHeadersAudit_CaseInsensitive(t *testing.T) {
	r, err := AuditHeaders([]byte("content-security-policy: default-src 'self'; object-src 'none'; base-uri 'self'\nX-CONTENT-TYPE-OPTIONS: nosniff\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "HDR-CSP-MISSING")
	f := findingByID(t, r, "HDR-CTO-OK")
	if f.Severity != secmodel.SevPass {
		t.Errorf("header huruf besar harus dikenali, got %s", f.Severity)
	}
}

func TestDispatch_RoutesAndMeta(t *testing.T) {
	out, meta, err := Dispatch("headers-audit", []byte(goodHeaders), "{}")
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if !strings.Contains(string(out), `"tool":"headers-audit"`) || !strings.Contains(string(out), `"grade":"A+"`) {
		t.Errorf("output dispatch salah: %s", out)
	}
	if !strings.Contains(meta, `"tool":"headers-audit"`) {
		t.Errorf("meta salah: %s", meta)
	}
	_, _, err = Dispatch("aksi-tidak-ada", []byte("x"), "{}")
	if err == nil {
		t.Fatalf("aksi tak dikenal harus error")
	}
	if ce, ok := err.(*CodedError); !ok || ce.Code != "INTERNAL_ERROR" {
		t.Errorf("error aksi tak dikenal harus INTERNAL_ERROR, got %v", err)
	}
}

func TestParseFlatOptions(t *testing.T) {
	m := parseFlatOptions(`{"origin": "https://app.example.com", "credentials": true, "n": 42, "esc": "a\"b\nc"}`)
	if m["origin"] != "https://app.example.com" || m["credentials"] != "true" || m["n"] != "42" {
		t.Errorf("parse opsi salah: %#v", m)
	}
	if m["esc"] != "a\"b\nc" {
		t.Errorf("escape opsi salah: %q", m["esc"])
	}
	if len(parseFlatOptions("bukan json")) != 0 {
		t.Errorf("input bukan JSON harus menghasilkan map kosong")
	}
	if len(parseFlatOptions("{}")) != 0 {
		t.Errorf("objek kosong harus menghasilkan map kosong")
	}
}
