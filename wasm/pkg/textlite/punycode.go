// Punycode (RFC 3492 Bootstring) ditulis tangan — Go stdlib tidak
// menyediakan IDNA/punycode dan dependensi eksternal tidak dipakai di
// modul ini. Hanya untuk MENAMPILKAN bentuk Unicode ↔ punycode host
// IDN pada hasil #83; divalidasi terhadap vektor terkenal (münchen,
// bücher, ☃) di tes Go + tes perilaku Node.
package textlite

import (
	"strings"
)

const (
	pcBase        = 36
	pcTMin        = 1
	pcTMax        = 26
	pcSkew        = 38
	pcDamp        = 700
	pcInitialBias = 72
	pcInitialN    = 128
)

func pcAdapt(delta, numPoints int, first bool) int {
	if first {
		delta /= pcDamp
	} else {
		delta /= 2
	}
	delta += delta / numPoints
	k := 0
	for delta > ((pcBase-pcTMin)*pcTMax)/2 {
		delta /= pcBase - pcTMin
		k += pcBase
	}
	return k + (((pcBase - pcTMin + 1) * delta) / (delta + pcSkew))
}

func pcEncodeDigit(d int) byte {
	if d < 26 {
		return byte('a' + d)
	}
	return byte('0' + d - 26)
}

func pcDecodeDigit(c byte) int {
	switch {
	case c >= 'a' && c <= 'z':
		return int(c - 'a')
	case c >= 'A' && c <= 'Z':
		return int(c - 'A')
	case c >= '0' && c <= '9':
		return int(c-'0') + 26
	}
	return -1
}

// punycodeEncode meng-encode SATU label (tanpa awalan "xn--").
func punycodeEncode(label string) string {
	runes := []rune(label)
	var sb strings.Builder
	basic := 0
	for _, r := range runes {
		if r < 0x80 {
			sb.WriteRune(r)
			basic++
		}
	}
	handled := basic
	if basic > 0 && handled < len(runes) {
		sb.WriteByte('-')
	}
	n, delta, bias := pcInitialN, 0, pcInitialBias
	for handled < len(runes) {
		m := int(^uint(0) >> 1)
		for _, r := range runes {
			if int(r) >= n && int(r) < m {
				m = int(r)
			}
		}
		delta += (m - n) * (handled + 1)
		n = m
		for _, r := range runes {
			c := int(r)
			if c < n {
				delta++
			}
			if c == n {
				q := delta
				for k := pcBase; ; k += pcBase {
					var t int
					switch {
					case k <= bias:
						t = pcTMin
					case k >= bias+pcTMax:
						t = pcTMax
					default:
						t = k - bias
					}
					if q < t {
						break
					}
					sb.WriteByte(pcEncodeDigit(t + (q-t)%(pcBase-t)))
					q = (q - t) / (pcBase - t)
				}
				sb.WriteByte(pcEncodeDigit(q))
				bias = pcAdapt(delta, handled+1, handled == basic)
				delta = 0
				handled++
			}
		}
		delta++
		n++
	}
	return sb.String()
}

// punycodeDecode membalikkan punycodeEncode untuk satu label
// (tanpa awalan "xn--"). Error = label tidak valid.
func punycodeDecode(s string) (string, error) {
	var output []rune
	rest := s
	if idx := strings.LastIndexByte(s, '-'); idx >= 0 {
		for _, r := range s[:idx] {
			if r >= 0x80 {
				return "", validationFailed("label punycode tidak valid")
			}
			output = append(output, r)
		}
		rest = s[idx+1:]
	}
	n, i, bias := pcInitialN, 0, pcInitialBias
	pos := 0
	for pos < len(rest) {
		oldi, w := i, 1
		for k := pcBase; ; k += pcBase {
			if pos >= len(rest) {
				return "", validationFailed("label punycode terpotong")
			}
			d := pcDecodeDigit(rest[pos])
			pos++
			if d < 0 {
				return "", validationFailed("digit punycode tidak valid")
			}
			i += d * w
			var t int
			switch {
			case k <= bias:
				t = pcTMin
			case k >= bias+pcTMax:
				t = pcTMax
			default:
				t = k - bias
			}
			if d < t {
				break
			}
			w *= pcBase - t
			if w > (1<<30) || i > (1<<30) {
				return "", validationFailed("label punycode meluap")
			}
		}
		outLen := len(output) + 1
		bias = pcAdapt(i-oldi, outLen, oldi == 0)
		n += i / outLen
		i %= outLen
		if n < 0 || n > 0x10FFFF {
			return "", validationFailed("code point punycode di luar jangkauan")
		}
		output = append(output, 0)
		copy(output[i+1:], output[i:])
		output[i] = rune(n)
		i++
	}
	return string(output), nil
}

// hostHasNonASCII: apakah host mengandung rune non-ASCII.
func hostHasNonASCII(host string) bool {
	for _, r := range host {
		if r >= 0x80 {
			return true
		}
	}
	return false
}

// hostToPunycode mengubah setiap label non-ASCII menjadi xn--…
func hostToPunycode(host string) string {
	labels := strings.Split(host, ".")
	for i, lb := range labels {
		if hostHasNonASCII(lb) {
			labels[i] = "xn--" + punycodeEncode(strings.ToLower(lb))
		}
	}
	return strings.Join(labels, ".")
}

// hostToUnicode membalikkan label xn--… menjadi Unicode; label yang
// gagal didekode dibiarkan apa adanya.
func hostToUnicode(host string) string {
	labels := strings.Split(host, ".")
	for i, lb := range labels {
		if strings.HasPrefix(strings.ToLower(lb), "xn--") {
			if dec, err := punycodeDecode(lb[4:]); err == nil {
				labels[i] = dec
			}
		}
	}
	return strings.Join(labels, ".")
}
