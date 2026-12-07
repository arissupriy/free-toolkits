package cryptoheavy

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"math/big"
	"net"
	"strconv"
	"strings"
	"testing"
	"time"
)

// Tes cryptoheavy (#67/#69). Tanpa encoding/json (aturan modul,
// juga di tes — preseden cryptolite): field JSON diekstrak dengan
// pencarian string. Vektor SSH adalah keluaran ssh-keygen asli
// (2026-12-07) dan diverifikasi silang dengan Python hashlib —
// keduanya cocok persis.

func jsonField(t *testing.T, s, field string) string {
	t.Helper()
	needle := `"` + field + `":"`
	i := strings.Index(s, needle)
	if i < 0 {
		t.Fatalf("field %q tidak ditemukan di %s", field, s)
	}
	rest := s[i+len(needle):]
	j := strings.IndexByte(rest, '"')
	if j < 0 {
		t.Fatalf("field %q tidak tertutup", field)
	}
	return rest[:j]
}

func jsonNum(t *testing.T, s, field string) int {
	t.Helper()
	needle := `"` + field + `":`
	i := strings.Index(s, needle)
	if i < 0 {
		t.Fatalf("field angka %q tidak ditemukan di %s", field, s)
	}
	rest := s[i+len(needle):]
	j := 0
	for j < len(rest) && rest[j] >= '0' && rest[j] <= '9' {
		j++
	}
	n, err := strconv.Atoi(rest[:j])
	if err != nil {
		t.Fatalf("field %q bukan angka: %v", field, err)
	}
	return n
}

func mustB64(t *testing.T, s string) []byte {
	t.Helper()
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		t.Fatalf("base64 tidak valid: %v", err)
	}
	return b
}

func errCode(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

// --- #67 X.509 / CSR ---

func makeTestCert(t *testing.T) (pemText string, der []byte, key *rsa.PrivateKey) {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	tpl := &x509.Certificate{
		SerialNumber: big.NewInt(0x1234),
		Subject:      pkix.Name{CommonName: "uji.free-toolkits.dev", Organization: []string{"Contoh"}},
		NotBefore:    time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
		NotAfter:     time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC),
		DNSNames:     []string{"uji.free-toolkits.dev", "www.uji.free-toolkits.dev"},
		IPAddresses:  []net.IP{net.ParseIP("127.0.0.1")},
		KeyUsage:     x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
	}
	der, err = x509.CreateCertificate(rand.Reader, tpl, tpl, &k.PublicKey, k)
	if err != nil {
		t.Fatal(err)
	}
	pemText = string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}))
	return pemText, der, k
}

func TestX509DecodeCertificate(t *testing.T) {
	pemText, der, _ := makeTestCert(t)
	out, err := X509Decode([]byte(pemText))
	if err != nil {
		t.Fatalf("decode sertifikat: %v", err)
	}
	s := string(out)
	if !strings.Contains(s, `"kind":"certificate"`) {
		t.Fatalf("kind bukan certificate: %s", s)
	}
	if !strings.Contains(s, "uji.free-toolkits.dev") || !strings.Contains(s, "www.uji.free-toolkits.dev") {
		t.Fatalf("SAN DNS tidak lengkap: %s", s)
	}
	if !strings.Contains(s, `"keyInfo":"RSA 2048 bit"`) {
		t.Fatalf("keyInfo salah: %s", s)
	}
	sum := sha256.Sum256(der)
	wantFP := strings.ToUpper(hex.EncodeToString(sum[:]))
	// Sidik jari dalam JSON memakai format kolon; bandingkan tanpa kolon.
	gotFP := strings.ReplaceAll(jsonField(t, s, "sha256"), ":", "")
	if gotFP != wantFP {
		t.Fatalf("fingerprint sha256 %s != %s", gotFP, wantFP)
	}
	// DER mentah (tanpa PEM) juga harus terdekode.
	out2, err := X509Decode(der)
	if err != nil || !strings.Contains(string(out2), `"kind":"certificate"`) {
		t.Fatalf("decode DER mentah gagal: %v", err)
	}
}

func TestX509DecodeCSR(t *testing.T) {
	_, _, key := makeTestCert(t)
	csrDER, err := x509.CreateCertificateRequest(rand.Reader, &x509.CertificateRequest{
		Subject:  pkix.Name{CommonName: "csr.free-toolkits.dev", Organization: []string{"Contoh"}},
		DNSNames: []string{"csr.free-toolkits.dev"},
	}, key)
	if err != nil {
		t.Fatal(err)
	}
	pemText := string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE REQUEST", Bytes: csrDER}))
	out, err := X509Decode([]byte(pemText))
	if err != nil {
		t.Fatalf("decode CSR: %v", err)
	}
	s := string(out)
	if !strings.Contains(s, `"kind":"csr"`) {
		t.Fatalf("kind bukan csr: %s", s)
	}
	if !strings.Contains(s, "Valid — tanda tangan cocok") {
		t.Fatalf("CSR valid harus melaporkan tanda tangan valid: %s", s)
	}
	// Adversarial: ubah satu byte di ujung DER (di dalam BIT STRING
	// tanda tangan) -> struktur tetap sah, tanda tangan menjadi invalid.
	bad := append([]byte{}, csrDER...)
	bad[len(bad)-1] ^= 0xFF
	out2, err := X509Decode(bad)
	if err != nil {
		t.Fatalf("CSR rusak tanda tangan tetap harus terdekode: %v", err)
	}
	if !strings.Contains(string(out2), "Tidak valid — tanda tangan tidak cocok") {
		t.Fatalf("CSR rusak harus melaporkan tanda tangan tidak valid: %s", string(out2))
	}
}

func TestX509DecodeInvalid(t *testing.T) {
	if _, err := X509Decode([]byte("ini bukan pem sama sekali")); err == nil || !strings.Contains(errCode(err), "INVALID_PEM") {
		t.Fatalf("sampah harus INVALID_PEM, dapat: %v", err)
	}
	fakePriv := "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----\n"
	if _, err := X509Decode([]byte(fakePriv)); err == nil || !strings.Contains(errCode(err), "INVALID_PEM") {
		t.Fatalf("blok PRIVATE KEY harus INVALID_PEM, dapat: %v", err)
	}
}

// --- #69 SSH ---

// Fixture ssh-keygen asli (kunci sekali pakai untuk tes, dibuat
// 2026-12-07) — sidik jari dari `ssh-keygen -lf`, diverifikasi silang
// dengan Python hashlib (cocok persis).
const (
	sshEdLine = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIP3XPQiIWK76H4sBt81h+WHWmSRkoiWVjiuXHqUR5zYD uji@contoh"
	sshEdFP   = "SHA256:uqKh1N4JL6EeDDBIW65/kP0TnFtIsJMVZ2uFT6A2G2E"
	sshEdMD5  = "MD5:c2:2e:7c:76:fd:fe:89:3d:9f:cd:2f:5a:a6:0f:e4:f1"

	sshRSALine = "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQDfVfpp33ph2fhm6HJgRLdpC2tkQN9cDaQgdqdz3fJLOw8EM+8JZa98pVlCkCOf/+FB/mgc5ekd7g5ZN3uEnWrW76zdiAbd+NEqAa5l5pAm/Bf//2yP3qrovx5Tx/f1c9Lpi1eUPV+qzQZtj7mSEsXKqpq4zHWe/JHt295PYXAiBl4cMBU7t1GL1bxsNAiVtq91IOIynf2qmrVgZ4OQWw2t5/4Sf19iAJB2o7ewfkA/4ZHMvPnB8BYSBhvHHxwb9bCphJdOhxZ2q3j43vEatD8yT34g/sJ/HJgmM4aE8gRZuHrQxePo0BaySxmxdpVMXfwSkbbI+lpdAVgTgL/Z936F rsa@contoh"
	sshRSAFP   = "SHA256:nkC2L5vDNwdLHkEkfJEt4KHAbYcWqWgHwLZfSINnNZ4"
	sshRSAMD5  = "MD5:fa:5d:06:18:64:7e:3a:04:39:16:ac:f1:c4:c4:1a:cf"

	sshECLine = "ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABBBNzpD0Egnl6F/6DB5IPdGUXT3PcrX3zaz+iQHMyoRNHwwxR0bir2c4or7uHKhGi+R8NAyadVJsUCEbUugT3tvcc= ecdsa@contoh"
	sshECFP   = "SHA256:dX6OX3+mEeMwYIjO6hAKeVav2gZq9EfeAShBqrmf9b0"
	sshECMD5  = "MD5:a3:56:1a:ec:37:d1:00:b4:88:18:6f:8f:b9:52:db:28"
)

func TestSSHInspectFixtures(t *testing.T) {
	input := sshEdLine + "\n" + sshRSALine + "\n" + sshECLine + "\n"
	out, err := SSHInspect([]byte(input))
	if err != nil {
		t.Fatalf("inspect: %v", err)
	}
	s := string(out)
	for _, want := range []string{sshEdFP, sshEdMD5, sshRSAFP, sshRSAMD5, sshECFP, sshECMD5, `"bits":256`, `"bits":2048`, "uji@contoh", "rsa@contoh"} {
		if !strings.Contains(s, want) {
			t.Fatalf("hasil tidak memuat %q:\n%s", want, s)
		}
	}
	if n := strings.Count(s, `"fingerprint":"SHA256:`); n != 3 {
		t.Fatalf("jumlah kunci %d, mau 3", n)
	}
}

func TestSSHInspectKnownHosts(t *testing.T) {
	line := "contoh.dev,103.10.10.10 " + sshEdLine[:len(sshEdLine)-len(" uji@contoh")]
	out, err := SSHInspect([]byte(line))
	if err != nil {
		t.Fatalf("known_hosts: %v", err)
	}
	s := string(out)
	if !strings.Contains(s, `"host":"contoh.dev,103.10.10.10"`) || !strings.Contains(s, sshEdFP) {
		t.Fatalf("known_hosts tidak teruraikan: %s", s)
	}
}

func TestSSHInspectSPKI(t *testing.T) {
	// Bangun SPKI PEM dari kunci publik fixture ed25519 yang sama.
	fields := strings.Fields(sshEdLine)
	blob := mustB64(t, fields[1])
	r := &wireReader{b: blob, ok: true}
	r.readString() // tipe
	keyBytes := r.readString()
	der, err := x509.MarshalPKIXPublicKey(ed25519.PublicKey(keyBytes))
	if err != nil {
		t.Fatal(err)
	}
	pemText := string(pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: der}))
	out, err := SSHInspect([]byte(pemText))
	if err != nil {
		t.Fatalf("SPKI: %v", err)
	}
	if !strings.Contains(string(out), sshEdFP) {
		t.Fatalf("sidik jari SPKI != sidik jari authorized_keys: %s", string(out))
	}
}

func TestSSHInspectPrivateKeyRejected(t *testing.T) {
	priv := "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\n-----END OPENSSH PRIVATE KEY-----\n"
	if _, err := SSHInspect([]byte(priv)); err == nil || !strings.Contains(errCode(err), "PRIVATE_KEY_REJECTED") {
		t.Fatalf("kunci privat harus PRIVATE_KEY_REJECTED, dapat: %v", err)
	}
}

func TestSSHInspectBestEffortTypes(t *testing.T) {
	// sk-ssh-ed25519: string tipe + string kunci + string aplikasi.
	w := &wireWriter{}
	w.putString([]byte("sk-ssh-ed25519@openssh.com"))
	w.putString(make([]byte, 32))
	w.putString([]byte("ssh:"))
	lineSK := "sk-ssh-ed25519@openssh.com " + base64.StdEncoding.EncodeToString(w.b) + " token@contoh"
	// ssh-mldsa44-ed25519: string kunci ML-DSA-44 (ukuran dari pustaka) + string kunci Ed25519.
	w2 := &wireWriter{}
	w2.putString([]byte("ssh-mldsa44-ed25519"))
	w2.putString(make([]byte, 1312))
	w2.putString(make([]byte, 32))
	linePQ := "ssh-mldsa44-ed25519 " + base64.StdEncoding.EncodeToString(w2.b)
	// Tipe tak dikenal: sidik jari tetap dihitung, recognized=false.
	w3 := &wireWriter{}
	w3.putString([]byte("ssh-asing"))
	w3.putString([]byte{1, 2, 3})
	lineUnknown := "ssh-asing " + base64.StdEncoding.EncodeToString(w3.b)

	out, err := SSHInspect([]byte(lineSK + "\n" + linePQ + "\n" + lineUnknown))
	if err != nil {
		t.Fatalf("best effort: %v", err)
	}
	s := string(out)
	if !strings.Contains(s, "Aplikasi kunci keamanan: ssh:") {
		t.Fatalf("sk-* tidak teruraikan sebagai kunci keamanan: %s", s)
	}
	if !strings.Contains(s, "ML-DSA-44 + Ed25519 (hibrida pasca-kuantum)") {
		t.Fatalf("hibrida ML-DSA tidak dikenali: %s", s)
	}
	if !strings.Contains(s, "Tipe kunci tidak dikenal") {
		t.Fatalf("tipe asing harus berlabel tidak dikenal: %s", s)
	}
	if n := strings.Count(s, `"fingerprint":"SHA256:`); n != 3 {
		t.Fatalf("ketiga kunci harus punya sidik jari, dapat %d", n)
	}
}

func TestSSHInspectGarbage(t *testing.T) {
	if _, err := SSHInspect([]byte("halo dunia, ini bukan kunci")); err == nil || !strings.Contains(errCode(err), "VALIDATION_FAILED") {
		t.Fatalf("sampah harus VALIDATION_FAILED, dapat: %v", err)
	}
	if _, err := SSHInspect([]byte("")); err == nil {
		t.Fatal("input kosong harus error")
	}
}
