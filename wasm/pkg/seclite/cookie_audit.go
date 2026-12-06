// #154 Set-Cookie Security Flag Auditor (konsep §5, RFC 6265bis).
// Menilai flag Secure/HttpOnly/SameSite dan aturan prefix __Host-/__Secure-
// dari baris Set-Cookie tempelan (satu cookie per baris, boleh dengan
// atau tanpa awalan "Set-Cookie:").
//
// KEAMANAN: nilai cookie TIDAK PERNAH masuk ke laporan atau metadata —
// nilai bisa berupa session token. Hanya nama cookie dan status flag
// yang dilaporkan.
package seclite

import (
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

type cookieAttr struct {
	name       string
	secure     bool
	httpOnly   bool
	sameSite   string // "", "lax", "strict", "none", atau nilai lain (lowercase)
	path       string
	domain     string
	hasExpires bool
	partitioned bool
}

func parseCookieLine(line string) (cookieAttr, bool) {
	// Strip awalan "Set-Cookie:" bila ada (case-insensitive).
	if idx := strings.Index(line, ":"); idx > 0 {
		prefix := strings.ToLower(strings.TrimSpace(line[:idx]))
		if prefix == "set-cookie" {
			line = strings.TrimSpace(line[idx+1:])
		}
	}
	parts := strings.Split(line, ";")
	if len(parts) == 0 {
		return cookieAttr{}, false
	}
	first := strings.TrimSpace(parts[0])
	eq := strings.Index(first, "=")
	if eq <= 0 {
		return cookieAttr{}, false
	}
	c := cookieAttr{name: strings.TrimSpace(first[:eq])}
	for _, p := range parts[1:] {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		kv := strings.SplitN(p, "=", 2)
		key := strings.ToLower(strings.TrimSpace(kv[0]))
		val := ""
		if len(kv) == 2 {
			val = strings.TrimSpace(kv[1])
		}
		switch key {
		case "secure":
			c.secure = true
		case "httponly":
			c.httpOnly = true
		case "samesite":
			c.sameSite = strings.ToLower(val)
		case "path":
			c.path = val
		case "domain":
			c.domain = val
		case "max-age", "expires":
			c.hasExpires = true
		case "partitioned":
			c.partitioned = true
		}
	}
	return c, true
}

// AuditCookies menilai satu atau beberapa baris Set-Cookie.
func AuditCookies(input []byte) (secmodel.SecAuditReport, error) {
	var cookies []cookieAttr
	for _, raw := range strings.Split(string(input), "\n") {
		line := strings.TrimSpace(strings.TrimSuffix(raw, "\r"))
		if line == "" {
			continue
		}
		if c, ok := parseCookieLine(line); ok {
			cookies = append(cookies, c)
		}
	}
	if len(cookies) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel minimal satu baris Set-Cookie (mis. dari DevTools → Network → Response Headers).")
	}
	var findings []secmodel.SecurityFinding
	var matrix []any
	for _, c := range cookies {
		loc := func(id, title string, sev secmodel.SecSeverity, ref, evidence, desc, remed, fix string) secmodel.SecurityFinding {
			found := f(id, title, sev, ref, evidence, desc, remed, fix)
			found.Location = &secmodel.FindingLocation{Field: c.name}
			return found
		}
		// Secure
		if !c.secure {
			findings = append(findings, loc("COOKIE-SECURE-MISSING", "Cookie "+c.name+": flag Secure tidak ada", secmodel.SevHigh,
				"RFC 6265bis §4.1.2.5", "Secure tidak ada",
				"Tanpa Secure, cookie dikirim juga lewat http: dan bisa disadap/diubah di jaringan.",
				"Tambahkan flag Secure pada Set-Cookie.",
				"Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Lax"))
		}
		// HttpOnly
		if !c.httpOnly {
			findings = append(findings, loc("COOKIE-HTTPONLY-MISSING", "Cookie "+c.name+": flag HttpOnly tidak ada", secmodel.SevMedium,
				"RFC 6265bis §4.1.2.6", "HttpOnly tidak ada",
				"Tanpa HttpOnly, JavaScript bisa membaca cookie lewat document.cookie — XSS menjadi pencurian sesi.",
				"Tambahkan flag HttpOnly (kecuali cookie memang harus dibaca JS — dan itu seharusnya tidak untuk sesi).",
				"Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Lax"))
		}
		// SameSite
		switch c.sameSite {
		case "":
			findings = append(findings, loc("COOKIE-SAMESITE-MISSING", "Cookie "+c.name+": SameSite tidak ada", secmodel.SevMedium,
				"RFC 6265bis §4.1.2.7", "SameSite tidak ada",
				"Tanpa SameSite, browser memakai default Lax — tapi eksplisit lebih aman dan konsisten antar browser.",
				"Tambahkan SameSite=Lax (atau Strict untuk cookie yang hanya dipakai di situs sendiri).",
				"Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Lax"))
		case "none":
			if !c.secure {
				findings = append(findings, loc("COOKIE-SAMESITE-NONE-INSECURE", "Cookie "+c.name+": SameSite=None tanpa Secure (ditolak browser)", secmodel.SevCritical,
					"RFC 6265bis §4.1.2.7", "SameSite=None tanpa Secure",
					"SameSite=None WAJIB disertai Secure — tanpanya browser modern MENOLAK cookie ini sepenuhnya.",
					"Tambahkan Secure, atau ubah SameSite menjadi Lax.",
					"Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=None"))
			} else {
				findings = append(findings, loc("COOKIE-SAMESITE-NONE-SECURE", "Cookie "+c.name+": SameSite=None + Secure", secmodel.SevInfo,
					"RFC 6265bis §4.1.2.7", "SameSite=None; Secure",
					"SameSite=None + Secure diizinkan — cookie lintas situs. Pastikan memang diperlukan (mis. iframe/embed pihak ketiga).",
					"Pastikan cookie ini memang harus lintas situs; bila tidak, pakai SameSite=Lax.", ""))
			}
		case "lax", "strict":
			findings = append(findings, loc("COOKIE-SAMESITE-OK", "Cookie "+c.name+": SameSite="+upperFirst(c.sameSite), secmodel.SevPass,
				"RFC 6265bis §4.1.2.7", "SameSite="+c.sameSite,
				"SameSite diatur dengan nilai yang aman.",
				"Tidak ada tindakan.", ""))
		default:
			findings = append(findings, loc("COOKIE-SAMESITE-INVALID", "Cookie "+c.name+": SameSite bernilai tidak dikenal", secmodel.SevMedium,
				"RFC 6265bis §4.1.2.7", "SameSite="+c.sameSite,
				"Nilai SameSite selain Lax/Strict/None diabaikan browser — cookie berperilaku seperti tanpa SameSite.",
				"Ganti dengan SameSite=Lax atau Strict.",
				"Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Lax"))
		}
		// Prefix __Secure- / __Host-
		switch {
		case strings.HasPrefix(c.name, "__Host-"):
			if !c.secure {
				findings = append(findings, loc("COOKIE-PREFIX-HOST-SECURE", "Cookie "+c.name+": prefix __Host- tanpa Secure", secmodel.SevHigh,
					"RFC 6265bis §4.1.3", "__Host- tanpa Secure",
					"Prefix __Host- mensyaratkan Secure — tanpanya browser menolak cookie ini.",
					"Tambahkan Secure.", "Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Strict; Path=/"))
			}
			if c.domain != "" {
				findings = append(findings, loc("COOKIE-PREFIX-HOST-DOMAIN", "Cookie "+c.name+": prefix __Host- dengan Domain", secmodel.SevHigh,
					"RFC 6265bis §4.1.3", "Domain="+c.domain,
					"Prefix __Host- melarang atribut Domain — tanpanya browser menolak cookie ini.",
					"Hapus atribut Domain.", "Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Strict; Path=/"))
			}
			if c.path != "/" {
				findings = append(findings, loc("COOKIE-PREFIX-HOST-PATH", "Cookie "+c.name+": prefix __Host- tanpa Path=/", secmodel.SevHigh,
					"RFC 6265bis §4.1.3", "Path="+c.path,
					"Prefix __Host- mensyaratkan Path=/ — tanpanya browser menolak cookie ini.",
					"Ubah Path menjadi /.", "Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Strict; Path=/"))
			}
			if c.secure && c.domain == "" && c.path == "/" {
				findings = append(findings, loc("COOKIE-PREFIX-HOST-OK", "Cookie "+c.name+": prefix __Host- dipakai dengan benar", secmodel.SevPass,
					"RFC 6265bis §4.1.3", "__Host- + Secure + Path=/ + tanpa Domain",
					"Prefix __Host- memenuhi semua syarat — cookie terkunci ke host ini.",
					"Tidak ada tindakan.", ""))
			}
		case strings.HasPrefix(c.name, "__Secure-"):
			if !c.secure {
				findings = append(findings, loc("COOKIE-PREFIX-SECURE", "Cookie "+c.name+": prefix __Secure- tanpa Secure", secmodel.SevHigh,
					"RFC 6265bis §4.1.3", "__Secure- tanpa Secure",
					"Prefix __Secure- mensyaratkan Secure — tanpanya browser menolak cookie ini.",
					"Tambahkan Secure.", "Set-Cookie: "+c.name+"=<nilai>; Secure; HttpOnly; SameSite=Lax"))
			} else {
				findings = append(findings, loc("COOKIE-PREFIX-SECURE-OK", "Cookie "+c.name+": prefix __Secure- dipakai dengan benar", secmodel.SevPass,
					"RFC 6265bis §4.1.3", "__Secure- + Secure",
					"Prefix __Secure- memenuhi syarat Secure.",
					"Tidak ada tindakan.", ""))
			}
		}
		// Masa berlaku
		if !c.hasExpires {
			findings = append(findings, loc("COOKIE-SESSION", "Cookie "+c.name+": cookie sesi (tanpa Expires/Max-Age)", secmodel.SevInfo,
				"RFC 6265bis §4.1.2.2", "tanpa Expires/Max-Age",
				"Cookie sesi hilang saat browser ditutup — cocok untuk sesi login, bukan untuk preferensi jangka panjang.",
				"Tambahkan Max-Age bila cookie harus bertahan antar sesi.", ""))
		}
		// Ringkasan per-cookie bila semua flag utama lengkap.
		if c.secure && c.httpOnly && (c.sameSite == "lax" || c.sameSite == "strict" || c.sameSite == "none") {
			findings = append(findings, loc("COOKIE-OK", "Cookie "+c.name+": flag keamanan lengkap", secmodel.SevPass,
				"RFC 6265bis", "Secure; HttpOnly; SameSite="+c.sameSite,
				"Cookie ini memakai Secure, HttpOnly, dan SameSite.",
				"Tidak ada tindakan.", ""))
		}
		matrix = append(matrix, map[string]any{
			"name": c.name, "secure": c.secure, "httpOnly": c.httpOnly,
			"sameSite": c.sameSite, "path": c.path, "domain": c.domain,
			"prefix": prefixOf(c.name), "hasExpires": c.hasExpires,
		})
	}
	metadata := map[string]any{"cookies": matrix, "count": len(cookies)}
	return secmodel.NewReport("cookie-audit", findings, metadata), nil
}

func prefixOf(name string) string {
	switch {
	case strings.HasPrefix(name, "__Host-"):
		return "__Host-"
	case strings.HasPrefix(name, "__Secure-"):
		return "__Secure-"
	default:
		return ""
	}
}

func upperFirst(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
