package seccore

import (
	"strings"
	"testing"
)

const sbomCycloneJSON = `{"bomFormat":"CycloneDX","specVersion":"1.6","version":1,"components":[
{"type":"library","bom-ref":"lodash","name":"lodash","version":"4.17.21","purl":"pkg:npm/lodash@4.17.21","licenses":[{"license":{"id":"MIT"}}],"hashes":[{"alg":"SHA-256","content":"aabbccddeeff00112233445566778899"}]},
{"type":"library","bom-ref":"leftpad","name":"leftpad","version":"1.3.0","licenses":[{"license":{"id":"GPL-3.0-only"}}]},
{"type":"library","bom-ref":"lodash-dup","name":"lodash","version":"4.17.21","licenses":[{"license":{"id":"MIT"}}]}
]}`

const sbomCycloneXML = `<?xml version="1.0" encoding="UTF-8"?>
<bom xmlns="http://cyclonedx.org/schema/bom/1.6" serialNumber="urn:uuid:1" version="1">
<components><component type="library" bom-ref="x"><name>express</name><version>4.18.2</version><licenses><license><id>MIT</id></license></licenses><hashes><hash alg="SHA-512">00112233</hash></hashes><purl>pkg:npm/express@4.18.2</purl></component></components>
</bom>`

const sbomSPDX23JSON = `{"spdxVersion":"SPDX-2.3","dataLicense":"CC0-1.0","SPDXID":"SPDXRef-DOCUMENT","name":"test-doc","documentNamespace":"https://contoh.com/spdx/test","creationInfo":{"creators":["Tool: test-1.0"],"created":"2026-12-06T00:00:00Z"},"packages":[
{"name":"lodash","SPDXID":"SPDXRef-Package-lodash","versionInfo":"4.17.21","downloadLocation":"NOASSERTION","licenseConcluded":"MIT","licenseDeclared":"MIT","checksums":[{"algorithm":"SHA256","checksumValue":"aabbcc"}]},
{"name":"leftpad","SPDXID":"SPDXRef-Package-leftpad","versionInfo":"1.3.0","downloadLocation":"NOASSERTION","licenseConcluded":"GPL-3.0-only","licenseDeclared":"GPL-3.0-only"}
]}`

const sbomSPDXTagValue = `SPDXVersion: SPDX-2.3
DataLicense: CC0-1.0
SPDXID: SPDXRef-DOCUMENT
DocumentName: test-doc
DocumentNamespace: https://contoh.com/spdx/test
Creator: Tool: test-1.0
Created: 2026-12-06T00:00:00Z

PackageName: lodash
SPDXID: SPDXRef-Package-lodash
PackageVersion: 4.17.21
PackageDownloadLocation: NOASSERTION
PackageLicenseConcluded: MIT
PackageLicenseDeclared: MIT
PackageChecksum: SHA256: aabbcc
`

const sbomSPDX3JSONLD = `{"@context":"https://spdx.org/rdf/3.0.1/spdx-context.jsonld","@graph":[
{"@type":"software_Package","@id":"https://contoh.com/pkg/lodash","name":"lodash","packageVersion":"4.17.21","downloadLocation":"https://registry.npmjs.org/lodash","hasConcludedLicense":{"@type":"simpleLicensing_LicenseExpression","licenseExpression":"MIT"},"verifiedUsing":[{"algorithm":"SHA256","hashValue":"aabbcc"}]},
{"@type":"software_Package","name":"leftpad","packageVersion":"1.3.0","hasDeclaredLicense":{"licenseId":"GPL-3.0-only"}}
]}`

func TestAuditSBOMCycloneDXJSON(t *testing.T) {
	rep, err := AuditSBOM([]byte(sbomCycloneJSON), map[string]any{})
	if err != nil {
		t.Fatalf("AuditSBOM gagal: %v", err)
	}
	if rep.Metadata["total"] != 3 {
		t.Errorf("total = %v, mau 3", rep.Metadata["total"])
	}
	if rep.Metadata["format"] != "cyclonedx-json" {
		t.Errorf("format = %v, mau cyclonedx-json", rep.Metadata["format"])
	}
	find := func(id string) bool {
		for _, f := range rep.Findings {
			if f.ID == id {
				return true
			}
		}
		return false
	}
	if !find("SBOM-COPYLEFT") {
		t.Error("lisensi GPL-3.0-only (copyleft) tidak terdeteksi")
	}
	if !find("SBOM-NO-HASH") {
		t.Error("komponen tanpa hash tidak terdeteksi")
	}
	if !find("SBOM-DUPLICATE") {
		t.Error("duplikat lodash@4.17.21 tidak terdeteksi")
	}
	if find("SBOM-NO-LICENSE") {
		t.Error("temuan lisensi hilang tidak semestinya muncul")
	}
}

func TestAuditSBOMCycloneDXXML(t *testing.T) {
	rep, err := AuditSBOM([]byte(sbomCycloneXML), map[string]any{})
	if err != nil {
		t.Fatalf("AuditSBOM XML gagal: %v", err)
	}
	if rep.Metadata["total"] != 1 {
		t.Errorf("total = %v, mau 1", rep.Metadata["total"])
	}
	if rep.Metadata["format"] != "cyclonedx-xml" {
		t.Errorf("format = %v, mau cyclonedx-xml", rep.Metadata["format"])
	}
}

func TestAuditSBOMSPDX23JSON(t *testing.T) {
	rep, err := AuditSBOM([]byte(sbomSPDX23JSON), map[string]any{})
	if err != nil {
		t.Fatalf("AuditSBOM SPDX 2.3 JSON gagal: %v", err)
	}
	if rep.Metadata["total"] != 2 {
		t.Errorf("total = %v, mau 2", rep.Metadata["total"])
	}
	if rep.Metadata["format"] != "spdx-2-json" {
		t.Errorf("format = %v, mau spdx-2-json", rep.Metadata["format"])
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "SBOM-COPYLEFT" {
			found = true
		}
	}
	if !found {
		t.Error("copyleft GPL-3.0-only di SPDX 2.3 tidak terdeteksi")
	}
}

func TestAuditSBOMSPDXTagValue(t *testing.T) {
	rep, err := AuditSBOM([]byte(sbomSPDXTagValue), map[string]any{})
	if err != nil {
		t.Fatalf("AuditSBOM SPDX tag-value gagal: %v", err)
	}
	if rep.Metadata["total"] != 1 {
		t.Errorf("total = %v, mau 1", rep.Metadata["total"])
	}
	if rep.Metadata["format"] != "spdx-2-tagvalue" {
		t.Errorf("format = %v, mau spdx-2-tagvalue", rep.Metadata["format"])
	}
}

func TestAuditSBOMSPDX3JSONLD(t *testing.T) {
	rep, err := AuditSBOM([]byte(sbomSPDX3JSONLD), map[string]any{})
	if err != nil {
		t.Fatalf("AuditSBOM SPDX 3.0 gagal: %v", err)
	}
	if rep.Metadata["total"] != 2 {
		t.Errorf("total = %v, mau 2", rep.Metadata["total"])
	}
	if rep.Metadata["format"] != "spdx-3-jsonld" {
		t.Errorf("format = %v, mau spdx-3-jsonld", rep.Metadata["format"])
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "SBOM-COPYLEFT" && strings.Contains(f.Title, "GPL-3.0-only") {
			found = true
		}
	}
	if !found {
		t.Error("copyleft GPL-3.0-only di SPDX 3.0 JSON-LD tidak terdeteksi")
	}
}

func TestAuditSBOMInvalid(t *testing.T) {
	if _, err := AuditSBOM([]byte("halo dunia"), map[string]any{}); err == nil {
		t.Error("input bukan SBOM mestinya error")
	}
	if _, err := AuditSBOM([]byte(`{"bomFormat":"CycloneDX","specVersion":"1.6","version":1,"components":[]}`), map[string]any{}); err == nil {
		t.Error("SBOM tanpa komponen mestinya error")
	}
}
