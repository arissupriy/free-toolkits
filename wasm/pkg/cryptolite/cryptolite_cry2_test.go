package cryptolite

import (
	"crypto/ed25519"
	"crypto/pbkdf2"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/sha512"
	"crypto/x509"
	"encoding/base32"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"strconv"
	"strings"
	"testing"
)

// Tes CRY-2 (#59/#60/#63/#66/#68). Vektor BIP39 diverifikasi silang
// dengan implementasi Python independen (hashlib.pbkdf2_hmac +
// wordlist yang sama, 2026-12-07) dan cocok dengan vectors.json resmi
// trezor/python-mnemonic. Vektor TOTP/HOTP dari RFC 6238/4226,
// diverifikasi silang dengan Python hmac. Tanpa encoding/json (aturan
// modul, juga di tes) — parser mini mustJSON dari cryptolite_test.go.

func errCode(t *testing.T, err error) string {
	t.Helper()
	if err == nil {
		t.Fatal("error diharapkan, got nil")
	}
	ce, ok := err.(*CodedError)
	if !ok {
		t.Fatalf("error bukan CodedError: %v", err)
	}
	return ce.Code
}

// --- #59 AES-GCM ---

func TestPBKDF2SHA256Vectors(t *testing.T) {
	// Vektor PBKDF2-HMAC-SHA-256 yang dikenal luas (password/salt).
	k1, err := pbkdf2.Key(sha256.New, "password", []byte("salt"), 1, 32)
	if err != nil {
		t.Fatal(err)
	}
	if hex.EncodeToString(k1) != "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b" {
		t.Errorf("pbkdf2 iter=1: %x", k1)
	}
	k2, err := pbkdf2.Key(sha256.New, "password", []byte("salt"), 2, 32)
	if err != nil {
		t.Fatal(err)
	}
	if hex.EncodeToString(k2) != "ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43" {
		t.Errorf("pbkdf2 iter=2: %x", k2)
	}
}

func TestAESGCMRoundTripPassword(t *testing.T) {
	plain := []byte("halo dunia — rahasia!")
	opts := map[string]string{"keyMode": "password", "password": "kata-sandi-kuat"}
	out, err := AESEncrypt(plain, opts)
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	env, _ := m["envelope"].(string)
	if !strings.HasPrefix(env, "ftk1.") {
		t.Fatalf("envelope harus diawali ftk1.: %s", env)
	}
	if m["keyBits"] != float64(256) {
		t.Errorf("keyBits: %v", m["keyBits"])
	}
	back, err := AESDecrypt([]byte(env), opts)
	if err != nil {
		t.Fatal(err)
	}
	dm := mustJSON(t, back)
	if dm["text"] != string(plain) {
		t.Errorf("round-trip: got %v", dm["text"])
	}
	// Enkripsi kedua harus berbeda (salt + nonce acak per enkripsi).
	out2, err := AESEncrypt(plain, opts)
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out2)["envelope"] == env {
		t.Error("dua enkripsi tidak boleh menghasilkan envelope identik")
	}
}

func TestAESGCMWrongPasswordAndTamper(t *testing.T) {
	opts := map[string]string{"keyMode": "password", "password": "benar"}
	out, err := AESEncrypt([]byte("data"), opts)
	if err != nil {
		t.Fatal(err)
	}
	env := mustJSON(t, out)["envelope"].(string)
	// Password salah.
	_, err = AESDecrypt([]byte(env), map[string]string{"keyMode": "password", "password": "salah"})
	if code := errCode(t, err); code != "WRONG_PASSWORD_OR_CORRUPT" {
		t.Errorf("password salah: kode %s", code)
	}
	// Satu karakter payload diubah -> kode yang sama (tanpa orakel).
	tampered := []byte(env)
	i := len(tampered) - 3
	if tampered[i] == 'A' {
		tampered[i] = 'B'
	} else {
		tampered[i] = 'A'
	}
	_, err = AESDecrypt(tampered, opts)
	if code := errCode(t, err); code != "WRONG_PASSWORD_OR_CORRUPT" {
		t.Errorf("tamper: kode %s", code)
	}
	// Format asing ditolak INVALID_ENVELOPE.
	_, err = AESDecrypt([]byte("bukan-envelope"), opts)
	if code := errCode(t, err); code != "INVALID_ENVELOPE" {
		t.Errorf("format asing: kode %s", code)
	}
	_, err = AESDecrypt([]byte("ftk1.!!!"), opts)
	if code := errCode(t, err); code != "INVALID_ENVELOPE" {
		t.Errorf("base64 rusak: kode %s", code)
	}
}

func TestAESGCMRawKeyAndSizes(t *testing.T) {
	keyHex := strings.Repeat("ab", 32) // 32 byte
	opts := map[string]string{"keyMode": "rawkey", "rawKey": keyHex}
	out, err := AESEncrypt([]byte("dengan kunci mentah"), opts)
	if err != nil {
		t.Fatal(err)
	}
	env := mustJSON(t, out)["envelope"].(string)
	back, err := AESDecrypt([]byte(env), opts)
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, back)["text"] != "dengan kunci mentah" {
		t.Error("round-trip kunci mentah gagal")
	}
	// AES-128 via password (keySize harus sama saat dekripsi).
	o128 := map[string]string{"keyMode": "password", "password": "pw", "keySize": "128"}
	out, err = AESEncrypt([]byte("kecil"), o128)
	if err != nil {
		t.Fatal(err)
	}
	env = mustJSON(t, out)["envelope"].(string)
	back, err = AESDecrypt([]byte(env), o128)
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, back)["text"] != "kecil" {
		t.Error("round-trip AES-128 gagal")
	}
	// Kunci mentah tidak valid.
	_, err = AESEncrypt([]byte("x"), map[string]string{"keyMode": "rawkey", "rawKey": "zz"})
	if err == nil {
		t.Error("kunci mentah invalid harus ditolak")
	}
}

// --- #60 Keygen ---

func TestKeygenEd25519(t *testing.T) {
	out, err := Keygen(map[string]string{"algo": "ed25519"})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	pubPEM, _ := m["publicPem"].(string)
	privPEM, _ := m["privatePem"].(string)
	block, _ := pem.Decode([]byte(pubPEM))
	if block == nil || block.Type != "PUBLIC KEY" {
		t.Fatal("publicPem bukan blok PUBLIC KEY")
	}
	pub, err := x509.ParsePKIXPublicKey(block.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	pblock, _ := pem.Decode([]byte(privPEM))
	if pblock == nil || pblock.Type != "PRIVATE KEY" {
		t.Fatal("privatePem bukan blok PRIVATE KEY")
	}
	priv, err := x509.ParsePKCS8PrivateKey(pblock.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	// Publik dari privat harus sama dengan publik yang diekspor.
	edPriv, ok := priv.(ed25519.PrivateKey)
	if !ok {
		t.Fatalf("privat bukan Ed25519: %T", priv)
	}
	pubDER2, _ := x509.MarshalPKIXPublicKey(edPriv.Public())
	pubDER1, _ := x509.MarshalPKIXPublicKey(pub)
	if string(pubDER1) != string(pubDER2) {
		t.Error("kunci publik tidak cocok dengan kunci privat")
	}
	sshLine, _ := m["openssh"].(string)
	if !strings.HasPrefix(sshLine, "ssh-ed25519 ") {
		t.Errorf("openssh: %s", sshLine)
	}
	// Sidik jari harus sama dengan fingerprintOf atas blob dari baris SSH.
	raw, err := base64.StdEncoding.DecodeString(strings.Fields(sshLine)[1])
	if err != nil {
		t.Fatal(err)
	}
	if m["fingerprint"] != fingerprintOf(raw) {
		t.Errorf("fingerprint tidak cocok: %v", m["fingerprint"])
	}
	// JWK publik: kty OKP, crv Ed25519, x 43 karakter base64url (32 byte).
	jwk := m["publicJwk"].(string)
	jm := mustJSON(t, []byte(jwk))
	if jm["kty"] != "OKP" || jm["crv"] != "Ed25519" || len(jm["x"].(string)) != 43 {
		t.Errorf("JWK publik: %s", jwk)
	}
	pjm := mustJSON(t, []byte(m["privateJwk"].(string)))
	if len(pjm["d"].(string)) != 43 {
		t.Errorf("JWK privat d: %s", m["privateJwk"])
	}
}

func TestKeygenRSA2048(t *testing.T) {
	out, err := Keygen(map[string]string{"algo": "rsa", "bits": "2048"})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	if m["bits"] != float64(2048) {
		t.Errorf("bits: %v", m["bits"])
	}
	if !strings.HasPrefix(m["openssh"].(string), "ssh-rsa ") {
		t.Error("openssh RSA harus diawali ssh-rsa")
	}
	jm := mustJSON(t, []byte(m["privateJwk"].(string)))
	for _, f := range []string{"n", "e", "d", "p", "q", "dp", "dq", "qi"} {
		if _, ok := jm[f]; !ok {
			t.Errorf("JWK RSA kehilangan field %s", f)
		}
	}
	block, _ := pem.Decode([]byte(m["privatePem"].(string)))
	priv, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	rsaPriv, ok := priv.(*rsa.PrivateKey)
	if !ok {
		t.Fatalf("privat bukan RSA: %T", priv)
	}
	if rsaPriv.PublicKey.N.BitLen() != 2048 {
		t.Errorf("modulus harus 2048 bit, got %d", rsaPriv.PublicKey.N.BitLen())
	}
}

func TestKeygenECDSA(t *testing.T) {
	out, err := Keygen(map[string]string{"algo": "ecdsa-p256"})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	if m["curve"] != "P-256" {
		t.Errorf("curve: %v", m["curve"])
	}
	if !strings.HasPrefix(m["openssh"].(string), "ecdsa-sha2-nistp256 ") {
		t.Errorf("openssh: %s", m["openssh"])
	}
	jm := mustJSON(t, []byte(m["publicJwk"].(string)))
	if jm["kty"] != "EC" || len(jm["x"].(string)) != 43 || len(jm["y"].(string)) != 43 {
		t.Errorf("JWK EC: %s", m["publicJwk"])
	}
}

// --- #63 Password hash ---

func TestArgon2idPHCRoundTrip(t *testing.T) {
	pw := []byte("password-yang-benar")
	out, err := PasswordHash(pw, map[string]string{"algo": "argon2id"})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	hash := m["hash"].(string)
	if !strings.HasPrefix(hash, "$argon2id$v=19$m=19456,t=2,p=1$") {
		t.Fatalf("format PHC: %s", hash)
	}
	v, err := PasswordVerify(pw, map[string]string{"hash": hash})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != true {
		t.Error("password benar harus COCOK")
	}
	v, err = PasswordVerify([]byte("password-yang-salah"), map[string]string{"hash": hash})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != false {
		t.Error("password salah harus TIDAK COCOK")
	}
}

func TestBcryptRoundTrip(t *testing.T) {
	pw := []byte("rahasia123")
	out, err := PasswordHash(pw, map[string]string{"algo": "bcrypt"})
	if err != nil {
		t.Fatal(err)
	}
	hash := mustJSON(t, out)["hash"].(string)
	if !strings.HasPrefix(hash, "$2a$10$") {
		t.Fatalf("bcrypt cost 10: %s", hash)
	}
	v, err := PasswordVerify(pw, map[string]string{"hash": hash})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != true {
		t.Error("bcrypt password benar harus COCOK")
	}
	v, err = PasswordVerify([]byte("bukan"), map[string]string{"hash": hash})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != false {
		t.Error("bcrypt password salah harus TIDAK COCOK")
	}
}

func TestBcryptTooLong(t *testing.T) {
	long := []byte(strings.Repeat("a", 73))
	_, err := PasswordHash(long, map[string]string{"algo": "bcrypt"})
	if code := errCode(t, err); code != "PASSWORD_TOO_LONG" {
		t.Errorf("generate 73 byte: kode %s", code)
	}
	// Tepat 72 byte diterima.
	okOut, err := PasswordHash([]byte(strings.Repeat("a", 72)), map[string]string{"algo": "bcrypt"})
	if err != nil {
		t.Fatalf("72 byte harus diterima: %v", err)
	}
	hash := mustJSON(t, okOut)["hash"].(string)
	_, err = PasswordVerify(long, map[string]string{"hash": hash})
	if code := errCode(t, err); code != "PASSWORD_TOO_LONG" {
		t.Errorf("verify 73 byte: kode %s", code)
	}
	// Argon2id TIDAK punya batas 72 byte.
	if _, err := PasswordHash(long, map[string]string{"algo": "argon2id"}); err != nil {
		t.Errorf("argon2id 73 byte harus diterima: %v", err)
	}
}

// --- #66 BIP39 ---

func TestWordlistIntegrity(t *testing.T) {
	bip39Load()
	if len(bip39Words) != 2048 {
		t.Fatalf("wordlist harus 2.048 kata, got %d", len(bip39Words))
	}
	if bip39Words[0] != "abandon" || bip39Words[2047] != "zoo" {
		t.Error("kata pertama/terakhir salah")
	}
	sum := sha256.Sum256([]byte(bip39WordlistRaw))
	if hex.EncodeToString(sum[:]) != "2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda" {
		t.Errorf("hash wordlist berubah: %x", sum)
	}
}

func TestBip39Vectors(t *testing.T) {
	// Vektor resmi trezor/python-mnemonic (diverifikasi silang Python).
	cases := []struct {
		entropyHex string
		mnemonic   string
	}{
		{"00000000000000000000000000000000", "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"},
		{"ffffffffffffffffffffffffffffffff", "zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong"},
		{"7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f", "legal winner thank year wave sausage worth useful legal winner thank yellow"},
		{"80808080808080808080808080808080", "letter advice cage absurd amount doctor acoustic avoid letter advice cage above"},
		{"0000000000000000000000000000000000000000000000000000000000000000", "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art"},
	}
	for _, c := range cases {
		entropy, _ := hex.DecodeString(c.entropyHex)
		idx, err := entropyToMnemonicWords(entropy)
		if err != nil {
			t.Fatal(err)
		}
		bip39Load()
		words := make([]string, len(idx))
		for i, v := range idx {
			words[i] = bip39Words[v]
		}
		if strings.Join(words, " ") != c.mnemonic {
			t.Errorf("entropi %s: got %q", c.entropyHex[:8], strings.Join(words, " "))
		}
		// Round-trip balik harus valid.
		back, wrong, _, ok := mnemonicToEntropy(words)
		if wrong != "" || !ok || hex.EncodeToString(back) != c.entropyHex {
			t.Errorf("round-trip %s gagal", c.entropyHex[:8])
		}
	}
}

func TestBip39SeedVectors(t *testing.T) {
	mnemonic := "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"
	out, err := Bip39Seed([]byte(mnemonic), map[string]string{"passphrase": "TREZOR"})
	if err != nil {
		t.Fatal(err)
	}
	if got := mustJSON(t, out)["seedHex"]; got != "c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04" {
		t.Errorf("seed TREZOR: %v", got)
	}
	out, err = Bip39Seed([]byte(mnemonic), map[string]string{})
	if err != nil {
		t.Fatal(err)
	}
	if got := mustJSON(t, out)["seedHex"]; got != "5eb00bbddcf069084889a8ab9155568165f5c453ccb85e70811aaed6f6da5fc19a5ac40b389cd370d086206dec8aa6c43daea6690f20ad3d8d48b2d2ce9e38e4" {
		t.Errorf("seed kosong: %v", got)
	}
	// PBKDF2-HMAC-SHA-512 sanity (turunan yang sama dipakai seed).
	k, err := pbkdf2.Key(sha512.New, "password", []byte("salt"), 1, 64)
	if err != nil {
		t.Fatal(err)
	}
	if len(k) != 64 {
		t.Error("pbkdf2 sha512 harus 64 byte")
	}
}

func TestBip39Validate(t *testing.T) {
	good := "legal winner thank year wave sausage worth useful legal winner thank yellow"
	out, err := Bip39Validate([]byte(good))
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	if m["valid"] != true {
		t.Errorf("mnemonic resmi harus valid: %v", m)
	}
	// Kata asing -> lokasi dilaporkan.
	bad := "legal winner thank year wave sausage worth useful legal winner thank notaword"
	out, err = Bip39Validate([]byte(bad))
	if err != nil {
		t.Fatal(err)
	}
	m = mustJSON(t, out)
	if m["valid"] != false || m["unknownWord"] != "notaword" || m["unknownIndex"] != float64(11) {
		t.Errorf("kata asing: %v", m)
	}
	// Semua kata dikenal tapi checksum rusak (tukar dua kata pertama).
	swapped := "winner legal thank year wave sausage worth useful legal winner thank yellow"
	out, err = Bip39Validate([]byte(swapped))
	if err != nil {
		t.Fatal(err)
	}
	m = mustJSON(t, out)
	if m["valid"] != false || m["checksumOk"] != false {
		t.Errorf("checksum rusak: %v", m)
	}
	// Seed dari mnemonic tidak valid ditolak INVALID_MNEMONIC.
	_, err = Bip39Seed([]byte(bad), map[string]string{})
	if code := errCode(t, err); code != "INVALID_MNEMONIC" {
		t.Errorf("seed mnemonic invalid: kode %s", code)
	}
	// Generate: 24 kata valid.
	gen, err := Bip39Generate(map[string]string{"words": "24"})
	if err != nil {
		t.Fatal(err)
	}
	gm := mustJSON(t, gen)
	if gm["wordCount"] != float64(24) {
		t.Errorf("wordCount: %v", gm["wordCount"])
	}
	vOut, err := Bip39Validate([]byte(gm["mnemonic"].(string)))
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, vOut)["valid"] != true {
		t.Error("mnemonic hasil generate harus valid")
	}
}

// --- #68 TOTP / HOTP ---

const totpSecretB32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" // "12345678901234567890"

func TestTotpRFC6238(t *testing.T) {
	cases := []struct {
		atUnix string
		algo   string
		secret string
		want   string
	}{
		{"59", "SHA1", totpSecretB32, "94287082"},
		{"1111111109", "SHA1", totpSecretB32, "07081804"},
		{"1234567890", "SHA1", totpSecretB32, "89005924"},
		{"59", "SHA256", base32.StdEncoding.EncodeToString([]byte("12345678901234567890123456789012")), "46119246"},
		{"59", "SHA512", base32.StdEncoding.EncodeToString([]byte("1234567890123456789012345678901234567890123456789012345678901234")), "90693936"},
	}
	for _, c := range cases {
		out, err := TotpCode(map[string]string{
			"secret": c.secret, "algo": c.algo, "digits": "8", "period": "30", "atUnix": c.atUnix,
		})
		if err != nil {
			t.Fatal(err)
		}
		if got := mustJSON(t, out)["code"]; got != c.want {
			t.Errorf("TOTP %s t=%s: got %v want %s", c.algo, c.atUnix, got, c.want)
		}
	}
	// Verifikasi: kode t=59 lolos di t=59; kode periode berikutnya (t=89)
	// juga lolos karena jendela ±1 langkah.
	v, err := TotpVerify(map[string]string{
		"secret": totpSecretB32, "algo": "SHA1", "digits": "8", "period": "30", "atUnix": "59", "code": "94287082",
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != true {
		t.Error("verifikasi kode benar harus COCOK")
	}
	next, err := TotpCode(map[string]string{"secret": totpSecretB32, "digits": "8", "atUnix": "89"})
	if err != nil {
		t.Fatal(err)
	}
	nextCode := mustJSON(t, next)["code"].(string)
	v, err = TotpVerify(map[string]string{
		"secret": totpSecretB32, "digits": "8", "atUnix": "59", "code": nextCode,
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != true {
		t.Error("kode +1 langkah harus lolos jendela ±1")
	}
	v, err = TotpVerify(map[string]string{
		"secret": totpSecretB32, "digits": "8", "atUnix": "59", "code": "00000000",
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != false {
		t.Error("kode salah harus TIDAK COCOK")
	}
}

func TestHotpRFC4226(t *testing.T) {
	want := []string{"755224", "287082", "359152", "969429", "338314"}
	for counter, w := range want {
		out, err := HotpCode(map[string]string{
			"secret": totpSecretB32, "counter": strconv.Itoa(counter),
		})
		if err != nil {
			t.Fatal(err)
		}
		if got := mustJSON(t, out)["code"]; got != w {
			t.Errorf("HOTP counter %d: got %v want %s", counter, got, w)
		}
	}
	v, err := HotpVerify(map[string]string{"secret": totpSecretB32, "counter": "0", "code": "755224"})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, v)["match"] != true {
		t.Error("HOTP verify harus COCOK")
	}
}

func TestTotpEnrollAndParse(t *testing.T) {
	out, err := TotpEnroll(map[string]string{
		"issuer": "Example", "account": "alice@example.com", "secret": totpSecretB32,
	})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	url, _ := m["url"].(string)
	if !strings.HasPrefix(url, "otpauth://totp/") {
		t.Fatalf("url: %s", url)
	}
	if m["secret"] != totpSecretB32 {
		t.Errorf("secret: %v", m["secret"])
	}
	parsed, err := TotpParse([]byte(url))
	if err != nil {
		t.Fatal(err)
	}
	pm := mustJSON(t, parsed)
	if pm["type"] != "totp" || pm["issuer"] != "Example" || pm["account"] != "alice@example.com" || pm["secret"] != totpSecretB32 {
		t.Errorf("parse: %v", pm)
	}
	// Enroll tanpa secret -> secret acak 32 karakter Base32 (20 byte).
	out, err = TotpEnroll(map[string]string{"issuer": "Example", "account": "bob@example.com"})
	if err != nil {
		t.Fatal(err)
	}
	if len(mustJSON(t, out)["secret"].(string)) != 32 {
		t.Errorf("secret acak: %v", mustJSON(t, out)["secret"])
	}
	// Secret rusak ditolak.
	_, err = TotpCode(map[string]string{"secret": "bukan!base32"})
	if err == nil {
		t.Error("secret bukan Base32 harus ditolak")
	}
}
