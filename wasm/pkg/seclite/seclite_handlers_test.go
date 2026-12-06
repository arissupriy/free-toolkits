package seclite

import (
	"crypto/sha256"
	"crypto/sha512"
	"encoding/base64"
	"strings"
	"testing"

	"fee-toolkits/wasm/pkg/secmodel"
)

// ---------- #154 Set-Cookie ----------

func TestCookieAudit_GoodCookie_Pass(t *testing.T) {
	r, err := AuditCookies([]byte("Set-Cookie: session=abc123; Secure; HttpOnly; SameSite=Strict; Path=/\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if r.Score != 100 || r.Grade != "A+" {
		t.Errorf("cookie baik harus 100/A+, got %d/%s; findings: %+v", r.Score, r.Grade, r.Findings)
	}
}

func TestCookieAudit_MissingSecure_High(t *testing.T) {
	r, err := AuditCookies([]byte("session=abc; HttpOnly; SameSite=Lax\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "COOKIE-SECURE-MISSING")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("tanpa Secure harus high, got %s", f.Severity)
	}
}

func TestCookieAudit_MissingHttpOnly_Medium(t *testing.T) {
	r, _ := AuditCookies([]byte("session=abc; Secure; SameSite=Lax\n"))
	f := findingByID(t, r, "COOKIE-HTTPONLY-MISSING")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("tanpa HttpOnly harus medium, got %s", f.Severity)
	}
}

func TestCookieAudit_MissingSameSite_Medium(t *testing.T) {
	r, _ := AuditCookies([]byte("session=abc; Secure; HttpOnly\n"))
	f := findingByID(t, r, "COOKIE-SAMESITE-MISSING")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("tanpa SameSite harus medium, got %s", f.Severity)
	}
}

func TestCookieAudit_SameSiteNoneWithoutSecure_Critical(t *testing.T) {
	r, _ := AuditCookies([]byte("session=abc; SameSite=None\n"))
	f := findingByID(t, r, "COOKIE-SAMESITE-NONE-INSECURE")
	if f.Severity != secmodel.SevCritical {
		t.Errorf("SameSite=None tanpa Secure harus critical, got %s", f.Severity)
	}
}

func TestCookieAudit_SameSiteNoneWithSecure_Info(t *testing.T) {
	r, _ := AuditCookies([]byte("session=abc; Secure; HttpOnly; SameSite=None\n"))
	f := findingByID(t, r, "COOKIE-SAMESITE-NONE-SECURE")
	if f.Severity != secmodel.SevInfo {
		t.Errorf("SameSite=None + Secure harus info, got %s", f.Severity)
	}
	assertNoFinding(t, r, "COOKIE-SAMESITE-NONE-INSECURE")
}

func TestCookieAudit_HostPrefixViolations(t *testing.T) {
	// __Host- dengan Domain → high; tanpa Path=/ → high; tanpa Secure → high.
	r, _ := AuditCookies([]byte("__Host-session=abc; Secure; HttpOnly; SameSite=Strict; Domain=example.com\n"))
	f := findingByID(t, r, "COOKIE-PREFIX-HOST-DOMAIN")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("__Host- + Domain harus high, got %s", f.Severity)
	}
	f2 := findingByID(t, r, "COOKIE-PREFIX-HOST-PATH")
	if f2.Severity != secmodel.SevHigh {
		t.Errorf("__Host- tanpa Path=/ harus high, got %s", f2.Severity)
	}
	r2, _ := AuditCookies([]byte("__Host-session=abc; HttpOnly; SameSite=Strict; Path=/\n"))
	f3 := findingByID(t, r2, "COOKIE-PREFIX-HOST-SECURE")
	if f3.Severity != secmodel.SevHigh {
		t.Errorf("__Host- tanpa Secure harus high, got %s", f3.Severity)
	}
	// __Host- yang benar → pass.
	r3, _ := AuditCookies([]byte("__Host-session=abc; Secure; HttpOnly; SameSite=Strict; Path=/\n"))
	f4 := findingByID(t, r3, "COOKIE-PREFIX-HOST-OK")
	if f4.Severity != secmodel.SevPass {
		t.Errorf("__Host- benar harus pass, got %s", f4.Severity)
	}
}

func TestCookieAudit_SecurePrefixWithoutSecure_High(t *testing.T) {
	r, _ := AuditCookies([]byte("__Secure-token=abc; HttpOnly; SameSite=Lax\n"))
	f := findingByID(t, r, "COOKIE-PREFIX-SECURE")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("__Secure- tanpa Secure harus high, got %s", f.Severity)
	}
}

func TestCookieAudit_MultipleCookies_Matrix(t *testing.T) {
	r, err := AuditCookies([]byte("a=1; Secure; HttpOnly; SameSite=Lax\nb=2\n"))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	// Cookie b harus punya temuan; cookie a tidak.
	for _, f := range r.Findings {
		if f.Location != nil && f.Location.Field == "a" && (f.Severity == secmodel.SevHigh || f.Severity == secmodel.SevCritical) {
			t.Errorf("cookie a tidak boleh punya temuan berat: %+v", f)
		}
	}
	f := findingByID(t, r, "COOKIE-SECURE-MISSING")
	if f.Location == nil || f.Location.Field != "b" {
		t.Errorf("temuan Secure harus menunjuk cookie b, got %+v", f.Location)
	}
	// Metadata matriks: 2 cookie, flag a lengkap.
	cookies, ok := r.Metadata["cookies"].([]any)
	if !ok || len(cookies) != 2 {
		t.Fatalf("metadata cookies harus berisi 2 entri, got %#v", r.Metadata["cookies"])
	}
	m0 := cookies[0].(map[string]any)
	if m0["name"] != "a" || m0["secure"] != true || m0["httpOnly"] != true {
		t.Errorf("matriks cookie a salah: %#v", m0)
	}
	m1 := cookies[1].(map[string]any)
	if m1["name"] != "b" || m1["secure"] != false {
		t.Errorf("matriks cookie b salah: %#v", m1)
	}
	// Nilai cookie TIDAK PERNAH muncul di laporan (rahasia potensial).
	out := string(secmodel.MarshalReport(r))
	if strings.Contains(out, "abc123") || strings.Contains(out, "=1;") {
		t.Errorf("nilai cookie bocor ke laporan: %s", out)
	}
}

func TestCookieAudit_EmptyInput_ValidationError(t *testing.T) {
	_, err := AuditCookies([]byte("  \n"))
	if err == nil {
		t.Fatalf("input kosong harus error")
	}
}

// ---------- #155 CORS ----------

func corsOpts(origin, method string, credentials, preflight bool) map[string]string {
	m := map[string]string{"origin": origin, "method": method}
	if credentials {
		m["credentials"] = "true"
	}
	if preflight {
		m["preflight"] = "true"
	}
	return m
}

func TestCORS_WildcardWithCredentials_Critical(t *testing.T) {
	r, err := CheckCORS([]byte("Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true\n"), corsOpts("https://evil.example", "GET", true, false))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "CORS-WILDCARD-CREDENTIALS")
	if f.Severity != secmodel.SevCritical {
		t.Errorf("ACAO * + kredensial harus critical, got %s", f.Severity)
	}
	if r.Metadata["verdict"] != "tidak-aman" {
		t.Errorf("verdict harus tidak-aman, got %v", r.Metadata["verdict"])
	}
}

func TestCORS_ReflectedOriginWithCredentials_Medium(t *testing.T) {
	r, _ := CheckCORS([]byte("Access-Control-Allow-Origin: https://evil.example\nAccess-Control-Allow-Credentials: true\nVary: Origin\n"), corsOpts("https://evil.example", "GET", true, false))
	f := findingByID(t, r, "CORS-REFLECTED-CREDENTIALS")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("origin direfleksikan + kredensial harus medium, got %s", f.Severity)
	}
	if r.Metadata["verdict"] != "perhatian" {
		t.Errorf("verdict harus perhatian, got %v", r.Metadata["verdict"])
	}
}

func TestCORS_NullOrigin_High(t *testing.T) {
	r, _ := CheckCORS([]byte("Access-Control-Allow-Origin: null\n"), corsOpts("https://app.example.com", "GET", false, false))
	f := findingByID(t, r, "CORS-NULL-ORIGIN")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("origin null harus high, got %s", f.Severity)
	}
}

func TestCORS_MissingVary_Medium(t *testing.T) {
	r, _ := CheckCORS([]byte("Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Allow-Credentials: true\n"), corsOpts("https://app.example.com", "GET", true, false))
	f := findingByID(t, r, "CORS-VARY-MISSING")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("tanpa Vary: Origin harus medium, got %s", f.Severity)
	}
}

func TestCORS_GoodConfig_Aman(t *testing.T) {
	// Tanpa request origin, refleksi tidak bisa dinilai; konfigurasi
	// struktural (ACAO spesifik + kredensial + Vary) dinilai aman.
	r, err := CheckCORS([]byte("Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Allow-Credentials: true\nVary: Origin\n"), corsOpts("", "GET", true, false))
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if r.Metadata["verdict"] != "aman" {
		t.Errorf("verdict harus aman, got %v; findings: %+v", r.Metadata["verdict"], r.Findings)
	}
	if r.Score != 100 {
		t.Errorf("skor harus 100, got %d", r.Score)
	}
}

func TestCORS_MissingACAO_Medium(t *testing.T) {
	r, _ := CheckCORS([]byte("Content-Type: application/json\n"), corsOpts("https://app.example.com", "GET", false, false))
	f := findingByID(t, r, "CORS-ORIGIN-MISSING")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("ACAO hilang harus medium, got %s", f.Severity)
	}
}

func TestCORS_PreflightMissingMethods_Medium(t *testing.T) {
	r, _ := CheckCORS([]byte("Access-Control-Allow-Origin: https://app.example.com\n"), corsOpts("https://app.example.com", "POST", false, true))
	f := findingByID(t, r, "CORS-PREFLIGHT-NO-METHODS")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("preflight tanpa Allow-Methods harus medium, got %s", f.Severity)
	}
}

// ---------- #156 SRI ----------

func TestSRI_Generate_AllAlgorithms(t *testing.T) {
	r, err := SRIHash([]byte("abc"), map[string]string{"algorithm": "all", "mode": "generate", "url": "https://cdn.example.com/app.js"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	sum256 := sha256.Sum256([]byte("abc"))
	want256 := "sha256-" + base64.StdEncoding.EncodeToString(sum256[:])
	if r.Metadata["sha256"] != want256 {
		t.Errorf("sha256 salah: got %v want %s", r.Metadata["sha256"], want256)
	}
	sum384 := sha512.Sum384([]byte("abc"))
	want384 := "sha384-" + base64.StdEncoding.EncodeToString(sum384[:])
	if r.Metadata["sha384"] != want384 {
		t.Errorf("sha384 salah: got %v want %s", r.Metadata["sha384"], want384)
	}
	sum512 := sha512.Sum512([]byte("abc"))
	want512 := "sha512-" + base64.StdEncoding.EncodeToString(sum512[:])
	if r.Metadata["sha512"] != want512 {
		t.Errorf("sha512 salah: got %v want %s", r.Metadata["sha512"], want512)
	}
	tag, ok := r.Metadata["tagScript"].(string)
	if !ok || !strings.Contains(tag, want384) || !strings.Contains(tag, `crossorigin="anonymous"`) || !strings.Contains(tag, "https://cdn.example.com/app.js") {
		t.Errorf("tagScript salah: %v", r.Metadata["tagScript"])
	}
	link, ok := r.Metadata["tagLink"].(string)
	if !ok || !strings.Contains(link, want384) {
		t.Errorf("tagLink salah: %v", r.Metadata["tagLink"])
	}
	f := findingByID(t, r, "SRI-GENERATED")
	if f.Severity != secmodel.SevPass {
		t.Errorf("generate harus pass, got %s", f.Severity)
	}
}

func TestSRI_Verify_MatchAndMismatch(t *testing.T) {
	sum384 := sha512.Sum384([]byte("abc"))
	integrity := "sha384-" + base64.StdEncoding.EncodeToString(sum384[:])
	r, err := SRIHash([]byte("abc"), map[string]string{"mode": "verify", "integrity": integrity})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SRI-VERIFY-MATCH")
	if f.Severity != secmodel.SevPass {
		t.Errorf("verify cocok harus pass, got %s", f.Severity)
	}
	if r.Metadata["match"] != true {
		t.Errorf("metadata match harus true, got %v", r.Metadata["match"])
	}
	// Tag lengkap juga diterima sebagai input verify.
	tag := `<script src="https://cdn.example.com/app.js" integrity="` + integrity + `" crossorigin="anonymous"></script>`
	r2, err := SRIHash([]byte("abc"), map[string]string{"mode": "verify", "integrity": tag})
	if err != nil {
		t.Fatalf("err tag: %v", err)
	}
	findingByID(t, r2, "SRI-VERIFY-MATCH")
	// Konten berbeda → mismatch kritis.
	r3, _ := SRIHash([]byte("abd"), map[string]string{"mode": "verify", "integrity": integrity})
	f3 := findingByID(t, r3, "SRI-VERIFY-MISMATCH")
	if f3.Severity != secmodel.SevCritical {
		t.Errorf("verify tidak cocok harus critical, got %s", f3.Severity)
	}
	if r3.Metadata["match"] != false {
		t.Errorf("metadata match harus false, got %v", r3.Metadata["match"])
	}
}

func TestSRI_EmptyInput_ValidationError(t *testing.T) {
	_, err := SRIHash([]byte(""), map[string]string{"mode": "generate"})
	if err == nil {
		t.Fatalf("input kosong harus error")
	}
	_, err2 := SRIHash([]byte("abc"), map[string]string{"mode": "verify", "integrity": "sha999-xxxx"})
	if err2 == nil {
		t.Fatalf("algoritma tidak dikenal harus error")
	}
}
