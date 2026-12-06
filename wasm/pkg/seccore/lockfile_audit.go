// #160 Lockfile Hygiene Inspector.
//
// npm package-lock.json (jsontext/json), yarn.lock v1 (parser tangan),
// pnpm-lock.yaml (go.yaml.in/yaml/v4), go.sum (parser baris), dan
// requirements.txt (parser baris). Temuan: registri non-resmi, URL Git
// tanpa commit SHA, duplikasi versi, tanpa integrity, unpinned (pip),
// URL http:// (non-https).
package seccore

import (
	"bytes"
	"encoding/json"
	"strings"

	"go.yaml.in/yaml/v4"

	"fee-toolkits/wasm/pkg/secmodel"
)

type lockPackage struct {
	name      string
	version   string
	resolved  string
	integrity string
	dev       bool
}

const lockMaxFindings = 100

func detectLockKind(input []byte, filename string) string {
	name := strings.ToLower(filename)
	switch {
	case strings.HasSuffix(name, "package-lock.json"):
		return "npm"
	case strings.HasSuffix(name, "yarn.lock"):
		return "yarn"
	case strings.HasSuffix(name, "pnpm-lock.yaml") || strings.HasSuffix(name, "pnpm-lock.yml"):
		return "pnpm"
	case strings.HasSuffix(name, "go.sum"):
		return "gosum"
	case strings.HasSuffix(name, "requirements.txt"):
		return "pip"
	}
	t := bytes.TrimSpace(input)
	if len(t) > 0 && t[0] == '{' && bytes.Contains(t, []byte("lockfileVersion")) {
		return "npm"
	}
	if bytes.HasPrefix(t, []byte("# yarn lockfile v1")) {
		return "yarn"
	}
	if bytes.Contains(t, []byte("lockfileVersion:")) && bytes.Contains(t, []byte("packages:")) {
		return "pnpm"
	}
	// go.sum: baris "modul versi h1:..." / "modul versi/go.mod ..."
	lines := strings.Split(string(t), "\n")
	goSumLines := 0
	for _, ln := range lines {
		f := strings.Fields(ln)
		if len(f) == 3 && (strings.HasPrefix(f[2], "h1:") || strings.HasSuffix(f[1], "/go.mod")) {
			goSumLines++
		}
	}
	if goSumLines >= 2 {
		return "gosum"
	}
	if looksLikeRequirements(t) {
		return "pip"
	}
	return ""
}

func looksLikeRequirements(t []byte) bool {
	lines := strings.Split(string(t), "\n")
	hits := 0
	for _, ln := range lines {
		ln = strings.TrimSpace(ln)
		if ln == "" || strings.HasPrefix(ln, "#") {
			continue
		}
		if strings.HasPrefix(ln, "--") || strings.Contains(ln, "==") || strings.Contains(ln, ">=") {
			hits++
		}
	}
	return hits >= 1
}

// --- npm package-lock.json ---

type npmLockfile struct {
	Packages map[string]struct {
		Version   string `json:"version"`
		Resolved  string `json:"resolved"`
		Integrity string `json:"integrity"`
		Dev       bool   `json:"dev"`
		Link      bool   `json:"link"`
	} `json:"packages"`
	Dependencies map[string]struct {
		Version   string `json:"version"`
		Resolved  string `json:"resolved"`
		Integrity string `json:"integrity"`
		Dev       bool   `json:"dev"`
	} `json:"dependencies"`
}

func parseNPMLock(input []byte) ([]lockPackage, error) {
	var lf npmLockfile
	if err := json.Unmarshal(input, &lf); err != nil {
		return nil, validationFailed("package-lock.json tidak dapat diurai: " + truncate(err.Error(), 150))
	}
	var out []lockPackage
	if len(lf.Packages) > 0 {
		for key, p := range lf.Packages {
			if key == "" || p.Link {
				continue
			}
			name := npmPackageName(key)
			if name == "" {
				continue
			}
			out = append(out, lockPackage{name: name, version: p.Version, resolved: p.Resolved, integrity: p.Integrity, dev: p.Dev})
		}
	} else {
		for name, p := range lf.Dependencies {
			out = append(out, lockPackage{name: name, version: p.Version, resolved: p.Resolved, integrity: p.Integrity, dev: p.Dev})
		}
	}
	if len(out) == 0 {
		return nil, validationFailed("Tidak ada paket ditemukan di package-lock.json ini.")
	}
	return out, nil
}

// npmPackageName: "node_modules/@scope/name" -> "@scope/name".
func npmPackageName(key string) string {
	parts := strings.Split(key, "node_modules/")
	return parts[len(parts)-1]
}

// --- yarn.lock v1 (parser tangan) ---

func parseYarnLock(input []byte) ([]lockPackage, error) {
	var out []lockPackage
	var cur *lockPackage
	flush := func() {
		if cur != nil && cur.name != "" {
			out = append(out, *cur)
		}
		cur = nil
	}
	for _, ln := range strings.Split(string(input), "\n") {
		if ln == "" || strings.HasPrefix(ln, "#") {
			continue
		}
		if !strings.HasPrefix(ln, " ") && !strings.HasPrefix(ln, "\t") {
			// Baris kunci entri baru: "name@range": atau name@range:
			flush()
			key := strings.TrimSuffix(strings.TrimSpace(ln), ":")
			cur = &lockPackage{name: yarnEntryName(key)}
			continue
		}
		if cur == nil {
			continue
		}
		trimmed := strings.TrimSpace(ln)
		kv := strings.SplitN(trimmed, " ", 2)
		if len(kv) != 2 {
			continue
		}
		val := strings.Trim(kv[1], `"`)
		switch kv[0] {
		case "version":
			cur.version = val
		case "resolved":
			cur.resolved = val
		case "integrity":
			cur.integrity = val
		}
	}
	flush()
	if len(out) == 0 {
		return nil, validationFailed("Tidak ada paket ditemukan di yarn.lock ini.")
	}
	return out, nil
}

// yarnEntryName: "\"@babel/core@^7.0.0\", \"@babel/core@^7.1.0\"" -> "@babel/core".
func yarnEntryName(key string) string {
	// Ambil kunci pertama bila ada beberapa (dipisah koma).
	first := strings.Split(key, ",")[0]
	first = strings.Trim(strings.TrimSpace(first), `"`)
	// Nama = sampai '@' pemisah versi (lewati '@' awal untuk scope).
	idx := strings.Index(first[1:], "@")
	if idx < 0 {
		return first
	}
	return first[:idx+1]
}

// --- pnpm-lock.yaml ---

func parsePNPMLock(input []byte) ([]lockPackage, error) {
	loader, err := yaml.NewLoader(bytes.NewReader(input))
	if err != nil {
		return nil, validationFailed("pnpm-lock.yaml tidak dapat diurai: " + truncate(err.Error(), 150))
	}
	var root any
	if err := loader.Load(&root); err != nil {
		return nil, validationFailed("pnpm-lock.yaml tidak dapat diurai: " + truncate(err.Error(), 150))
	}
	rootMap, _ := root.(map[string]any)
	pkgs, _ := rootMap["packages"].(map[string]any)
	var out []lockPackage
	for key, raw := range pkgs {
		name, version := splitPNPMKey(key)
		if name == "" {
			continue
		}
		lp := lockPackage{name: name, version: version}
		if m, ok := raw.(map[string]any); ok {
			if res, ok := m["resolution"].(map[string]any); ok {
				lp.integrity, _ = res["integrity"].(string)
				lp.resolved, _ = res["tarball"].(string)
			}
		}
		out = append(out, lp)
	}
	if len(out) == 0 {
		return nil, validationFailed("Tidak ada paket ditemukan di pnpm-lock.yaml ini.")
	}
	return out, nil
}

// splitPNPMKey: "/lodash@4.17.21" atau "lodash@4.17.21" -> ("lodash","4.17.21").
func splitPNPMKey(key string) (string, string) {
	key = strings.TrimPrefix(key, "/")
	idx := strings.LastIndex(key, "@")
	if idx <= 0 {
		return key, ""
	}
	return key[:idx], key[idx+1:]
}

// --- go.sum ---

func parseGoSum(input []byte) ([]lockPackage, error) {
	// Dua pass: baris h1: adalah hash isi; baris /go.mod tanpa pasangan
	// h1: berarti modul hanya terverifikasi hash go.mod-nya (tanpa h1:).
	h1 := map[string]string{}
	var order []string
	goModOnly := map[string]bool{}
	for _, ln := range strings.Split(string(input), "\n") {
		ln = strings.TrimSpace(ln)
		if ln == "" {
			continue
		}
		f := strings.Fields(ln)
		if len(f) != 3 {
			continue
		}
		mod, ver, hash := f[0], f[1], f[2]
		if strings.HasSuffix(ver, "/go.mod") {
			key := mod + "@" + strings.TrimSuffix(ver, "/go.mod")
			if _, ok := h1[key]; !ok {
				goModOnly[key] = true
			}
			continue
		}
		key := mod + "@" + ver
		if _, ok := h1[key]; !ok {
			order = append(order, key)
		}
		h1[key] = hash
		delete(goModOnly, key)
	}
	var out []lockPackage
	for _, key := range order {
		name, ver, _ := strings.Cut(key, "@")
		out = append(out, lockPackage{name: name, version: ver, integrity: h1[key]})
	}
	for key := range goModOnly {
		name, ver, _ := strings.Cut(key, "@")
		out = append(out, lockPackage{name: name, version: ver, integrity: ""})
	}
	if len(out) == 0 {
		return nil, validationFailed("Tidak ada modul ditemukan di go.sum ini.")
	}
	return out, nil
}

// --- requirements.txt ---

type pipEntry struct {
	name    string
	spec    string
	pinned  bool
	direct  string // URL langsung (name @ https://...)
}

func parseRequirements(input []byte) ([]pipEntry, []string, error) {
	var out []pipEntry
	var indexURLs []string
	for _, ln := range strings.Split(string(input), "\n") {
		ln = strings.TrimSpace(ln)
		if ln == "" || strings.HasPrefix(ln, "#") {
			continue
		}
		if strings.HasPrefix(ln, "--index-url") || strings.HasPrefix(ln, "--extra-index-url") {
			parts := strings.Fields(ln)
			if len(parts) == 2 {
				indexURLs = append(indexURLs, parts[1])
			}
			continue
		}
		if strings.HasPrefix(ln, "-") {
			continue
		}
		// Hapus komentar inline dan environment marker.
		if i := strings.Index(ln, "#"); i >= 0 {
			ln = strings.TrimSpace(ln[:i])
		}
		if i := strings.Index(ln, ";"); i >= 0 {
			ln = strings.TrimSpace(ln[:i])
		}
		if ln == "" {
			continue
		}
		e := pipEntry{name: ln, spec: ln}
		if at := strings.Index(ln, " @ "); at >= 0 {
			e.name = strings.TrimSpace(ln[:at])
			e.direct = strings.TrimSpace(ln[at+3:])
			e.spec = ln
		} else if i := strings.Index(ln, "=="); i >= 0 {
			e.name = strings.TrimSpace(ln[:i])
			e.pinned = true
		} else if strings.ContainsAny(ln, ">=<~!") {
			e.name = strings.TrimSpace(strings.FieldsFunc(ln, func(r rune) bool {
				return r == '>' || r == '<' || r == '~' || r == '!' || r == '='
			})[0])
		}
		out = append(out, e)
	}
	if len(out) == 0 && len(indexURLs) == 0 {
		return nil, nil, validationFailed("Tidak ada paket ditemukan di requirements.txt ini.")
	}
	return out, indexURLs, nil
}

// AuditLockfile menjalankan audit #160.
func AuditLockfile(input []byte, opts map[string]any) (secmodel.SecAuditReport, error) {
	if len(bytes.TrimSpace(input)) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau jatuhkan berkas lockfile untuk diaudit.")
	}
	kind := optString(opts, "kind", "")
	if kind == "" {
		kind = detectLockKind(input, optString(opts, "filename", ""))
	}
	if kind == "" {
		return secmodel.SecAuditReport{}, validationFailed("Jenis lockfile tidak dikenali — dukung package-lock.json, yarn.lock, pnpm-lock.yaml, go.sum, dan requirements.txt.")
	}
	if kind == "pip" {
		return auditPipLockfile(input)
	}
	var pkgs []lockPackage
	var err error
	switch kind {
	case "npm":
		pkgs, err = parseNPMLock(input)
	case "yarn":
		pkgs, err = parseYarnLock(input)
	case "pnpm":
		pkgs, err = parsePNPMLock(input)
	case "gosum":
		pkgs, err = parseGoSum(input)
	default:
		return secmodel.SecAuditReport{}, validationFailed("Jenis lockfile tidak didukung: " + kind)
	}
	if err != nil {
		return secmodel.SecAuditReport{}, err
	}
	return auditLockPackages(pkgs, kind), nil
}

func auditPipLockfile(input []byte) (secmodel.SecAuditReport, error) {
	entries, indexURLs, err := parseRequirements(input)
	if err != nil {
		return secmodel.SecAuditReport{}, err
	}
	var findings []secmodel.SecurityFinding
	var unpinned []string
	for _, u := range indexURLs {
		if strings.HasPrefix(u, "http://") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-INDEX-HTTP", Title: "Index URL memakai HTTP: " + u, Severity: secmodel.SevCritical,
				StandardRef: "OWASP A08:2025",
				EvidenceMasked: u,
				Description: "Paket diunduh dari index HTTP tanpa enkripsi — dapat disadap/diganti di jaringan.",
				Remediation: "Ganti --index-url dengan HTTPS (mis. https://pypi.org/simple).",
			})
		} else if !strings.Contains(u, "pypi.org") && !strings.Contains(u, "files.pythonhosted.org") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-INDEX-UNOFFICIAL", Title: "Index pihak ketiga: " + u, Severity: secmodel.SevMedium,
				StandardRef: "OWASP A08:2025",
				EvidenceMasked: u,
				Description: "Index paket non-PyPI — pastikan index ini tepercaya dan diaudit.",
				Remediation: "Pakai PyPI resmi bila memungkinkan, atau pin hash untuk paket dari index ini.",
			})
		}
	}
	for _, e := range entries {
		if e.direct != "" {
			if strings.HasPrefix(e.direct, "http://") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "LOCK-DIRECT-HTTP", Title: "URL langsung HTTP: " + e.name, Severity: secmodel.SevHigh,
					StandardRef: "OWASP A08:2025",
					Location: &secmodel.FindingLocation{Field: e.name},
					EvidenceMasked: e.direct,
					Description: "Paket " + e.name + " diunduh langsung dari URL HTTP tanpa hash.",
					Remediation: "Pakai URL HTTPS dan tambahkan hash (--hash=sha256:...).",
				})
			} else if !strings.Contains(e.direct, "#") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "LOCK-DIRECT-NOHASH", Title: "URL langsung tanpa hash: " + e.name, Severity: secmodel.SevMedium,
					StandardRef: "OWASP A08:2025",
					Location: &secmodel.FindingLocation{Field: e.name},
					EvidenceMasked: e.direct,
					Description: "Paket " + e.name + " diunduh dari URL tanpa hash — integritas tidak terverifikasi.",
					Remediation: "Tambahkan hash sha256 pada URL langsung.",
				})
			}
			continue
		}
		if !e.pinned {
			unpinned = append(unpinned, e.name+" ("+e.spec+")")
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-UNPINNED", Title: "Paket tidak di-pin: " + e.name, Severity: secmodel.SevMedium,
				StandardRef: "OWASP A08:2025",
				Location: &secmodel.FindingLocation{Field: e.name},
				EvidenceMasked: e.spec,
				Description: "Paket " + e.name + " tidak di-pin ke versi pasti (" + e.spec + ") — instalasi tidak reproduktif dan dapat menarik versi berbeda.",
				Remediation: "Pin ke versi pasti (mis. " + e.name + "==1.2.3) dan hasilkan dari pip freeze / pip-compile.",
			})
		}
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "LOCK-CLEAN", Title: "requirements.txt bersih dari temuan umum", Severity: secmodel.SevPass,
			Description: "Semua paket di-pin dan index memakai HTTPS.",
			Remediation: "Tetap perbarui pin secara berkala.",
		})
	}
	findings = capFindings(findings)
	meta := map[string]any{
		"kind": "pip", "total": len(entries),
		"unpinned": cappedStrings(unpinned, 100),
		"indexUrls": indexURLs,
	}
	return secmodel.NewReport("lockfile-audit", findings, meta), nil
}

func auditLockPackages(pkgs []lockPackage, kind string) secmodel.SecAuditReport {
	var findings []secmodel.SecurityFinding
	versions := map[string]map[string]bool{}
	var httpURLs, missingIntegrity []string
	for _, p := range pkgs {
		if versions[p.name] == nil {
			versions[p.name] = map[string]bool{}
		}
		versions[p.name][p.version] = true
		loc := &secmodel.FindingLocation{Field: p.name + "@" + p.version}
		if strings.HasPrefix(p.resolved, "http://") {
			httpURLs = append(httpURLs, p.name+"@"+p.version)
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-HTTP-URL", Title: "URL resolved memakai HTTP: " + p.name, Severity: secmodel.SevHigh,
				StandardRef: "OWASP A08:2025", Location: loc,
				EvidenceMasked: truncate(p.resolved, 100),
				Description: "Paket " + p.name + "@" + p.version + " diunduh lewat HTTP tanpa enkripsi.",
				Remediation: "Ganti resolved URL dengan HTTPS.",
			})
		}
		if strings.HasPrefix(p.resolved, "git+") || strings.HasPrefix(p.resolved, "github:") || strings.HasPrefix(p.resolved, "gitlab:") {
			if !strings.Contains(p.resolved, "#") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "LOCK-GIT-NOSHA", Title: "URL Git tanpa commit SHA: " + p.name, Severity: secmodel.SevMedium,
					StandardRef: "OWASP A08:2025", Location: loc,
					EvidenceMasked: truncate(p.resolved, 100),
					Description: "Dependensi Git " + p.name + " tidak di-pin ke commit SHA — branch dapat berubah sewaktu-waktu.",
					Remediation: "Pin ke commit SHA penuh (git+https://...#<40 hex>).",
				})
			}
		}
		if p.resolved != "" {
			host := ""
			if i := strings.Index(p.resolved, "://"); i >= 0 {
				rest := p.resolved[i+3:]
				if j := strings.Index(rest, "/"); j >= 0 {
					host = rest[:j]
				} else {
					host = rest
				}
			}
			if host != "" && host != "registry.npmjs.org" && host != "registry.yarnpkg.com" && !strings.HasPrefix(p.resolved, "git+") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "LOCK-REGISTRY", Title: "Registri non-resmi: " + host + " (" + p.name + ")", Severity: secmodel.SevMedium,
					StandardRef: "OWASP A08:2025", Location: loc,
					EvidenceMasked: host,
					Description: "Paket " + p.name + " diambil dari registri " + host + ", bukan npmjs/yarnpkg resmi.",
					Remediation: "Pastikan registri ini tepercaya; bila tidak sengaja, kembalikan ke registry.npmjs.org.",
				})
			}
		}
		if p.integrity == "" && !p.dev {
			missingIntegrity = append(missingIntegrity, p.name+"@"+p.version)
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-NO-INTEGRITY", Title: "Tanpa integrity hash: " + p.name, Severity: secmodel.SevMedium,
				StandardRef: "OWASP A08:2025", Location: loc,
				Description: "Paket " + p.name + "@" + p.version + " tidak punya integrity hash — integritas unduhan tidak terverifikasi.",
				Remediation: "Jalankan ulang install dengan npm/yarn/pnpm terbaru agar integrity terisi.",
			})
		}
	}
	for name, vers := range versions {
		if len(vers) > 1 {
			var vs []string
			for v := range vers {
				vs = append(vs, v)
			}
			findings = append(findings, secmodel.SecurityFinding{
				ID: "LOCK-DUP-VERSION", Title: "Duplikasi versi: " + name + " (" + strings.Join(vs, ", ") + ")", Severity: secmodel.SevLow,
				StandardRef: "OWASP A03:2025",
				Location: &secmodel.FindingLocation{Field: name},
				EvidenceMasked: name + ": " + strings.Join(vs, ", "),
				Description: "Paket " + name + " terkunci pada " + itoa(len(vs)) + " versi berbeda — perbesar ukuran bundle dan risiko inkonsistensi.",
				Remediation: "Samakan versi " + name + " lewat overrides/resolutions.",
			})
		}
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "LOCK-CLEAN", Title: "Lockfile bersih dari temuan umum", Severity: secmodel.SevPass,
			Description: "Semua paket memakai HTTPS, punya integrity, dan tanpa duplikasi versi.",
			Remediation: "Tetap perbarui lockfile setiap rilis.",
		})
	}
	findings = capFindings(findings)
	pkgList := make([]any, 0, len(pkgs))
	for i, p := range pkgs {
		if i >= 500 {
			break
		}
		pkgList = append(pkgList, map[string]any{
			"name": p.name, "version": p.version, "resolved": p.resolved,
			"integrity": p.integrity, "dev": p.dev,
		})
	}
	meta := map[string]any{
		"kind": kind, "total": len(pkgs),
		"httpUrls": cappedStrings(httpURLs, 100),
		"missingIntegrity": cappedStrings(missingIntegrity, 100),
		"packages": pkgList,
	}
	return secmodel.NewReport("lockfile-audit", findings, meta)
}

// capFindings membatasi daftar temuan + satu info ringkasan bila dipangkas.
func capFindings(in []secmodel.SecurityFinding) []secmodel.SecurityFinding {
	if len(in) <= lockMaxFindings {
		return in
	}
	rest := len(in) - lockMaxFindings
	out := append([]secmodel.SecurityFinding{}, in[:lockMaxFindings]...)
	out = append(out, secmodel.SecurityFinding{
		ID: "LOCK-TRUNCATED", Title: "… dan " + itoa(rest) + " temuan serupa lainnya",
		Severity: secmodel.SevInfo,
		Description: "Daftar temuan dibatasi " + itoa(lockMaxFindings) + " entri agar laporan tetap ringan; perbaiki temuan di atas lalu audit ulang.",
		Remediation: "Unduh laporan JSON/CSV untuk daftar lengkap.",
	})
	return out
}

func cappedStrings(in []string, n int) []string {
	if len(in) <= n {
		return in
	}
	return in[:n]
}
