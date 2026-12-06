// Pemindai JSON streaming untuk HAR (Jebakan 6).
//
// encoding/json/jsontext.Decoder TIDAK punya metode Skip — satu-satunya
// cara melewati nilai adalah ReadValue/ReadToken, yang mematerialisasi
// nilai ke memori. Untuk response.content.text (Base64 gambar/bundel JS,
// bisa puluhan MB per entri) itu berarti OOM pada HAR 20–150 MB.
// Scanner ini berjalan di atas bufio.Reader dan melewati nilai tanpa
// menahannya: string besar dipindai byte-per-byte, objek/array dilewati
// secara rekursif. Hanya field kecil yang dibutuhkan audit (method, URL,
// header, cookie, status, ukuran) yang diurai menjadi string/angka.
package seccore

import (
	"bufio"
	"bytes"
	"errors"
	"io"
	"strconv"
	"unicode/utf16"
	"unicode/utf8"
)

var errInvalidJSON = errors.New("JSON tidak valid")

type jsonScanner struct {
	r *bufio.Reader
}

func newJSONScanner(input []byte) *jsonScanner {
	return &jsonScanner{r: bufio.NewReader(bytes.NewReader(input))}
}

func (s *jsonScanner) skipWS() error {
	for {
		b, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		if b != ' ' && b != '\t' && b != '\n' && b != '\r' {
			return s.r.UnreadByte()
		}
	}
}

func (s *jsonScanner) peek() (byte, error) {
	if err := s.skipWS(); err != nil {
		return 0, err
	}
	b, err := s.r.Peek(1)
	if err != nil {
		return 0, err
	}
	return b[0], nil
}

// expectByte mengonsumsi satu byte yang harus sama dengan b.
func (s *jsonScanner) expectByte(b byte) error {
	if err := s.skipWS(); err != nil {
		return err
	}
	got, err := s.r.ReadByte()
	if err != nil {
		return err
	}
	if got != b {
		return errInvalidJSON
	}
	return nil
}

// skipString melewati satu string JSON tanpa membangunnya di memori.
func (s *jsonScanner) skipString() error {
	if err := s.expectByte('"'); err != nil {
		return err
	}
	for {
		b, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		switch b {
		case '"':
			return nil
		case '\\':
			if _, err := s.r.ReadByte(); err != nil {
				return err
			}
		}
	}
}

// parseString mengurai satu string JSON menjadi Go string (dengan
// unescape). Dipakai untuk kunci objek dan nilai kecil (header, URL).
func (s *jsonScanner) parseString() (string, error) {
	if err := s.expectByte('"'); err != nil {
		return "", err
	}
	var sb bytes.Buffer
	for {
		b, err := s.r.ReadByte()
		if err != nil {
			return "", err
		}
		switch b {
		case '"':
			return sb.String(), nil
		case '\\':
			esc, err := s.r.ReadByte()
			if err != nil {
				return "", err
			}
			switch esc {
			case '"':
				sb.WriteByte('"')
			case '\\':
				sb.WriteByte('\\')
			case '/':
				sb.WriteByte('/')
			case 'b':
				sb.WriteByte('\b')
			case 'f':
				sb.WriteByte('\f')
			case 'n':
				sb.WriteByte('\n')
			case 'r':
				sb.WriteByte('\r')
			case 't':
				sb.WriteByte('\t')
			case 'u':
				rn, err := s.readUnicodeEscape()
				if err != nil {
					return "", err
				}
				sb.WriteRune(rn)
			default:
				return "", errInvalidJSON
			}
		default:
			sb.WriteByte(b)
		}
	}
}

func (s *jsonScanner) readUnicodeEscape() (rune, error) {
	var hex [4]byte
	for i := range hex {
		b, err := s.r.ReadByte()
		if err != nil {
			return 0, err
		}
		hex[i] = b
	}
	n, err := strconv.ParseUint(string(hex[:]), 16, 32)
	if err != nil {
		return 0, errInvalidJSON
	}
	rn := rune(n)
	if utf16.IsSurrogate(rn) {
		// Pasangan surrogate: harus diikuti \uXXXX kedua.
		b1, err := s.r.ReadByte()
		if err != nil {
			return 0, err
		}
		b2, err := s.r.ReadByte()
		if err != nil {
			return 0, err
		}
		if b1 != '\\' || b2 != 'u' {
			return 0, errInvalidJSON
		}
		var hex2 [4]byte
		for i := range hex2 {
			b, err := s.r.ReadByte()
			if err != nil {
				return 0, err
			}
			hex2[i] = b
		}
		n2, err := strconv.ParseUint(string(hex2[:]), 16, 32)
		if err != nil {
			return 0, errInvalidJSON
		}
		rn = utf16.DecodeRune(rn, rune(n2))
	}
	if !utf8.ValidRune(rn) {
		return 0, errInvalidJSON
	}
	return rn, nil
}

// parseNumber mengurai satu angka JSON menjadi float64.
func (s *jsonScanner) parseNumber() (float64, error) {
	// Angka bisa didahului whitespace ("time": 123 pada JSON pretty-print).
	if err := s.skipWS(); err != nil {
		return 0, err
	}
	var buf bytes.Buffer
	for {
		b, err := s.r.Peek(1)
		if err != nil {
			if errors.Is(err, io.EOF) {
				break
			}
			return 0, err
		}
		c := b[0]
		if (c >= '0' && c <= '9') || c == '-' || c == '+' || c == '.' || c == 'e' || c == 'E' {
			_, _ = s.r.ReadByte()
			buf.WriteByte(c)
			continue
		}
		break
	}
	if buf.Len() == 0 {
		return 0, errInvalidJSON
	}
	return strconv.ParseFloat(buf.String(), 64)
}

// skipValue melewati satu nilai JSON apa pun tanpa menahannya.
func (s *jsonScanner) skipValue() error {
	b, err := s.peek()
	if err != nil {
		return err
	}
	switch {
	case b == '{':
		return s.skipObject()
	case b == '[':
		return s.skipArray()
	case b == '"':
		return s.skipString()
	default:
		// Literal true/false/null atau angka: konsumsi sampai delimiter.
		for {
			peeked, err := s.r.Peek(1)
			if err != nil {
				if errors.Is(err, io.EOF) {
					return nil
				}
				return err
			}
			c := peeked[0]
			if c == ',' || c == '}' || c == ']' || c == ' ' || c == '\t' || c == '\n' || c == '\r' {
				return nil
			}
			if _, err := s.r.ReadByte(); err != nil {
				return err
			}
		}
	}
}

func (s *jsonScanner) skipObject() error {
	if err := s.expectByte('{'); err != nil {
		return err
	}
	b, err := s.peek()
	if err != nil {
		return err
	}
	if b == '}' {
		_, _ = s.r.ReadByte()
		return nil
	}
	for {
		if _, err := s.parseString(); err != nil {
			return err
		}
		if err := s.expectByte(':'); err != nil {
			return err
		}
		if err := s.skipValue(); err != nil {
			return err
		}
		if err := s.skipWS(); err != nil {
			return err
		}
		c, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		if c == '}' {
			return nil
		}
		if c != ',' {
			return errInvalidJSON
		}
	}
}

func (s *jsonScanner) skipArray() error {
	if err := s.expectByte('['); err != nil {
		return err
	}
	b, err := s.peek()
	if err != nil {
		return err
	}
	if b == ']' {
		_, _ = s.r.ReadByte()
		return nil
	}
	for {
		if err := s.skipValue(); err != nil {
			return err
		}
		if err := s.skipWS(); err != nil {
			return err
		}
		c, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		if c == ']' {
			return nil
		}
		if c != ',' {
			return errInvalidJSON
		}
	}
}

// objectEach mengurai objek dan memanggil fn untuk tiap pasangan kunci.
// fn mengembalikan false bila iterasi harus berhenti lebih awal.
func (s *jsonScanner) objectEach(fn func(key string) error) error {
	if err := s.expectByte('{'); err != nil {
		return err
	}
	b, err := s.peek()
	if err != nil {
		return err
	}
	if b == '}' {
		_, _ = s.r.ReadByte()
		return nil
	}
	for {
		key, err := s.parseString()
		if err != nil {
			return err
		}
		if err := s.expectByte(':'); err != nil {
			return err
		}
		if err := fn(key); err != nil {
			return err
		}
		if err := s.skipWS(); err != nil {
			return err
		}
		c, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		if c == '}' {
			return nil
		}
		if c != ',' {
			return errInvalidJSON
		}
	}
}

// arrayEach mengurai array dan memanggil fn untuk tiap elemen.
func (s *jsonScanner) arrayEach(fn func() error) error {
	if err := s.expectByte('['); err != nil {
		return err
	}
	b, err := s.peek()
	if err != nil {
		return err
	}
	if b == ']' {
		_, _ = s.r.ReadByte()
		return nil
	}
	for {
		if err := fn(); err != nil {
			return err
		}
		if err := s.skipWS(); err != nil {
			return err
		}
		c, err := s.r.ReadByte()
		if err != nil {
			return err
		}
		if c == ']' {
			return nil
		}
		if c != ',' {
			return errInvalidJSON
		}
	}
}
