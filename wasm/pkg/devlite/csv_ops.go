// JSON ↔ CSV (konsep §4 #39): flatten objek bersarang (user.name),
// delimiter , / ; / TAB, RFC 4180 (encoding/csv, CRLF + quoting).
// Angka mentah terjaga (1.50 tetap 1.50); array/objek bersarang menjadi
// string JSON ringkas di dalam sel.
package devlite

import (
	"bytes"
	"encoding/csv"
	"strconv"
	"strings"
)

// flattenObject meratakan objek menjadi pasangan kunci dot-notation.
// Urutan: kunci tingkat atas dulu (first-appearance) lalu turunan.
func flattenObject(v *jval, prefix string, out *[]jpair) {
	if v.kind != jObj {
		return
	}
	for _, p := range v.obj {
		key := p.k
		if prefix != "" {
			key = prefix + "." + p.k
		}
		switch p.v.kind {
		case jObj:
			flattenObject(p.v, key, out)
		case jArr:
			var sb strings.Builder
			p.v.marshalJSON(&sb, 0)
			*out = append(*out, jpair{k: key, v: &jval{kind: jStr, str: compactJSONText(sb.String())}})
		default:
			t, _ := p.v.scalarText()
			*out = append(*out, jpair{k: key, v: &jval{kind: jStr, str: t}})
		}
	}
}

// compactJSONText merapatkan JSON ber-indentasi menjadi satu baris.
func compactJSONText(s string) string {
	var b strings.Builder
	for _, line := range strings.Split(s, "\n") {
		b.WriteString(strings.TrimSpace(line))
	}
	return b.String()
}

// JSONToCSV mengubah JSON (objek tunggal atau array objek) menjadi CSV.
func JSONToCSV(input []byte, delimiter rune, includeHeader bool) ([]byte, map[string]any, error) {
	v, err := decodeJSONValue(input)
	if err != nil {
		return nil, nil, err
	}
	var rows []*jval
	switch v.kind {
	case jObj:
		rows = []*jval{v}
	case jArr:
		for _, el := range v.arr {
			if el.kind != jObj {
				return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: "Array JSON harus berisi objek agar bisa menjadi baris CSV."}
			}
			rows = append(rows, el)
		}
	default:
		return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: "JSON harus berupa objek atau array objek."}
	}
	// Header = gabungan kunci flatten semua baris (urutan kemunculan pertama).
	headers := []string{}
	seen := map[string]bool{}
	flatRows := make([][]jpair, len(rows))
	for i, r := range rows {
		var flat []jpair
		flattenObject(r, "", &flat)
		flatRows[i] = flat
		for _, p := range flat {
			if !seen[p.k] {
				seen[p.k] = true
				headers = append(headers, p.k)
			}
		}
	}
	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	w.Comma = delimiter
	w.UseCRLF = true
	if includeHeader {
		if err := w.Write(headers); err != nil {
			return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
		}
	}
	for _, flat := range flatRows {
		m := map[string]string{}
		for _, p := range flat {
			m[p.k] = p.v.str
		}
		rec := make([]string, len(headers))
		for i, h := range headers {
			rec[i] = m[h]
		}
		if err := w.Write(rec); err != nil {
			return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
		}
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
	}
	return buf.Bytes(), map[string]any{
		"rows":    len(rows),
		"columns": len(headers),
		"headers": headers,
	}, nil
}

// unflattenRow mengembalikan kunci dot-notation menjadi objek bersarang.
// makeVal mengubah sel mentah menjadi nilai (infer tipe atau string polos).
func unflattenRow(headers []string, rec []string, makeVal func(string) *jval) *jval {
	root := &jval{kind: jObj}
	for i, h := range headers {
		if i >= len(rec) {
			continue
		}
		setNested(root, strings.Split(h, "."), makeVal(rec[i]))
	}
	return root
}

func setNested(obj *jval, parts []string, val *jval) {
	if len(parts) == 1 {
		obj.obj = append(obj.obj, jpair{k: parts[0], v: val})
		return
	}
	var child *jval
	for _, p := range obj.obj {
		if p.k == parts[0] {
			child = p.v
			break
		}
	}
	if child == nil || child.kind != jObj {
		child = &jval{kind: jObj}
		obj.obj = append(obj.obj, jpair{k: parts[0], v: child})
	}
	setNested(child, parts[1:], val)
}

// inferCSVValue menebak tipe sel CSV: "" tetap string kosong, bilangan
// menjadi angka mentah, "true"/"false" menjadi boolean, sisanya string.
func inferCSVValue(s string) *jval {
	if s == "" {
		return &jval{kind: jStr, str: ""}
	}
	if s == "true" || s == "false" {
		return &jval{kind: jBool, str: s}
	}
	if _, err := strconv.ParseInt(s, 10, 64); err == nil {
		return &jval{kind: jNum, str: s}
	}
	if _, err := strconv.ParseFloat(s, 64); err == nil && isJSONNumber(s) {
		return &jval{kind: jNum, str: s}
	}
	return &jval{kind: jStr, str: s}
}

// isJSONNumber memastikan bentuk angka yang diterima JSON (bukan "1e" dsb).
func isJSONNumber(s string) bool {
	if s == "" {
		return false
	}
	i := 0
	if s[0] == '-' {
		i = 1
	}
	digits := 0
	for i < len(s) && s[i] >= '0' && s[i] <= '9' {
		i++
		digits++
	}
	if digits == 0 {
		return false
	}
	if i < len(s) && s[i] == '.' {
		i++
		frac := 0
		for i < len(s) && s[i] >= '0' && s[i] <= '9' {
			i++
			frac++
		}
		if frac == 0 {
			return false
		}
	}
	if i < len(s) && (s[i] == 'e' || s[i] == 'E') {
		i++
		if i < len(s) && (s[i] == '+' || s[i] == '-') {
			i++
		}
		exp := 0
		for i < len(s) && s[i] >= '0' && s[i] <= '9' {
			i++
			exp++
		}
		if exp == 0 {
			return false
		}
	}
	return i == len(s)
}

// CSVToJSON mengubah CSV menjadi JSON (array objek). Header dideteksi dari
// baris pertama kecuali hasHeader=false (kolom jadi col1..colN).
func CSVToJSON(input []byte, delimiter rune, hasHeader bool, infer bool) ([]byte, map[string]any, error) {
	r := csv.NewReader(bytes.NewReader(input))
	r.Comma = delimiter
	r.FieldsPerRecord = -1
	r.LazyQuotes = false
	r.TrimLeadingSpace = false
	records, err := r.ReadAll()
	if err != nil {
		return nil, nil, csvError(err)
	}
	if len(records) == 0 {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "CSV kosong — tempel data dulu."}
	}
	var headers []string
	start := 0
	if hasHeader {
		headers = dedupeHeaders(records[0])
		start = 1
	} else {
		n := 0
		for _, rec := range records {
			if len(rec) > n {
				n = len(rec)
			}
		}
		for i := 0; i < n; i++ {
			headers = append(headers, "col"+strconv.Itoa(i+1))
		}
	}
	rows := &jval{kind: jArr}
	for ri := start; ri < len(records); ri++ {
		rec := records[ri]
		// Lewati baris yang sepenuhnya kosong.
		empty := true
		for _, c := range rec {
			if c != "" {
				empty = false
				break
			}
		}
		if empty {
			continue
		}
		makeVal := func(s string) *jval { return &jval{kind: jStr, str: s} }
		if infer {
			makeVal = inferCSVValue
		}
		rows.arr = append(rows.arr, unflattenRow(headers, rec, makeVal))
	}
	var sb strings.Builder
	rows.marshalJSON(&sb, 0)
	return []byte(sb.String()), map[string]any{
		"rows":    len(rows.arr),
		"columns": len(headers),
		"headers": headers,
	}, nil
}

func dedupeHeaders(h []string) []string {
	seen := map[string]int{}
	out := make([]string, len(h))
	for i, name := range h {
		name = strings.TrimSpace(name)
		if name == "" {
			name = "col" + strconv.Itoa(i+1)
		}
		if n, ok := seen[name]; ok {
			seen[name] = n + 1
			name = name + "_" + strconv.Itoa(n+1)
		} else {
			seen[name] = 1
		}
		out[i] = name
	}
	return out
}

func csvError(err error) error {
	if pe, ok := err.(*csv.ParseError); ok {
		msg := pe.Error()
		if pe.Line > 0 {
			return &CodedError{
				Code:    "SYNTAX_ERROR",
				Message: msg,
				Diagnostics: []Diagnostic{
					{Severity: "error", Line: pe.Line, Message: msg},
				},
			}
		}
		return &CodedError{Code: "SYNTAX_ERROR", Message: msg}
	}
	return &CodedError{Code: "SYNTAX_ERROR", Message: err.Error()}
}
