// #155 CORS Simulator & Misconfig Checker (konsep §5).
// Menilai header CORS respons terhadap origin permintaan:
//   - Access-Control-Allow-Origin: * + Allow-Credentials: true → kritis
//   - origin direfleksikan (ACAO == origin permintaan) + kredensial → medium
//   - ACAO: null → high
//   - ACAO spesifik + kredensial tanpa Vary: Origin → medium
//   - preflight tanpa Access-Control-Allow-Methods → medium
// Verdict di metadata: aman / perhatian / tidak-aman.
package seclite

import (
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

// CheckCORS menilai header respons CORS. opts: origin, method,
// credentials ("true"/"false"), preflight ("true"/"false").
func CheckCORS(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	hb := parseHeaderBlock(input)
	if hb.parsed == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel blok header respons (termasuk header Access-Control-*) terlebih dahulu.")
	}
	origin := optString(opts, "origin", "")
	credentials := optBool(opts, "credentials", false)
	preflight := optBool(opts, "preflight", false)

	acao, hasACAO := hb.first("access-control-allow-origin")
	acac, _ := hb.first("access-control-allow-credentials")
	acacTrue := strings.ToLower(strings.TrimSpace(acac)) == "true"
	vary, _ := hb.first("vary")
	acam, hasACAM := hb.first("access-control-allow-methods")

	var findings []secmodel.SecurityFinding
	add := func(id, title string, sev secmodel.SecSeverity, evidence, desc, remed, fix string) {
		findings = append(findings, fLoc(id, title, sev, "W3C Fetch / CORS protocol", "Access-Control-Allow-Origin", evidence, desc, remed, fix))
	}

	if !hasACAO {
		add("CORS-ORIGIN-MISSING", "Access-Control-Allow-Origin tidak ada", secmodel.SevMedium,
			"header tidak ditemukan",
			"Tanpa ACAO, browser memblokir respons untuk semua permintaan lintas origin (fetch/XHR gagal dengan CORS error).",
			"Bila API memang dipanggil lintas origin, kirim ACAO dengan origin yang diizinkan — jangan '*' bila butuh kredensial.",
			"Access-Control-Allow-Origin: https://app.contoh.com")
	} else {
		lower := strings.ToLower(strings.TrimSpace(acao))
		switch {
		case lower == "*":
			if acacTrue || credentials {
				add("CORS-WILDCARD-CREDENTIALS", "ACAO '*' + kredensial diizinkan (kritis)", secmodel.SevCritical,
					"ACAO: *; Allow-Credentials: true",
					"Wildcard + kredensial berarti SITUS APAPUN bisa memanggil API dengan kredensial pengguna — pencurian data lintas situs.",
					"Jangan pernah kombinasikan '*' dengan kredensial. Ganti '*' dengan origin spesifik + Vary: Origin.",
					"Access-Control-Allow-Origin: https://app.contoh.com\nVary: Origin")
			} else {
				add("CORS-WILDCARD-OPEN", "ACAO '*' (API terbuka untuk semua origin)", secmodel.SevLow,
					"ACAO: *",
					"Semua origin bisa membaca respons — benar untuk API publik, berbahaya bila API mengembalikan data sensitif.",
					"Bila API bukan publik, ganti '*' dengan origin spesifik yang diizinkan.",
					"Access-Control-Allow-Origin: https://app.contoh.com\nVary: Origin")
			}
		case lower == "null":
			add("CORS-NULL-ORIGIN", "ACAO 'null' (origin null diizinkan)", secmodel.SevHigh,
				"ACAO: null",
				"Origin null berasal dari file://, sandbox iframe, atau redirect — mengizinkannya membuka celah lewat konteks tak tepercaya.",
				"Jangan izinkan origin null. Izinkan hanya origin eksplisit.",
				"Access-Control-Allow-Origin: https://app.contoh.com")
		default:
			if origin != "" && acao == origin {
				if acacTrue || credentials {
					add("CORS-REFLECTED-CREDENTIALS", "Origin direfleksikan + kredensial diizinkan", secmodel.SevMedium,
						"ACAO: "+acao,
						"Server mengembalikan origin permintaan apa adanya — bila tanpa allowlist server-side, origin penyerang pun akan diizinkan dengan kredensial.",
						"Pastikan server hanya merefleksikan origin yang ada di allowlist eksplisit; jangan echo Origin mentah-mentah.",
						"# Contoh (server): izinkan hanya origin di allowlist\n# Access-Control-Allow-Origin: <origin bila ada di allowlist>")
				} else {
					add("CORS-REFLECTED", "Origin direfleksikan (tanpa kredensial)", secmodel.SevInfo,
						"ACAO: "+acao,
						"Server mengembalikan origin permintaan — tanpa kredensial risikonya kecil, tapi pastikan ada allowlist server-side.",
						"Pastikan server hanya merefleksikan origin yang ada di allowlist eksplisit.", "")
				}
			} else if origin != "" && acao != origin {
				add("CORS-ORIGIN-MISMATCH", "ACAO tidak cocok dengan origin permintaan", secmodel.SevMedium,
					"ACAO: "+acao+"; origin: "+origin,
					"Browser akan memblokir respons untuk origin ini — permintaan lintas origin gagal.",
					"Periksa allowlist CORS server; pastikan origin ini termasuk, atau sesuaikan origin permintaan.",
					"Access-Control-Allow-Origin: "+origin)
			} else {
				add("CORS-ORIGIN-OK", "ACAO spesifik: "+acao, secmodel.SevPass,
					"ACAO: "+acao,
					"Origin yang diizinkan dinyatakan eksplisit.",
					"Tidak ada tindakan.", "")
			}
		}
	}

	// Vary: Origin — wajib bila ACAO dinamis/spesifik + kredensial.
	varyHasOrigin := false
	for _, part := range strings.Split(vary, ",") {
		if strings.ToLower(strings.TrimSpace(part)) == "origin" {
			varyHasOrigin = true
		}
	}
	if hasACAO && strings.ToLower(strings.TrimSpace(acao)) != "*" && (acacTrue || credentials) {
		if varyHasOrigin {
			findings = append(findings, fLoc("CORS-VARY-OK", "Vary: Origin terkirim", secmodel.SevPass,
				"W3C Fetch / CORS protocol", "Vary", "Vary: "+vary,
				"Cache tidak akan menyajikan respons CORS untuk origin yang salah.",
				"Tidak ada tindakan.", ""))
			findings = append(findings, fLoc("CORS-CREDENTIALS-OK", "Kredensial diizinkan dengan origin spesifik + Vary", secmodel.SevPass,
				"W3C Fetch / CORS protocol", "Access-Control-Allow-Credentials", "Allow-Credentials: true; ACAO spesifik",
				"Kombinasi kredensial + origin spesifik + Vary: Origin adalah konfigurasi CORS berkredensial yang benar.",
				"Tidak ada tindakan.", ""))
		} else {
			add("CORS-VARY-MISSING", "Vary: Origin tidak ada (risiko cache poisoning)", secmodel.SevMedium,
				"Vary tidak mengandung Origin",
				"Tanpa Vary: Origin, cache/proxy bisa menyimpan respons untuk satu origin lalu menyajikannya ke origin lain — termasuk respons berkredensial.",
				"Tambahkan Vary: Origin pada semua respons CORS.",
				"Vary: Origin")
		}
	}

	// Preflight.
	if preflight {
		if !hasACAM {
			findings = append(findings, fLoc("CORS-PREFLIGHT-NO-METHODS", "Preflight tanpa Access-Control-Allow-Methods", secmodel.SevMedium,
				"W3C Fetch / CORS protocol", "Access-Control-Allow-Methods", "header tidak ditemukan",
				"Tanpa Allow-Methods, browser menolak permintaan preflight — metode non-sederhana (PUT/DELETE/dsb.) gagal.",
				"Kirim Access-Control-Allow-Methods dengan metode yang diizinkan, plus Allow-Headers bila memakai header kustom.",
				"Access-Control-Allow-Methods: GET, POST, PUT, DELETE\nAccess-Control-Allow-Headers: Content-Type, Authorization"))
		} else {
			findings = append(findings, fLoc("CORS-PREFLIGHT-OK", "Preflight mengizinkan metode: "+acam, secmodel.SevPass,
				"W3C Fetch / CORS protocol", "Access-Control-Allow-Methods", "Allow-Methods: "+acam,
				"Respons preflight menyatakan metode yang diizinkan.",
				"Tidak ada tindakan.", ""))
		}
	}

	// Verdict dari severity terburuk.
	verdict := "aman"
	for _, fd := range findings {
		if fd.Severity == secmodel.SevCritical || fd.Severity == secmodel.SevHigh {
			verdict = "tidak-aman"
			break
		}
		if fd.Severity == secmodel.SevMedium {
			verdict = "perhatian"
		}
	}
	metadata := map[string]any{
		"verdict":          verdict,
		"origin":           origin,
		"allowOrigin":      acao,
		"allowCredentials": acacTrue,
	}
	return secmodel.NewReport("cors-check", findings, metadata), nil
}
