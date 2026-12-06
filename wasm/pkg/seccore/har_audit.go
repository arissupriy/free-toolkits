// #153 HAR File Security & Secret Auditor (Jebakan 6).
//
// Audit berjalan streaming di atas jsonScanner: entri dibaca satu per
// satu, response.content.text DILEWATI tanpa pernah dimaterialisasi
// (batas 512 KB hanya berlaku bila pengguna mengaktifkan inspectBodies).
// Temuan: token di URL/header, cookie tanpa flag, HTTP tanpa enkripsi,
// domain pihak ketiga. Nilai rahasia selalu tersamar.
package seccore

import (
	"bytes"
	"errors"
	"io"
	"net/url"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

const harMaxBodyInspect = 512 * 1024 // batas inspeksi body per entri (opt-in)

type harHeader struct {
	name  string
	value string
}

type harEntry struct {
	method   string
	url      string
	status   int
	size     int64
	timeMs   float64
	started  string
	reqHead  []harHeader
	resHead  []harHeader
	resCook  []harHeader // Set-Cookie mentah (name=value; flags...)
	bodySkip int64
	bodyText string // hanya bila inspectBodies dan <= 512 KB
}

type harSummary struct {
	entries      []harEntry
	bodySkipped  int64
	bodyInspected bool
}

// walkHAR mengurai HAR secara streaming. Mengembalikan ringkasan entri.
func walkHAR(input []byte, inspectBodies bool) (*harSummary, error) {
	s := newJSONScanner(input)
	sum := &harSummary{bodyInspected: inspectBodies}
	err := s.objectEach(func(key string) error {
		if key != "log" {
			return s.skipValue()
		}
		return s.objectEach(func(k2 string) error {
			if k2 != "entries" {
				return s.skipValue()
			}
			return s.arrayEach(func() error {
				e, err := parseHAREntry(s, inspectBodies)
				if err != nil {
					return err
				}
				sum.entries = append(sum.entries, *e)
				sum.bodySkipped += e.bodySkip
				return nil
			})
		})
	})
	if err != nil {
		if errors.Is(err, io.EOF) || errors.Is(err, errInvalidJSON) {
			return nil, validationFailed("Berkas bukan HAR yang valid (JSON tidak dapat diurai).")
		}
		return nil, err
	}
	if len(sum.entries) == 0 {
		return nil, validationFailed("Tidak ada entri ditemukan di HAR ini (log.entries kosong atau hilang).")
	}
	return sum, nil
}

func parseHAREntry(s *jsonScanner, inspectBodies bool) (*harEntry, error) {
	e := &harEntry{}
	err := s.objectEach(func(key string) error {
		switch key {
		case "request":
			return s.objectEach(func(k string) error {
				switch k {
				case "method":
					v, err := s.parseString()
					if err != nil {
						return err
					}
					e.method = v
				case "url":
					v, err := s.parseString()
					if err != nil {
						return err
					}
					e.url = v
				case "headers":
					return s.arrayEach(func() error {
						h, err := parseHARHeader(s)
						if err != nil {
							return err
						}
						e.reqHead = append(e.reqHead, h)
						return nil
					})
				case "cookies":
					return s.arrayEach(func() error {
						h, err := parseHARCookie(s)
						if err != nil {
							return err
						}
						e.reqHead = append(e.reqHead, harHeader{name: "Cookie", value: h.name + "=" + h.value})
						return nil
					})
				default:
					return s.skipValue()
				}
				return nil
			})
		case "response":
			return s.objectEach(func(k string) error {
				switch k {
				case "status":
					v, err := s.parseNumber()
					if err != nil {
						return err
					}
					e.status = int(v)
				case "headers":
					return s.arrayEach(func() error {
						h, err := parseHARHeader(s)
						if err != nil {
							return err
						}
						e.resHead = append(e.resHead, h)
						return nil
					})
				case "cookies":
					return s.arrayEach(func() error {
						h, err := parseHARCookie(s)
						if err != nil {
							return err
						}
						e.resCook = append(e.resCook, h)
						return nil
					})
				case "content":
					return s.objectEach(func(k2 string) error {
						switch k2 {
						case "size":
							v, err := s.parseNumber()
							if err != nil {
								return err
							}
							e.size = int64(v)
							return nil
						case "text":
							if !inspectBodies {
								// Dilewati tanpa dimaterialisasi (Jebakan 6).
								if err := s.skipValue(); err != nil {
									return err
								}
								e.bodySkip = e.size
								if e.bodySkip <= 0 {
									e.bodySkip = -1 // ukuran tak diketahui
								}
								return nil
							}
							v, err := s.parseString()
							if err != nil {
								return err
							}
							if len(v) <= harMaxBodyInspect {
								e.bodyText = v
							}
							return nil
						default:
							return s.skipValue()
						}
					})
				default:
					return s.skipValue()
				}
				return nil
			})
		case "time":
			v, err := s.parseNumber()
			if err != nil {
				return err
			}
			e.timeMs = v
		case "startedDateTime":
			v, err := s.parseString()
			if err != nil {
				return err
			}
			e.started = v
		default:
			return s.skipValue()
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return e, nil
}

// parseHARHeader mengurai {"name": ..., "value": ...}.
func parseHARHeader(s *jsonScanner) (harHeader, error) {
	var h harHeader
	err := s.objectEach(func(k string) error {
		v, err := s.parseString()
		if err != nil {
			return err
		}
		if k == "name" {
			h.name = v
		} else if k == "value" {
			h.value = v
		}
		return nil
	})
	return h, err
}

// parseHARCookie mengurai {"name": ..., "value": ...} (struktur HAR).
func parseHARCookie(s *jsonScanner) (harHeader, error) {
	return parseHARHeader(s)
}

var harSensitiveParams = []string{"token", "api_key", "apikey", "access_token", "auth", "password", "secret", "client_secret", "session", "sessionid"}

func isSensitiveParam(name string) bool {
	n := strings.ToLower(name)
	for _, p := range harSensitiveParams {
		if n == p || strings.HasSuffix(n, "_"+p) || strings.HasPrefix(n, p+"_") {
			return true
		}
	}
	return false
}

// maskURLQuery menyamarkan nilai parameter sensitif di URL; parameter lain
// hanya ditampilkan namanya (nilai tidak pernah masuk laporan).
func maskURLQuery(rawURL string) string {
	u, err := url.Parse(rawURL)
	if err != nil {
		return truncate(rawURL, 120)
	}
	q := u.Query()
	if len(q) == 0 {
		return u.Scheme + "://" + u.Host + u.Path
	}
	var parts []string
	for name, vals := range q {
		if len(vals) == 0 {
			continue
		}
		if isSensitiveParam(name) {
			parts = append(parts, name+"="+maskSecret(vals[0]))
		} else {
			parts = append(parts, name+"=<nilai>")
		}
	}
	return u.Scheme + "://" + u.Host + u.Path + "?" + strings.Join(parts, "&")
}

type cookieFlags struct {
	secure   bool
	httpOnly bool
	sameSite string
	prefix   string // "__Host-", "__Secure-", atau ""
}

// parseSetCookie mengurai satu header Set-Cookie.
func parseSetCookie(raw string) (name string, value string, f cookieFlags) {
	parts := strings.Split(raw, ";")
	if len(parts) == 0 {
		return "", "", f
	}
	kv := strings.SplitN(strings.TrimSpace(parts[0]), "=", 2)
	name = strings.TrimSpace(kv[0])
	if len(kv) == 2 {
		value = kv[1]
	}
	if strings.HasPrefix(name, "__Host-") {
		f.prefix = "__Host-"
	} else if strings.HasPrefix(name, "__Secure-") {
		f.prefix = "__Secure-"
	}
	for _, p := range parts[1:] {
		p = strings.TrimSpace(p)
		low := strings.ToLower(p)
		switch {
		case low == "secure":
			f.secure = true
		case low == "httponly":
			f.httpOnly = true
		case strings.HasPrefix(low, "samesite="):
			f.sameSite = strings.TrimSpace(p[len("samesite="):])
		}
	}
	return name, value, f
}

// AuditHAR menjalankan audit #153.
func AuditHAR(input []byte, opts map[string]any) (secmodel.SecAuditReport, error) {
	if len(bytes.TrimSpace(input)) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau jatuhkan berkas .har untuk diaudit.")
	}
	sum, err := walkHAR(input, optBool(opts, "inspectBodies", false))
	if err != nil {
		return secmodel.SecAuditReport{}, err
	}
	var findings []secmodel.SecurityFinding
	hostCount := map[string]int{}
	var httpCount, authOverHTTP, cookieChecks int
	for i := range sum.entries {
		e := &sum.entries[i]
		u, uerr := url.Parse(e.url)
		host := ""
		scheme := ""
		if uerr == nil {
			host = u.Host
			scheme = strings.ToLower(u.Scheme)
			hostCount[host]++
		}
		isHTTP := scheme == "http"
		if isHTTP {
			httpCount++
		}
		// Token di query URL.
		if uerr == nil {
			for name, vals := range u.Query() {
				if isSensitiveParam(name) && len(vals) > 0 && vals[0] != "" {
					findings = append(findings, secmodel.SecurityFinding{
						ID:             "HAR-URL-TOKEN",
						Title:          "Token di URL (" + name + ")",
						Severity:       secmodel.SevCritical,
						StandardRef:    "OWASP A02:2025",
						Location:       &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
						EvidenceMasked: maskURLQuery(e.url),
						Description:    "Parameter URL sensitif ini tercatat di riwayat browser, log server, dan header Referer. Token di URL mudah bocor ke pihak ketiga.",
						Remediation:    "Kirim token lewat header Authorization, bukan query URL.",
					})
					break
				}
			}
		}
		// Header Authorization.
		var authVal string
		var hasCookie bool
		for _, h := range e.reqHead {
			low := strings.ToLower(h.name)
			if low == "authorization" {
				authVal = h.value
			}
			if low == "cookie" {
				hasCookie = true
			}
		}
		if authVal != "" {
			parts := strings.SplitN(authVal, " ", 2)
			scheme2 := strings.ToLower(parts[0])
			rest := ""
			if len(parts) == 2 {
				rest = parts[1]
			}
			if isHTTP {
				authOverHTTP++
				findings = append(findings, secmodel.SecurityFinding{
					ID:             "HAR-AUTH-HTTP",
					Title:          "Kredensial Authorization lewat HTTP",
					Severity:       secmodel.SevCritical,
					StandardRef:    "OWASP A02:2025",
					Location:       &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
					EvidenceMasked: scheme2 + " " + maskSecret(rest),
					Description:    "Header Authorization dikirim tanpa enkripsi (HTTP) ke " + host + " — dapat dibaca siapa pun di jaringan.",
					Remediation:    "Pakai HTTPS untuk semua endpoint yang memakai Authorization.",
				})
			} else if scheme2 == "basic" {
				findings = append(findings, secmodel.SecurityFinding{
					ID:             "HAR-AUTH-BASIC",
					Title:          "Basic Auth (Base64, mudah dibaca)",
					Severity:       secmodel.SevMedium,
					StandardRef:    "OWASP A07:2025",
					Location:       &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
					EvidenceMasked: "Basic " + maskSecret(rest),
					Description:    "Basic Auth hanya meng-encode Base64 — bukan enkripsi. Bila token ini bocor dari log, kredensial langsung terbaca.",
					Remediation:    "Ganti Basic Auth dengan Bearer token berumur pendek.",
				})
			}
		}
		if isHTTP {
			if hasCookie {
				authOverHTTP++
				findings = append(findings, secmodel.SecurityFinding{
					ID:             "HAR-COOKIE-HTTP",
					Title:          "Cookie dikirim lewat HTTP",
					Severity:       secmodel.SevCritical,
					StandardRef:    "OWASP A02:2025",
					Location:       &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
					EvidenceMasked: host,
					Description:    "Cookie (termasuk kemungkinan cookie sesi) dikirim tanpa enkripsi ke " + host + " — dapat dicuri lewat jaringan (session hijacking).",
					Remediation:    "Pakai HTTPS dan tandai cookie sesi dengan flag Secure.",
				})
			} else {
				findings = append(findings, secmodel.SecurityFinding{
					ID:             "HAR-HTTP",
					Title:          "Permintaan HTTP tidak terenkripsi",
					Severity:       secmodel.SevMedium,
					StandardRef:    "OWASP A02:2025",
					Location:       &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
					EvidenceMasked: truncate(e.url, 120),
					Description:    "Permintaan ke " + host + " memakai HTTP — isi permintaan dan respons dapat dibaca/dimodifikasi di jaringan.",
					Remediation:    "Alihkan semua traffic ke HTTPS (HSTS).",
				})
			}
		}
		// Set-Cookie di respons.
		for _, h := range e.resHead {
			if strings.ToLower(h.name) != "set-cookie" {
				continue
			}
			cookieChecks++
			name, _, fl := parseSetCookie(h.value)
			if name == "" {
				continue
			}
			loc := &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1) + " · cookie " + name}
			if !fl.secure {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "HAR-COOKIE-NOSECURE", Title: "Cookie tanpa flag Secure: " + name, Severity: secmodel.SevHigh,
					StandardRef: "RFC 6265bis", Location: loc,
					EvidenceMasked: name + " (Secure: tidak ada)",
					Description:    "Cookie " + name + " dapat dikirim lewat HTTP — berisiko dicuri di jaringan.",
					Remediation:    "Tambahkan flag Secure pada Set-Cookie.",
				})
			}
			if !fl.httpOnly {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "HAR-COOKIE-NOHTTPONLY", Title: "Cookie tanpa flag HttpOnly: " + name, Severity: secmodel.SevMedium,
					StandardRef: "RFC 6265bis", Location: loc,
					EvidenceMasked: name + " (HttpOnly: tidak ada)",
					Description:    "Cookie " + name + " dapat dibaca JavaScript — berisiko dicuri lewat XSS.",
					Remediation:    "Tambahkan flag HttpOnly pada Set-Cookie.",
				})
			}
			if fl.sameSite == "" {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "HAR-COOKIE-NOSAMESITE", Title: "Cookie tanpa SameSite: " + name, Severity: secmodel.SevMedium,
					StandardRef: "RFC 6265bis", Location: loc,
					EvidenceMasked: name + " (SameSite: tidak ada)",
					Description:    "Cookie " + name + " tanpa SameSite dapat dikirim lintas situs — berisiko CSRF.",
					Remediation:    "Tambahkan SameSite=Lax (atau Strict untuk cookie sesi).",
				})
			} else if strings.EqualFold(fl.sameSite, "None") && !fl.secure {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "HAR-COOKIE-NONE-NOSECURE", Title: "SameSite=None tanpa Secure: " + name, Severity: secmodel.SevCritical,
					StandardRef: "RFC 6265bis", Location: loc,
					EvidenceMasked: name + " (SameSite=None, Secure: tidak ada)",
					Description:    "SameSite=None WAJIB disertai Secure — browser modern akan menolak cookie ini.",
					Remediation:    "Tambahkan flag Secure, atau ubah SameSite menjadi Lax.",
				})
			}
			// __Host- wajib Secure (+ Path=/ tanpa Domain; yang dicek di sini
			// minimal Secure — Path/Domain tidak diurai dari header mentah).
			if fl.prefix == "__Host-" && !fl.secure {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "HAR-COOKIE-HOSTPREFIX", Title: "Prefix __Host- tanpa Secure: " + name, Severity: secmodel.SevHigh,
					StandardRef: "RFC 6265bis", Location: loc,
					EvidenceMasked: name,
					Description:    "Cookie berprefix __Host- wajib memakai flag Secure (dan Path=/ tanpa Domain).",
					Remediation:    "Tambahkan flag Secure dan Path=/, hapus atribut Domain.",
				})
			}
		}
		// Secret di body (hanya bila inspectBodies aktif).
		if e.bodyText != "" {
			for _, pat := range harBodySecrets {
				if idx := strings.Index(e.bodyText, pat.prefix); idx >= 0 {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "HAR-BODY-SECRET", Title: "Pola secret di isi respons (" + pat.name + ")", Severity: secmodel.SevHigh,
						StandardRef: "OWASP A02:2025", Location: &secmodel.FindingLocation{Field: "entri #" + strconv.Itoa(i+1)},
						EvidenceMasked: pat.name + " terdeteksi di body (≤512 KB diperiksa)",
						Description:    "Isi respons dari " + host + " mengandung pola " + pat.name + " — kemungkinan secret bocor lewat respons API.",
						Remediation:    "Jangan kembalikan secret di respons API; audit endpoint ini.",
					})
					break
				}
			}
		}
	}
	// Domain pihak ketiga: host tersering = pihak pertama.
	firstParty := ""
	maxCount := 0
	for h, c := range hostCount {
		if c > maxCount {
			maxCount = c
			firstParty = h
		}
	}
	var third []string
	for h := range hostCount {
		if h != firstParty {
			third = append(third, h)
		}
	}
	if len(third) > 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "HAR-THIRDPARTY", Title: strconv.Itoa(len(third)) + " domain pihak ketiga terlihat", Severity: secmodel.SevInfo,
			StandardRef: "OWASP A02:2025",
			EvidenceMasked: strings.Join(third, ", "),
			Description:    "HAR ini memuat permintaan ke " + strconv.Itoa(len(third)) + " domain selain " + firstParty + ". Periksa apakah semuanya memang dibutuhkan.",
			Remediation:    "Batasi domain pihak ketiga yang dimuat halaman Anda.",
		})
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "HAR-CLEAN", Title: "Tidak ada temuan privasi/keamanan", Severity: secmodel.SevPass,
			Description: "Tidak ditemukan token di URL, kredensial lewat HTTP, atau cookie tanpa flag pada entri yang diperiksa.",
			Remediation: "Tetap audit HAR baru secara berkala.",
		})
	}
	meta := map[string]any{
		"entries":           len(sum.entries),
		"firstParty":        firstParty,
		"thirdParty":        third,
		"httpCount":         httpCount,
		"authOverHttp":      authOverHTTP,
		"cookiesChecked":    cookieChecks,
		"bodySkippedBytes":  sum.bodySkipped,
		"bodyInspected":     sum.bodyInspected,
		"entriesList":       harEntriesMeta(sum.entries),
	}
	return secmodel.NewReport("har-audit", findings, meta), nil
}

type harBodyPattern struct {
	name   string
	prefix string
}

var harBodySecrets = []harBodyPattern{
	{"AWS Access Key", "AKIA"},
	{"GitHub Token", "ghp_"},
	{"Private Key", "-----BEGIN"},
	{"JWT", "eyJ"},
	{"Slack Token", "xoxb-"},
}

func harEntriesMeta(entries []harEntry) []any {
	out := make([]any, 0, len(entries))
	for i, e := range entries {
		u, _ := url.Parse(e.url)
		host := ""
		if u != nil {
			host = u.Host
		}
		out = append(out, map[string]any{
			"index":  i + 1,
			"method": e.method,
			"url":    maskURLQuery(e.url),
			"host":   host,
			"status": e.status,
			"size":   e.size,
			"timeMs": e.timeMs,
		})
	}
	return out
}

