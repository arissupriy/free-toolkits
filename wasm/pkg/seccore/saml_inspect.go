// #164 SAML 2.0 XML Decoder & Inspector (Jebakan 6).
//
// Input: XML mentah, Base64, atau Base64+deflate (HTTP-Redirect binding).
// Keamanan: dekompresi dibatasi io.LimitReader 2 MB (anti flate bomb);
// <!DOCTYPE / <!ENTITY ditolak sebelum parse (anti Billion Laughs);
// encoding/xml tidak memperluas entitas eksternal. Tanda tangan HANYA
// dilaporkan keberadaannya — TIDAK diverifikasi kriptografis (dinyatakan
// jujur di UI). NameID tersamar default; nilai atribut TIDAK masuk laporan.
package seccore

import (
	"bytes"
	"compress/flate"
	"encoding/base64"
	"encoding/xml"
	"errors"
	"io"
	"net/url"
	"strings"
	"time"

	"fee-toolkits/wasm/pkg/secmodel"
)

const samlMaxDecompressed = 2 * 1024 * 1024 // batas keras hasil deflate
const samlMaxPretty = 200 * 1024            // batas XML terformat di metadata

// decodeSAMLInput mengembalikan XML mentah + nama encoding yang terdeteksi.
func decodeSAMLInput(input []byte) ([]byte, string, error) {
	t := bytes.TrimSpace(input)
	if len(t) == 0 {
		return nil, "", validationFailed("Tempel respons SAML (XML, Base64, atau Base64+deflate) untuk diperiksa.")
	}
	if len(t) > 0 && t[0] == '<' {
		return t, "xml", nil
	}
	// Base64 dulu (StdEncoding memakai '+' yang sah — JANGAN URL-decode
	// sebelum mencoba, karena QueryUnescape mengubah '+' menjadi spasi).
	candidate := string(t)
	raw, err := tryBase64(candidate)
	if err != nil {
		// Baru coba URL-decode (redirect binding yang URL-encoded).
		if un, uerr := url.QueryUnescape(candidate); uerr == nil && un != candidate {
			raw, err = tryBase64(un)
		}
	}
	if err != nil {
		return nil, "", validationFailed("Input bukan XML maupun Base64 yang valid.")
	}
	if len(raw) > 0 && raw[0] == '<' {
		return raw, "base64", nil
	}
	// Coba raw deflate (flate, bukan zlib/gzip).
	out, err := inflateLimited(raw)
	if err != nil {
		return nil, "", err
	}
	if len(out) > 0 && out[0] == '<' {
		return out, "base64+deflate", nil
	}
	return nil, "", validationFailed("Hasil decode bukan dokumen XML SAML.")
}

func tryBase64(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	for _, enc := range []*base64.Encoding{base64.StdEncoding, base64.RawURLEncoding, base64.URLEncoding, base64.RawStdEncoding} {
		if b, err := enc.DecodeString(s); err == nil {
			return b, nil
		}
	}
	return nil, errors.New("bukan Base64")
}

// inflateLimited mendekompresi raw flate dengan batas keras 2 MB.
func inflateLimited(raw []byte) ([]byte, error) {
	r := flate.NewReader(bytes.NewReader(raw))
	defer r.Close()
	limited := io.LimitReader(r, samlMaxDecompressed+1)
	out, err := io.ReadAll(limited)
	if err != nil {
		return nil, validationFailed("Gagal mendekompresi (bukan data deflate yang valid).")
	}
	if len(out) > samlMaxDecompressed {
		return nil, validationFailed("Hasil dekompresi melebihi batas 2 MB — ditolak sebagai kemungkinan flate bomb.")
	}
	return out, nil
}

func containsForbiddenDecl(xmlBytes []byte) bool {
	low := bytes.ToLower(xmlBytes)
	return bytes.Contains(low, []byte("<!doctype")) || bytes.Contains(low, []byte("<!entity"))
}

type samlInfo struct {
	issuer         string
	nameID         string
	nameIDFormat   string
	audience       string
	notBefore      string
	notOnOrAfter   string
	statusCode     string
	hasSignature   bool
	sigMethod      string
	digestMethod   string
	encrypted      bool
	assertions     int
	attributes     []samlAttr
	authnInstant   string
	destination    string
	responseID     string
	issueInstant   string
}

type samlAttr struct {
	name       string
	valueCount int
}

// parseSAMLXML mengurai XML SAML lewat token stream encoding/xml.
func parseSAMLXML(xmlBytes []byte) (*samlInfo, error) {
	if containsForbiddenDecl(xmlBytes) {
		return nil, validationFailed("Dokumen ditolak: mengandung <!DOCTYPE atau <!ENTITY (risiko Billion Laughs / XXE).")
	}
	dec := xml.NewDecoder(bytes.NewReader(xmlBytes))
	info := &samlInfo{}
	var textBuf strings.Builder
	flushText := func() string {
		s := strings.TrimSpace(textBuf.String())
		textBuf.Reset()
		return s
	}
	for {
		tok, err := dec.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, validationFailed("XML SAML tidak dapat diurai: " + truncate(err.Error(), 200))
		}
		switch t := tok.(type) {
		case xml.Directive:
			return nil, validationFailed("Dokumen ditolak: mengandung deklarasi <!DOCTYPE/<!ENTITY.")
		case xml.StartElement:
			local := t.Name.Local
			textBuf.Reset()
			switch local {
			case "Response":
				info.responseID = attrVal(t.Attr, "ID")
				info.destination = attrVal(t.Attr, "Destination")
				info.issueInstant = attrVal(t.Attr, "IssueInstant")
			case "Assertion":
				info.assertions++
			case "EncryptedAssertion":
				info.encrypted = true
			case "Signature":
				info.hasSignature = true
			case "SignatureMethod":
				info.sigMethod = attrVal(t.Attr, "Algorithm")
			case "DigestMethod":
				info.digestMethod = attrVal(t.Attr, "Algorithm")
			case "StatusCode":
				if v := attrVal(t.Attr, "Value"); v != "" {
					info.statusCode = v
				}
			case "NameID":
				info.nameIDFormat = attrVal(t.Attr, "Format")
			case "Conditions":
				info.notBefore = attrVal(t.Attr, "NotBefore")
				info.notOnOrAfter = attrVal(t.Attr, "NotOnOrAfter")
			case "AuthnStatement":
				info.authnInstant = attrVal(t.Attr, "AuthnInstant")
			case "Attribute":
				info.attributes = append(info.attributes, samlAttr{name: attrVal(t.Attr, "Name")})
			case "AttributeValue":
				if len(info.attributes) > 0 {
					info.attributes[len(info.attributes)-1].valueCount++
				}
			}
		case xml.CharData:
			textBuf.Write([]byte(t))
		case xml.EndElement:
			local := t.Name.Local
			text := flushText()
			switch local {
			case "Issuer":
				if info.issuer == "" {
					info.issuer = text
				}
			case "NameID":
				info.nameID = text
			case "Audience":
				if info.audience == "" {
					info.audience = text
				}
			}
		}
	}
	if info.assertions == 0 && info.issuer == "" {
		return nil, validationFailed("Dokumen XML ini bukan respons SAML (tidak ada Assertion/Issuer).")
	}
	return info, nil
}

func attrVal(attrs []xml.Attr, name string) string {
	for _, a := range attrs {
		if a.Name.Local == name {
			return a.Value
		}
	}
	return ""
}

// prettyXML memformat ulang XML dengan indentasi (untuk viewer).
// Dibangun dari token stream; teks disisipkan apa adanya (UI me-render
// sebagai text node, bukan HTML).
func prettyXML(xmlBytes []byte) string {
	dec := xml.NewDecoder(bytes.NewReader(xmlBytes))
	var sb strings.Builder
	depth := 0
	indent := func() {
		for i := 0; i < depth; i++ {
			sb.WriteString("  ")
		}
	}
	var textBuf strings.Builder
	for {
		tok, err := dec.Token()
		if err != nil {
			break
		}
		switch t := tok.(type) {
		case xml.ProcInst:
			sb.WriteString("<?" + t.Target + " " + string(t.Inst) + "?>\n")
		case xml.StartElement:
			if strings.TrimSpace(textBuf.String()) != "" {
				sb.WriteString(strings.TrimSpace(textBuf.String()))
			}
			textBuf.Reset()
			sb.WriteString("\n")
			indent()
			sb.WriteString("<" + t.Name.Local)
			for _, a := range t.Attr {
				sb.WriteString(" " + a.Name.Local + `="` + a.Value + `"`)
			}
			sb.WriteString(">")
			depth++
		case xml.EndElement:
			depth--
			if depth < 0 {
				depth = 0
			}
			if strings.TrimSpace(textBuf.String()) != "" {
				sb.WriteString(strings.TrimSpace(textBuf.String()))
				textBuf.Reset()
				sb.WriteString("</" + t.Name.Local + ">")
			} else {
				textBuf.Reset()
				sb.WriteString("\n")
				indent()
				sb.WriteString("</" + t.Name.Local + ">")
			}
		case xml.CharData:
			textBuf.Write([]byte(t))
		}
	}
	out := strings.TrimSpace(sb.String())
	if len(out) > samlMaxPretty {
		out = out[:samlMaxPretty] + "\n<!-- … (dipotong, dokumen lebih dari 200 KB) -->"
	}
	return out
}

func maskNameID(v string) string {
	if strings.Contains(v, "@") {
		return maskEmail(v)
	}
	return maskSecret(v)
}

// InspectSAML menjalankan audit #164.
func InspectSAML(input []byte, opts map[string]any) (secmodel.SecAuditReport, error) {
	xmlBytes, encoding, err := decodeSAMLInput(input)
	if err != nil {
		return secmodel.SecAuditReport{}, err
	}
	info, err := parseSAMLXML(xmlBytes)
	if err != nil {
		return secmodel.SecAuditReport{}, err
	}
	var findings []secmodel.SecurityFinding
	maskedNameID := maskNameID(info.nameID)
	if info.issuer == "" {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NO-ISSUER", Title: "Issuer tidak ditemukan", Severity: secmodel.SevMedium,
			StandardRef: "SAML 2.0 Core §2.2",
			Description: "Respons SAML tanpa elemen Issuer — penerima tidak dapat memastikan siapa yang menerbitkan assertion ini.",
			Remediation: "Pastikan IdP menyertakan <Issuer> di Response dan Assertion.",
		})
	}
	if info.statusCode != "" && !strings.HasSuffix(info.statusCode, ":Success") {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-STATUS", Title: "Status respons bukan Success: " + info.statusCode, Severity: secmodel.SevHigh,
			StandardRef: "SAML 2.0 Core §3.2.2",
			EvidenceMasked: info.statusCode,
			Description: "IdP mengembalikan status " + info.statusCode + " — login gagal atau ditolak.",
			Remediation: "Periksa log IdP untuk alasan penolakan.",
		})
	}
	if !info.hasSignature {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NO-SIGNATURE", Title: "Respons/assertion tanpa tanda tangan digital", Severity: secmodel.SevHigh,
			StandardRef: "SAML 2.0 Core §5.4",
			Description: "Tidak ditemukan elemen <ds:Signature> — keaslian respons ini TIDAK dapat diverifikasi. Catatan: tool ini hanya memeriksa keberadaan tanda tangan, bukan memverifikasi kriptografisnya.",
			Remediation: "Minta IdP menandatangani Response atau Assertion (disarankan keduanya).",
		})
	} else {
		if strings.Contains(strings.ToLower(info.digestMethod), "sha1") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SAML-WEAK-DIGEST", Title: "Digest SHA-1 pada tanda tangan", Severity: secmodel.SevHigh,
				StandardRef: "OWASP A02:2025",
				EvidenceMasked: info.digestMethod,
				Description: "DigestMethod memakai SHA-1 yang sudah rusak (collision).",
				Remediation: "Ganti DigestMethod dengan SHA-256.",
			})
		}
		if strings.Contains(strings.ToLower(info.sigMethod), "sha1") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SAML-WEAK-SIG", Title: "SignatureMethod SHA-1", Severity: secmodel.SevHigh,
				StandardRef: "OWASP A02:2025",
				EvidenceMasked: info.sigMethod,
				Description: "SignatureMethod memakai RSA-SHA1 yang sudah tidak aman.",
				Remediation: "Ganti SignatureMethod dengan RSA-SHA256.",
			})
		}
	}
	now := time.Now()
	if info.notBefore == "" || info.notOnOrAfter == "" {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NO-CONDITIONS", Title: "Conditions tanpa batas waktu (NotBefore/NotOnOrAfter hilang)", Severity: secmodel.SevMedium,
			StandardRef: "SAML 2.0 Core §2.5.1",
			Description: "Assertion tanpa jendela waktu berlaku — assertion yang dicuri dapat dipakai ulang tanpa batas.",
			Remediation: "Sertakan NotBefore dan NotOnOrAfter dengan jendela sempit (±5 menit).",
		})
	} else {
		if noa, err := time.Parse(time.RFC3339, info.notOnOrAfter); err == nil && now.After(noa) {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SAML-EXPIRED", Title: "Assertion kedaluwarsa (NotOnOrAfter lewat)", Severity: secmodel.SevCritical,
				StandardRef: "SAML 2.0 Core §2.5.1",
				EvidenceMasked: "NotOnOrAfter: " + info.notOnOrAfter,
				Description: "Assertion ini kedaluwarsa pada " + info.notOnOrAfter + " — tidak boleh diterima lagi.",
				Remediation: "Minta assertion baru dari IdP.",
			})
		}
	}
	if info.audience == "" {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NO-AUDIENCE", Title: "Audience tidak ditemukan", Severity: secmodel.SevMedium,
			StandardRef: "SAML 2.0 Core §2.5.1.4",
			Description: "Tanpa Audience, assertion ini dapat dipakai ulang di service provider lain (token confusion).",
			Remediation: "Sertakan <Audience> berisi entityID service provider Anda.",
		})
	}
	if !info.encrypted {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NO-ENCRYPTION", Title: "Assertion tidak terenkripsi (plaintext)", Severity: secmodel.SevInfo,
			StandardRef: "SAML 2.0 Core §2.5.2",
			Description: "Assertion dikirim plaintext (hanya ditandatangani, tidak dienkripsi). Wajar bila transport memakai TLS, tetapi atribut sensitif dapat dibaca siapa pun yang melihat respons.",
			Remediation: "Pertimbangkan <EncryptedAssertion> bila atribut berisi data sensitif.",
		})
	}
	if info.nameIDFormat == "" && info.nameID != "" {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-NAMEID-NOFORMAT", Title: "NameID tanpa atribut Format", Severity: secmodel.SevLow,
			StandardRef: "SAML 2.0 Core §2.2.2",
			Description: "NameID tanpa Format membuat SP menebak jenis pengenal (email, persistent, transient).",
			Remediation: "Sertakan Format (mis. urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress).",
		})
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SAML-CLEAN", Title: "Respons SAML bersih dari temuan umum", Severity: secmodel.SevPass,
			Description: "Tanda tangan ada, Conditions dan Audience lengkap, dan assertion masih berlaku.",
			Remediation: "Ingat: tool ini tidak memverifikasi tanda tangan secara kriptografis.",
		})
	}
	attrList := make([]any, 0, len(info.attributes))
	for _, a := range info.attributes {
		attrList = append(attrList, map[string]any{"name": a.name, "values": a.valueCount})
	}
	meta := map[string]any{
		"encoding": encoding,
		"issuer": info.issuer,
		"nameIDMasked": maskedNameID,
		"nameIDFormat": info.nameIDFormat,
		"audience": info.audience,
		"notBefore": info.notBefore, "notOnOrAfter": info.notOnOrAfter,
		"statusCode": info.statusCode,
		"hasSignature": info.hasSignature,
		"sigMethod": info.sigMethod, "digestMethod": info.digestMethod,
		"encrypted": info.encrypted, "assertions": info.assertions,
		"attributes": attrList,
		"authnInstant": info.authnInstant,
		"destination": info.destination,
		"responseID": info.responseID,
		"prettyXml": prettyXML(xmlBytes),
	}
	return secmodel.NewReport("saml-inspect", findings, meta), nil
}
