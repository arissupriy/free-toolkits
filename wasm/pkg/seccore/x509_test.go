package seccore

import (
	"crypto"
	"crypto/ed25519"
	"crypto/mldsa"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"math/big"
	"strings"
	"testing"
	"time"
)

func pemCert(t *testing.T, tmpl, parent *x509.Certificate, pub crypto.PublicKey, priv crypto.Signer) string {
	t.Helper()
	der, err := x509.CreateCertificate(rand.Reader, tmpl, parent, pub, priv)
	if err != nil {
		t.Fatalf("CreateCertificate gagal: %v", err)
	}
	return string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}))
}

func rsaKey(t *testing.T, bits int) *rsa.PrivateKey {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, bits)
	if err != nil {
		t.Fatalf("GenerateKey gagal: %v", err)
	}
	return k
}

func baseTemplate(cn string, notBefore, notAfter time.Time) *x509.Certificate {
	return &x509.Certificate{
		SerialNumber: big.NewInt(1),
		Subject:      pkix.Name{CommonName: cn},
		NotBefore:    notBefore,
		NotAfter:     notAfter,
		DNSNames:     []string{cn},
		KeyUsage:     x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
	}
}

func TestAuditX509Expired(t *testing.T) {
	k := rsaKey(t, 2048)
	tmpl := baseTemplate("kedaluwarsa.contoh.com", time.Now().Add(-2*365*24*time.Hour), time.Now().Add(-365*24*time.Hour))
	pemStr := pemCert(t, tmpl, tmpl, &k.PublicKey, k)
	rep, err := AuditX509([]byte(pemStr), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 gagal: %v", err)
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "X509-EXPIRED" {
			found = true
		}
	}
	if !found {
		t.Error("sertifikat kedaluwarsa tidak terdeteksi")
	}
}

func TestAuditX509WeakRSA(t *testing.T) {
	k := rsaKey(t, 1024)
	tmpl := baseTemplate("lemah.contoh.com", time.Now().Add(-time.Hour), time.Now().Add(365*24*time.Hour))
	pemStr := pemCert(t, tmpl, tmpl, &k.PublicKey, k)
	rep, err := AuditX509([]byte(pemStr), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 gagal: %v", err)
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "X509-WEAK-KEY" {
			found = true
		}
	}
	if !found {
		t.Error("RSA 1024 bit tidak terdeteksi sebagai kunci lemah")
	}
}

func TestAuditX509ReversedChain(t *testing.T) {
	rootKey := rsaKey(t, 2048)
	rootTmpl := &x509.Certificate{
		SerialNumber: big.NewInt(100), Subject: pkix.Name{CommonName: "Root CA"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(365 * 24 * time.Hour),
		IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign | x509.KeyUsageCRLSign,
	}
	rootPEM := pemCert(t, rootTmpl, rootTmpl, &rootKey.PublicKey, rootKey)
	leafKey := rsaKey(t, 2048)
	leafTmpl := baseTemplate("leaf.contoh.com", time.Now().Add(-time.Hour), time.Now().Add(90*24*time.Hour))
	leafPEM := pemCert(t, leafTmpl, rootTmpl, &leafKey.PublicKey, rootKey)
	// Urutan terbalik: root dulu, leaf kemudian.
	rep, err := AuditX509([]byte(rootPEM+leafPEM), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 gagal: %v", err)
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	if !ids["X509-CHAIN-REVERSED"] {
		t.Error("rantai terbalik tidak terdeteksi")
	}
	// Urutan benar: tidak ada temuan rantai.
	rep2, err := AuditX509([]byte(leafPEM+rootPEM), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 urutan benar gagal: %v", err)
	}
	for _, f := range rep2.Findings {
		if f.ID == "X509-CHAIN-REVERSED" || f.ID == "X509-CHAIN-MISMATCH" {
			t.Errorf("rantai benar malah ditandai: %s", f.ID)
		}
	}
}

func TestAuditX509Ed25519Clean(t *testing.T) {
	_, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	tmpl := baseTemplate("modern.contoh.com", time.Now().Add(-time.Hour), time.Now().Add(90*24*time.Hour))
	pemStr := pemCert(t, tmpl, tmpl, priv.Public(), priv)
	rep, err := AuditX509([]byte(pemStr), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 gagal: %v", err)
	}
	for _, f := range rep.Findings {
		if f.Severity == "critical" || f.Severity == "high" {
			t.Errorf("sertifikat Ed25519 bersih malah punya temuan %s: %s", f.ID, f.Title)
		}
	}
}

func TestAuditX509MLDSA65(t *testing.T) {
	priv, err := mldsa.GenerateKey(mldsa.MLDSA65())
	if err != nil {
		t.Fatalf("mldsa.GenerateKey gagal: %v", err)
	}
	tmpl := baseTemplate("pqc.contoh.com", time.Now().Add(-time.Hour), time.Now().Add(90*24*time.Hour))
	tmpl.SignatureAlgorithm = x509.MLDSA65
	pemStr := pemCert(t, tmpl, tmpl, priv.Public(), priv)
	rep, err := AuditX509([]byte(pemStr), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 ML-DSA gagal: %v", err)
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "X509-PQC-READY" {
			found = true
		}
	}
	if !found {
		t.Error("sertifikat ML-DSA-65 tidak ditandai PQC-ready")
	}
	meta := rep.Metadata["certs"].([]any)
	c0 := meta[0].(map[string]any)
	if c0["keyAlgo"] != "ML-DSA-65" {
		t.Errorf("keyAlgo = %v, mau ML-DSA-65", c0["keyAlgo"])
	}
}

func TestAuditX509PrivateKey(t *testing.T) {
	k := rsaKey(t, 2048)
	privPEM := string(pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(k)}))
	rep, err := AuditX509([]byte(privPEM), map[string]any{})
	if err != nil {
		t.Fatalf("AuditX509 kunci privat gagal: %v", err)
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "X509-PRIVATE-KEY" && f.Severity == "critical" {
			found = true
		}
		if strings.Contains(f.EvidenceMasked, "MII") {
			t.Error("materi kunci privat bocor ke evidence")
		}
	}
	if !found {
		t.Error("blok kunci privat tidak terdeteksi sebagai kritis")
	}
}

func TestAuditX509Invalid(t *testing.T) {
	if _, err := AuditX509([]byte("bukan pem"), map[string]any{}); err == nil {
		t.Error("input bukan PEM mestinya error")
	}
}
