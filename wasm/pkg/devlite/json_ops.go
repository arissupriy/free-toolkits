package devlite

import (
	"bytes"
	"encoding/json/v2"
	"encoding/json/jsontext"
	"strings"
)

// FormatOptions untuk aksi json-format.
// strict=false berarti AllowDuplicateKeys (mode longgar); default ketat.
type FormatOptions struct {
	Indent             int  `json:"indent"`
	Minify             bool `json:"minify"`
	AllowDuplicateKeys bool `json:"allowDuplicateKeys"`
	Tab                bool `json:"tab"`
}

func clampIndent(n int) int {
	if n < 0 {
		return 0
	}
	if n > 8 {
		return 8
	}
	return n
}

// FormatJSON memvalidasi lalu memformat JSON.
// Mode ketat (default): duplicate keys & UTF-8 invalid ditolak json/v2.
// Mode longgar: hanya sintaks yang diperiksa (jsontext.Indent mengizinkan
// duplicate keys secara eksplisit). Output byte-faithful: jsontext.Value
// menjaga representasi angka/string input apa adanya selain whitespace.
func FormatJSON(input []byte, opts FormatOptions) ([]byte, map[string]any, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel JSON dulu."}
	}
	if !opts.AllowDuplicateKeys {
		var v any
		if err := json.Unmarshal(trimmed, &v); err != nil {
			return nil, nil, syntaxError(trimmed, err)
		}
	}
	out := make(jsontext.Value, 0, len(trimmed))
	out = append(out, trimmed...)
	if opts.Minify || opts.Indent == 0 {
		if err := out.Compact(); err != nil {
			return nil, nil, syntaxError(trimmed, err)
		}
	} else {
		indent := "\t"
		if !opts.Tab {
			indent = strings.Repeat(" ", clampIndent(opts.Indent))
		}
		if err := out.Indent(jsontext.WithIndent(indent)); err != nil {
			return nil, nil, syntaxError(trimmed, err)
		}
	}
	keys, depth, kind := scanJSON(trimmed)
	lines := bytes.Count(out, []byte("\n")) + 1
	meta := map[string]any{
		"inputBytes":  len(input),
		"outputBytes": len(out),
		"lines":       lines,
		"keys":        keys,
		"maxDepth":    depth,
		"topKind":     kind,
		"minified":    opts.Minify || opts.Indent == 0,
		"strict":      !opts.AllowDuplicateKeys,
	}
	return []byte(out), meta, nil
}

// ValidateJSON hanya memvalidasi (tanpa memformat) dan mengembalikan statistik.
// Dipakai chip status "JSON valid" di UI tanpa perlu menjalankan format.
func ValidateJSON(input []byte, allowDuplicateKeys bool) (map[string]any, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel JSON dulu."}
	}
	if !allowDuplicateKeys {
		var v any
		if err := json.Unmarshal(trimmed, &v); err != nil {
			return nil, syntaxError(trimmed, err)
		}
	} else {
		dec := jsontext.NewDecoder(bytes.NewReader(trimmed), jsontext.AllowDuplicateNames(true))
		if _, err := dec.ReadValue(); err != nil {
			return nil, syntaxError(trimmed, err)
		}
	}
	keys, depth, kind := scanJSON(trimmed)
	return map[string]any{
		"valid":      true,
		"inputBytes": len(input),
		"keys":       keys,
		"maxDepth":   depth,
		"topKind":    kind,
		"strict":     !allowDuplicateKeys,
	}, nil
}
