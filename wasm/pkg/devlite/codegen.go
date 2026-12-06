package devlite

import (
	"bytes"
	"encoding/json/jsontext"
	"errors"
	"io"
	"math"
	"strings"
)

// InferredType adalah hasil Type Inference AST atas satu nilai JSON.
// Kind: "null" | "bool" | "int" | "float" | "string" | "array" | "object" | "any".
type InferredType struct {
	Kind     string
	Nullable bool
	Fields   []*InferredField // object: urutan kemunculan pertama
	Elem     *InferredType    // array
}

// InferredField adalah satu field objek; Optional = tidak ada di semua
// elemen array saat union, atau tidak ada di semua objek yang digabung.
type InferredField struct {
	Name     string
	Type     *InferredType
	Optional bool
}

// InferJSON membangun AST tipe dari dokumen JSON (token stream jsontext,
// bukan regex dan bukan decode ke any — angka int/float tetap dibedakan).
func InferJSON(input []byte) (*InferredType, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel JSON dulu."}
	}
	dec := jsontext.NewDecoder(bytes.NewReader(trimmed))
	t, err := inferValue(dec)
	if err != nil {
		return nil, wrapInferError(trimmed, err)
	}
	// Tidak boleh ada konten setelah nilai terluar.
	if _, err := dec.ReadToken(); err == nil {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Konten berlebih setelah nilai JSON."}
	} else if err != io.EOF {
		return nil, wrapInferError(trimmed, err)
	}
	return t, nil
}

func wrapInferError(input []byte, err error) error {
	if errors.Is(err, io.ErrUnexpectedEOF) {
		return &CodedError{Code: "SYNTAX_ERROR", Message: "JSON berakhir mendadak (unexpected end of input)."}
	}
	return syntaxError(input, err)
}

func inferValue(dec *jsontext.Decoder) (*InferredType, error) {
	switch k := dec.PeekKind(); k {
	case '{':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		t := &InferredType{Kind: "object"}
		for dec.PeekKind() != '}' {
			if dec.PeekKind() == jsontext.KindInvalid {
				return nil, io.ErrUnexpectedEOF
			}
			nameTok, err := dec.ReadToken()
			if err != nil {
				return nil, err
			}
			name := nameTok.String()
			val, err := inferValue(dec)
			if err != nil {
				return nil, err
			}
			t.addField(name, val)
		}
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return t, nil
	case '[':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		t := &InferredType{Kind: "array", Elem: &InferredType{Kind: "any"}}
		first := true
		for dec.PeekKind() != ']' {
			if dec.PeekKind() == jsontext.KindInvalid {
				return nil, io.ErrUnexpectedEOF
			}
			el, err := inferValue(dec)
			if err != nil {
				return nil, err
			}
			if first {
				t.Elem = el
				first = false
			} else {
				t.Elem = mergeTypes(t.Elem, el)
			}
		}
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return t, nil
	case '"':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return &InferredType{Kind: "string"}, nil
	case '0': // angka (Kind memakai byte '0' untuk semua angka)
		tok, err := dec.ReadToken()
		if err != nil {
			return nil, err
		}
		f, ferr := tok.Float()
		if ferr != nil {
			return &InferredType{Kind: "float"}, nil
		}
		if f == math.Trunc(f) && f >= -9.22e18 && f <= 9.22e18 {
			return &InferredType{Kind: "int"}, nil
		}
		return &InferredType{Kind: "float"}, nil
	case 't', 'f':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return &InferredType{Kind: "bool"}, nil
	case 'n':
		if _, err := dec.ReadToken(); err != nil {
			return nil, err
		}
		return &InferredType{Kind: "null"}, nil
	default:
		return nil, errors.New("token JSON tidak dikenal")
	}
}

func (t *InferredType) addField(name string, val *InferredType) {
	for _, f := range t.Fields {
		if f.Name == name {
			f.Type = mergeTypes(f.Type, val)
			return
		}
	}
	t.Fields = append(t.Fields, &InferredField{Name: name, Type: val})
}

func findField(t *InferredType, name string) *InferredField {
	for _, f := range t.Fields {
		if f.Name == name {
			return f
		}
	}
	return nil
}

func copyType(t *InferredType) *InferredType {
	if t == nil {
		return nil
	}
	c := &InferredType{Kind: t.Kind, Nullable: t.Nullable, Elem: copyType(t.Elem)}
	for _, f := range t.Fields {
		c.Fields = append(c.Fields, &InferredField{Name: f.Name, Type: copyType(f.Type), Optional: f.Optional})
	}
	return c
}

// mergeTypes menggabungkan dua tipe (array-union): null -> nullable,
// field yang hilang di salah satu sisi -> optional, int+float -> float,
// jenis berbeda -> any.
func mergeTypes(a, b *InferredType) *InferredType {
	if a == nil {
		return copyType(b)
	}
	if b == nil {
		return copyType(a)
	}
	if a.Kind == "any" || b.Kind == "any" {
		return &InferredType{Kind: "any"}
	}
	if a.Kind == "null" {
		c := copyType(b)
		c.Nullable = true
		return c
	}
	if b.Kind == "null" {
		c := copyType(a)
		c.Nullable = true
		return c
	}
	if a.Kind != b.Kind {
		if (a.Kind == "int" && b.Kind == "float") || (a.Kind == "float" && b.Kind == "int") {
			return &InferredType{Kind: "float", Nullable: a.Nullable || b.Nullable}
		}
		return &InferredType{Kind: "any"}
	}
	switch a.Kind {
	case "object":
		out := &InferredType{Kind: "object", Nullable: a.Nullable || b.Nullable}
		for _, fa := range a.Fields {
			if fb := findField(b, fa.Name); fb != nil {
				out.Fields = append(out.Fields, &InferredField{Name: fa.Name, Type: mergeTypes(fa.Type, fb.Type), Optional: fa.Optional || fb.Optional})
			} else {
				out.Fields = append(out.Fields, &InferredField{Name: fa.Name, Type: copyType(fa.Type), Optional: true})
			}
		}
		for _, fb := range b.Fields {
			if findField(a, fb.Name) == nil {
				out.Fields = append(out.Fields, &InferredField{Name: fb.Name, Type: copyType(fb.Type), Optional: true})
			}
		}
		return out
	case "array":
		return &InferredType{Kind: "array", Nullable: a.Nullable || b.Nullable, Elem: mergeTypes(a.Elem, b.Elem)}
	default:
		return &InferredType{Kind: a.Kind, Nullable: a.Nullable || b.Nullable}
	}
}

// --- Sanitasi identifier ---

var goInitialisms = map[string]bool{
	"id": true, "url": true, "http": true, "https": true, "json": true,
	"uuid": true, "api": true, "uri": true, "sql": true, "xml": true,
	"html": true, "css": true, "ip": true, "os": true, "db": true,
}

// pascalCase mengubah nama field JSON menjadi PascalCase Go yang valid:
// "user_name" -> "UserName", "2fa-enabled" -> "Field2faEnabled",
// "type" -> "Type", "userID" -> "UserID", "url" -> "URL".
func pascalCase(name string) string {
	var words []string
	var cur strings.Builder
	flush := func() {
		if cur.Len() > 0 {
			words = append(words, cur.String())
			cur.Reset()
		}
	}
	for _, r := range name {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			cur.WriteRune(r)
		} else {
			flush()
		}
	}
	flush()
	if len(words) == 0 {
		return "Field"
	}
	var out strings.Builder
	for _, w := range words {
		if goInitialisms[strings.ToLower(w)] {
			out.WriteString(strings.ToUpper(w))
			continue
		}
		rs := []rune(w)
		if rs[0] >= 'a' && rs[0] <= 'z' {
			rs[0] -= 'a' - 'A'
		}
		out.WriteString(string(rs))
	}
	res := out.String()
	if res == "" {
		return "Field"
	}
	if res[0] >= '0' && res[0] <= '9' {
		res = "Field" + res
	}
	return res
}

// tsFieldName mengembalikan nama field TS/Zod: apa adanya bila identifier
// valid, atau dikutip bila mengandung karakter ilegal.
func tsFieldName(name string) string {
	if name == "" {
		return `"field"`
	}
	for i, r := range name {
		ok := (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || r == '_' || r == '$' || (i > 0 && r >= '0' && r <= '9')
		if !ok {
			return `"` + strings.ReplaceAll(name, `"`, `\"`) + `"`
		}
	}
	return name
}
