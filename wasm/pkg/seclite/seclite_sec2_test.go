// Tes Sprint SEC-2 — ditulis dulu (TDD RED), implementasi menyusul.
// Kasus §8 + perilaku kunci #157/#161/#163/#166/#169/#170.
package seclite

import (
	"strings"
	"testing"

	"fee-toolkits/wasm/pkg/secmodel"
)

// ---------- #157 Secret Scanner (§8) ----------

func TestSecretScan_DetectsSyntheticTokens(t *testing.T) {
	in := "aws_access_key_id = AKIAIOSFODNN7ABCDEFG\ngithub_token = ghp_abcdefghij1234567890abcdefghij123456\n-----BEGIN RSA PRIVATE KEY-----\n"
	r, err := ScanSecrets([]byte(in), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	for _, want := range []string{"SEC-AWS-ACCESS-KEY", "SEC-GITHUB-PAT", "SEC-PRIVATE-KEY-PEM"} {
		f := findingByID(t, r, want)
		if f.Severity != secmodel.SevCritical && f.Severity != secmodel.SevHigh {
			t.Errorf("%s harus critical/high, got %s", want, f.Severity)
		}
	}
}

func TestSecretScan_IgnoresPlaceholders(t *testing.T) {
	in := "api_key = YOUR_API_KEY_HERE\nsecret = changeme\ntoken = xxxx\nkey = EXAMPLE_KEY_1234567890\n"
	r, err := ScanSecrets([]byte(in), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if len(r.Findings) != 1 || r.Findings[0].ID != "SEC-NONE" {
		t.Fatalf("placeholder harus diabaikan, got %d temuan: %+v", len(r.Findings), r.Findings)
	}
}

func TestSecretScan_EntropyFilter(t *testing.T) {
	// String panjang tapi entropi ~0 (karakter berulang) tidak boleh lolos.
	in := "api_key = aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n"
	r, err := ScanSecrets([]byte(in), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	for _, f := range r.Findings {
		if strings.Contains(f.ID, "GENERIC") {
			t.Errorf("entropi rendah harus disaring, temuan: %+v", f)
		}
	}
}

func TestSecretScan_MaskedEvidence(t *testing.T) {
	in := "token = ghp_abcdefghij1234567890abcdefghij123456\n"
	r, err := ScanSecrets([]byte(in), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SEC-GITHUB-PAT")
	if !strings.Contains(f.EvidenceMasked, "****") {
		t.Errorf("evidence harus tersamar, got %q", f.EvidenceMasked)
	}
	if strings.Contains(f.EvidenceMasked, "abcdefghij1234567890abcdefghij123456") {
		t.Errorf("evidence tidak boleh berisi nilai penuh")
	}
	if !strings.HasPrefix(f.EvidenceMasked, "ghp_") {
		t.Errorf("evidence harus diawali prefix ghp_, got %q", f.EvidenceMasked)
	}
}

func TestSecretScan_RulesCount(t *testing.T) {
	rules := loadSecretRules()
	if len(rules) < 60 {
		t.Errorf("aturan secret harus >= 60, got %d", len(rules))
	}
}

func TestSecretScan_JWTDetected(t *testing.T) {
	jwt := "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"
	r, err := ScanSecrets([]byte("Authorization: Bearer "+jwt+"\n"), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "SEC-JWT")
}

func TestSecretScan_PostgresURI(t *testing.T) {
	r, err := ScanSecrets([]byte("DATABASE_URL=postgres://admin:s3cret@db.internal:5432/app\n"), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "SEC-POSTGRES-URI")
}

// ---------- #161 PII Redactor ----------

func TestPIIRedact_EmailJWTIP(t *testing.T) {
	in := "user aris@contoh.com login dari 192.168.1.10 token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.signature1234567890abcdef\n"
	r, err := RedactPII([]byte(in), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	red, ok := r.Metadata["redacted"].(string)
	if !ok {
		t.Fatalf("metadata.redacted harus string, got %T", r.Metadata["redacted"])
	}
	if strings.Contains(red, "aris@contoh.com") || strings.Contains(red, "192.168.1.10") || strings.Contains(red, "eyJhbGciOi") {
		t.Errorf("redacted masih berisi PII: %q", red)
	}
	if !strings.Contains(red, "[REDACTED_EMAIL]") || !strings.Contains(red, "[REDACTED_IP]") || !strings.Contains(red, "[REDACTED_JWT]") {
		t.Errorf("redacted harus berisi placeholder: %q", red)
	}
	if n, _ := r.Metadata["totalRedactions"].(int); n < 3 {
		t.Errorf("totalRedactions harus >= 3, got %v", r.Metadata["totalRedactions"])
	}
}

func TestPIIRedact_CreditCardLuhn(t *testing.T) {
	// 4111 1111 1111 1111 lolos Luhn; 4111 1111 1111 1112 tidak.
	r, err := RedactPII([]byte("kartu 4111 1111 1111 1111 dipakai\n"), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	red, _ := r.Metadata["redacted"].(string)
	if !strings.Contains(red, "[REDACTED_CREDIT_CARD]") {
		t.Errorf("kartu valid Luhn harus diredaksi: %q", red)
	}
	r2, err := RedactPII([]byte("kartu 4111 1111 1111 1112 dipakai\n"), map[string]string{})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	red2, _ := r2.Metadata["redacted"].(string)
	if strings.Contains(red2, "[REDACTED_CREDIT_CARD]") {
		t.Errorf("kartu gagal Luhn tidak boleh diredaksi: %q", red2)
	}
}

func TestPIIRedact_CustomPattern(t *testing.T) {
	opts := map[string]string{"custom": "KODE_INTERNAL=\\d{4}-\\d{4}"}
	r, err := RedactPII([]byte("kode 1234-5678 rahasia\n"), opts)
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	red, _ := r.Metadata["redacted"].(string)
	if !strings.Contains(red, "[REDACTED_KODE_INTERNAL]") {
		t.Errorf("pola kustom harus diredaksi: %q", red)
	}
}

// ---------- #163 Email Auth (§8, Jebakan 1) ----------

func TestEmailAuth_DMARC_PctDeprecation(t *testing.T) {
	r, err := AuditEmailAuth([]byte("v=DMARC1; p=reject; pct=50; rua=mailto:dmarc@contoh.com"), map[string]string{"kind": "dmarc"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "DMARC-PCT-DEPRECATED")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("pct harus warning medium, got %s", f.Severity)
	}
	if !strings.Contains(f.Description, "t=y") && !strings.Contains(f.Remediation, "t=y") {
		t.Errorf("peringatan pct harus menyarankan t=y: %q / %q", f.Description, f.Remediation)
	}
}

func TestEmailAuth_DMARC_ValidModern(t *testing.T) {
	r, err := AuditEmailAuth([]byte("v=DMARC1; p=quarantine; t=y; np=reject; rua=mailto:dmarc@contoh.com"), map[string]string{"kind": "dmarc"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "DMARC-PCT-DEPRECATED")
	assertNoFinding(t, r, "DMARC-UNKNOWN-TAG")
	if r.Score < 90 {
		t.Errorf("record DMARC modern yang valid harus skor >= 90, got %d", r.Score)
	}
}

func TestEmailAuth_DMARC_Version2Rejected(t *testing.T) {
	_, err := AuditEmailAuth([]byte("v=DMARC2; p=reject;"), map[string]string{"kind": "dmarc"})
	if err == nil {
		t.Fatalf("v=DMARC2 harus ditolak")
	}
}

func TestEmailAuth_DMARC_InvalidTags(t *testing.T) {
	r, err := AuditEmailAuth([]byte("v=DMARC1; p=reject; np=hapus; psd=maybe; t=ya;"), map[string]string{"kind": "dmarc"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "DMARC-NP-INVALID")
	findingByID(t, r, "DMARC-PSD-INVALID")
	findingByID(t, r, "DMARC-T-INVALID")
}

func TestEmailAuth_SPF_TooManyLookups(t *testing.T) {
	rec := "v=spf1 include:_spf.google.com include:spf.protection.outlook.com include:mailgun.org include:sendgrid.net include:amazonses.com include:mailchimp.com include:zendesk.com include:shopify.com include:hubspot.com include:salesforce.com include:zoho.com -all"
	r, err := AuditEmailAuth([]byte(rec), map[string]string{"kind": "spf"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SPF-TOO-MANY-LOOKUPS")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("SPF >10 lookup harus high, got %s", f.Severity)
	}
}

func TestEmailAuth_SPF_AllPlusCritical(t *testing.T) {
	r, err := AuditEmailAuth([]byte("v=spf1 +all"), map[string]string{"kind": "spf"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SPF-ALL-PLUS")
	if f.Severity != secmodel.SevCritical {
		t.Errorf("+all harus critical, got %s", f.Severity)
	}
}

func TestEmailAuth_SPF_Good(t *testing.T) {
	r, err := AuditEmailAuth([]byte("v=spf1 ip4:203.0.113.0/24 include:_spf.google.com -all"), map[string]string{"kind": "spf"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "SPF-TOO-MANY-LOOKUPS")
	assertNoFinding(t, r, "SPF-ALL-PLUS")
	if r.Score < 90 {
		t.Errorf("SPF yang baik harus skor >= 90, got %d", r.Score)
	}
}

func TestEmailAuth_DKIM_ShortKey(t *testing.T) {
	// Kunci RSA 1024-bit (DER ~162 byte, base64 ~216 karakter) -> warning.
	shortKey := strings.Repeat("QUJD", 54) // 216 karakter base64
	r, err := AuditEmailAuth([]byte("v=DKIM1; k=rsa; p="+shortKey), map[string]string{"kind": "dkim"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "DKIM-KEY-SHORT")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("kunci DKIM pendek harus medium, got %s", f.Severity)
	}
}

func TestEmailAuth_MTASTS_None(t *testing.T) {
	r, err := AuditEmailAuth([]byte("version: STSv1\nmode: none\nmx: mail.contoh.com\nmax_age: 86400"), map[string]string{"kind": "mta-sts"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "MTASTS-MODE-NONE")
	if f.Severity != secmodel.SevMedium {
		t.Errorf("mode none harus medium, got %s", f.Severity)
	}
}

// ---------- #166 security.txt ----------

func TestSecurityTxt_Valid(t *testing.T) {
	doc := "Contact: mailto:security@contoh.com\nExpires: 2027-06-01T00:00:00Z\nCanonical: https://contoh.com/.well-known/security.txt\n"
	r, err := ValidateSecurityTxt([]byte(doc), map[string]string{"now": "2026-12-06T00:00:00Z"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "SECTXT-CONTACT-MISSING")
	assertNoFinding(t, r, "SECTXT-EXPIRES-MISSING")
	if r.Score < 90 {
		t.Errorf("security.txt valid harus skor >= 90, got %d", r.Score)
	}
}

func TestSecurityTxt_MissingContactAndExpires(t *testing.T) {
	r, err := ValidateSecurityTxt([]byte("Canonical: https://contoh.com/.well-known/security.txt\n"), map[string]string{"now": "2026-12-06T00:00:00Z"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SECTXT-CONTACT-MISSING")
	if f.Severity != secmodel.SevCritical {
		t.Errorf("Contact hilang harus critical, got %s", f.Severity)
	}
	f2 := findingByID(t, r, "SECTXT-EXPIRES-MISSING")
	if f2.Severity != secmodel.SevHigh {
		t.Errorf("Expires hilang harus high, got %s", f2.Severity)
	}
}

func TestSecurityTxt_ExpiresTooFar(t *testing.T) {
	doc := "Contact: mailto:security@contoh.com\nExpires: 2028-06-01T00:00:00Z\n"
	r, err := ValidateSecurityTxt([]byte(doc), map[string]string{"now": "2026-12-06T00:00:00Z"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SECTXT-EXPIRES-TOO-FAR")
	if f.Severity != secmodel.SevHigh {
		t.Errorf("Expires >1 tahun harus high, got %s", f.Severity)
	}
}

func TestSecurityTxt_Expired(t *testing.T) {
	doc := "Contact: mailto:security@contoh.com\nExpires: 2026-01-01T00:00:00Z\n"
	r, err := ValidateSecurityTxt([]byte(doc), map[string]string{"now": "2026-12-06T00:00:00Z"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "SECTXT-EXPIRES-PAST")
}

func TestSecurityTxt_PGPSigned(t *testing.T) {
	doc := "-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\nContact: mailto:security@contoh.com\nExpires: 2027-06-01T00:00:00Z\n-----BEGIN PGP SIGNATURE-----\n\niQEzBAABCAAdFiEE...\n-----END PGP SIGNATURE-----\n"
	r, err := ValidateSecurityTxt([]byte(doc), map[string]string{"now": "2026-12-06T00:00:00Z"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	f := findingByID(t, r, "SECTXT-PGP-SIGNED")
	if f.Severity != secmodel.SevInfo {
		t.Errorf("PGP signed harus info, got %s", f.Severity)
	}
	assertNoFinding(t, r, "SECTXT-CONTACT-MISSING")
}

// ---------- #169 Web Server Config ----------

func TestWebserver_Nginx(t *testing.T) {
	cfg := "server {\n  listen 443 ssl;\n  server_tokens on;\n  ssl_protocols TLSv1 TLSv1.1 TLSv1.2;\n  location / {\n    autoindex on;\n  }\n  location /static/ {\n    alias /var/www/static;\n  }\n}\n"
	r, err := AuditWebserver([]byte(cfg), map[string]string{"format": "nginx"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "NGINX-SERVER-TOKENS")
	findingByID(t, r, "NGINX-TLS-OLD")
	findingByID(t, r, "NGINX-AUTOINDEX")
	findingByID(t, r, "NGINX-ALIAS-SLASH")
	findingByID(t, r, "NGINX-HEADER-CSP-MISSING")
}

func TestWebserver_CipherNegation(t *testing.T) {
	// "!aNULL:!MD5" berarti cipher tersebut DIKECUALIKAN — bukan temuan.
	r, err := AuditWebserver([]byte("server {\n  ssl_ciphers HIGH:!aNULL:!MD5;\n}\n"), map[string]string{"format": "nginx"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "NGINX-CIPHER-WEAK")
	// Cipher lemah yang benar-benar dipakai harus tetap dilaporkan.
	r2, err := AuditWebserver([]byte("server {\n  ssl_ciphers DES-CBC3-SHA:RC4-SHA;\n}\n"), map[string]string{"format": "nginx"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r2, "NGINX-CIPHER-WEAK")
}

func TestWebserver_HeadersFile(t *testing.T) {
	cfg := "/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n"
	r, err := AuditWebserver([]byte(cfg), map[string]string{"format": "headers"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "HDRS-CSP-MISSING")
	findingByID(t, r, "HDRS-HSTS-MISSING")
	assertNoFinding(t, r, "HDRS-XFO-MISSING")
}

// ---------- #170 Dockerfile & Compose ----------

func TestDockerfile_RootLatestAddURL(t *testing.T) {
	df := "FROM node:latest\nRUN apt-get update && apt-get install -y curl\nUSER root\nADD https://contoh.com/app.tar.gz /app/\nENV DB_PASSWORD=s3cretkuat123\n"
	r, err := AuditDockerfile([]byte(df), map[string]string{"kind": "dockerfile"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "DOCKER-LATEST-TAG")
	findingByID(t, r, "DOCKER-USER-ROOT")
	findingByID(t, r, "DOCKER-ADD-URL")
	findingByID(t, r, "DOCKER-ENV-SECRET")
}

func TestDockerfile_MultiStage(t *testing.T) {
	df := "FROM node:20-alpine AS build\nWORKDIR /app\nCOPY . .\nRUN npm ci && npm run build\nFROM node:20-alpine\nUSER node\nCOPY --from=build /app/dist /app/dist\n"
	r, err := AuditDockerfile([]byte(df), map[string]string{"kind": "dockerfile"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "DOCKER-LATEST-TAG")
	assertNoFinding(t, r, "DOCKER-USER-ROOT")
	f := findingByID(t, r, "DOCKER-MULTISTAGE")
	if f.Severity != secmodel.SevInfo {
		t.Errorf("multi-stage harus info, got %s", f.Severity)
	}
}

func TestDockerfile_ContinuationAndComment(t *testing.T) {
	df := "# komentar\nFROM python:3.12-slim\nRUN apt-get update && \\\n    apt-get install -y git && \\\n    rm -rf /var/lib/apt/lists/*\n"
	r, err := AuditDockerfile([]byte(df), map[string]string{"kind": "dockerfile"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	assertNoFinding(t, r, "DOCKER-APT-NO-CLEANUP")
}

func TestCompose_PrivilegedAndSocket(t *testing.T) {
	compose := "services:\n  app:\n    image: contoh/app:latest\n    privileged: true\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n    ports:\n      - \"22:22\"\n"
	r, err := AuditDockerfile([]byte(compose), map[string]string{"kind": "compose"})
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	findingByID(t, r, "COMPOSE-PRIVILEGED")
	findingByID(t, r, "COMPOSE-DOCKER-SOCK")
	findingByID(t, r, "COMPOSE-PORT-SSH")
	findingByID(t, r, "COMPOSE-LATEST-TAG")
}

// ---------- Dispatch routing ----------

func TestDispatch_SEC2Routes(t *testing.T) {
	for _, action := range []string{"secret-scan", "pii-redact", "email-auth", "security-txt-validate", "webserver-audit", "dockerfile-audit"} {
		out, meta, err := Dispatch(action, []byte("v=DMARC1; p=reject;"), "{}")
		_ = out
		_ = meta
		_ = err
		// Hanya memastikan aksi dikenal (bukan INTERNAL_ERROR aksi tak dikenal).
		// Beberapa aksi boleh gagal validasi pada input ini — yang penting
		// rutenya ada; kasus validasi tercakup di tes per-handler.
		if err != nil {
			if ce, ok := err.(*CodedError); ok && ce.Code == "INTERNAL_ERROR" && strings.Contains(ce.Message, "tidak dikenal") {
				t.Errorf("aksi %s tidak dikenal dispatcher", action)
			}
		}
	}
}
