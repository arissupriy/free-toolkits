// Package devlite adalah logika murni Tier-1 Kategori 3 (dev-lite.wasm).
// Tanpa syscall/js — 100% unit-testable dengan go test maupun tinygo test.
// Kontrak keluar: output []byte + meta JSON + error terstruktur (CodedError
// yang di-encode sebagai string JSON agar bisa dibawa lewat bridge).
package devlite

import (
	"encoding/json/v2"
	"encoding/json/jsontext"
	"errors"
	"strings"
)

// Diagnostic adalah satu temuan (error/warning/info) dengan posisi.
// Line/Column 1-based; Path memakai JSON Pointer (RFC 6901) bila ada.
type Diagnostic struct {
	Severity string `json:"severity"`
	Line     int    `json:"line,omitempty"`
	Column   int    `json:"column,omitempty"`
	Path     string `json:"path,omitempty"`
	Message  string `json:"message"`
}

// CodedError adalah error terstruktur antar Go <-> TS. Error() mengembalikan
// JSON-nya agar bisa lewat sebagai string error bridge tanpa kehilangan kode
// dan diagnostics; sisi TS mem-parse-nya kembali (lihat dev-client.ts).
type CodedError struct {
	Code        string       `json:"code"`
	Message     string       `json:"message"`
	Diagnostics []Diagnostic `json:"diagnostics,omitempty"`
}

func (e *CodedError) Error() string {
	b, _ := json.Marshal(e)
	return string(b)
}

// ParseCodedError mengembalikan CodedError dari string error bridge bila
// bentuknya JSON berkode; ok=false bila bukan error terstruktur.
func ParseCodedError(s string) (*CodedError, bool) {
	var e CodedError
	if len(s) == 0 || s[0] != '{' {
		return nil, false
	}
	if err := json.Unmarshal([]byte(s), &e); err != nil || e.Code == "" {
		return nil, false
	}
	return &e, true
}

func syntaxError(input []byte, err error) error {
	var se *jsontext.SyntacticError
	if errors.As(err, &se) {
		line, col := LineCol(input, se.ByteOffset)
		msg := se.Err.Error()
		// Pesan duplicate dari jsontext tidak menyebut nama kuncinya
		// (hanya "duplicate object member name"); ambil dari JSON Pointer.
		if strings.HasPrefix(msg, "duplicate object member name") && se.JSONPointer != "" {
			parts := strings.Split(string(se.JSONPointer), "/")
			key := strings.NewReplacer("~1", "/", "~0", "~").Replace(parts[len(parts)-1])
			msg += ` "` + key + `"`
		}
		return &CodedError{
			Code:    "SYNTAX_ERROR",
			Message: msg,
			Diagnostics: []Diagnostic{
				{Severity: "error", Line: line, Column: col, Path: string(se.JSONPointer), Message: msg},
			},
		}
	}
	return &CodedError{Code: "SYNTAX_ERROR", Message: err.Error()}
}

// LineCol mengubah byte offset menjadi baris/kolom 1-based (kolom dihitung
// per rune agar cocok dengan posisi kursor editor).
func LineCol(input []byte, offset int64) (line, col int) {
	line, col = 1, 1
	if offset < 0 {
		offset = 0
	}
	if offset > int64(len(input)) {
		offset = int64(len(input))
	}
	for _, r := range string(input[:offset]) {
		if r == '\n' {
			line++
			col = 1
		} else {
			col++
		}
	}
	return line, col
}

// metaJSON merangkai meta sukses (diagnostics + info tambahan).
func metaJSON(diags []Diagnostic, extra map[string]any) string {
	m := make(map[string]any, len(extra)+1)
	for k, v := range extra {
		m[k] = v
	}
	if len(diags) > 0 {
		m["diagnostics"] = diags
	}
	b, _ := json.Marshal(m)
	return string(b)
}
