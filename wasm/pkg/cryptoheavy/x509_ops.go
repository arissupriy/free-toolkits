// #67 X.509 SSL Certificate & CSR Decoder (konsep §2 + §4, RFC 5280 /
// RFC 2986). Tool ini MENDEKODE satu sertifikat atau CSR field demi
// field — TANPA verdict rantai, kekuatan kunci, atau kedaluwarsa
// (itu wilayah #162, auditor Kategori 12). Sertifikat kedaluwarsa
// tetap didekode dengan tanggal yang jelas. Input PEM pengguna tidak
// pernah di-log. JANGAN klaim dukungan TLS ML-DSA di sini (Jebakan 11).
package cryptoheavy

import (
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/mldsa"
	"crypto/rsa"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/asn1"
	"encoding/hex"
	"encoding/pem"
	"math/big"
	"strconv"
	"strings"
	"time"
)

func codedError(code, msg string) *CodedError { return &CodedError{Code: code, Message: msg} }

type fieldRow struct{ label, value string }
type fieldSection struct {
	title string
	rows  []fieldRow
}

func hexColon(b []byte) string {
	if len(b) == 0 {
		return "—"
	}
	parts := make([]string, len(b))
	for i, c := range b {
		parts[i] = strings.ToUpper(hex.EncodeToString([]byte{c}))
	}
	return strings.Join(parts, ":")
}

func hexColonBig(v *big.Int) string {
	if v == nil {
		return "—"
	}
	b := v.Bytes()
	if len(b) == 0 {
		return "00"
	}
	return hexColon(b)
}

func fmtUTC(t time.Time) string { return t.UTC().Format("2006-01-02 15:04:05") + " UTC" }
func fmtWIB(t time.Time) string {
	return t.In(time.FixedZone("WIB", 7*60*60)).Format("2006-01-02 15:04:05") + " WIB"
}

func pubKeyInfo(pub any) (algo, detail string) {
	switch k := pub.(type) {
	case *rsa.PublicKey:
		return "RSA", strconv.Itoa(k.N.BitLen()) + " bit"
	case *ecdsa.PublicKey:
		name := ""
		if k.Curve != nil && k.Curve.Params() != nil {
			name = k.Curve.Params().Name
		}
		return "ECDSA", name
	case ed25519.PublicKey:
		return "Ed25519", "256 bit"
	case *mldsa.PublicKey:
		return "ML-DSA", k.Parameters().String()
	default:
		return "Tidak dikenal", ""
	}
}

func dnRows(name pkix.Name) []fieldRow {
	rows := []fieldRow{{"DN lengkap", name.String()}}
	add := func(label string, vals []string) {
		if len(vals) > 0 {
			rows = append(rows, fieldRow{label, strings.Join(vals, ", ")})
		}
	}
	if name.CommonName != "" {
		rows = append(rows, fieldRow{"Nama Umum (CN)", name.CommonName})
	}
	add("Organisasi (O)", name.Organization)
	add("Unit Organisasi (OU)", name.OrganizationalUnit)
	add("Negara (C)", name.Country)
	add("Provinsi (ST)", name.Province)
	add("Lokalitas (L)", name.Locality)
	add("Alamat Jalan", name.StreetAddress)
	add("Kode Pos", name.PostalCode)
	if name.SerialNumber != "" {
		rows = append(rows, fieldRow{"Nomor Seri DN", name.SerialNumber})
	}
	return rows
}

func keyUsageNames(ku x509.KeyUsage) []string {
	var out []string
	if ku&x509.KeyUsageDigitalSignature != 0 {
		out = append(out, "Digital Signature")
	}
	if ku&x509.KeyUsageContentCommitment != 0 {
		out = append(out, "Non-Repudiation (Content Commitment)")
	}
	if ku&x509.KeyUsageKeyEncipherment != 0 {
		out = append(out, "Key Encipherment")
	}
	if ku&x509.KeyUsageDataEncipherment != 0 {
		out = append(out, "Data Encipherment")
	}
	if ku&x509.KeyUsageKeyAgreement != 0 {
		out = append(out, "Key Agreement")
	}
	if ku&x509.KeyUsageCertSign != 0 {
		out = append(out, "Certificate Signing")
	}
	if ku&x509.KeyUsageCRLSign != 0 {
		out = append(out, "CRL Signing")
	}
	if ku&x509.KeyUsageEncipherOnly != 0 {
		out = append(out, "Encipher Only")
	}
	if ku&x509.KeyUsageDecipherOnly != 0 {
		out = append(out, "Decipher Only")
	}
	return out
}

func extKeyUsageNames(usages []x509.ExtKeyUsage, oids []asn1.ObjectIdentifier) []string {
	names := map[x509.ExtKeyUsage]string{
		x509.ExtKeyUsageAny:                            "Any",
		x509.ExtKeyUsageServerAuth:                     "TLS Server Authentication",
		x509.ExtKeyUsageClientAuth:                     "TLS Client Authentication",
		x509.ExtKeyUsageCodeSigning:                    "Code Signing",
		x509.ExtKeyUsageEmailProtection:                "E-mail Protection",
		x509.ExtKeyUsageIPSECEndSystem:                 "IPSEC End System",
		x509.ExtKeyUsageIPSECTunnel:                    "IPSEC Tunnel",
		x509.ExtKeyUsageIPSECUser:                      "IPSEC User",
		x509.ExtKeyUsageTimeStamping:                   "Time Stamping",
		x509.ExtKeyUsageOCSPSigning:                    "OCSP Signing",
		x509.ExtKeyUsageMicrosoftServerGatedCrypto:     "Microsoft Server Gated Crypto",
		x509.ExtKeyUsageNetscapeServerGatedCrypto:      "Netscape Server Gated Crypto",
		x509.ExtKeyUsageMicrosoftCommercialCodeSigning: "Microsoft Commercial Code Signing",
		x509.ExtKeyUsageMicrosoftKernelCodeSigning:     "Microsoft Kernel Code Signing",
	}
	var out []string
	for _, u := range usages {
		if n, ok := names[u]; ok {
			out = append(out, n)
		} else {
			out = append(out, "ExtKeyUsage("+strconv.Itoa(int(u))+")")
		}
	}
	for _, o := range oids {
		out = append(out, "OID "+o.String())
	}
	return out
}

var coveredExtOIDs = map[string]bool{
	"2.5.29.15": true, "2.5.29.37": true, "2.5.29.19": true,
	"2.5.29.17": true, "2.5.29.14": true, "2.5.29.35": true,
	"2.5.29.31": true, "2.5.29.32": true, "1.3.6.1.5.5.7.1.1": true,
}

func writeSectionsJSON(sb *strings.Builder, sections []fieldSection) {
	sb.WriteString(`,"sections":[`)
	for i, sec := range sections {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(`{"title":`)
		sb.WriteString(quoteJSON(sec.title))
		sb.WriteString(`,"rows":[`)
		for j, r := range sec.rows {
			if j > 0 {
				sb.WriteByte(',')
			}
			sb.WriteString(`{"label":`)
			sb.WriteString(quoteJSON(r.label))
			sb.WriteString(`,"value":`)
			sb.WriteString(quoteJSON(r.value))
			sb.WriteByte('}')
		}
		sb.WriteString(`]}`)
	}
	sb.WriteString(`]`)
}

func writeFingerprintsJSON(sb *strings.Builder, raw []byte) {
	sha256Sum := sha256.Sum256(raw)
	sha1Sum := sha1.Sum(raw)
	sb.WriteString(`,"fingerprints":{"sha256":`)
	sb.WriteString(quoteJSON(hexColon(sha256Sum[:])))
	sb.WriteString(`,"sha1":`)
	sb.WriteString(quoteJSON(hexColon(sha1Sum[:])))
	sb.WriteString(`}`)
}

// X509Decode mendekode SATU sertifikat atau CSR dari PEM/DER.
func X509Decode(input []byte) ([]byte, error) {
	der, kind, err := extractDER(input)
	if err != nil {
		return nil, err
	}
	if kind == "csr" {
		if csr, err := x509.ParseCertificateRequest(der); err == nil {
			return decodeCSR(csr), nil
		}
		return nil, codedError("INVALID_PEM", "Blok CSR ditemukan tetapi isinya bukan PKCS#10 yang valid.")
	}
	cert, err := x509.ParseCertificate(der)
	if err != nil {
		// DER mentah tanpa label: coba CSR sebelum menyerah.
		if csr, err2 := x509.ParseCertificateRequest(der); err2 == nil {
			return decodeCSR(csr), nil
		}
		return nil, codedError("INVALID_PEM", "Input bukan sertifikat X.509 atau CSR yang valid (PEM/DER tidak dapat diuraikan).")
	}
	return decodeCert(cert), nil
}

func extractDER(input []byte) (der []byte, kind string, err error) {
	s := string(input)
	if strings.Contains(s, "-----BEGIN") {
		rest := []byte(s)
		sawBlock := false
		for {
			var block *pem.Block
			block, rest = pem.Decode(rest)
			if block == nil {
				break
			}
			sawBlock = true
			switch block.Type {
			case "CERTIFICATE":
				return block.Bytes, "cert", nil
			case "CERTIFICATE REQUEST", "NEW CERTIFICATE REQUEST":
				return block.Bytes, "csr", nil
			}
		}
		if sawBlock {
			return nil, "", codedError("INVALID_PEM", "Blok PEM ditemukan, tetapi bukan CERTIFICATE atau CERTIFICATE REQUEST.")
		}
		return nil, "", codedError("INVALID_PEM", "Blok PEM tidak dapat dibaca (format rusak).")
	}
	return input, "der", nil
}

func decodeCert(cert *x509.Certificate) []byte {
	algo, detail := pubKeyInfo(cert.PublicKey)
	var sb strings.Builder
	sb.WriteString(`{"tool":"x509-csr-decoder","kind":"certificate","summary":{`)
	sb.WriteString(`"subject":`)
	sb.WriteString(quoteJSON(cert.Subject.String()))
	sb.WriteString(`,"issuer":`)
	sb.WriteString(quoteJSON(cert.Issuer.String()))
	sb.WriteString(`,"notBefore":`)
	sb.WriteString(quoteJSON(fmtUTC(cert.NotBefore)))
	sb.WriteString(`,"notAfter":`)
	sb.WriteString(quoteJSON(fmtUTC(cert.NotAfter)))
	sb.WriteString(`,"keyInfo":`)
	keyInfo := algo
	if detail != "" {
		keyInfo += " " + detail
	}
	sb.WriteString(quoteJSON(keyInfo))
	sb.WriteString(`,"signatureAlgorithm":`)
	sb.WriteString(quoteJSON(cert.SignatureAlgorithm.String()))
	sb.WriteString(`,"serial":`)
	sb.WriteString(quoteJSON(hexColonBig(cert.SerialNumber)))
	sb.WriteString(`}`)

	sections := []fieldSection{}
	sections = append(sections, fieldSection{"Subjek", dnRows(cert.Subject)})
	sections = append(sections, fieldSection{"Penerbit", dnRows(cert.Issuer)})

	days := int(cert.NotAfter.Sub(cert.NotBefore).Hours() / 24)
	validity := []fieldRow{
		{"Berlaku dari (UTC)", fmtUTC(cert.NotBefore)},
		{"Berlaku dari (WIB)", fmtWIB(cert.NotBefore)},
		{"Berlaku sampai (UTC)", fmtUTC(cert.NotAfter)},
		{"Berlaku sampai (WIB)", fmtWIB(cert.NotAfter)},
		{"Lama masa berlaku", strconv.Itoa(days) + " hari"},
		{"Nomor seri", hexColonBig(cert.SerialNumber)},
		{"Versi", "v" + strconv.Itoa(cert.Version)},
	}
	sections = append(sections, fieldSection{"Masa berlaku & seri", validity})

	keyRows := []fieldRow{{"Algoritma", algo}}
	if detail != "" {
		keyRows = append(keyRows, fieldRow{"Ukuran / kurva", detail})
	}
	sections = append(sections, fieldSection{"Kunci publik", keyRows})

	sanRows := []fieldRow{}
	for _, d := range cert.DNSNames {
		sanRows = append(sanRows, fieldRow{"DNS", d})
	}
	for _, ip := range cert.IPAddresses {
		sanRows = append(sanRows, fieldRow{"IP", ip.String()})
	}
	for _, e := range cert.EmailAddresses {
		sanRows = append(sanRows, fieldRow{"E-mail", e})
	}
	for _, u := range cert.URIs {
		sanRows = append(sanRows, fieldRow{"URI", u.String()})
	}
	if len(sanRows) == 0 {
		sanRows = append(sanRows, fieldRow{"Status", "Tidak ada ekstensi Subject Alternative Name"})
	}
	sections = append(sections, fieldSection{"Nama Alternatif Subjek (SAN)", sanRows})

	extRows := []fieldRow{}
	if names := keyUsageNames(cert.KeyUsage); len(names) > 0 {
		extRows = append(extRows, fieldRow{"Key Usage", strings.Join(names, ", ")})
	}
	if names := extKeyUsageNames(cert.ExtKeyUsage, cert.UnknownExtKeyUsage); len(names) > 0 {
		extRows = append(extRows, fieldRow{"Extended Key Usage", strings.Join(names, ", ")})
	}
	if cert.BasicConstraintsValid {
		ca := "Bukan CA"
		if cert.IsCA {
			ca = "CA"
			if cert.MaxPathLen > 0 || cert.MaxPathLenZero {
				ca += " (batas jalur: " + strconv.Itoa(cert.MaxPathLen) + ")"
			} else {
				ca += " (batas jalur: tidak dibatasi)"
			}
		}
		extRows = append(extRows, fieldRow{"Basic Constraints", ca})
	}
	if len(cert.SubjectKeyId) > 0 {
		extRows = append(extRows, fieldRow{"Subject Key ID", hexColon(cert.SubjectKeyId)})
	}
	if len(cert.AuthorityKeyId) > 0 {
		extRows = append(extRows, fieldRow{"Authority Key ID", hexColon(cert.AuthorityKeyId)})
	}
	for _, u := range cert.CRLDistributionPoints {
		extRows = append(extRows, fieldRow{"CRL Distribution Point", u})
	}
	for _, u := range cert.OCSPServer {
		extRows = append(extRows, fieldRow{"OCSP (AIA)", u})
	}
	for _, u := range cert.IssuingCertificateURL {
		extRows = append(extRows, fieldRow{"URL Sertifikat Penerbit (AIA)", u})
	}
	for _, p := range cert.PolicyIdentifiers {
		extRows = append(extRows, fieldRow{"OID Kebijakan", p.String()})
	}
	for _, e := range cert.Extensions {
		if !coveredExtOIDs[e.Id.String()] {
			label := "Ekstensi lain " + e.Id.String()
			if e.Critical {
				label += " (kritis)"
			}
			extRows = append(extRows, fieldRow{label, strconv.Itoa(len(e.Value)) + " byte nilai DER"})
		}
	}
	if len(extRows) == 0 {
		extRows = append(extRows, fieldRow{"Status", "Tidak ada ekstensi yang ditampilkan"})
	}
	sections = append(sections, fieldSection{"Ekstensi", extRows})

	sigRows := []fieldRow{
		{"Algoritma tanda tangan", cert.SignatureAlgorithm.String()},
		{"Nilai tanda tangan (hex)", hexColon(cert.Signature)},
	}
	sections = append(sections, fieldSection{"Tanda tangan", sigRows})

	writeSectionsJSON(&sb, sections)
	writeFingerprintsJSON(&sb, cert.Raw)
	sb.WriteByte('}')
	return []byte(sb.String())
}

func decodeCSR(csr *x509.CertificateRequest) []byte {
	algo, detail := pubKeyInfo(csr.PublicKey)
	var sb strings.Builder
	sb.WriteString(`{"tool":"x509-csr-decoder","kind":"csr","summary":{`)
	sb.WriteString(`"subject":`)
	sb.WriteString(quoteJSON(csr.Subject.String()))
	sb.WriteString(`,"keyInfo":`)
	keyInfo := algo
	if detail != "" {
		keyInfo += " " + detail
	}
	sb.WriteString(quoteJSON(keyInfo))
	sb.WriteString(`,"signatureAlgorithm":`)
	sb.WriteString(quoteJSON(csr.SignatureAlgorithm.String()))
	sb.WriteString(`}`)

	sections := []fieldSection{}
	sections = append(sections, fieldSection{"Subjek", dnRows(csr.Subject)})

	keyRows := []fieldRow{{"Algoritma", algo}}
	if detail != "" {
		keyRows = append(keyRows, fieldRow{"Ukuran / kurva", detail})
	}
	sections = append(sections, fieldSection{"Kunci publik", keyRows})

	reqRows := []fieldRow{}
	for _, d := range csr.DNSNames {
		reqRows = append(reqRows, fieldRow{"DNS yang diminta", d})
	}
	for _, ip := range csr.IPAddresses {
		reqRows = append(reqRows, fieldRow{"IP yang diminta", ip.String()})
	}
	for _, e := range csr.EmailAddresses {
		reqRows = append(reqRows, fieldRow{"E-mail yang diminta", e})
	}
	for _, u := range csr.URIs {
		reqRows = append(reqRows, fieldRow{"URI yang diminta", u.String()})
	}
	for _, e := range csr.Extensions {
		reqRows = append(reqRows, fieldRow{"Ekstensi yang diminta " + e.Id.String(), strconv.Itoa(len(e.Value)) + " byte nilai DER"})
	}
	if len(reqRows) == 0 {
		reqRows = append(reqRows, fieldRow{"Status", "CSR ini tidak meminta ekstensi tambahan (termasuk tanpa SAN)"})
	}
	sections = append(sections, fieldSection{"Atribut & ekstensi yang diminta", reqRows})

	sigOK := csr.CheckSignature() == nil
	sigText := "Tidak valid — tanda tangan tidak cocok dengan kunci publik di dalam CSR ini"
	if sigOK {
		sigText = "Valid — tanda tangan cocok dengan kunci publik di dalam CSR ini (fakta kriptografi, bukan penilaian kepercayaan)"
	}
	sigRows := []fieldRow{
		{"Algoritma tanda tangan", csr.SignatureAlgorithm.String()},
		{"Hasil pemeriksaan tanda tangan", sigText},
	}
	sections = append(sections, fieldSection{"Tanda tangan CSR", sigRows})

	writeSectionsJSON(&sb, sections)
	writeFingerprintsJSON(&sb, csr.Raw)
	sb.WriteByte('}')
	return []byte(sb.String())
}
