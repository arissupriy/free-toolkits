// #159 SBOM Auditor (Jebakan 8).
//
// CycloneDX 1.4–1.7 (JSON/XML) via cyclonedx-go v0.12.0; SPDX 2.1–2.3
// (JSON/Tag-Value) via spdx/tools-golang v0.5.7; SPDX 3.0 via parser
// JSON-LD kustom (~120 baris) — JANGAN pin v0.6.0-rc4. Temuan: lisensi
// hilang/copyleft, tanpa hash/PURL, hash lemah (MD5/SHA-1), duplikat.
package seccore

import (
	"bytes"
	"encoding/json"
	"strings"

	"github.com/CycloneDX/cyclonedx-go"
	spdxjson "github.com/spdx/tools-golang/json"
	"github.com/spdx/tools-golang/spdx/v2/common"
	spdxtv "github.com/spdx/tools-golang/tagvalue"

	"fee-toolkits/wasm/pkg/secmodel"
)

type sbomComponent struct {
	name     string
	version  string
	typ      string
	licenses []string
	hashes   []sbomHash
	purl     string
	supplier string
}

type sbomHash struct {
	alg   string
	value string
}

var copyleftLicenses = []string{
	"GPL-", "AGPL-", "LGPL-", "MPL-", "EPL-", "CDDL-", "EUPL-",
	"CC-BY-SA", "GFDL-", "OSL-", "CPL-",
}

func isCopyleft(lic string) bool {
	up := strings.ToUpper(lic)
	for _, p := range copyleftLicenses {
		if strings.Contains(up, p) {
			return true
		}
	}
	return false
}

// detectSBOMFormat mengenali format dari isi (bukan ekstensi).
func detectSBOMFormat(input []byte) string {
	t := bytes.TrimSpace(input)
	if len(t) == 0 {
		return ""
	}
	if t[0] == '<' {
		return "cyclonedx-xml"
	}
	if t[0] == '{' {
		var head map[string]json.RawMessage
		if json.Unmarshal(t, &head) != nil {
			return ""
		}
		if _, ok := head["bomFormat"]; ok {
			return "cyclonedx-json"
		}
		if _, ok := head["spdxVersion"]; ok {
			return "spdx-2-json"
		}
		if ctx, ok := head["@context"]; ok {
			var ctxStr string
			if json.Unmarshal(ctx, &ctxStr) == nil && strings.Contains(ctxStr, "spdx.org/rdf/3.") {
				return "spdx-3-jsonld"
			}
			// @context bisa berupa array/objek — cek mentah.
			if strings.Contains(string(ctx), "spdx.org/rdf/3.") {
				return "spdx-3-jsonld"
			}
		}
		return ""
	}
	if bytes.Contains(t, []byte("SPDXVersion:")) {
		return "spdx-2-tagvalue"
	}
	return ""
}

func flattenCycloneDX(bom *cyclonedx.BOM) []sbomComponent {
	var out []sbomComponent
	if bom.Components == nil {
		return out
	}
	var walk func(comps []cyclonedx.Component)
	walk = func(comps []cyclonedx.Component) {
		for _, c := range comps {
			sc := sbomComponent{name: c.Name, version: c.Version, typ: string(c.Type), purl: c.PackageURL}
			if c.Licenses != nil {
				for _, lc := range *c.Licenses {
					if lc.License != nil {
						if lc.License.ID != "" {
							sc.licenses = append(sc.licenses, lc.License.ID)
						} else if lc.License.Name != "" {
							sc.licenses = append(sc.licenses, lc.License.Name)
						}
					} else if lc.Expression != "" {
						sc.licenses = append(sc.licenses, lc.Expression)
					}
				}
			}
			if c.Hashes != nil {
				for _, h := range *c.Hashes {
					sc.hashes = append(sc.hashes, sbomHash{alg: string(h.Algorithm), value: h.Value})
				}
			}
			out = append(out, sc)
			if c.Components != nil {
				walk(*c.Components)
			}
		}
	}
	walk(*bom.Components)
	return out
}

// parseSPDX3JSONLD membaca SPDX 3.0 JSON-LD secara defensif: field bisa
// string atau objek, @type bisa string atau array.
func parseSPDX3JSONLD(input []byte) ([]sbomComponent, string, error) {
	var doc map[string]any
	if err := json.Unmarshal(input, &doc); err != nil {
		return nil, "", validationFailed("Dokumen SPDX 3.0 tidak dapat diurai sebagai JSON-LD.")
	}
	graph, _ := doc["@graph"].([]any)
	var out []sbomComponent
	for _, el := range graph {
		m, ok := el.(map[string]any)
		if !ok {
			continue
		}
		if !typeHas(m["@type"], "software_Package") && !typeHas(m["type"], "software_Package") {
			continue
		}
		sc := sbomComponent{
			name:     strVal(m["name"]),
			version:  strVal(m["packageVersion"]),
			supplier: supplierName(m["packageSupplier"]),
			purl:     purlFromExternalIDs(m["externalIdentifiers"]),
		}
		if dl := strVal(m["downloadLocation"]); dl != "" {
			sc.supplier = firstNonEmpty(sc.supplier, "")
			_ = dl
		}
		for _, key := range []string{"hasDeclaredLicense", "hasConcludedLicense"} {
			if lic := licenseFromSPDX3(m[key]); lic != "" {
				sc.licenses = append(sc.licenses, lic)
			}
		}
		if vu, ok := m["verifiedUsing"].([]any); ok {
			for _, v := range vu {
				vm, ok := v.(map[string]any)
				if !ok {
					continue
				}
				alg := strVal(vm["algorithm"])
				if alg == "" {
					alg = strVal(vm["hashAlgorithm"])
				}
				val := strVal(vm["hashValue"])
				if val != "" {
					sc.hashes = append(sc.hashes, sbomHash{alg: alg, value: val})
				}
			}
		}
		if sc.name != "" {
			out = append(out, sc)
		}
	}
	ver := ""
	if ctx, ok := doc["@context"].(string); ok {
		ver = ctx
	}
	return out, ver, nil
}

func typeHas(v any, want string) bool {
	switch t := v.(type) {
	case string:
		return strings.Contains(t, want)
	case []any:
		for _, e := range t {
			if s, ok := e.(string); ok && strings.Contains(s, want) {
				return true
			}
		}
	}
	return false
}

func strVal(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

func firstNonEmpty(a, b string) string {
	if a != "" {
		return a
	}
	return b
}

func supplierName(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case map[string]any:
		return strVal(t["name"])
	}
	return ""
}

func purlFromExternalIDs(v any) string {
	arr, ok := v.([]any)
	if !ok {
		return ""
	}
	for _, e := range arr {
		m, ok := e.(map[string]any)
		if !ok {
			continue
		}
		if strings.EqualFold(strVal(m["externalIdentifierType"]), "package-url") {
			return strVal(m["identifier"])
		}
	}
	return ""
}

// licenseFromSPDX3 mengekstrak lisensi dari hasDeclaredLicense /
// hasConcludedLicense (string, objek licenseExpression/licenseId, atau
// array berisi keduanya).
func licenseFromSPDX3(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case map[string]any:
		if s := strVal(t["licenseExpression"]); s != "" {
			return s
		}
		if s := strVal(t["licenseId"]); s != "" {
			return s
		}
		if s := strVal(t["name"]); s != "" {
			return s
		}
	case []any:
		var parts []string
		for _, e := range t {
			if s := licenseFromSPDX3(e); s != "" {
				parts = append(parts, s)
			}
		}
		return strings.Join(parts, " AND ")
	}
	return ""
}

// AuditSBOM menjalankan audit #159.
func AuditSBOM(input []byte, opts map[string]any) (secmodel.SecAuditReport, error) {
	if len(bytes.TrimSpace(input)) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau jatuhkan berkas SBOM (CycloneDX/SPDX) untuk diaudit.")
	}
	format := detectSBOMFormat(input)
	if format == "" {
		return secmodel.SecAuditReport{}, validationFailed("Format SBOM tidak dikenali — dukung CycloneDX 1.4–1.7 (JSON/XML), SPDX 2.1–2.3 (JSON/Tag-Value), dan SPDX 3.0 (JSON-LD).")
	}
	var comps []sbomComponent
	var specVersion string
	switch format {
	case "cyclonedx-json", "cyclonedx-xml":
		bomFormat := cyclonedx.BOMFileFormatJSON
		if format == "cyclonedx-xml" {
			bomFormat = cyclonedx.BOMFileFormatXML
		}
		var bom cyclonedx.BOM
		if err := cyclonedx.NewBOMDecoder(bytes.NewReader(input), bomFormat).Decode(&bom); err != nil {
			return secmodel.SecAuditReport{}, validationFailed("Dokumen CycloneDX tidak dapat diurai: " + truncate(err.Error(), 200))
		}
		specVersion = bom.SpecVersion.String()
		comps = flattenCycloneDX(&bom)
	case "spdx-2-json":
		doc, err := spdxjson.Read(bytes.NewReader(input))
		if err != nil {
			return secmodel.SecAuditReport{}, validationFailed("Dokumen SPDX 2.x (JSON) tidak dapat diurai: " + truncate(err.Error(), 200))
		}
		specVersion = doc.SPDXVersion
		for _, p := range doc.Packages {
			sc := sbomComponent{name: p.PackageName, version: p.PackageVersion, supplier: supplierString(p.PackageSupplier)}
			if p.PackageLicenseConcluded != "" {
				sc.licenses = append(sc.licenses, p.PackageLicenseConcluded)
			}
			if p.PackageLicenseDeclared != "" && p.PackageLicenseDeclared != p.PackageLicenseConcluded {
				sc.licenses = append(sc.licenses, p.PackageLicenseDeclared)
			}
			for _, c := range p.PackageChecksums {
				sc.hashes = append(sc.hashes, sbomHash{alg: string(c.Algorithm), value: c.Value})
			}
			comps = append(comps, sc)
		}
	case "spdx-2-tagvalue":
		doc, err := spdxtv.Read(bytes.NewReader(input))
		if err != nil {
			return secmodel.SecAuditReport{}, validationFailed("Dokumen SPDX 2.x (Tag-Value) tidak dapat diurai: " + truncate(err.Error(), 200))
		}
		specVersion = doc.SPDXVersion
		for _, p := range doc.Packages {
			sc := sbomComponent{name: p.PackageName, version: p.PackageVersion, supplier: supplierString(p.PackageSupplier)}
			if p.PackageLicenseConcluded != "" {
				sc.licenses = append(sc.licenses, p.PackageLicenseConcluded)
			}
			if p.PackageLicenseDeclared != "" && p.PackageLicenseDeclared != p.PackageLicenseConcluded {
				sc.licenses = append(sc.licenses, p.PackageLicenseDeclared)
			}
			for _, c := range p.PackageChecksums {
				sc.hashes = append(sc.hashes, sbomHash{alg: string(c.Algorithm), value: c.Value})
			}
			comps = append(comps, sc)
		}
	case "spdx-3-jsonld":
		var err error
		var ver string
		comps, ver, err = parseSPDX3JSONLD(input)
		if err != nil {
			return secmodel.SecAuditReport{}, err
		}
		specVersion = ver
	}
	if len(comps) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tidak ada komponen ditemukan di SBOM ini.")
	}
	return auditSBOMComponents(comps, format, specVersion), nil
}

func supplierString(s *common.Supplier) string {
	if s == nil {
		return ""
	}
	return s.Supplier
}

func auditSBOMComponents(comps []sbomComponent, format, specVersion string) secmodel.SecAuditReport {
	var findings []secmodel.SecurityFinding
	licCount := map[string]any{}
	seen := map[string]int{}
	var missingLic, copyleftN, noHash, noPurl int
	for _, c := range comps {
		key := strings.ToLower(c.name) + "@" + c.version
		seen[key]++
		lic := strings.Join(c.licenses, " AND ")
		if lic == "" || strings.EqualFold(lic, "NOASSERTION") || strings.EqualFold(lic, "NONE") {
			missingLic++
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SBOM-NO-LICENSE", Title: "Komponen tanpa lisensi: " + c.name, Severity: secmodel.SevHigh,
				StandardRef: "OWASP A03:2025",
				Location: &secmodel.FindingLocation{Field: c.name + "@" + c.version},
				Description: "Komponen " + c.name + "@" + c.version + " tidak menyatakan lisensi — risiko hukum saat mendistribusikan.",
				Remediation: "Tambahkan lisensi (atau LicenseRef) untuk komponen ini di SBOM.",
			})
		} else {
			for _, l := range c.licenses {
				licCount[l] = toInt(licCount[l]) + 1
				if isCopyleft(l) {
					copyleftN++
					findings = append(findings, secmodel.SecurityFinding{
						ID: "SBOM-COPYLEFT", Title: "Lisensi copyleft: " + l + " (" + c.name + ")", Severity: secmodel.SevMedium,
						StandardRef: "OWASP A03:2025",
						Location: &secmodel.FindingLocation{Field: c.name + "@" + c.version},
						EvidenceMasked: l,
						Description: "Lisensi " + l + " mewajibkan keterbukaan kode turunan dalam kondisi tertentu — tinjau sebelum memakai " + c.name + " di produk tertutup.",
						Remediation: "Konsultasikan kebijakan lisensi perusahaan untuk lisensi copyleft.",
					})
					break
				}
			}
		}
		if len(c.hashes) == 0 {
			noHash++
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SBOM-NO-HASH", Title: "Komponen tanpa hash integritas: " + c.name, Severity: secmodel.SevLow,
				StandardRef: "OWASP A08:2025",
				Location: &secmodel.FindingLocation{Field: c.name + "@" + c.version},
				Description: "Tidak ada hash (SHA-256/512) untuk memverifikasi integritas " + c.name + "@" + c.version + ".",
				Remediation: "Tambahkan hash pada komponen SBOM.",
			})
		} else {
			for _, h := range c.hashes {
				alg := strings.ToUpper(strings.ReplaceAll(h.alg, "-", ""))
				if alg == "MD5" || alg == "SHA1" {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "SBOM-WEAK-HASH", Title: "Hash lemah (" + h.alg + "): " + c.name, Severity: secmodel.SevMedium,
						StandardRef: "OWASP A02:2025",
						Location: &secmodel.FindingLocation{Field: c.name + "@" + c.version},
						EvidenceMasked: h.alg,
						Description: "Hash " + h.alg + " sudah tidak aman untuk verifikasi integritas (collision).",
						Remediation: "Ganti dengan SHA-256 atau SHA-512.",
					})
					break
				}
			}
		}
		if c.purl == "" {
			noPurl++
		}
	}
	for key, n := range seen {
		if n > 1 {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SBOM-DUPLICATE", Title: "Duplikat komponen: " + key, Severity: secmodel.SevLow,
				StandardRef: "OWASP A03:2025",
				Location: &secmodel.FindingLocation{Field: key},
				EvidenceMasked: key + " × " + itoa(n),
				Description: "Komponen " + key + " muncul " + itoa(n) + " kali di SBOM — kemungkinan duplikasi entri.",
				Remediation: "Hapus entri duplikat dari SBOM.",
			})
		}
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SBOM-CLEAN", Title: "SBOM bersih dari temuan umum", Severity: secmodel.SevPass,
			Description: "Semua komponen menyatakan lisensi dan hash integritas.",
			Remediation: "Tetap perbarui SBOM setiap rilis.",
		})
	}
	// Daftar komponen untuk UI (dibatasi 500 agar laporan tetap ringan).
	capped := comps
	if len(capped) > 500 {
		capped = capped[:500]
	}
	compList := make([]any, 0, len(capped))
	for _, c := range capped {
		var hashes []string
		for _, h := range c.hashes {
			hashes = append(hashes, h.alg+":"+truncate(h.value, 16))
		}
		compList = append(compList, map[string]any{
			"name": c.name, "version": c.version, "type": c.typ,
			"licenses": strings.Join(c.licenses, " AND "),
			"hashes":   hashes, "purl": c.purl, "supplier": c.supplier,
		})
	}
	meta := map[string]any{
		"format": format, "specVersion": specVersion, "total": len(comps),
		"licenses": licCount, "missingLicense": missingLic,
		"copyleft": copyleftN, "noHash": noHash, "noPurl": noPurl,
		"components": compList,
	}
	return secmodel.NewReport("sbom-audit", findings, meta)
}

func toInt(v any) int {
	if i, ok := v.(int); ok {
		return i
	}
	return 0
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	digits := "0123456789"
	var out []byte
	for n > 0 {
		out = append([]byte{digits[n%10]}, out...)
		n /= 10
	}
	return string(out)
}
