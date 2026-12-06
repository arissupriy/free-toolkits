// #162 X.509 / PEM Certificate & Chain Auditor (Jebakan 7, Delta 12-13).
//
// Parse rantai PEM, tampilkan subject/issuer/validitas (UTC & WIB), SAN,
// algoritma & ukuran kunci, fingerprint SHA-256. Verifikasi tanda tangan
// antar-sertifikat dalam berkas (CheckSignatureFrom) — BUKAN validasi
// trust store sistem (tidak tersedia di wasm). ML-DSA: inspeksi sertifikat
// didukung penuh; tool TIDAK mengklaim ML-DSA di TLS handshake (Go 1.27.4
// me-rollback ML-DSA dari handshake — delta 12-13).
package seccore

import (
	"bytes"
	"crypto"
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/mldsa"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"strings"
	"time"

	"fee-toolkits/wasm/pkg/secmodel"
)

var wib = time.FixedZone("WIB", 7*3600)

func fmtTimeUTC(t time.Time) string {
	return t.UTC().Format("2006-01-02 15:04:05 UTC")
}

func fmtTimeWIB(t time.Time) string {
	return t.In(wib).Format("2006-01-02 15:04:05 WIB")
}

// keyDescription mengembalikan deskripsi kunci publik ("RSA 2048-bit",
// "ECDSA P-256", "Ed25519", "ML-DSA-65") + ukuran bit (0 bila tak berlaku).
func keyDescription(pub crypto.PublicKey, sigAlgo x509.SignatureAlgorithm) (string, int) {
	switch k := pub.(type) {
	case *rsa.PublicKey:
		return "RSA", k.N.BitLen()
	case *ecdsa.PublicKey:
		return "ECDSA " + k.Curve.Params().Name, k.Curve.Params().BitSize
	case ed25519.PublicKey:
		return "Ed25519", 256
	case *mldsa.PublicKey:
		// Parameter set dari algoritma tanda tangan sertifikat.
		switch sigAlgo {
		case x509.MLDSA44:
			return "ML-DSA-44", 0
		case x509.MLDSA65:
			return "ML-DSA-65", 0
		case x509.MLDSA87:
			return "ML-DSA-87", 0
		}
		return "ML-DSA", 0
	default:
		return "Tidak dikenal", 0
	}
}

func isWeakSigAlgo(a x509.SignatureAlgorithm) (weak bool, name string) {
	s := a.String()
	if strings.Contains(s, "MD5") {
		return true, s
	}
	if strings.Contains(s, "SHA1") {
		return true, s
	}
	return false, s
}

// AuditX509 menjalankan audit #162.
func AuditX509(input []byte, opts map[string]any) (secmodel.SecAuditReport, error) {
	if len(bytes.TrimSpace(input)) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau jatuhkan berkas .pem / sertifikat untuk diaudit.")
	}
	var certs []*x509.Certificate
	var findings []secmodel.SecurityFinding
	rest := input
	blocks := 0
	for {
		var block *pem.Block
		block, rest = pem.Decode(rest)
		if block == nil {
			break
		}
		blocks++
		switch block.Type {
		case "CERTIFICATE":
			cert, err := x509.ParseCertificate(block.Bytes)
			if err != nil {
				return secmodel.SecAuditReport{}, validationFailed("Sertifikat PEM tidak dapat diurai: " + truncate(err.Error(), 200))
			}
			certs = append(certs, cert)
		case "PRIVATE KEY", "RSA PRIVATE KEY", "EC PRIVATE KEY", "ENCRYPTED PRIVATE KEY", "OPENSSH PRIVATE KEY":
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-PRIVATE-KEY", Title: "Kunci privat ada di berkas (" + block.Type + ")", Severity: secmodel.SevCritical,
				StandardRef: "OWASP A02:2025",
				EvidenceMasked: "Blok " + block.Type + " — isi TIDAK pernah ditampilkan/disimpan",
				Description: "Berkas ini mengandung KUNCI PRIVAT. Jangan pernah membagikan berkas ini; siapa pun yang memilikinya dapat menyamar sebagai pemilik sertifikat.",
				Remediation: "Hapus blok kunci privat dari berkas; simpan kunci di secret manager dan rotasi bila sudah tersebar.",
			})
		case "CERTIFICATE REQUEST":
			req, err := x509.ParseCertificateRequest(block.Bytes)
			if err == nil {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "X509-CSR", Title: "Certificate Signing Request: " + req.Subject.CommonName, Severity: secmodel.SevInfo,
					EvidenceMasked: "Subject: " + req.Subject.String(),
					Description: "Berkas berisi CSR (permintaan sertifikat), bukan sertifikat jadi. Kunci: " + keyAlgoName(req.PublicKeyAlgorithm) + ".",
					Remediation: "Kirim CSR ini ke CA untuk diterbitkan menjadi sertifikat.",
				})
			}
		default:
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-UNKNOWN-BLOCK", Title: "Blok PEM tidak dikenal: " + block.Type, Severity: secmodel.SevInfo,
				EvidenceMasked: "Tipe blok: " + block.Type,
				Description: "Blok PEM bertipe " + block.Type + " dilewati — hanya CERTIFICATE (dan deteksi PRIVATE KEY/CSR) yang diaudit.",
				Remediation: "Pastikan berkas berisi sertifikat X.509 dalam format PEM.",
			})
		}
	}
	if blocks == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tidak ada blok PEM ditemukan — tempel sertifikat dalam format PEM (-----BEGIN CERTIFICATE-----).")
	}
	if len(certs) == 0 {
		// Hanya kunci privat/CSR — laporkan temuan yang ada.
		if len(findings) == 0 {
			return secmodel.SecAuditReport{}, validationFailed("Tidak ada sertifikat ditemukan di berkas ini.")
		}
		return secmodel.NewReport("x509-audit", findings, map[string]any{"certs": []any{}, "total": 0}), nil
	}
	now := time.Now()
	// Deteksi urutan terbalik: sertifikat pertama adalah CA sedangkan
	// sertifikat terakhir bukan CA.
	if len(certs) > 1 && certs[0].IsCA && !certs[len(certs)-1].IsCA {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "X509-CHAIN-REVERSED", Title: "Urutan rantai kemungkinan terbalik", Severity: secmodel.SevHigh,
			StandardRef: "OWASP A02:2025",
			Description: "Sertifikat pertama di berkas adalah CA, sedangkan yang terakhir bukan CA — urutan yang benar adalah leaf dulu, lalu intermediate, lalu root.",
			Remediation: "Urutkan ulang rantai: leaf → intermediate → root.",
		})
	}
	// Verifikasi tanda tangan antar-sertifikat (leaf ditandatangani
	// intermediate, dst). BUKAN validasi trust store sistem.
	for i := 0; i+1 < len(certs); i++ {
		if err := certs[i].CheckSignatureFrom(certs[i+1]); err != nil {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-CHAIN-MISMATCH", Title: "Tanda tangan rantai tidak cocok (sertifikat #" + itoa(i+1) + ")", Severity: secmodel.SevHigh,
				StandardRef: "OWASP A02:2025",
				Location: &secmodel.FindingLocation{Field: "sertifikat #" + itoa(i+1)},
				Description: "Sertifikat #" + itoa(i+1) + " (" + certs[i].Subject.CommonName + ") tidak ditandatangani oleh sertifikat #" + itoa(i+2) + " (" + certs[i+1].Subject.CommonName + ") — rantai putus atau urutan salah.",
				Remediation: "Periksa urutan rantai dan pastikan intermediate yang benar disertakan.",
			})
		}
	}
	certMeta := make([]any, 0, len(certs))
	for i, c := range certs {
		loc := &secmodel.FindingLocation{Field: "sertifikat #" + itoa(i+1) + " · " + c.Subject.CommonName}
		keyDesc, keyBits := keyDescription(c.PublicKey, c.SignatureAlgorithm)
		sans := append(append([]string{}, c.DNSNames...), c.EmailAddresses...)
		for _, ip := range c.IPAddresses {
			sans = append(sans, ip.String())
		}
		daysLeft := int(c.NotAfter.Sub(now).Hours() / 24)
		if c.NotAfter.Before(now) {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-EXPIRED", Title: "Sertifikat kedaluwarsa: " + c.Subject.CommonName, Severity: secmodel.SevCritical,
				StandardRef: "OWASP A02:2025", Location: loc,
				EvidenceMasked: "NotAfter: " + fmtTimeUTC(c.NotAfter) + " (" + fmtTimeWIB(c.NotAfter) + ")",
				Description: "Sertifikat kedaluwarsa pada " + fmtTimeUTC(c.NotAfter) + " — browser dan klien akan menolaknya.",
				Remediation: "Terbitkan ulang sertifikat.",
			})
		} else if daysLeft < 30 {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-EXPIRING", Title: "Sertifikat segera kedaluwarsa (" + itoa(daysLeft) + " hari): " + c.Subject.CommonName, Severity: secmodel.SevMedium,
				StandardRef: "OWASP A02:2025", Location: loc,
				EvidenceMasked: "NotAfter: " + fmtTimeUTC(c.NotAfter),
				Description: "Sertifikat kedaluwarsa dalam " + itoa(daysLeft) + " hari — segera perbarui agar layanan tidak terganggu.",
				Remediation: "Perbarui sertifikat sebelum kedaluwarsa.",
			})
		}
		if keyBits > 0 && keyBits < 2048 && strings.HasPrefix(keyDesc, "RSA") {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-WEAK-KEY", Title: "Kunci RSA lemah (" + itoa(keyBits) + " bit): " + c.Subject.CommonName, Severity: secmodel.SevHigh,
				StandardRef: "OWASP A02:2025", Location: loc,
				EvidenceMasked: keyDesc + " " + itoa(keyBits) + "-bit",
				Description: "Kunci RSA " + itoa(keyBits) + " bit di bawah minimum 2048 bit — dapat difaktorkan dengan sumber daya modern.",
				Remediation: "Terbitkan ulang dengan RSA ≥2048 bit atau ECDSA P-256.",
			})
		}
		if weak, name := isWeakSigAlgo(c.SignatureAlgorithm); weak {
			sev := secmodel.SevHigh
			if strings.Contains(name, "MD5") {
				sev = secmodel.SevCritical
			}
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-WEAK-SIG", Title: "Algoritma tanda tangan lemah (" + name + "): " + c.Subject.CommonName, Severity: sev,
				StandardRef: "OWASP A02:2025", Location: loc,
				EvidenceMasked: name,
				Description: "Sertifikat ditandatangani dengan " + name + " — algoritma ini sudah rusak (collision) dan ditolak browser modern.",
				Remediation: "Terbitkan ulang dengan SHA-256 atau lebih kuat.",
			})
		}
		if len(sans) == 0 && !c.IsCA {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-NO-SAN", Title: "Sertifikat tanpa SAN (hanya Common Name): " + c.Subject.CommonName, Severity: secmodel.SevHigh,
				StandardRef: "OWASP A02:2025", Location: loc,
				Description: "Browser modern mengabaikan Common Name — tanpa Subject Alternative Name, sertifikat ini ditolak untuk nama host apa pun.",
				Remediation: "Terbitkan ulang dengan SAN (DNSNames) yang benar.",
			})
		}
		if c.NotAfter.Sub(c.NotBefore).Hours()/24 > 825 && !c.IsCA {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-LONG-LIVED", Title: "Masa berlaku sangat panjang (>" + itoa(int(c.NotAfter.Sub(c.NotBefore).Hours()/24)) + " hari): " + c.Subject.CommonName, Severity: secmodel.SevLow,
				StandardRef: "OWASP A02:2025", Location: loc,
				EvidenceMasked: "NotBefore " + fmtTimeUTC(c.NotBefore) + " → NotAfter " + fmtTimeUTC(c.NotAfter),
				Description: "Masa berlaku sertifikat melebihi 825 hari — praktik umum CA publik membatasi ~398 hari agar kunci yang bocor cepat kedaluwarsa.",
				Remediation: "Perpendek masa berlaku pada penerbitan berikutnya.",
			})
		}
		// Post-Quantum readiness (Jebakan 7): ML-DSA / Ed25519 / ECDSA P-384.
		if c.PublicKeyAlgorithm == x509.MLDSA {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "X509-PQC-READY", Title: "Post-Quantum ready (" + keyDesc + "): " + c.Subject.CommonName, Severity: secmodel.SevPass,
				StandardRef: "FIPS 204",
				Location: loc,
				EvidenceMasked: keyDesc,
				Description: "Sertifikat memakai kunci " + keyDesc + " (ML-DSA, FIPS 204) — tahan terhadap serangan komputer kuantum. Catatan: ini inspeksi sertifikat; bukan klaim dukungan ML-DSA di TLS handshake.",
				Remediation: "Tidak ada tindakan — kunci sudah pasca-kuantum.",
			})
		}
		// Konteks denylist eMudhra (CVE-2026-111943, Okt 2026 — fix mendarat
		// di Go 1.27.3, termasuk di 1.27.4; JANGAN klaim berasal dari 1.27.4).
		for _, org := range c.Issuer.Organization {
			if strings.Contains(strings.ToLower(org), "emudhra") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "X509-EMUDHRA", Title: "Penerbit eMudhra terdeteksi: " + c.Subject.CommonName, Severity: secmodel.SevInfo,
					StandardRef: "CVE-2026-111943",
					Location: loc,
					EvidenceMasked: "Issuer: " + c.Issuer.String(),
					Description: "Pada Okt 2026, 8 intermediate eMudhra yang dikompromikan masuk denylist (CVE-2026-111943). Tool ini tidak memvalidasi terhadap trust store sistem — periksa rantai ini dengan trust store yang memuat denylist tersebut.",
					Remediation: "Verifikasi rantai dengan trust store terbaru (Go 1.27.3+ memuat denylist ini).",
				})
				break
			}
		}
		selfSigned := bytes.Equal(c.RawSubject, c.RawIssuer) && c.CheckSignatureFrom(c) == nil
		certMeta = append(certMeta, map[string]any{
			"subject": c.Subject.String(), "issuer": c.Issuer.String(),
			"serial": c.SerialNumber.String(),
			"notBeforeUTC": fmtTimeUTC(c.NotBefore), "notBeforeWIB": fmtTimeWIB(c.NotBefore),
			"notAfterUTC": fmtTimeUTC(c.NotAfter), "notAfterWIB": fmtTimeWIB(c.NotAfter),
			"daysLeft": daysLeft, "sans": sans,
			"keyAlgo": keyDesc, "keyBits": keyBits,
			"sigAlgo": c.SignatureAlgorithm.String(),
			"selfSigned": selfSigned, "isCA": c.IsCA,
			"fingerprint": sha256Hex(c.Raw),
		})
	}
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "X509-CLEAN", Title: "Rantai sertifikat bersih dari temuan umum", Severity: secmodel.SevPass,
			Description: "Sertifikat masih berlaku, kunci memadai, SAN lengkap, dan rantai tersambung.",
			Remediation: "Pantau tanggal kedaluwarsa.",
		})
	}
	meta := map[string]any{"total": len(certs), "certs": certMeta}
	return secmodel.NewReport("x509-audit", findings, meta), nil
}

func keyAlgoName(a x509.PublicKeyAlgorithm) string {
	return a.String()
}
