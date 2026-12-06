// JSON ↔ XML (konsep §4 #40): konvensi @attr (atribut) dan #text (teks),
// pretty-print XML, validasi nama tag. XML→JSON: elemen berisi teks saja
// menjadi string; elemen ber-atribut/anak menjadi objek (@attr + #text);
// anak berulang menjadi array.
package devlite

import (
	"bytes"
	"encoding/xml"
	"fmt"
	"strings"
	"unicode"
)

// isValidXMLName memeriksa nama tag/atribut menurut produksi XML Name
// (disederhanakan: huruf/underscore/: pembuka, lalu huruf/digit/./-/_/:).
func isValidXMLName(s string) bool {
	if s == "" {
		return false
	}
	for i, r := range s {
		ok := unicode.IsLetter(r) || r == '_' || r == ':' ||
			(i > 0 && (unicode.IsDigit(r) || r == '.' || r == '-'))
		if !ok {
			return false
		}
	}
	return true
}

// JSONToXML mengubah JSON menjadi XML dengan elemen root bernama rootName.
func JSONToXML(input []byte, rootName string, indent string) ([]byte, map[string]any, error) {
	if rootName == "" {
		rootName = "root"
	}
	if !isValidXMLName(rootName) {
		return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: fmt.Sprintf("Nama elemen root tidak valid: %q", rootName)}
	}
	v, err := decodeJSONValue(input)
	if err != nil {
		return nil, nil, err
	}
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	if err := writeXMLElement(&sb, rootName, v, indent, 0); err != nil {
		return nil, nil, err
	}
	out := sb.String()
	return []byte(out), map[string]any{
		"root":  rootName,
		"lines": strings.Count(out, "\n") + 1,
		"bytes": len(out),
	}, nil
}

func writeXMLElement(sb *strings.Builder, name string, v *jval, indent string, depth int) error {
	pad := strings.Repeat(indent, depth)
	switch v.kind {
	case jObj:
		attrs := ""
		var text *jval
		var children []jpair
		for _, p := range v.obj {
			switch {
			case strings.HasPrefix(p.k, "@"):
				attrName := p.k[1:]
				if !isValidXMLName(attrName) {
					return &CodedError{Code: "VALIDATION_FAILED", Message: fmt.Sprintf("Nama atribut tidak valid: %q", attrName)}
				}
				t, ok := p.v.scalarText()
				if !ok {
					return &CodedError{Code: "VALIDATION_FAILED", Message: fmt.Sprintf("Atribut %q harus bernilai skalar.", attrName)}
				}
				var eb strings.Builder
				xml.EscapeText(&eb, []byte(t))
				attrs += fmt.Sprintf(` %s=%q`, attrName, eb.String())
			case p.k == "#text":
				text = p.v
			default:
				children = append(children, p)
			}
		}
		if len(children) == 0 {
			if text == nil {
				sb.WriteString(pad + "<" + name + attrs + "/>\n")
				return nil
			}
			t, ok := text.scalarText()
			if !ok {
				return &CodedError{Code: "VALIDATION_FAILED", Message: "#text harus bernilai skalar."}
			}
			var eb strings.Builder
			xml.EscapeText(&eb, []byte(t))
			sb.WriteString(pad + "<" + name + attrs + ">" + eb.String() + "</" + name + ">\n")
			return nil
		}
		sb.WriteString(pad + "<" + name + attrs + ">\n")
		if text != nil {
			if t, ok := text.scalarText(); ok && strings.TrimSpace(t) != "" {
				var eb strings.Builder
				xml.EscapeText(&eb, []byte(t))
				sb.WriteString(strings.Repeat(indent, depth+1) + eb.String() + "\n")
			}
		}
		for _, p := range children {
			if !isValidXMLName(p.k) {
				return &CodedError{Code: "VALIDATION_FAILED", Message: fmt.Sprintf("Nama elemen tidak valid: %q", p.k)}
			}
			if p.v.kind == jArr {
				for _, el := range p.v.arr {
					if err := writeXMLElement(sb, p.k, el, indent, depth+1); err != nil {
						return err
					}
				}
			} else {
				if err := writeXMLElement(sb, p.k, p.v, indent, depth+1); err != nil {
					return err
				}
			}
		}
		sb.WriteString(pad + "</" + name + ">\n")
		return nil
	case jArr:
		// Array di root: ulangi elemen root per item.
		for _, el := range v.arr {
			if err := writeXMLElement(sb, name, el, indent, depth); err != nil {
				return err
			}
		}
		return nil
	default:
		t, _ := v.scalarText()
		var eb strings.Builder
		xml.EscapeText(&eb, []byte(t))
		sb.WriteString(pad + "<" + name + ">" + eb.String() + "</" + name + ">\n")
		return nil
	}
}

// XMLToJSON mengubah XML menjadi JSON mengikuti konvensi @attr/#text.
func XMLToJSON(input []byte) ([]byte, map[string]any, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel XML dulu."}
	}
	dec := xml.NewDecoder(bytes.NewReader(trimmed))
	dec.Strict = true
	name, v, err := readXMLElement(dec)
	if err != nil {
		return nil, nil, xmlError(trimmed, err)
	}
	// Tolak konten non-whitespace setelah elemen root.
	for {
		tok, err := dec.Token()
		if err != nil {
			break
		}
		if cd, ok := tok.(xml.CharData); ok && strings.TrimSpace(string(cd)) != "" {
			return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Konten berlebih setelah elemen root."}
		}
	}
	var sb strings.Builder
	// Bungkus dengan nama elemen root agar round-trip JSON→XML→JSON terjaga.
	wrapped := &jval{kind: jObj, obj: []jpair{{k: name, v: v}}}
	wrapped.marshalJSON(&sb, 0)
	out := sb.String()
	return []byte(out), map[string]any{
		"lines": strings.Count(out, "\n") + 1,
		"bytes": len(out),
	}, nil
}

// readXMLElement membaca satu elemen (token StartElement sudah di depan).
// Mengembalikan (nama elemen, nilai).
func readXMLElement(dec *xml.Decoder) (string, *jval, error) {
	for {
		tok, err := dec.Token()
		if err != nil {
			return "", nil, err
		}
		switch t := tok.(type) {
		case xml.StartElement:
			v, err := readXMLElementBody(dec, t)
			return t.Name.Local, v, err
		case xml.CharData:
			if strings.TrimSpace(string(t)) != "" {
				return "", nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Teks di luar elemen root."}
			}
		case xml.ProcInst, xml.Comment, xml.Directive:
			// Abaikan prolog/komentar.
		}
	}
}

func readXMLElementBody(dec *xml.Decoder, start xml.StartElement) (*jval, error) {
	obj := &jval{kind: jObj}
	for _, a := range start.Attr {
		obj.obj = append(obj.obj, jpair{k: "@" + a.Name.Local, v: &jval{kind: jStr, str: a.Value}})
	}
	var textParts []string
	children := map[string][]*jval{}
	var childOrder []string
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		switch t := tok.(type) {
		case xml.StartElement:
			child, err := readXMLElementBody(dec, t)
			if err != nil {
				return nil, err
			}
			name := t.Name.Local
			if _, ok := children[name]; !ok {
				childOrder = append(childOrder, name)
			}
			children[name] = append(children[name], child)
		case xml.CharData:
			s := string(t)
			if strings.TrimSpace(s) != "" {
				textParts = append(textParts, s)
			}
		case xml.EndElement:
			// Selesai: rangkai objek.
			text := strings.Join(textParts, "")
			if len(children) == 0 && len(obj.obj) == 0 {
				// Hanya teks → string polos.
				return &jval{kind: jStr, str: text}, nil
			}
			if text != "" {
				obj.obj = append(obj.obj, jpair{k: "#text", v: &jval{kind: jStr, str: text}})
			}
			for _, name := range childOrder {
				kids := children[name]
				if len(kids) == 1 {
					obj.obj = append(obj.obj, jpair{k: name, v: kids[0]})
				} else {
					arr := &jval{kind: jArr, arr: kids}
					obj.obj = append(obj.obj, jpair{k: name, v: arr})
				}
			}
			return obj, nil
		case xml.Comment, xml.ProcInst, xml.Directive:
			// Abaikan.
		}
	}
}

func xmlError(input []byte, err error) error {
	if se, ok := err.(*xml.SyntaxError); ok {
		// Go 1.27: SyntaxError membawa Msg + nomor baris (tanpa offset).
		return &CodedError{
			Code:    "SYNTAX_ERROR",
			Message: se.Msg,
			Diagnostics: []Diagnostic{
				{Severity: "error", Line: se.Line, Message: se.Msg},
			},
		}
	}
	if se, ok := err.(*CodedError); ok {
		return se
	}
	return &CodedError{Code: "SYNTAX_ERROR", Message: err.Error()}
}
