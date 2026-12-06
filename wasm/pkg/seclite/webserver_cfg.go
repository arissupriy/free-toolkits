// #169 Web Server & Edge Config Auditor (sec-lite, TinyGo).
// Parser kustom untuk konfigurasi Nginx dan file header edge
// (Cloudflare Pages _headers / Vercel yang sudah dinormalisasi UI).
package seclite

import (
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

// headerChecks adalah header keamanan yang diharapkan ada di setiap blok.
var headerChecks = []struct {
	Name string
	ID   string
	Fix  string
}{
	{"Content-Security-Policy", "CSP-MISSING", "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'"},
	{"Strict-Transport-Security", "HSTS-MISSING", "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload"},
	{"X-Frame-Options", "XFO-MISSING", "X-Frame-Options: DENY"},
	{"X-Content-Type-Options", "CTO-MISSING", "X-Content-Type-Options: nosniff"},
}

// AuditWebserver mengaudit konfigurasi server web / edge.
func AuditWebserver(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	raw := strings.TrimSpace(string(input))
	if raw == "" {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	format := strings.ToLower(strings.TrimSpace(opts["format"]))
	if format == "" || format == "auto" {
		format = detectWebserverFormat(raw)
	}
	switch format {
	case "nginx":
		return auditNginx(raw)
	case "headers":
		return auditHeadersFile(raw)
	default:
		return secmodel.SecAuditReport{}, validationFailed("format tidak dikenal: " + format)
	}
}

func detectWebserverFormat(raw string) string {
	low := strings.ToLower(raw)
	for _, kw := range []string{"server_tokens", "ssl_protocols", "add_header", "server {", "location ", "listen "} {
		if strings.Contains(low, kw) {
			return "nginx"
		}
	}
	return "headers"
}

// ---------- Nginx ----------

func auditNginx(raw string) (secmodel.SecAuditReport, error) {
	lines := strings.Split(raw, "\n")
	var findings []secmodel.SecurityFinding
	addHeaders := map[string]bool{}
	hasHTTPSRedirect := false
	hasServerTokensOff := false
	hasSSLCiphers := false
	depth := 0
	curLocation := ""
	locDepth := -1
	for i, rawLine := range lines {
		line := strings.TrimSpace(stripComment(rawLine))
		if line == "" {
			continue
		}
		ln := i + 1
		low := strings.ToLower(line)

		// Lacak konteks location + kedalaman kurung.
		if strings.HasPrefix(low, "location ") {
			// Ambil pola location: kata kedua hingga "{".
			rest := strings.TrimSpace(line[len("location "):])
			rest = strings.TrimSuffix(rest, "{")
			curLocation = strings.TrimSpace(rest)
			locDepth = depth + strings.Count(line, "{")
		}
		depth += strings.Count(line, "{") - strings.Count(line, "}")
		if locDepth >= 0 && depth < locDepth {
			curLocation = ""
			locDepth = -1
		}

		// server_tokens
		if strings.HasPrefix(low, "server_tokens") {
			if strings.Contains(low, "on") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "NGINX-SERVER-TOKENS", Severity: secmodel.SevMedium,
					Title: "server_tokens on — versi server dibocorkan",
					Description: "Header Server mengekspos versi Nginx (fingerprinting) kepada penyerang.",
					Location: &secmodel.FindingLocation{Line: ln, Field: "server_tokens"},
					Remediation: "Atur server_tokens off; di http/server/location.",
					FixSnippet: "server_tokens off;",
				})
			} else {
				hasServerTokensOff = true
			}
			continue
		}
		// ssl_protocols
		if strings.HasPrefix(low, "ssl_protocols") {
			weak := []string{}
			for _, w := range []string{"sslv2", "sslv3", "tlsv1 ", "tlsv1.0", "tlsv1.1"} {
				if strings.Contains(low, w) {
					weak = append(weak, strings.ToUpper(strings.TrimSpace(w)))
				}
			}
			if len(weak) > 0 {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "NGINX-TLS-OLD", Severity: secmodel.SevHigh,
					Title: "Protokol TLS lama diaktifkan: " + strings.Join(weak, ", "),
					Description: "TLS 1.0/1.1 dan SSLv2/SSLv3 sudah tidak aman (POODLE, BEAST, dan kelemahan cipher lama).",
					Location: &secmodel.FindingLocation{Line: ln, Field: "ssl_protocols"},
					Remediation: "Gunakan hanya TLSv1.2 dan TLSv1.3.",
					FixSnippet: "ssl_protocols TLSv1.2 TLSv1.3;",
				})
			}
			continue
		}
		// ssl_ciphers — token yang diawali "!" berarti dikecualikan (bukan dipakai).
		if strings.HasPrefix(low, "ssl_ciphers") {
			hasSSLCiphers = true
			rest := strings.TrimSpace(line[len("ssl_ciphers"):])
			rest = strings.TrimSuffix(rest, ";")
			for _, tok := range strings.Split(rest, ":") {
				tok = strings.ToLower(strings.TrimSpace(tok))
				if tok == "" || strings.HasPrefix(tok, "!") {
					continue
				}
				for _, w := range []string{"des", "rc4", "md5", "null", "export", "anull"} {
					if strings.Contains(tok, w) {
						findings = append(findings, secmodel.SecurityFinding{
							ID: "NGINX-CIPHER-WEAK", Severity: secmodel.SevHigh,
							Title: "Cipher lemah di ssl_ciphers: " + strings.ToUpper(tok),
							Description: "Cipher " + strings.ToUpper(tok) + " sudah rusak atau tidak memberikan kerahasiaan.",
							Location: &secmodel.FindingLocation{Line: ln, Field: "ssl_ciphers"},
							Remediation: "Gunakan cipher modern, contoh ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256.",
						})
						break
					}
				}
			}
			continue
		}
		// autoindex
		if strings.HasPrefix(low, "autoindex") && strings.Contains(low, "on") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "NGINX-AUTOINDEX", Severity: secmodel.SevMedium,
				Title: "autoindex on — daftar direktori terbuka",
				Description: "Pengunjung dapat melihat isi direktori (information disclosure).",
				Location: &secmodel.FindingLocation{Line: ln, Field: "autoindex"},
				Remediation: "Matikan autoindex kecuali memang dibutuhkan.",
				FixSnippet: "autoindex off;",
			})
			continue
		}
		// alias — jebakan garis miring (path traversal).
		if strings.HasPrefix(low, "alias ") {
			alias := strings.Fields(line)
			if len(alias) >= 2 && curLocation != "" {
				locEndsSlash := strings.HasSuffix(curLocation, "/")
				aliasEndsSlash := strings.HasSuffix(alias[1], "/")
				if locEndsSlash != aliasEndsSlash {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "NGINX-ALIAS-SLASH", Severity: secmodel.SevHigh,
						Title: "Ketidakcocokan garis miring location/alias (path traversal)",
						Description: "location " + curLocation + " dan alias " + alias[1] + " tidak konsisten garis miring akhirnya — celah klasik yang memungkinkan akses file di luar root (CVE-2013-4547).",
						Location: &secmodel.FindingLocation{Line: ln, Field: "alias"},
						Remediation: "Samakan garis miring akhir: bila location diakhiri /, alias juga harus diakhiri /.",
					})
				}
			}
			continue
		}
		// add_header
		if strings.HasPrefix(low, "add_header ") {
			rest := strings.TrimSpace(line[len("add_header "):])
			parts := strings.Fields(rest)
			if len(parts) >= 1 {
				name := strings.ToLower(strings.Trim(parts[0], `"'`))
				addHeaders[name] = true
				if name == "x-xss-protection" && len(parts) >= 2 && strings.Trim(parts[1], `"'`) == "1" {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "NGINX-XSS-PROTECTION", Severity: secmodel.SevMedium,
						Title: "X-XSS-Protection: 1 aktif (trap 3)",
						Description: "Header X-XSS-Protection yang usang dan harus dimatikan (0) atau dihilangkan bila CSP aktif.",
						Location: &secmodel.FindingLocation{Line: ln, Field: "add_header"},
						Remediation: "Hapus X-XSS-Protection atau atur 0; andalkan Content-Security-Policy.",
					})
				}
			}
			continue
		}
		if strings.Contains(low, "return 301 https://") || strings.Contains(low, "return 301 http") {
			hasHTTPSRedirect = true
		}
		// root dengan ..
		if strings.HasPrefix(low, "root ") && strings.Contains(line, "..") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "NGINX-ROOT-DOTDOT", Severity: secmodel.SevHigh,
				Title: "root mengandung .. — berpotensi path traversal",
				Description: "Root dengan .. dapat menunjuk ke luar direktori yang dimaksud.",
				Location: &secmodel.FindingLocation{Line: ln, Field: "root"},
				Remediation: "Gunakan path absolut tanpa .. .",
			})
			continue
		}
	}
	// Header keamanan yang hilang (global).
	for _, hc := range headerChecks {
		if !addHeaders[strings.ToLower(hc.Name)] {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "NGINX-HEADER-" + hc.ID, Severity: secmodel.SevMedium,
				Title: "Header " + hc.Name + " tidak disetel",
				Description: "Tidak ada add_header " + hc.Name + " di konfigurasi ini.",
				Remediation: "Tambahkan: " + hc.Fix,
				FixSnippet: "add_header " + hc.Fix + " always;",
			})
		}
	}
	if hasServerTokensOff {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "NGINX-SERVER-TOKENS-OFF", Severity: secmodel.SevPass,
			Title: "server_tokens off",
			Description: "Versi server tidak dibocorkan.",
			Remediation: "Pertahankan server_tokens off.",
		})
	}
	if !hasSSLCiphers {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "NGINX-CIPHERS-DEFAULT", Severity: secmodel.SevInfo,
			Title: "ssl_ciphers tidak disetel (pakai default Nginx)",
			Description: "Default Nginx modern sudah aman, tapi eksplisit lebih baik untuk audit.",
			Remediation: "Pertimbangkan menetapkan ssl_ciphers eksplisit yang modern.",
		})
	}
	if !hasHTTPSRedirect {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "NGINX-HTTP-REDIRECT-MISSING", Severity: secmodel.SevLow,
			Title: "Tidak ada redirect HTTP → HTTPS terdeteksi",
			Description: "Tidak ditemukan return 301 https:// di konfigurasi — pastikan ada server yang mengalihkan port 80 ke HTTPS.",
			Remediation: "Tambahkan server listen 80 dengan return 301 https://$host$request_uri;",
		})
	}
	meta := map[string]any{"format": "nginx", "addHeaders": len(addHeaders)}
	return secmodel.NewReport("webserver-audit", findings, meta), nil
}

// ---------- File header edge (_headers / Vercel) ----------

type edgeHeaderBlock struct {
	path    string
	headers map[string]string
	line    int
}

func auditHeadersFile(raw string) (secmodel.SecAuditReport, error) {
	lines := strings.Split(raw, "\n")
	var blocks []edgeHeaderBlock
	var cur *edgeHeaderBlock
	for i, rawLine := range lines {
		line := strings.TrimSpace(rawLine)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		// Baris path: diawali "/" atau "http" atau "[...]" — tanpa ":" sebelum spasi.
		if isHeadersPathLine(line) {
			blocks = append(blocks, edgeHeaderBlock{path: strings.Trim(line, "[]"), headers: map[string]string{}, line: i + 1})
			cur = &blocks[len(blocks)-1]
			continue
		}
		if cur == nil {
			// Header tanpa blok: anggap blok global "/*".
			blocks = append(blocks, edgeHeaderBlock{path: "/*", headers: map[string]string{}, line: i + 1})
			cur = &blocks[len(blocks)-1]
		}
		if idx := strings.Index(line, ":"); idx > 0 {
			name := strings.ToLower(strings.TrimSpace(line[:idx]))
			cur.headers[name] = strings.TrimSpace(line[idx+1:])
		}
	}
	if len(blocks) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("tidak ada blok header yang dikenali")
	}
	var findings []secmodel.SecurityFinding
	for _, hc := range headerChecks {
		missing := []string{}
		for _, b := range blocks {
			if _, ok := b.headers[strings.ToLower(hc.Name)]; !ok {
				missing = append(missing, b.path)
			}
		}
		if len(missing) > 0 {
			paths := strings.Join(firstN(missing, 3), ", ")
			if len(missing) > 3 {
				paths += " (+" + itoa(len(missing)-3) + " blok lain)"
			}
			findings = append(findings, secmodel.SecurityFinding{
				ID: "HDRS-" + hc.ID, Severity: secmodel.SevMedium,
				Title: "Header " + hc.Name + " hilang di " + itoa(len(missing)) + " blok",
				Description: "Blok tanpa " + hc.Name + ": " + paths + ".",
				Remediation: "Tambahkan di setiap blok: " + hc.Fix,
				FixSnippet: hc.Fix,
			})
		}
	}
	// X-XSS-Protection: 1
	for _, b := range blocks {
		if v, ok := b.headers["x-xss-protection"]; ok && strings.TrimSpace(v) == "1" {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "HDRS-XSS-PROTECTION", Severity: secmodel.SevMedium,
				Title: "X-XSS-Protection: 1 di blok " + b.path,
				Description: "Header X-XSS-Protection yang usang dan harus dimatikan (0) atau dihilangkan bila CSP aktif.",
				Location: &secmodel.FindingLocation{Line: b.line, Field: "X-XSS-Protection"},
				Remediation: "Hapus header ini; andalkan Content-Security-Policy.",
			})
		}
		if v, ok := b.headers["server"]; ok {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "HDRS-SERVER-LEAK", Severity: secmodel.SevMedium,
				Title: "Header Server membocorkan identitas: " + v,
				Description: "Header Server mengekspos nama/versi perangkat lunak server.",
				Location: &secmodel.FindingLocation{Line: b.line, Field: "Server"},
				Remediation: "Hapus atau samarkan header Server di edge.",
			})
		}
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "HDRS-ALL-PRESENT", Severity: secmodel.SevPass,
			Title: "Semua header keamanan utama ada",
			Description: "CSP, HSTS, X-Frame-Options, dan X-Content-Type-Options ditemukan di semua blok.",
			Remediation: "Pertahankan dan audit berkala.",
		})
	}
	meta := map[string]any{"format": "headers", "blocks": len(blocks)}
	return secmodel.NewReport("webserver-audit", findings, meta), nil
}

// isHeadersPathLine: baris path file header — diawali "/", "http", atau "[...]".
func isHeadersPathLine(line string) bool {
	if strings.HasPrefix(line, "[") && strings.HasSuffix(line, "]") {
		return true
	}
	if strings.HasPrefix(line, "/") {
		return true
	}
	low := strings.ToLower(line)
	if strings.HasPrefix(low, "http://") || strings.HasPrefix(low, "https://") {
		return true
	}
	return false
}

func firstN(in []string, n int) []string {
	if len(in) <= n {
		return in
	}
	return in[:n]
}
