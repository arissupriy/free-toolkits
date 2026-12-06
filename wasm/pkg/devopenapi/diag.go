// Package devopenapi adalah logika murni Tier-2 Kategori 3 (dev-schema.wasm).
// Tanpa syscall/js — 100% unit-testable dengan go test.
// Kontrak keluar: output []byte + meta JSON + error terstruktur (CodedError
// yang di-encode sebagai string JSON agar bisa dibawa lewat bridge).
// Pola ini meniru wasm/pkg/devlite/diag.go agar kontrak TS-nya identik.
package devopenapi

import (
	"encoding/json/v2"
	"strings"
)

// Diagnostic adalah satu temuan (error/warning/info) dengan posisi.
// Line/Column 1-based; Path memakai JSON Pointer (RFC 6901) bila ada.
type Diagnostic struct {
	Severity string `json:"severity"`
	Line     int    `json:"line,omitzero"`
	Column   int    `json:"column,omitzero"`
	Path     string `json:"path,omitempty"`
	Message  string `json:"message"`
}

// CodedError adalah error terstruktur antar Go <-> TS. Error() mengembalikan
// JSON-nya agar bisa lewat sebagai string error bridge tanpa kehilangan kode
// dan diagnostics; sisi TS mem-parse-nya kembali (lihat schema-client.ts).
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

func parseOptions(s string) map[string]any {
	m := map[string]any{}
	if s == "" {
		return m
	}
	_ = json.Unmarshal([]byte(s), &m)
	return m
}

func optString(opts map[string]any, key, def string) string {
	if v, ok := opts[key].(string); ok {
		return v
	}
	return def
}

func optBool(opts map[string]any, key string, def bool) bool {
	if v, ok := opts[key].(bool); ok {
		return v
	}
	return def
}

func optInt(opts map[string]any, key string, def int) int {
	switch v := opts[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	}
	return def
}

// escapePointer meng-escape satu segmen JSON Pointer (RFC 6901).
func escapePointer(seg string) string {
	return strings.NewReplacer("~", "~0", "/", "~1").Replace(seg)
}

// jsonPointer merangkai path JSON Pointer dari segmen lokasi instance.
func jsonPointer(segments []string) string {
	if len(segments) == 0 {
		return ""
	}
	var b strings.Builder
	for _, s := range segments {
		b.WriteByte('/')
		b.WriteString(escapePointer(s))
	}
	return b.String()
}
