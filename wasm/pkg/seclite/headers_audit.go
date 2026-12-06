// #151 HTTP Security Headers Auditor & Grader (konsep §5, §8).
// Menilai header keamanan respons HTTP dari teks tempelan pengguna.
//
// JEBAKAN 3 (binding, konsep §3): X-XSS-Protection ABSEN atau `0` → PASS
// (tidak pernah menghukum); `1` atau `1; mode=block` → WARNING karena
// header ini deprecated dan XSS auditor lawas bisa memicu XSS.
package seclite

import (
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

const (
	hdrCSP  = "content-security-policy"
	hdrHSTS = "strict-transport-security"
	hdrCTO  = "x-content-type-options"
	hdrXFO  = "x-frame-options"
	hdrRP   = "referrer-policy"
	hdrPP   = "permissions-policy"
	hdrCOOP = "cross-origin-opener-policy"
	hdrCOEP = "cross-origin-embedder-policy"
	hdrCORP = "cross-origin-resource-policy"
	hdrXXS  = "x-xss-protection"
	hdrSrv  = "server"
	hdrXPB  = "x-powered-by"
)

// headerBlock: hasil parsing blok header tempelan.
type headerBlock struct {
	values  map[string][]string
	present []string // nama header unik, urutan kemunculan pertama
	parsed  int
}

func parseHeaderBlock(input []byte) headerBlock {
	hb := headerBlock{values: map[string][]string{}}
	for _, raw := range strings.Split(string(input), "\n") {
		line := strings.TrimSpace(strings.TrimSuffix(raw, "\r"))
		if line == "" {
			continue
		}
		if strings.HasPrefix(strings.ToUpper(line), "HTTP/") {
			continue // baris status respons, bukan header
		}
		idx := strings.Index(line, ":")
		if idx <= 0 {
			continue
		}
		name := strings.ToLower(strings.TrimSpace(line[:idx]))
		value := strings.TrimSpace(line[idx+1:])
		if name == "" {
			continue
		}
		if _, ok := hb.values[name]; !ok {
			hb.present = append(hb.present, name)
		}
		hb.values[name] = append(hb.values[name], value)
		hb.parsed++
	}
	return hb
}

func (hb headerBlock) first(name string) (string, bool) {
	vs, ok := hb.values[name]
	if !ok || len(vs) == 0 {
		return "", false
	}
	return vs[0], true
}

func (hb headerBlock) has(name string) bool {
	_, ok := hb.values[name]
	return ok
}

// parseCSPDirectives: "default-src 'self'; script-src 'self'" →
// map nama-direktif (lowercase) → daftar token sumber.
func parseCSPDirectives(value string) map[string][]string {
	out := map[string][]string{}
	for _, part := range strings.Split(value, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		fields := strings.Fields(part)
		if len(fields) == 0 {
			continue
		}
		name := strings.ToLower(fields[0])
		out[name] = fields[1:]
	}
	return out
}

func directiveHas(tokens []string, want string) bool {
	for _, t := range tokens {
		if strings.ToLower(t) == want {
			return true
		}
	}
	return false
}

// hasVersion: nilai mengandung "/<angka>" → membocorkan versi
// (mis. nginx/1.24.0, Apache/2.4.57).
func hasVersion(v string) bool {
	idx := strings.Index(v, "/")
	return idx >= 0 && idx+1 < len(v) && v[idx+1] >= '0' && v[idx+1] <= '9'
}

func f(id, title string, sev secmodel.SecSeverity, ref, evidence, desc, remed, fix string) secmodel.SecurityFinding {
	return secmodel.SecurityFinding{
		ID: id, Title: title, Severity: sev, StandardRef: ref,
		EvidenceMasked: evidence, Description: desc, Remediation: remed, FixSnippet: fix,
	}
}

func fLoc(id, title string, sev secmodel.SecSeverity, ref, field, evidence, desc, remed, fix string) secmodel.SecurityFinding {
	found := f(id, title, sev, ref, evidence, desc, remed, fix)
	found.Location = &secmodel.FindingLocation{Field: field}
	return found
}

// AuditHeaders menilai blok header respons. Mengembalikan SecAuditReport
// lengkap (skor + nilai dari secmodel.NewReport).
func AuditHeaders(input []byte) (secmodel.SecAuditReport, error) {
	hb := parseHeaderBlock(input)
	if hb.parsed == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel blok header respons HTTP terlebih dahulu (mis. dari DevTools → Network → Response Headers).")
	}
	var findings []secmodel.SecurityFinding

	// --- Content-Security-Policy ---
	if v, ok := hb.first(hdrCSP); ok {
		dirs := parseCSPDirectives(v)
		scriptSrc := dirs["script-src"]
		if len(scriptSrc) == 0 {
			scriptSrc = dirs["default-src"]
		}
		styleSrc := dirs["style-src"]
		if len(styleSrc) == 0 {
			styleSrc = dirs["default-src"]
		}
		weak := false
		if directiveHas(scriptSrc, "'unsafe-inline'") {
			findings = append(findings, fLoc("HDR-CSP-UNSAFE-INLINE", "CSP: 'unsafe-inline' di script-src", secmodel.SevHigh,
				"OWASP ASVS 14.4.1", hdrCSP, "script-src mengandung 'unsafe-inline'",
				"'unsafe-inline' memungkinkan eksekusi skrip inline apa pun — XSS yang lolos filter menjadi eksekusi penuh.",
				"Hapus 'unsafe-inline'; pindahkan skrip inline ke file eksternal, atau pakai nonce/hash.",
				"Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'"))
			weak = true
		}
		if directiveHas(styleSrc, "'unsafe-inline'") && !directiveHas(scriptSrc, "'unsafe-inline'") {
			findings = append(findings, fLoc("HDR-CSP-UNSAFE-INLINE-STYLE", "CSP: 'unsafe-inline' di style-src", secmodel.SevMedium,
				"OWASP ASVS 14.4.1", hdrCSP, "style-src mengandung 'unsafe-inline'",
				"'unsafe-inline' di style-src membuka injeksi CSS; risikonya lebih kecil daripada script-src tapi tetap dihindari.",
				"Hapus 'unsafe-inline' dari style-src; pakai file CSS eksternal atau nonce.",
				"Content-Security-Policy: default-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'"))
			weak = true
		}
		if directiveHas(scriptSrc, "'unsafe-eval'") {
			findings = append(findings, fLoc("HDR-CSP-UNSAFE-EVAL", "CSP: 'unsafe-eval' di script-src", secmodel.SevHigh,
				"OWASP ASVS 14.4.1", hdrCSP, "script-src mengandung 'unsafe-eval'",
				"'unsafe-eval' mengizinkan eval() dan sejenisnya — string apa pun bisa jadi kode.",
				"Hapus 'unsafe-eval'; ganti eval() dengan JSON.parse atau fungsi biasa.",
				"Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'"))
			weak = true
		}
		if directiveHas(scriptSrc, "*") {
			findings = append(findings, fLoc("HDR-CSP-WILDCARD", "CSP: wildcard '*' di script-src", secmodel.SevHigh,
				"OWASP ASVS 14.4.1", hdrCSP, "script-src mengandung '*'",
				"Wildcard mengizinkan skrip dari origin mana pun — CSP praktis tidak melindungi dari XSS.",
				"Ganti '*' dengan daftar origin eksplisit atau 'self' + nonce.",
				"Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'"))
			weak = true
		}
		for _, t := range scriptSrc {
			if strings.HasPrefix(strings.ToLower(t), "http:") {
				findings = append(findings, fLoc("HDR-CSP-HTTP", "CSP: sumber http: (tanpa TLS) di script-src", secmodel.SevMedium,
					"OWASP ASVS 14.4.1", hdrCSP, "script-src mengandung sumber http:",
					"Skrip dimuat lewat http: bisa disadap/diganti di jaringan — membatalkan perlindungan TLS.",
					"Ganti semua sumber http: menjadi https: atau hapus.",
					"Content-Security-Policy: default-src 'self'; script-src 'self' https:; object-src 'none'; base-uri 'self'"))
				weak = true
				break
			}
		}
		if _, ok := dirs["object-src"]; !ok {
			findings = append(findings, fLoc("HDR-CSP-NO-OBJECT-SRC", "CSP: object-src tidak diatur", secmodel.SevLow,
				"OWASP ASVS 14.4.1", hdrCSP, "object-src tidak ada",
				"Tanpa object-src 'none', plugin/Flash-era (object/embed/applet) masih bisa dimuat.",
				"Tambahkan object-src 'none' ke CSP.",
				"Content-Security-Policy: default-src 'self'; object-src 'none'"))
			weak = true
		}
		if _, ok := dirs["base-uri"]; !ok {
			findings = append(findings, fLoc("HDR-CSP-NO-BASE-URI", "CSP: base-uri tidak diatur", secmodel.SevLow,
				"OWASP ASVS 14.4.1", hdrCSP, "base-uri tidak ada",
				"Tanpa base-uri, penyerang yang menyuntikkan <base> bisa membelokkan URL relatif.",
				"Tambahkan base-uri 'self' (atau 'none' bila tidak memakai <base>).",
				"Content-Security-Policy: default-src 'self'; base-uri 'self'"))
			weak = true
		}
		if !weak {
			findings = append(findings, fLoc("HDR-CSP-OK", "CSP terkirim dan tidak ada pola berbahaya", secmodel.SevPass,
				"OWASP ASVS 14.4.1", hdrCSP, "CSP hadir, tanpa unsafe-inline/unsafe-eval/wildcard",
				"Content-Security-Policy terkirim tanpa pola berbahaya yang umum.",
				"Tidak ada tindakan. Tinjau berkala dengan tool #152 (CSP Evaluator).", ""))
		}
	} else {
		findings = append(findings, fLoc("HDR-CSP-MISSING", "Content-Security-Policy tidak ada", secmodel.SevHigh,
			"OWASP ASVS 14.4.1", hdrCSP, "header tidak ditemukan",
			"Tanpa CSP, browser tidak punya lapisan kedua bila ada celah XSS — skrip injeksi berjalan bebas.",
			"Kirim CSP dengan default-src 'self', object-src 'none', dan base-uri 'self'. Uji dengan tool #152 sebelum menerapkan.",
			"Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'\n# Nginx: add_header Content-Security-Policy \"default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'\" always;"))
	}

	// --- Strict-Transport-Security ---
	if v, ok := hb.first(hdrHSTS); ok {
		maxAge := -1
		subdomains, preload := false, false
		for _, part := range strings.Split(v, ";") {
			part = strings.TrimSpace(part)
			kv := strings.SplitN(part, "=", 2)
			key := strings.ToLower(strings.TrimSpace(kv[0]))
			switch key {
			case "max-age":
				if len(kv) == 2 {
					if n, err := strconv.Atoi(strings.TrimSpace(kv[1])); err == nil {
						maxAge = n
					}
				}
			case "includesubdomains":
				subdomains = true
			case "preload":
				preload = true
			}
		}
		if maxAge < 0 {
			findings = append(findings, fLoc("HDR-HSTS-NO-MAXAGE", "HSTS: max-age tidak ada", secmodel.SevMedium,
				"RFC 6797", hdrHSTS, "max-age tidak ditemukan",
				"Tanpa max-age, HSTS tidak aktif — browser tetap bisa memakai http:.",
				"Tambahkan max-age=63072000 (2 tahun).",
				"Strict-Transport-Security: max-age=63072000; includeSubDomains; preload\n# Nginx: add_header Strict-Transport-Security \"max-age=63072000; includeSubDomains; preload\" always;"))
		} else if maxAge < 31536000 {
			findings = append(findings, fLoc("HDR-HSTS-SHORT", "HSTS: max-age kurang dari 1 tahun", secmodel.SevMedium,
				"RFC 6797", hdrHSTS, "max-age="+strconv.Itoa(maxAge),
				"max-age pendek membuat perlindungan HSTS cepat kedaluwarsa bila pengguna lama tidak berkunjung.",
				"Naikkan max-age minimal 31536000 (1 tahun), idealnya 63072000.",
				"Strict-Transport-Security: max-age=63072000; includeSubDomains; preload"))
		}
		if !subdomains {
			findings = append(findings, fLoc("HDR-HSTS-NO-SUBDOMAINS", "HSTS: includeSubDomains tidak ada", secmodel.SevLow,
				"RFC 6797", hdrHSTS, "includeSubDomains tidak ada",
				"Subdomain masih bisa diakses lewat http: dan diserang sslstrip.",
				"Tambahkan includeSubDomains setelah memastikan semua subdomain sudah HTTPS.",
				"Strict-Transport-Security: max-age=63072000; includeSubDomains"))
		}
		if !preload {
			findings = append(findings, fLoc("HDR-HSTS-NO-PRELOAD", "HSTS: preload tidak ada", secmodel.SevInfo,
				"RFC 6797", hdrHSTS, "preload tidak ada",
				"Tanpa preload, kunjungan pertama pengguna baru tetap lewat http: sebelum HSTS dikenal.",
				"Opsional: tambahkan preload dan daftarkan domain ke hstspreload.org setelah HSTS stabil.",
				"Strict-Transport-Security: max-age=63072000; includeSubDomains; preload"))
		}
		if maxAge >= 31536000 && subdomains && preload {
			findings = append(findings, fLoc("HDR-HSTS-OK", "HSTS kuat (max-age ≥ 1 tahun, includeSubDomains, preload)", secmodel.SevPass,
				"RFC 6797", hdrHSTS, "max-age="+strconv.Itoa(maxAge)+"; includeSubDomains; preload",
				"HSTS dikirim dengan max-age memadai, mencakup subdomain, dan siap preload.",
				"Tidak ada tindakan.", ""))
		}
	} else {
		findings = append(findings, fLoc("HDR-HSTS-MISSING", "Strict-Transport-Security tidak ada", secmodel.SevHigh,
			"RFC 6797", hdrHSTS, "header tidak ditemukan",
			"Tanpa HSTS, pengguna bisa dipaksa ke http: (sslstrip) pada kunjungan pertama.",
			"Kirim HSTS dengan max-age minimal 1 tahun dan includeSubDomains.",
			"Strict-Transport-Security: max-age=63072000; includeSubDomains; preload\n# Nginx: add_header Strict-Transport-Security \"max-age=63072000; includeSubDomains; preload\" always;"))
	}

	// --- X-Content-Type-Options ---
	if v, ok := hb.first(hdrCTO); ok {
		if strings.ToLower(strings.TrimSpace(v)) == "nosniff" {
			findings = append(findings, fLoc("HDR-CTO-OK", "X-Content-Type-Options: nosniff", secmodel.SevPass,
				"OWASP ASVS 14.4.2", hdrCTO, "nosniff",
				"Browser tidak akan menebak tipe konten (mime sniffing) — respons text/plain tidak bisa dieksekusi sebagai skrip.",
				"Tidak ada tindakan.", ""))
		} else {
			findings = append(findings, fLoc("HDR-CTO-WRONG", "X-Content-Type-Options bukan nosniff", secmodel.SevMedium,
				"OWASP ASVS 14.4.2", hdrCTO, "nilai: "+v,
				"Nilai selain nosniff tidak dikenal browser — perlindungan mime sniffing tidak aktif.",
				"Ubah nilainya menjadi nosniff.",
				"X-Content-Type-Options: nosniff\n# Nginx: add_header X-Content-Type-Options \"nosniff\" always;"))
		}
	} else {
		findings = append(findings, fLoc("HDR-CTO-MISSING", "X-Content-Type-Options tidak ada", secmodel.SevMedium,
			"OWASP ASVS 14.4.2", hdrCTO, "header tidak ditemukan",
			"Tanpa nosniff, browser lama bisa menebak tipe konten dan mengeksekusi respons sebagai skrip.",
			"Kirim X-Content-Type-Options: nosniff.",
			"X-Content-Type-Options: nosniff\n# Nginx: add_header X-Content-Type-Options \"nosniff\" always;"))
	}

	// --- X-Frame-Options (CSP frame-ancestors menggantikannya) ---
	cspFrameAncestors := false
	if v, ok := hb.first(hdrCSP); ok {
		if _, ok := parseCSPDirectives(v)["frame-ancestors"]; ok {
			cspFrameAncestors = true
		}
	}
	if v, ok := hb.first(hdrXFO); ok {
		lv := strings.ToUpper(strings.TrimSpace(v))
		if lv == "DENY" || lv == "SAMEORIGIN" {
			findings = append(findings, fLoc("HDR-XFO-OK", "X-Frame-Options: "+lv, secmodel.SevPass,
				"OWASP ASVS 14.4.7", hdrXFO, lv,
				"Halaman tidak bisa di-frame oleh situs lain (DENY) atau hanya oleh origin sendiri (SAMEORIGIN) — clickjacking dicegah.",
				"Tidak ada tindakan.", ""))
		} else {
			findings = append(findings, fLoc("HDR-XFO-WEAK", "X-Frame-Options bernilai tidak dikenal", secmodel.SevMedium,
				"OWASP ASVS 14.4.7", hdrXFO, "nilai: "+v,
				"Nilai selain DENY/SAMEORIGIN (mis. ALLOW-FROM) tidak didukung browser modern.",
				"Ganti dengan DENY, atau pakai CSP frame-ancestors.",
				"X-Frame-Options: DENY\n# atau CSP: frame-ancestors 'none'"))
		}
	} else if cspFrameAncestors {
		findings = append(findings, fLoc("HDR-XFO-CSP", "Framing dibatasi via CSP frame-ancestors", secmodel.SevPass,
			"OWASP ASVS 14.4.7", hdrXFO, "frame-ancestors ada di CSP",
			"CSP frame-ancestors menggantikan X-Frame-Options di browser modern.",
			"Tidak ada tindakan.", ""))
	} else {
		findings = append(findings, fLoc("HDR-XFO-MISSING", "X-Frame-Options tidak ada", secmodel.SevMedium,
			"OWASP ASVS 14.4.7", hdrXFO, "header tidak ditemukan",
			"Tanpa pembatas framing, halaman bisa disematkan di situs lain untuk clickjacking.",
			"Kirim X-Frame-Options: DENY (atau SAMEORIGIN bila perlu di-frame sendiri), atau CSP frame-ancestors.",
			"X-Frame-Options: DENY\n# Nginx: add_header X-Frame-Options \"DENY\" always;"))
	}

	// --- Referrer-Policy ---
	if v, ok := hb.first(hdrRP); ok {
		lv := strings.ToLower(strings.TrimSpace(v))
		switch lv {
		case "no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin":
			findings = append(findings, fLoc("HDR-RP-OK", "Referrer-Policy: "+lv, secmodel.SevPass,
				"W3C Referrer Policy", hdrRP, lv,
				"URL lengkap tidak bocor ke origin lain lewat header Referer.",
				"Tidak ada tindakan.", ""))
		case "unsafe-url":
			findings = append(findings, fLoc("HDR-RP-UNSAFE", "Referrer-Policy: unsafe-url", secmodel.SevMedium,
				"W3C Referrer Policy", hdrRP, lv,
				"unsafe-url mengirim URL lengkap (termasuk path/query yang mungkin sensitif) ke semua origin.",
				"Ganti dengan strict-origin-when-cross-origin.",
				"Referrer-Policy: strict-origin-when-cross-origin"))
		default:
			findings = append(findings, fLoc("HDR-RP-WEAK", "Referrer-Policy kurang ketat: "+lv, secmodel.SevLow,
				"W3C Referrer Policy", hdrRP, lv,
				"Kebijakan ini masih mengirim sebagian URL lintas origin.",
				"Ganti dengan strict-origin-when-cross-origin (atau no-referrer bila tidak butuh referrer sama sekali).",
				"Referrer-Policy: strict-origin-when-cross-origin"))
		}
	} else {
		findings = append(findings, fLoc("HDR-RP-MISSING", "Referrer-Policy tidak ada", secmodel.SevLow,
			"W3C Referrer Policy", hdrRP, "header tidak ditemukan",
			"Tanpa kebijakan, browser memakai default (strict-origin-when-cross-origin di browser modern) — tapi eksplisit lebih aman dan konsisten.",
			"Kirim Referrer-Policy: strict-origin-when-cross-origin.",
			"Referrer-Policy: strict-origin-when-cross-origin\n# Nginx: add_header Referrer-Policy \"strict-origin-when-cross-origin\" always;"))
	}

	// --- Permissions-Policy ---
	if v, ok := hb.first(hdrPP); ok {
		findings = append(findings, fLoc("HDR-PP-OK", "Permissions-Policy terkirim", secmodel.SevPass,
			"W3C Permissions Policy", hdrPP, "nilai: "+v,
			"Fitur browser sensitif (kamera, mikrofon, geolokasi, dsb.) dibatasi secara eksplisit.",
			"Tidak ada tindakan. Pastikan daftar fitur sesuai kebutuhan situs.", ""))
	} else {
		findings = append(findings, fLoc("HDR-PP-MISSING", "Permissions-Policy tidak ada", secmodel.SevLow,
			"W3C Permissions Policy", hdrPP, "header tidak ditemukan",
			"Tanpa kebijakan, fitur sensitif mengikuti default browser — iframe pihak ketiga bisa meminta kamera/mikrofon.",
			"Kirim Permissions-Policy yang menonaktifkan fitur yang tidak dipakai.",
			"Permissions-Policy: camera=(), microphone=(), geolocation=()\n# Nginx: add_header Permissions-Policy \"camera=(), microphone=(), geolocation=()\" always;"))
	}

	// --- COOP / COEP / CORP (isolasi lintas origin; info bila absen) ---
	coopCOEP := func(name, okID, okTitle, missID, missTitle, value, snippet, ref string) {
		if v, ok := hb.first(name); ok {
			lv := strings.ToLower(strings.TrimSpace(v))
			if lv == value {
				findings = append(findings, fLoc(okID, okTitle, secmodel.SevPass, ref, name, lv,
					"Header isolasi lintas origin terkirim dengan nilai yang diharapkan.", "Tidak ada tindakan.", ""))
			} else {
				findings = append(findings, fLoc(missID+"-WEAK", missTitle+" (nilai tidak dikenal: "+lv+")", secmodel.SevLow, ref, name, "nilai: "+lv,
					"Nilai ini tidak dikenali sebagai konfigurasi isolasi yang umum.", "Gunakan nilai yang direkomendasikan: "+value+".", snippet))
			}
		} else {
			findings = append(findings, fLoc(missID, missTitle+" tidak ada", secmodel.SevInfo, ref, name, "header tidak ditemukan",
				"Header ini bagian dari isolasi lintas origin (crossOriginIsolated). Tidak wajib untuk semua situs, tapi diperlukan untuk fitur seperti SharedArrayBuffer.",
				"Tambahkan bila situs memakai SharedArrayBuffer atau ingin isolasi penuh.", snippet))
		}
	}
	coopCOEP(hdrCOOP, "HDR-COOP-OK", "Cross-Origin-Opener-Policy: same-origin", "HDR-COOP-MISSING", "Cross-Origin-Opener-Policy",
		"same-origin", "Cross-Origin-Opener-Policy: same-origin", "HTML Standard")
	coopCOEP(hdrCOEP, "HDR-COEP-OK", "Cross-Origin-Embedder-Policy: require-corp", "HDR-COEP-MISSING", "Cross-Origin-Embedder-Policy",
		"require-corp", "Cross-Origin-Embedder-Policy: require-corp", "HTML Standard")
	// CORP menerima same-origin atau same-site.
	if v, ok := hb.first(hdrCORP); ok {
		lv := strings.ToLower(strings.TrimSpace(v))
		if lv == "same-origin" || lv == "same-site" {
			findings = append(findings, fLoc("HDR-CORP-OK", "Cross-Origin-Resource-Policy: "+lv, secmodel.SevPass,
				"HTML Standard", hdrCORP, lv,
				"Resource situs tidak bisa dimuat lintas origin tanpa CORP yang cocok.",
				"Tidak ada tindakan.", ""))
		} else {
			findings = append(findings, fLoc("HDR-CORP-WEAK", "Cross-Origin-Resource-Policy bernilai tidak dikenal", secmodel.SevLow,
				"HTML Standard", hdrCORP, "nilai: "+lv,
				"Nilai selain same-origin/same-site tidak dikenal.",
				"Gunakan same-origin (atau same-site bila resource dibagi antar subdomain).",
				"Cross-Origin-Resource-Policy: same-origin"))
		}
	} else {
		findings = append(findings, fLoc("HDR-CORP-MISSING", "Cross-Origin-Resource-Policy tidak ada", secmodel.SevInfo,
			"HTML Standard", hdrCORP, "header tidak ditemukan",
			"Header ini bagian dari isolasi lintas origin. Tidak wajib untuk semua situs.",
			"Tambahkan bila situs ingin isolasi penuh (bersama COOP + COEP).",
			"Cross-Origin-Resource-Policy: same-origin"))
	}

	// --- X-XSS-Protection: JEBAKAN 3 (binding) ---
	// Absen atau 0 → PASS. 1 / 1; mode=block → WARNING (deprecated).
	if v, ok := hb.first(hdrXXS); ok {
		lv := strings.ToLower(strings.TrimSpace(v))
		if lv == "0" {
			findings = append(findings, fLoc("HDR-XXS-ZERO", "X-XSS-Protection: 0 (dinonaktifkan — benar)", secmodel.SevPass,
				"MDN (deprecated)", hdrXXS, "0",
				"Header ini deprecated; menonaktifkannya (0) adalah praktik yang benar — XSS auditor lawas bisa memicu XSS baru.",
				"Tidak ada tindakan. Lebih baik hapus header ini sepenuhnya.", ""))
		} else {
			findings = append(findings, fLoc("HDR-XXS-DEPRECATED", "X-XSS-Protection terkirim (deprecated)", secmodel.SevMedium,
				"MDN (deprecated)", hdrXXS, "nilai: "+v,
				"X-XSS-Protection adalah XSS auditor lawas: sudah dihapus dari browser modern, dan nilai 1/mode=block pada browser lama dapat MEMICU XSS lewat manipulasi respons.",
				"Hapus header X-XSS-Protection sepenuhnya; andalkan Content-Security-Policy.",
				"# Hapus baris ini dari konfigurasi server:\n# X-XSS-Protection: 1; mode=block"))
		}
	} else {
		findings = append(findings, fLoc("HDR-XXS-ABSENT", "X-XSS-Protection tidak dikirim (benar)", secmodel.SevPass,
			"MDN (deprecated)", hdrXXS, "header tidak ditemukan",
			"Header ini deprecated dan tidak boleh dikirim — ketiadaannya adalah konfigurasi yang benar, bukan kekurangan.",
			"Tidak ada tindakan. Jangan tambahkan header ini.", ""))
	}

	// --- Kebocoran versi: Server / X-Powered-By ---
	if v, ok := hb.first(hdrSrv); ok {
		if hasVersion(v) {
			findings = append(findings, fLoc("HDR-SERVER-VERSION", "Server membocorkan versi perangkat lunak", secmodel.SevMedium,
				"OWASP WSTG-INFO-02", hdrSrv, "Server: "+v,
				"Nomor versi memudahkan penyerang memilih exploit yang cocok untuk versi tersebut.",
				"Sembunyikan versi: nginx → server_tokens off; Apache → ServerTokens Prod + ServerSignature Off.",
				"# Nginx: server_tokens off;\n# Apache: ServerTokens Prod"))
		} else {
			findings = append(findings, fLoc("HDR-SERVER-NOVERSION", "Server terkirim tanpa nomor versi", secmodel.SevInfo,
				"OWASP WSTG-INFO-02", hdrSrv, "Server: "+v,
				"Nama server terlihat tapi tanpa nomor versi — risikonya kecil.",
				"Opsional: sembunyikan nama server sepenuhnya (nginx: hapus header via modul headers-more atau proxy).", ""))
		}
	} else {
		findings = append(findings, fLoc("HDR-SERVER-ABSENT", "Server tidak membocorkan nama/versi", secmodel.SevPass,
			"OWASP WSTG-INFO-02", hdrSrv, "header tidak ditemukan",
			"Header Server tidak dikirim — penyerang tidak mendapat petunjuk teknologi server.",
			"Tidak ada tindakan.", ""))
	}
	if v, ok := hb.first(hdrXPB); ok {
		findings = append(findings, fLoc("HDR-XPB-LEAK", "X-Powered-By membocorkan teknologi server", secmodel.SevMedium,
			"OWASP WSTG-INFO-08", hdrXPB, "X-Powered-By: "+v,
			"Header ini mengumumkan framework/bahasa dan versinya — memudahkan fingerprinting.",
			"Hapus header: PHP → expose_php = Off; Express → app.disable('x-powered-by'); ASP.NET → hapus via web.config.",
			"# PHP (php.ini): expose_php = Off\n# Express: app.disable('x-powered-by')"))
	} else {
		findings = append(findings, fLoc("HDR-XPB-ABSENT", "X-Powered-By tidak dikirim", secmodel.SevPass,
			"OWASP WSTG-INFO-08", hdrXPB, "header tidak ditemukan",
			"Tidak ada kebocoran teknologi lewat X-Powered-By.",
			"Tidak ada tindakan.", ""))
	}

	metadata := map[string]any{
		"headersParsed": hb.parsed,
		"present":       hb.present,
	}
	return secmodel.NewReport("headers-audit", findings, metadata), nil
}
