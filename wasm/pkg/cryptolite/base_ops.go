// #64 Base32 / Base58 / Base64 / Base85 Encoder & Decoder (konsep §2,
// RFC 4648 + RFC 32 Z85). Base58 HANYA alfabet Bitcoin via
// github.com/mr-tron/base58 v1.3.1 — jangan pernah memakai paket
// peniru backdoor Des 2026 (Jebakan 1, lihat spec §5). Ascii85 (Adobe)
// dan Z85 diimplementasi sendiri (~40 baris tiap varian) dan TIDAK saling
// bertukar (Jebakan 8). Base encoding BUKAN enkripsi — label itu ada di UI.
package cryptolite

import (
	"encoding/base32"
	"encoding/base64"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/mr-tron/base58"
)

// --- Ascii85 (Adobe) ---

func ascii85Encode(input []byte) string {
	var sb strings.Builder
	for i := 0; i < len(input); i += 4 {
		chunk := input[i:]
		n := 4
		if len(chunk) < 4 {
			n = len(chunk)
		}
		var v uint32
		for j := 0; j < 4; j++ {
			v <<= 8
			if j < n {
				v |= uint32(chunk[j])
			}
		}
		if n == 4 && v == 0 {
			sb.WriteByte('z')
			continue
		}
		var out [5]byte
		for j := 4; j >= 0; j-- {
			out[j] = byte(v%85 + 33)
			v /= 85
		}
		sb.Write(out[:n+1])
	}
	return sb.String()
}

func ascii85Decode(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "<~") && strings.HasSuffix(s, "~>") {
		s = s[2 : len(s)-2]
	}
	var cleaned []byte
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c == ' ' || c == '\t' || c == '\n' || c == '\r' {
			continue
		}
		cleaned = append(cleaned, c)
	}
	var out []byte
	i := 0
	for i < len(cleaned) {
		if cleaned[i] == 'z' {
			out = append(out, 0, 0, 0, 0)
			i++
			continue
		}
		n := 5
		if len(cleaned)-i < 5 {
			n = len(cleaned) - i
		}
		if n == 1 {
			return nil, validationFailed("Ascii85 tidak valid: grup terakhir hanya 1 karakter.")
		}
		var v uint32
		for j := 0; j < 5; j++ {
			var c byte = 'u' // padding grup parsial
			if j < n {
				c = cleaned[i+j]
				if c < '!' || c > 'u' {
					return nil, validationFailed("Ascii85 tidak valid: karakter di luar rentang '!'..'u'.")
				}
			}
			if v > (0xFFFFFFFF-uint32(c-33))/85 {
				return nil, validationFailed("Ascii85 tidak valid: nilai grup melebihi 32 bit.")
			}
			v = v*85 + uint32(c-33)
		}
		for j := 0; j < n-1; j++ {
			out = append(out, byte(v>>uint(24-8*j)))
		}
		i += n
	}
	return out, nil
}

// --- Z85 (ZeroMQ RFC 32) ---

const z85Alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#"

var z85DecodeMap [256]int8

func init() {
	for i := range z85DecodeMap {
		z85DecodeMap[i] = -1
	}
	for i := 0; i < len(z85Alphabet); i++ {
		z85DecodeMap[z85Alphabet[i]] = int8(i)
	}
}

func z85Encode(input []byte) (string, error) {
	if len(input)%4 != 0 {
		return "", validationFailed("Z85 butuh panjang input kelipatan 4 byte — pad dulu bila perlu.")
	}
	var sb strings.Builder
	for i := 0; i < len(input); i += 4 {
		v := uint32(input[i])<<24 | uint32(input[i+1])<<16 | uint32(input[i+2])<<8 | uint32(input[i+3])
		var out [5]byte
		for j := 4; j >= 0; j-- {
			out[j] = z85Alphabet[v%85]
			v /= 85
		}
		sb.Write(out[:])
	}
	return sb.String(), nil
}

func z85Decode(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	if len(s)%5 != 0 {
		return nil, validationFailed("Z85 butuh panjang string kelipatan 5 karakter.")
	}
	var out []byte
	for i := 0; i < len(s); i += 5 {
		var v uint32
		for j := 0; j < 5; j++ {
			d := z85DecodeMap[s[i+j]]
			if d < 0 {
				return nil, validationFailed("Z85 tidak valid: karakter di luar alfabet Z85.")
			}
			if v > (0xFFFFFFFF-uint32(d))/85 {
				return nil, validationFailed("Z85 tidak valid: nilai grup melebihi 32 bit.")
			}
			v = v*85 + uint32(d)
		}
		out = append(out, byte(v>>24), byte(v>>16), byte(v>>8), byte(v))
	}
	return out, nil
}

// --- Dispatcher codec ---

// BaseCodec: encode/decode satu varian. opts: variant, mode, padding.
// Encode: input mentah -> string. Decode: input teks -> teks (bila UTF-8
// valid) atau Base64 + binary:true (bila biner, untuk unduh file).
func BaseCodec(input []byte, opts map[string]string) ([]byte, error) {
	variant := strings.ToLower(optString(opts, "variant", "base64"))
	mode := strings.ToLower(optString(opts, "mode", "encode"))
	padding := optBool(opts, "padding", true)
	var sb strings.Builder
	sb.WriteString(`{"tool":"base-encoder-decoder","variant":`)
	sb.WriteString(quoteJSON(variant))
	sb.WriteString(`,"mode":`)
	sb.WriteString(quoteJSON(mode))

	if mode == "encode" {
		var result string
		var err error
		switch variant {
		case "base64":
			if padding {
				result = base64.StdEncoding.EncodeToString(input)
			} else {
				result = base64.RawStdEncoding.EncodeToString(input)
			}
		case "base64url":
			if padding {
				result = base64.URLEncoding.EncodeToString(input)
			} else {
				result = base64.RawURLEncoding.EncodeToString(input)
			}
		case "base32":
			if padding {
				result = base32.StdEncoding.EncodeToString(input)
			} else {
				result = base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(input)
			}
		case "base58":
			result = base58.Encode(input)
		case "ascii85":
			result = ascii85Encode(input)
		case "z85":
			result, err = z85Encode(input)
			if err != nil {
				return nil, err
			}
		default:
			return nil, validationFailed("Varian tidak dikenal: " + variant + " — pakai base64, base64url, base32, base58, ascii85, atau z85.")
		}
		sb.WriteString(`,"result":`)
		sb.WriteString(quoteJSON(result))
	} else if mode == "decode" {
		text := strings.TrimSpace(string(input))
		var decoded []byte
		var err error
		switch variant {
		case "base64":
			decoded, err = decodeBase64Loose(text)
		case "base64url":
			decoded, err = decodeBase64Loose(text)
		case "base32":
			decoded, err = base32.StdEncoding.DecodeString(text)
			if err != nil {
				decoded, err = base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(text)
			}
		case "base58":
			decoded, err = base58.Decode(text)
		case "ascii85":
			decoded, err = ascii85Decode(text)
		case "z85":
			decoded, err = z85Decode(text)
		default:
			return nil, validationFailed("Varian tidak dikenal: " + variant)
		}
		if err != nil {
			return nil, validationFailed("Tidak bisa mendekode sebagai " + variant + ": input tidak valid.")
		}
		if utf8.Valid(decoded) {
			sb.WriteString(`,"result":`)
			sb.WriteString(quoteJSON(string(decoded)))
		} else {
			sb.WriteString(`,"result":`)
			sb.WriteString(quoteJSON(base64.StdEncoding.EncodeToString(decoded)))
			sb.WriteString(`,"binary":true`)
		}
	} else {
		return nil, validationFailed("Mode tidak dikenal: " + mode + " — pakai encode atau decode.")
	}
	sb.WriteString(`,"inputBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
