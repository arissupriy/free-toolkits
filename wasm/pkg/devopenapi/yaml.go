// Konversi YAML -> JSON untuk devopenapi — salinan minimal dari
// devschema/yaml_ops.go (hanya yang dipakai pre-konversi OpenAPI +
// tree Swagger 2.0). Konvensi repo: tiap modul wasm membawa salinan
// diag + helper-nya sendiri (lihat devlite/diag.go).
package devopenapi

import (
	"bytes"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"fmt"
	"io"
	"math"
	"regexp"
	"strings"

	"go.yaml.in/yaml/v4"
)

var yamlLineRe = regexp.MustCompile(`line (\d+)`)
var yamlMarkRe = regexp.MustCompile(`L(\d+)\.C(\d+)`)

// YAMLToJSON mengubah YAML menjadi JSON. Multi-document (---) menjadi
// JSON array; satu dokumen menjadi objek/nilai tunggal.
func YAMLToJSON(input []byte, indent int) ([]byte, map[string]any, error) {
	if indent != 2 && indent != 4 {
		indent = 2
	}
	loader, err := yaml.NewLoader(bytes.NewReader(input), yaml.WithUniqueKeys(true))
	if err != nil {
		return nil, nil, yamlError(input, err)
	}
	var docs []any
	for {
		var doc any
		err := loader.Load(&doc)
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, nil, yamlError(input, err)
		}
		if doc == nil {
			continue // dokumen kosong (mis. --- tanpa isi) dilewati
		}
		norm, err := normalizeYAMLValue(doc, "")
		if err != nil {
			return nil, nil, err
		}
		docs = append(docs, norm)
	}
	if len(docs) == 0 {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "dokumen YAML kosong"}
	}
	var root any = docs[0]
	if len(docs) > 1 {
		root = docs
	}
	var out []byte
	if indent == 4 {
		out, err = json.Marshal(root, jsontext.WithIndent("    "))
	} else {
		out, err = json.Marshal(root, jsontext.WithIndent("  "))
	}
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: "gagal menulis JSON: " + err.Error()}
	}
	return out, map[string]any{
		"documents": len(docs),
		"indent":    indent,
		"lines":     bytes.Count(out, []byte("\n")) + 1,
	}, nil
}

// normalizeYAMLValue menormalisasi nilai hasil decode YAML agar aman
// di-serialisasi ke JSON (Jebakan 2 konsep):
//   - kunci map non-string (angka/bool) -> string
//   - float NaN/Inf (.nan/.inf) -> error eksplisit, bukan null diam-diam
func normalizeYAMLValue(v any, path string) (any, error) {
	switch t := v.(type) {
	case map[string]any:
		out := make(map[string]any, len(t))
		for k, val := range t {
			nv, err := normalizeYAMLValue(val, path+"/"+escapePointer(k))
			if err != nil {
				return nil, err
			}
			out[k] = nv
		}
		return out, nil
	case map[any]any:
		out := make(map[string]any, len(t))
		for k, val := range t {
			ks := fmt.Sprint(k)
			nv, err := normalizeYAMLValue(val, path+"/"+escapePointer(ks))
			if err != nil {
				return nil, err
			}
			out[ks] = nv
		}
		return out, nil
	case []any:
		out := make([]any, len(t))
		for i, item := range t {
			nv, err := normalizeYAMLValue(item, fmt.Sprintf("%s/%d", path, i))
			if err != nil {
				return nil, err
			}
			out[i] = nv
		}
		return out, nil
	case float64:
		if math.IsNaN(t) || math.IsInf(t, 0) {
			label := path
			if label == "" {
				label = "nilai tingkat atas"
			}
			return nil, &CodedError{
				Code:    "VALIDATION_FAILED",
				Message: fmt.Sprintf("nilai %s di %q tidak bisa diwakili JSON (NaN/Inf tidak valid di JSON)", yamlFloatName(t), label),
				Diagnostics: []Diagnostic{
					{Severity: "error", Path: path, Message: fmt.Sprintf("nilai %s tidak valid di JSON", yamlFloatName(t))},
				},
			}
		}
		return t, nil
	default:
		return v, nil
	}
}

func yamlFloatName(f float64) string {
	if math.IsNaN(f) {
		return ".nan"
	}
	if math.IsInf(f, 1) {
		return ".inf"
	}
	return "-.inf"
}

// yamlError mengubah error parser YAML menjadi CodedError dengan nomor
// baris/kolom. yaml v4 melaporkan posisi sebagai "at L2.C4-L3.C1" (mark
// 1-based) atau "line N" pada tipe error lain.
func yamlError(input []byte, err error) error {
	msg := err.Error()
	line, col := 0, 0
	if m := yamlMarkRe.FindStringSubmatch(msg); m != nil {
		fmt.Sscan(m[1], &line)
		fmt.Sscan(m[2], &col)
		// Format mark "at L2.C4-L3.C1: <pesan>" — ambil pesannya saja.
		if i := strings.LastIndex(msg, ": "); i >= 0 {
			msg = msg[i+2:]
		}
	} else if m := yamlLineRe.FindStringSubmatch(msg); m != nil {
		fmt.Sscan(m[1], &line)
	}
	// Pesan yaml v4 diawali "yaml: "; rapikan untuk UI.
	msg = strings.TrimPrefix(msg, "yaml: ")
	var diags []Diagnostic
	if line > 0 {
		diags = []Diagnostic{{Severity: "error", Line: line, Column: col, Message: msg}}
	}
	_ = input
	return &CodedError{Code: "SYNTAX_ERROR", Message: msg, Diagnostics: diags}
}
