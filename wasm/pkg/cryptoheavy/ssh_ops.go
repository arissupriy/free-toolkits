// #69 SSH Public Key Fingerprint Inspector (konsep §2, RFC 4253 §6.6).
// Parser format wire OpenSSH ditulis manual — x/crypto/ssh TIDAK
// diimpor (probe p11: ssh sendirian 711 KB mentah; CRY-2 membuktikan
// pola yang sama untuk crypto-lite). Sidik jari dihitung dari blob
// wire apa adanya: SHA-256 (Base64 tanpa padding, prefiks "SHA256:",
// semantik ssh.FingerprintSHA256) dan MD5 lawas (hex berkolon,
// prefiks "MD5:", semantik ssh.FingerprintLegacyMD5).
// Kunci privat DITOLAK sebelum parsing apa pun (PRIVATE_KEY_REJECTED).
// Tipe sk-* (kunci keamanan FIDO2) bersifat best effort: field yang
// dikenal diuraikan, sisanya diberi label jujur (konsep §6B).
package cryptoheavy

import (
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/elliptic"
	"crypto/md5"
	"crypto/mldsa"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/pem"
	"math/big"
	"strconv"
	"strings"
)

// --- penulis/pembaca wire RFC 4253 ---

type wireWriter struct{ b []byte }

func (w *wireWriter) putString(data []byte) {
	var lenBuf [4]byte
	binary.BigEndian.PutUint32(lenBuf[:], uint32(len(data)))
	w.b = append(w.b, lenBuf[:]...)
	w.b = append(w.b, data...)
}

func (w *wireWriter) putMPInt(v *big.Int) {
	b := v.Bytes()
	if len(b) > 0 && b[0]&0x80 != 0 {
		b = append([]byte{0x00}, b...)
	}
	if v.Sign() == 0 {
		b = []byte{}
	}
	w.putString(b)
}

type wireReader struct {
	b  []byte
	ok bool
}

func (r *wireReader) readString() []byte {
	if len(r.b) < 4 {
		r.ok = false
		return nil
	}
	n := int(binary.BigEndian.Uint32(r.b[:4]))
	r.b = r.b[4:]
	if n < 0 || n > len(r.b) {
		r.ok = false
		return nil
	}
	out := r.b[:n]
	r.b = r.b[n:]
	return out
}

func mpintBits(b []byte) int {
	for len(b) > 0 && b[0] == 0 {
		b = b[1:]
	}
	if len(b) == 0 {
		return 0
	}
	bits := (len(b) - 1) * 8
	for c := b[0]; c > 0; c >>= 1 {
		bits++
	}
	return bits
}

func fingerprintSHA256(blob []byte) string {
	sum := sha256.Sum256(blob)
	return "SHA256:" + strings.TrimRight(base64.StdEncoding.EncodeToString(sum[:]), "=")
}

func fingerprintMD5(blob []byte) string {
	sum := md5.Sum(blob)
	parts := make([]string, len(sum))
	for i, c := range sum {
		parts[i] = hex.EncodeToString([]byte{c})
	}
	return "MD5:" + strings.Join(parts, ":")
}

type sshKeyInfo struct {
	typ        string
	bits       int
	curve      string
	comment    string
	host       string
	recognized bool
	note       string
}

// parseSSHBlob menguraikan blob wire; sidik jari selalu dapat dihitung
// dari blob, detail per tipe bersifat best effort.
func parseSSHBlob(blob []byte) sshKeyInfo {
	r := &wireReader{b: blob, ok: true}
	info := sshKeyInfo{}
	info.typ = string(r.readString())
	if !r.ok {
		info.typ = ""
		info.note = "Blob tidak diawali string tipe kunci — format tidak dikenal."
		return info
	}
	switch info.typ {
	case "ssh-rsa":
		r.readString() // e
		n := r.readString()
		if r.ok {
			info.bits = mpintBits(n)
			info.recognized = true
		}
	case "ssh-dss":
		p := r.readString()
		if r.ok {
			info.bits = mpintBits(p)
			info.recognized = true
		}
	case "ssh-ed25519":
		key := r.readString()
		if r.ok && len(key) == ed25519.PublicKeySize {
			info.bits = 256
			info.curve = "Ed25519"
			info.recognized = true
		}
	case "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384", "ecdsa-sha2-nistp521":
		curve := string(r.readString())
		r.readString() // titik kurva
		if r.ok {
			info.curve = curve
			switch {
			case strings.HasSuffix(info.typ, "256"):
				info.bits = 256
			case strings.HasSuffix(info.typ, "384"):
				info.bits = 384
			case strings.HasSuffix(info.typ, "521"):
				info.bits = 521
			}
			info.recognized = true
		}
	case "sk-ssh-ed25519@openssh.com":
		key := r.readString()
		app := string(r.readString())
		if r.ok && len(key) == ed25519.PublicKeySize {
			info.bits = 256
			info.curve = "Ed25519 (kunci keamanan FIDO2)"
			info.recognized = true
			if app != "" {
				info.note = "Aplikasi kunci keamanan: " + app
			}
		} else {
			info.note = "Tipe kunci keamanan (sk-*) dikenali namanya, tetapi struktur internalnya tidak sesuai format yang dikenal."
		}
	case "sk-ecdsa-sha2-nistp256@openssh.com":
		curve := string(r.readString())
		r.readString() // titik kurva
		app := string(r.readString())
		if r.ok {
			info.bits = 256
			info.curve = curve + " (kunci keamanan FIDO2)"
			info.recognized = true
			if app != "" {
				info.note = "Aplikasi kunci keamanan: " + app
			}
		} else {
			info.note = "Tipe kunci keamanan (sk-*) dikenali namanya, tetapi struktur internalnya tidak sesuai format yang dikenal."
		}
	case "ssh-mldsa44-ed25519":
		mldsaKey := r.readString()
		edKey := r.readString()
		if r.ok && len(mldsaKey) == mldsa.MLDSA44().PublicKeySize() && len(edKey) == ed25519.PublicKeySize {
			info.curve = "ML-DSA-44 + Ed25519 (hibrida pasca-kuantum)"
			info.recognized = true
		} else {
			info.note = "Tipe hibrida pasca-kuantum dikenali namanya, tetapi struktur internalnya tidak sesuai format yang dikenal."
		}
	default:
		info.note = "Tipe kunci tidak dikenal — sidik jari tetap dihitung dari blob apa adanya."
	}
	if !info.recognized && info.note == "" {
		info.note = "Struktur blob tidak sesuai format yang dikenal untuk tipe ini — sidik jari tetap dihitung dari blob apa adanya."
	}
	return info
}

func looksLikeKeyType(tok string) bool {
	return strings.HasPrefix(tok, "ssh-") || strings.HasPrefix(tok, "ecdsa-") || strings.HasPrefix(tok, "sk-")
}

// spkiToSSHBlob mengubah kunci publik SPKI (PEM) menjadi blob wire SSH.
func spkiToSSHBlob(der []byte) ([]byte, error) {
	pub, err := x509.ParsePKIXPublicKey(der)
	if err != nil {
		return nil, codedError("INVALID_PEM", "Blok PUBLIC KEY tidak dapat diuraikan sebagai SPKI.")
	}
	w := &wireWriter{}
	switch k := pub.(type) {
	case ed25519.PublicKey:
		w.putString([]byte("ssh-ed25519"))
		w.putString(k)
	case *rsa.PublicKey:
		w.putString([]byte("ssh-rsa"))
		w.putMPInt(big.NewInt(int64(k.E)))
		w.putMPInt(k.N)
	case *ecdsa.PublicKey:
		bits := k.Curve.Params().BitSize
		name := "ecdsa-sha2-nistp" + strconv.Itoa(bits)
		w.putString([]byte(name))
		w.putString([]byte("nistp" + strconv.Itoa(bits)))
		w.putString(elliptic.Marshal(k.Curve, k.X, k.Y))
	default:
		return nil, validationFailed("Tipe kunci SPKI ini belum didukung untuk konversi ke format OpenSSH (yang didukung: Ed25519, RSA, ECDSA).")
	}
	return w.b, nil
}

func writeKeyJSON(sb *strings.Builder, info sshKeyInfo, blob []byte) {
	sb.WriteString(`{"type":`)
	sb.WriteString(quoteJSON(info.typ))
	if info.bits > 0 {
		sb.WriteString(`,"bits":`)
		sb.WriteString(strconv.Itoa(info.bits))
	}
	if info.curve != "" {
		sb.WriteString(`,"curve":`)
		sb.WriteString(quoteJSON(info.curve))
	}
	if info.host != "" {
		sb.WriteString(`,"host":`)
		sb.WriteString(quoteJSON(info.host))
	}
	if info.comment != "" {
		sb.WriteString(`,"comment":`)
		sb.WriteString(quoteJSON(info.comment))
	}
	sb.WriteString(`,"fingerprint":`)
	sb.WriteString(quoteJSON(fingerprintSHA256(blob)))
	sb.WriteString(`,"fingerprintMd5":`)
	sb.WriteString(quoteJSON(fingerprintMD5(blob)))
	sb.WriteString(`,"recognized":`)
	sb.WriteString(strconv.FormatBool(info.recognized))
	if info.note != "" {
		sb.WriteString(`,"note":`)
		sb.WriteString(quoteJSON(info.note))
	}
	sb.WriteString(`,"blobBase64":`)
	sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(blob)))
	sb.WriteByte('}')
}

// SSHInspect memeriksa satu/lebih kunci publik SSH (authorized_keys,
// known_hosts, atau PEM SPKI) dan mengembalikan sidik jarinya.
func SSHInspect(input []byte) ([]byte, error) {
	s := string(input)
	if strings.Contains(s, "PRIVATE KEY") {
		return nil, codedError("PRIVATE_KEY_REJECTED", "Input mengandung kunci privat — tool ini hanya menerima kunci publik. Kunci privat tidak pernah diproses atau disimpan di sini.")
	}
	type entry struct {
		info sshKeyInfo
		blob []byte
	}
	var entries []entry

	if strings.Contains(s, "-----BEGIN PUBLIC KEY-----") {
		block, _ := pem.Decode([]byte(s))
		if block == nil {
			return nil, codedError("INVALID_PEM", "Blok PUBLIC KEY tidak dapat dibaca (format PEM rusak).")
		}
		blob, err := spkiToSSHBlob(block.Bytes)
		if err != nil {
			return nil, err
		}
		entries = append(entries, entry{parseSSHBlob(blob), blob})
	} else {
		for _, line := range strings.Split(s, "\n") {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			fields := strings.Fields(line)
			matched := false
			for idx := 0; idx+1 < len(fields) && idx <= 2; idx++ {
				if !looksLikeKeyType(fields[idx]) {
					continue
				}
				blob, err := base64.StdEncoding.DecodeString(fields[idx+1])
				if err != nil {
					continue
				}
				probe := &wireReader{b: blob, ok: true}
				if string(probe.readString()) != fields[idx] || !probe.ok {
					continue
				}
				info := parseSSHBlob(blob)
				if idx == 1 {
					info.host = fields[0]
				} else if idx == 2 {
					info.host = fields[1]
				}
				if idx+2 < len(fields) {
					info.comment = strings.Join(fields[idx+2:], " ")
				}
				entries = append(entries, entry{info, blob})
				matched = true
				break
			}
			if !matched {
				// Baris tidak dikenal: lewati diam-diam bila baris lain
				// berhasil; dilaporkan lewat hitungan di UI.
				continue
			}
		}
	}
	if len(entries) == 0 {
		return nil, validationFailed("Tidak ada kunci publik SSH yang ditemukan. Tempel baris authorized_keys / known_hosts, atau kunci publik PEM (SPKI).")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"ssh-fingerprint-inspector","keys":[`)
	for i, e := range entries {
		if i > 0 {
			sb.WriteByte(',')
		}
		writeKeyJSON(&sb, e.info, e.blob)
	}
	sb.WriteString(`]}`)
	return []byte(sb.String()), nil
}
