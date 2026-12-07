// #60 RSA / Ed25519 Key Pair Generator (konsep §2, RFC 8032 / FIPS 186-5).
// Default Ed25519; RSA diberi label "jalur lawas" di UI (NIST IR 8547:
// depresiasi setelah 2030, larangan setelah 2035). Ekspor: PKCS#8 PEM
// (privat), SPKI PEM (publik), JWK (dibangun manual, tanpa encoding/json),
// dan baris OpenSSH authorized_keys — format wire SSH dibangun manual
// per RFC 4253 §6.6 / RFC 8709 agar x/crypto/ssh TIDAK diimpor ke
// crypto-lite (probe p11: ssh sendirian 711 KB mentah — terlalu besar
// untuk modul lite). Sidik jari SHA256 atas blob wire SSH — semantik
// yang sama dengan #69 (ssh.FingerprintSHA256).
package cryptolite

import (
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/binary"
	"encoding/pem"
	"math/big"
	"strconv"
	"strings"
)

// byteBuf menampung blob wire SSH (byte-aman).
type byteBuf struct{ b []byte }

func (w *byteBuf) putString(data []byte) {
	var lenBuf [4]byte
	binary.BigEndian.PutUint32(lenBuf[:], uint32(len(data)))
	w.b = append(w.b, lenBuf[:]...)
	w.b = append(w.b, data...)
}

func (w *byteBuf) putMPInt(v *big.Int) {
	b := v.Bytes()
	if len(b) > 0 && b[0]&0x80 != 0 {
		b = append([]byte{0x00}, b...)
	}
	if v.Sign() == 0 {
		b = []byte{}
	}
	w.putString(b)
}

func b64url(b []byte) string {
	return base64.RawURLEncoding.EncodeToString(b)
}

// padBytes mengembalikan big.Int sebagai byte big-endian panjang tetap.
func padBytes(v *big.Int, size int) []byte {
	b := v.Bytes()
	if len(b) >= size {
		return b
	}
	out := make([]byte, size)
	copy(out[size-len(b):], b)
	return out
}

func pemEncode(blockType string, der []byte) string {
	return string(pem.EncodeToMemory(&pem.Block{Type: blockType, Bytes: der}))
}

// jwkBuilder merakit objek JWK field demi field (tanpa encoding/json).
type jwkBuilder struct {
	sb    strings.Builder
	first bool
}

func newJWK() *jwkBuilder {
	b := &jwkBuilder{first: true}
	b.sb.WriteByte('{')
	return b
}

func (b *jwkBuilder) field(name, value string) *jwkBuilder {
	if !b.first {
		b.sb.WriteByte(',')
	}
	b.first = false
	b.sb.WriteString(quoteJSON(name))
	b.sb.WriteByte(':')
	b.sb.WriteString(quoteJSON(value))
	return b
}

func (b *jwkBuilder) String() string { return b.sb.String() + "}" }

// fingerprintOf: "SHA256:" + Base64(sha256(blob)) tanpa padding — format
// ssh.FingerprintSHA256 di x/crypto/ssh.
func fingerprintOf(blob []byte) string {
	sum := sha256.Sum256(blob)
	return "SHA256:" + strings.TrimRight(base64.StdEncoding.EncodeToString(sum[:]), "=")
}

// Keygen membuat satu pasangan kunci. opts: algo
// (ed25519|ecdsa-p256|ecdsa-p384|ecdsa-p521|rsa), bits (RSA: 2048|3072|4096).
func Keygen(opts map[string]string) ([]byte, error) {
	algo := strings.ToLower(optString(opts, "algo", "ed25519"))
	var priv any
	var pub any
	curveName := ""
	rsaBits := 0
	switch algo {
	case "ed25519":
		p, k, err := ed25519.GenerateKey(rand.Reader)
		if err != nil {
			return nil, internalError("Gagal membuat kunci Ed25519.")
		}
		pub, priv = p, k
	case "ecdsa-p256", "ecdsa-p384", "ecdsa-p521":
		var curve elliptic.Curve
		switch algo {
		case "ecdsa-p256":
			curve, curveName = elliptic.P256(), "P-256"
		case "ecdsa-p384":
			curve, curveName = elliptic.P384(), "P-384"
		default:
			curve, curveName = elliptic.P521(), "P-521"
		}
		k, err := ecdsa.GenerateKey(curve, rand.Reader)
		if err != nil {
			return nil, internalError("Gagal membuat kunci ECDSA.")
		}
		pub, priv = &k.PublicKey, k
	case "rsa":
		rsaBits = optInt(opts, "bits", 2048)
		if rsaBits != 2048 && rsaBits != 3072 && rsaBits != 4096 {
			return nil, validationFailed("Ukuran RSA harus 2048, 3072, atau 4096 bit.")
		}
		k, err := rsa.GenerateKey(rand.Reader, rsaBits)
		if err != nil {
			return nil, internalError("Gagal membuat kunci RSA.")
		}
		pub, priv = &k.PublicKey, k
	default:
		return nil, validationFailed("Algoritma tidak dikenal: " + algo + " — pakai ed25519, ecdsa-p256, ecdsa-p384, ecdsa-p521, atau rsa.")
	}

	privDER, err := x509.MarshalPKCS8PrivateKey(priv)
	if err != nil {
		return nil, internalError("Gagal mengekspor kunci privat PKCS#8.")
	}
	pubDER, err := x509.MarshalPKIXPublicKey(pub)
	if err != nil {
		return nil, internalError("Gagal mengekspor kunci publik SPKI.")
	}

	var pubJWK, privJWK, sshLine, fingerprint string
	switch k := priv.(type) {
	case ed25519.PrivateKey:
		p := k.Public().(ed25519.PublicKey)
		pubJWK = newJWK().field("kty", "OKP").field("crv", "Ed25519").field("x", b64url(p)).String()
		privJWK = newJWK().field("kty", "OKP").field("crv", "Ed25519").field("x", b64url(p)).field("d", b64url(k.Seed())).String()
		blob := &byteBuf{}
		blob.putString([]byte("ssh-ed25519"))
		blob.putString(p)
		sshLine = "ssh-ed25519 " + base64.StdEncoding.EncodeToString(blob.b)
		fingerprint = fingerprintOf(blob.b)
	case *ecdsa.PrivateKey:
		size := (k.Curve.Params().BitSize + 7) / 8
		point := elliptic.Marshal(k.Curve, k.PublicKey.X, k.PublicKey.Y)
		pubJWK = newJWK().field("kty", "EC").field("crv", curveName).
			field("x", b64url(padBytes(k.PublicKey.X, size))).
			field("y", b64url(padBytes(k.PublicKey.Y, size))).String()
		privJWK = newJWK().field("kty", "EC").field("crv", curveName).
			field("x", b64url(padBytes(k.PublicKey.X, size))).
			field("y", b64url(padBytes(k.PublicKey.Y, size))).
			field("d", b64url(padBytes(k.D, size))).String()
		sshName := "ecdsa-sha2-nistp" + strings.TrimPrefix(curveName, "P-")
		blob := &byteBuf{}
		blob.putString([]byte(sshName))
		blob.putString([]byte("nistp" + strings.TrimPrefix(curveName, "P-")))
		blob.putString(point)
		sshLine = sshName + " " + base64.StdEncoding.EncodeToString(blob.b)
		fingerprint = fingerprintOf(blob.b)
	case *rsa.PrivateKey:
		k.Precompute()
		eBytes := big.NewInt(int64(k.PublicKey.E)).Bytes()
		pub := newJWK().field("kty", "RSA").field("n", b64url(k.PublicKey.N.Bytes())).field("e", b64url(eBytes))
		pubJWK = pub.String()
		privB := newJWK().field("kty", "RSA").field("n", b64url(k.PublicKey.N.Bytes())).field("e", b64url(eBytes)).
			field("d", b64url(k.D.Bytes()))
		if len(k.Primes) == 2 {
			privB.field("p", b64url(k.Primes[0].Bytes())).
				field("q", b64url(k.Primes[1].Bytes())).
				field("dp", b64url(k.Precomputed.Dp.Bytes())).
				field("dq", b64url(k.Precomputed.Dq.Bytes())).
				field("qi", b64url(k.Precomputed.Qinv.Bytes()))
		}
		privJWK = privB.String()
		blob := &byteBuf{}
		blob.putString([]byte("ssh-rsa"))
		blob.putMPInt(big.NewInt(int64(k.PublicKey.E)))
		blob.putMPInt(k.PublicKey.N)
		sshLine = "ssh-rsa " + base64.StdEncoding.EncodeToString(blob.b)
		fingerprint = fingerprintOf(blob.b)
	}

	var sb strings.Builder
	sb.WriteString(`{"tool":"key-pair-generator","algo":`)
	sb.WriteString(quoteJSON(algo))
	if rsaBits > 0 {
		sb.WriteString(`,"bits":`)
		sb.WriteString(strconv.Itoa(rsaBits))
	}
	if curveName != "" {
		sb.WriteString(`,"curve":`)
		sb.WriteString(quoteJSON(curveName))
	}
	sb.WriteString(`,"publicPem":`)
	sb.WriteString(quoteJSON(pemEncode("PUBLIC KEY", pubDER)))
	sb.WriteString(`,"privatePem":`)
	sb.WriteString(quoteJSON(pemEncode("PRIVATE KEY", privDER)))
	sb.WriteString(`,"publicJwk":`)
	sb.WriteString(quoteJSON(pubJWK))
	sb.WriteString(`,"privateJwk":`)
	sb.WriteString(quoteJSON(privJWK))
	sb.WriteString(`,"openssh":`)
	sb.WriteString(quoteJSON(sshLine))
	sb.WriteString(`,"fingerprint":`)
	sb.WriteString(quoteJSON(fingerprint))
	sb.WriteString(`,"spkiFingerprint":`)
	sb.WriteString(quoteJSON(fingerprintOf(pubDER)))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
