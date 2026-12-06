package seccore

import (
	"bytes"
	"compress/flate"
	"encoding/base64"
	"strings"
	"testing"
	"time"
)

func samlFixture(nb, noa time.Time, signed bool) string {
	sig := ""
	if signed {
		sig = `<ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:SignedInfo><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><ds:Reference URI="#_assert1"><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/></ds:Reference></ds:SignedInfo><ds:SignatureValue>AAAA</ds:SignatureValue></ds:Signature>`
	}
	f := func(t time.Time) string { return t.UTC().Format(time.RFC3339) }
	return `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_resp1" Version="2.0" IssueInstant="` + f(time.Now()) + `" Destination="https://sp.contoh.com/acs">` +
		`<saml:Issuer>https://idp.contoh.com/metadata</saml:Issuer>` +
		`<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>` +
		`<saml:Assertion ID="_assert1" Version="2.0" IssueInstant="` + f(time.Now()) + `">` +
		`<saml:Issuer>https://idp.contoh.com/metadata</saml:Issuer>` + sig +
		`<saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">aris@contoh.com</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="` + f(noa) + `" Recipient="https://sp.contoh.com/acs"/></saml:SubjectConfirmation></saml:Subject>` +
		`<saml:Conditions NotBefore="` + f(nb) + `" NotOnOrAfter="` + f(noa) + `"><saml:AudienceRestriction><saml:Audience>https://sp.contoh.com/metadata</saml:Audience></saml:AudienceRestriction></saml:Conditions>` +
		`<saml:AuthnStatement AuthnInstant="` + f(time.Now()) + `"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement>` +
		`<saml:AttributeStatement><saml:Attribute Name="email"><saml:AttributeValue>aris@contoh.com</saml:AttributeValue></saml:Attribute><saml:Attribute Name="role"><saml:AttributeValue>admin</saml:AttributeValue></saml:Attribute></saml:AttributeStatement>` +
		`</saml:Assertion></samlp:Response>`
}

func TestInspectSAMLSigned(t *testing.T) {
	now := time.Now()
	rep, err := InspectSAML([]byte(samlFixture(now.Add(-5*time.Minute), now.Add(5*time.Minute), true)), map[string]any{})
	if err != nil {
		t.Fatalf("InspectSAML gagal: %v", err)
	}
	if rep.Metadata["encoding"] != "xml" {
		t.Errorf("encoding = %v, mau xml", rep.Metadata["encoding"])
	}
	if rep.Metadata["issuer"] != "https://idp.contoh.com/metadata" {
		t.Errorf("issuer = %v", rep.Metadata["issuer"])
	}
	if rep.Metadata["audience"] != "https://sp.contoh.com/metadata" {
		t.Errorf("audience = %v", rep.Metadata["audience"])
	}
	masked := rep.Metadata["nameIDMasked"].(string)
	if strings.Contains(masked, "aris@contoh.com") {
		t.Errorf("NameID mentah bocor di metadata: %q", masked)
	}
	if !strings.Contains(masked, "a***@contoh.com") {
		t.Errorf("NameID tidak tersamar dengan benar: %q", masked)
	}
	if rep.Metadata["hasSignature"] != true {
		t.Error("tanda tangan tidak terdeteksi")
	}
	// Ada info "tidak terenkripsi" — wajar; tidak boleh ada high/critical.
	for _, f := range rep.Findings {
		if f.Severity == "critical" || f.Severity == "high" {
			t.Errorf("respons bertanda tangan bersih malah punya temuan %s: %s", f.ID, f.Title)
		}
	}
	pretty, _ := rep.Metadata["prettyXml"].(string)
	if !strings.Contains(pretty, "<samlp:Response") && !strings.Contains(pretty, "Response") {
		t.Error("prettyXml tidak berisi dokumen")
	}
}

func TestInspectSAMLBase64(t *testing.T) {
	now := time.Now()
	raw := samlFixture(now.Add(-5*time.Minute), now.Add(5*time.Minute), true)
	enc := base64.StdEncoding.EncodeToString([]byte(raw))
	rep, err := InspectSAML([]byte(enc), map[string]any{})
	if err != nil {
		t.Fatalf("InspectSAML base64 gagal: %v", err)
	}
	if rep.Metadata["encoding"] != "base64" {
		t.Errorf("encoding = %v, mau base64", rep.Metadata["encoding"])
	}
}

func TestInspectSAMLDeflate(t *testing.T) {
	now := time.Now()
	raw := samlFixture(now.Add(-5*time.Minute), now.Add(5*time.Minute), true)
	var buf bytes.Buffer
	w, _ := flate.NewWriter(&buf, flate.DefaultCompression)
	_, _ = w.Write([]byte(raw))
	_ = w.Close()
	enc := base64.StdEncoding.EncodeToString(buf.Bytes())
	rep, err := InspectSAML([]byte(enc), map[string]any{})
	if err != nil {
		t.Fatalf("InspectSAML base64+deflate gagal: %v", err)
	}
	if rep.Metadata["encoding"] != "base64+deflate" {
		t.Errorf("encoding = %v, mau base64+deflate", rep.Metadata["encoding"])
	}
}

func TestInspectSAMLFlateBomb(t *testing.T) {
	// 3 MB XML yang sangat kompresibel -> deflate ~3 KB; harus ditolak.
	big := "<Response>" + strings.Repeat("A", 3*1024*1024) + "</Response>"
	var buf bytes.Buffer
	w, _ := flate.NewWriter(&buf, flate.BestCompression)
	_, _ = w.Write([]byte(big))
	_ = w.Close()
	enc := base64.StdEncoding.EncodeToString(buf.Bytes())
	if _, err := InspectSAML([]byte(enc), map[string]any{}); err == nil {
		t.Error("flate bomb (>2 MB terdekompresi) mestinya ditolak")
	} else if !strings.Contains(err.Error(), "2 MB") {
		t.Errorf("pesan error tidak menyebut batas 2 MB: %v", err)
	}
}

func TestInspectSAMLDoctypeRejected(t *testing.T) {
	doc := `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe "pwned">]><samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"><saml:Issuer>x</saml:Issuer></samlp:Response>`
	if _, err := InspectSAML([]byte(doc), map[string]any{}); err == nil {
		t.Error("dokumen dengan <!DOCTYPE/<!ENTITY mestinya ditolak")
	}
}

func TestInspectSAMLUnsignedExpired(t *testing.T) {
	now := time.Now()
	rep, err := InspectSAML([]byte(samlFixture(now.Add(-20*time.Minute), now.Add(-10*time.Minute), false)), map[string]any{})
	if err != nil {
		t.Fatalf("InspectSAML gagal: %v", err)
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	if !ids["SAML-NO-SIGNATURE"] {
		t.Error("respons tanpa tanda tangan tidak terdeteksi")
	}
	if !ids["SAML-EXPIRED"] {
		t.Error("assertion kedaluwarsa tidak terdeteksi")
	}
}

func TestInspectSAMLInvalid(t *testing.T) {
	if _, err := InspectSAML([]byte("bukan xml maupun base64 !!!"), map[string]any{}); err == nil {
		t.Error("input tidak valid mestinya error")
	}
	if _, err := InspectSAML([]byte("<html><body>hi</body></html>"), map[string]any{}); err == nil {
		t.Error("XML bukan SAML mestinya error")
	}
}
