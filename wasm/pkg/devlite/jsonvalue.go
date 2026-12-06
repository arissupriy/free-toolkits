// Model nilai JSON generik berurutan untuk konverter (CSV/XML).
// Dibangun dari token stream jsontext (bukan decode ke any) agar:
//   - angka mentah terjaga apa adanya ("1.50" tetap "1.50"),
//   - urutan kunci objek pertama terjaga (penting untuk header CSV),
//   - duplicate keys ditolak seperti json/v2 (mode ketat).
package devlite

import (
	"bytes"
	"encoding/json/jsontext"
	"errors"
	"io"
	"strings"
)

type jkind int

const (
	jNull jkind = iota
	jBool
	jNum
	jStr
	jArr
	jObj
)

type jpair struct {
	k string
	v *jval
}

type jval struct {
	kind jkind
	// str: string ter-decode (jStr), literal mentah (jNum), "true"/"false" (jBool).
	str string
	arr []*jval
	obj []jpair
}

func (v *jval) field(name string) *jval {
	if v == nil || v.kind != jObj {
		return nil
	}
	for _, p := range v.obj {
		if p.k == name {
			return p.v
		}
	}
	return nil
}

// decodeJSONValue mendekode satu nilai JSON penuh dari token stream.
// Mengembalikan error terstruktur (CodedError) bila sintaks salah.
func decodeJSONValue(input []byte) (*jval, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel JSON dulu."}
	}
	dec := jsontext.NewDecoder(bytes.NewReader(trimmed))
	v, err := readJVal(dec)
	if err != nil {
		return nil, wrapJValError(trimmed, err)
	}
	if _, err := dec.ReadToken(); err == nil {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Konten berlebih setelah nilai JSON."}
	} else if err != io.EOF {
		return nil, wrapJValError(trimmed, err)
	}
	return v, nil
}

func wrapJValError(input []byte, err error) error {
	if errors.Is(err, io.ErrUnexpectedEOF) {
		return &CodedError{Code: "SYNTAX_ERROR", Message: "JSON berakhir mendadak (unexpected end of input)."}
	}
	return syntaxError(input, err)
}

func readJVal(dec *jsontext.Decoder) (*jval, error) {
	switch k := dec.PeekKind(); k {
	case '{':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		v := &jval{kind: jObj}
		seen := map[string]bool{}
		for dec.PeekKind() != '}' {
			if dec.PeekKind() == jsontext.KindInvalid {
				return nil, io.ErrUnexpectedEOF
			}
			nameTok, err := dec.ReadToken()
			if err != nil {
				return nil, err
			}
			name := nameTok.String()
			if seen[name] {
				return nil, &CodedError{Code: "SYNTAX_ERROR", Message: `duplicate object member name "` + name + `"`}
			}
			seen[name] = true
			val, err := readJVal(dec)
			if err != nil {
				return nil, err
			}
			v.obj = append(v.obj, jpair{k: name, v: val})
		}
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return v, nil
	case '[':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		v := &jval{kind: jArr}
		for dec.PeekKind() != ']' {
			if dec.PeekKind() == jsontext.KindInvalid {
				return nil, io.ErrUnexpectedEOF
			}
			el, err := readJVal(dec)
			if err != nil {
				return nil, err
			}
			v.arr = append(v.arr, el)
		}
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return v, nil
	case '"':
		tok, err := dec.ReadToken()
		if err != nil {
			return nil, err
		}
		return &jval{kind: jStr, str: tok.String()}, nil
	case '0':
		tok, err := dec.ReadToken()
		if err != nil {
			return nil, err
		}
		return &jval{kind: jNum, str: tok.String()}, nil
	case 't', 'f':
		tok, err := dec.ReadToken()
		if err != nil {
			return nil, err
		}
		return &jval{kind: jBool, str: tok.String()}, nil
	case 'n':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return &jval{kind: jNull}, nil
	default:
		return nil, errors.New("token JSON tidak dikenal")
	}
}

// scalarText mengubah nilai skalar menjadi teks CSV/XML: string apa adanya,
// angka mentah, bool "true"/"false", null "".
func (v *jval) scalarText() (string, bool) {
	switch v.kind {
	case jStr, jNum, jBool:
		return v.str, true
	case jNull:
		return "", true
	default:
		return "", false
	}
}

// marshalJSON menulis nilai sebagai JSON dengan indentasi 2 spasi,
// menjaga urutan kunci. Dipakai output CSV→JSON dan XML→JSON.
func (v *jval) marshalJSON(sb *strings.Builder, indent int) {
	switch v.kind {
	case jNull:
		sb.WriteString("null")
	case jBool, jNum:
		sb.WriteString(v.str)
	case jStr:
		b, _ := jsonMarshalString(v.str)
		sb.WriteString(b)
	case jArr:
		if len(v.arr) == 0 {
			sb.WriteString("[]")
			return
		}
		sb.WriteString("[\n")
		for i, el := range v.arr {
			sb.WriteString(strings.Repeat("  ", indent+1))
			el.marshalJSON(sb, indent+1)
			if i < len(v.arr)-1 {
				sb.WriteString(",")
			}
			sb.WriteString("\n")
		}
		sb.WriteString(strings.Repeat("  ", indent))
		sb.WriteString("]")
	case jObj:
		if len(v.obj) == 0 {
			sb.WriteString("{}")
			return
		}
		sb.WriteString("{\n")
		for i, p := range v.obj {
			sb.WriteString(strings.Repeat("  ", indent+1))
			b, _ := jsonMarshalString(p.k)
			sb.WriteString(b)
			sb.WriteString(": ")
			p.v.marshalJSON(sb, indent+1)
			if i < len(v.obj)-1 {
				sb.WriteString(",")
			}
			sb.WriteString("\n")
		}
		sb.WriteString(strings.Repeat("  ", indent))
		sb.WriteString("}")
	}
}

func jsonMarshalString(s string) (string, error) {
	// Encoding string JSON manual (tanpa reflect) — dipakai agar urutan
	// kunci objek terjaga. Kontrol < 0x20 di-escape \u00XX (4 digit).
	var b strings.Builder
	b.WriteByte('"')
	for _, r := range s {
		switch r {
		case '"':
			b.WriteString(`\"`)
		case '\\':
			b.WriteString(`\\`)
		case '\n':
			b.WriteString(`\n`)
		case '\r':
			b.WriteString(`\r`)
		case '\t':
			b.WriteString(`\t`)
		case '\b':
			b.WriteString(`\b`)
		case '\f':
			b.WriteString(`\f`)
		default:
			if r < 0x20 {
				const hex = "0123456789abcdef"
				b.WriteString(`\u00`)
				b.WriteByte(hex[byte(r)>>4])
				b.WriteByte(hex[byte(r)&0x0f])
			} else {
				b.WriteRune(r)
			}
		}
	}
	b.WriteByte('"')
	return b.String(), nil
}
