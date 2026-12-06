package devschema

import (
	"encoding/json/v2"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"github.com/santhosh-tekuri/jsonschema/v6"
)

// maxJSONDepth membatasi kedalaman nesting skema/data (konsep §4 #44).
const maxJSONDepth = 100

var schemaRefRe = regexp.MustCompile(`"\$ref"\s*:\s*"([^"]+)"`)

// ValidateJSONSchema memvalidasi data JSON terhadap skema JSON.
// Mengembalikan meta {valid, errorCount, draft} bila valid; bila tidak,
// CodedError VALIDATION_FAILED dengan pohon error yang diratakan menjadi
// diagnostics (satu per daun, path = JSON Pointer lokasi instance).
func ValidateJSONSchema(schemaInput, dataInput []byte) (map[string]any, error) {
	var schemaDoc any
	if err := json.Unmarshal(schemaInput, &schemaDoc); err != nil {
		return nil, jsonSyntaxError(schemaInput, err)
	}
	var data any
	if err := json.Unmarshal(dataInput, &data); err != nil {
		return nil, jsonSyntaxError(dataInput, err)
	}
	if err := checkDepth(schemaDoc, 0, "skema"); err != nil {
		return nil, err
	}
	if err := checkDepth(data, 0, "data"); err != nil {
		return nil, err
	}
	// $ref eksternal tidak pernah diambil (zero-upload / CSP): tolak
	// sebelum compiler sempat memuatnya.
	if ref := firstExternalRef(schemaInput); ref != "" {
		return nil, &CodedError{
			Code:    "UNSUPPORTED_REMOTE_REF",
			Message: fmt.Sprintf("skema memakai $ref eksternal %q yang tidak diambil (zero-upload)", ref),
			Diagnostics: []Diagnostic{
				{Severity: "warning", Message: fmt.Sprintf("$ref eksternal tidak didukung: %s", ref)},
			},
		}
	}
	c := jsonschema.NewCompiler()
	c.AssertFormat() // format (email/uuid/uri/date-time) ditegakkan di semua draft
	const loc = "https://free-toolkits.local/schema.json"
	if err := c.AddResource(loc, schemaDoc); err != nil {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "skema tidak bisa didaftarkan: " + err.Error()}
	}
	sch, err := c.Compile(loc)
	if err != nil {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "skema tidak bisa dikompilasi: " + err.Error()}
	}
	if err := sch.Validate(data); err != nil {
		var ve *jsonschema.ValidationError
		if !errors.As(err, &ve) {
			return nil, &CodedError{Code: "VALIDATION_FAILED", Message: err.Error()}
		}
		diags := flattenSchemaErrors(ve, dataInput)
		return nil, &CodedError{
			Code:    "VALIDATION_FAILED",
			Message: fmt.Sprintf("data tidak valid menurut skema (%d kesalahan)", len(diags)),
			Diagnostics: diags,
		}
	}
	return map[string]any{
		"valid":      true,
		"errorCount": 0,
		"draft":      draftName(schemaDoc),
	}, nil
}

// firstExternalRef mengembalikan $ref pertama yang menunjuk ke luar
// dokumen (http/https/skema lain); "" bila semua $ref internal (#/...).
func firstExternalRef(schemaJSON []byte) string {
	for _, m := range schemaRefRe.FindAllSubmatch(schemaJSON, -1) {
		ref := string(m[1])
		if strings.HasPrefix(ref, "#") || ref == "" {
			continue
		}
		if strings.Contains(ref, "://") || strings.HasPrefix(ref, "//") {
			return ref
		}
	}
	return ""
}

// checkDepth menolak struktur yang nesting-nya melebihi batas.
func checkDepth(v any, depth int, what string) error {
	if depth > maxJSONDepth {
		return &CodedError{
			Code:    "VALIDATION_FAILED",
			Message: fmt.Sprintf("%s terlalu dalam (melebihi %d level)", what, maxJSONDepth),
		}
	}
	switch t := v.(type) {
	case map[string]any:
		for _, val := range t {
			if err := checkDepth(val, depth+1, what); err != nil {
				return err
			}
		}
	case []any:
		for _, item := range t {
			if err := checkDepth(item, depth+1, what); err != nil {
				return err
			}
		}
	}
	return nil
}

// flattenSchemaErrors meratakan pohon ValidationError menjadi diagnostics
// daun (satu per kegagalan paling spesifik), masing-masing dilengkapi
// baris/kolom lokasi nilai di data (agar bisa diklik ke baris di editor).
func flattenSchemaErrors(ve *jsonschema.ValidationError, data []byte) []Diagnostic {
	if len(ve.Causes) == 0 {
		path := jsonPointer(ve.InstanceLocation)
		line, col := 1, 1
		if off := locateJSONPointer(data, path); off >= 0 {
			line, col = LineCol(data, off)
		}
		return []Diagnostic{{
			Severity: "error",
			Line:     line,
			Column:   col,
			Path:     path,
			Message:  ve.Error(),
		}}
	}
	var out []Diagnostic
	for _, c := range ve.Causes {
		out = append(out, flattenSchemaErrors(c, data)...)
	}
	return out
}

// locateJSONPointer mengembalikan byte offset awal nilai pada JSON Pointer
// (RFC 6901) di dalam data; -1 bila tidak ditemukan. Pemindai kecil ini
// memahami string (termasuk escape) agar kurung di dalam string tidak
// disangka struktur.
func locateJSONPointer(data []byte, pointer string) int64 {
	if pointer == "" {
		return 0
	}
	segs := strings.Split(strings.TrimPrefix(pointer, "/"), "/")
	for i, s := range segs {
		segs[i] = strings.NewReplacer("~1", "/", "~0", "~").Replace(s)
	}
	type frame struct {
		isObj     bool
		key       string   // kunci nilai berikut (objek)
		idx       int      // indeks nilai berikut (array)
		expectKey bool     // string berikut adalah kunci (objek)
		path      []string // path container ini dari root
	}
	var stack []frame
	match := func(p []string) bool {
		if len(p) != len(segs) {
			return false
		}
		for i := range p {
			if p[i] != segs[i] {
				return false
			}
		}
		return true
	}
	// valuePath: path nilai yang sedang dibaca (container terluar + segmen
	// kunci/indeks saat ini); [] untuk nilai tingkat atas.
	valuePath := func() []string {
		if len(stack) == 0 {
			return []string{}
		}
		top := &stack[len(stack)-1]
		seg := ""
		if top.isObj {
			seg = top.key
		} else {
			seg = strconv.Itoa(top.idx)
		}
		out := make([]string, 0, len(top.path)+1)
		out = append(out, top.path...)
		return append(out, seg)
	}
	// completeValue: nilai di frame teratas baru saja selesai dibaca.
	completeValue := func() {
		if len(stack) == 0 {
			return
		}
		top := &stack[len(stack)-1]
		if top.isObj {
			top.expectKey = true
		} else {
			top.idx++
		}
	}
	i := 0
	for i < len(data) {
		c := data[i]
		switch {
		case c == ' ' || c == '\t' || c == '\n' || c == '\r':
			i++
		case c == '{' || c == '[':
			vp := valuePath()
			if match(vp) {
				return int64(i)
			}
			stack = append(stack, frame{isObj: c == '{', expectKey: c == '{', path: vp})
			i++
		case c == '}' || c == ']':
			if len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
			completeValue()
			i++
		case c == '"':
			start := i
			i++
			var sb strings.Builder
			for i < len(data) && data[i] != '"' {
				if data[i] == '\\' && i+1 < len(data) {
					// Escape: salin karakter setelah backslash apa adanya
					// (cukup untuk pelacakan kunci).
					sb.WriteByte(data[i+1])
					i += 2
					continue
				}
				sb.WriteByte(data[i])
				i++
			}
			if i < len(data) {
				i++ // tutup kutip
			}
			if len(stack) > 0 && stack[len(stack)-1].isObj && stack[len(stack)-1].expectKey {
				stack[len(stack)-1].key = sb.String()
				stack[len(stack)-1].expectKey = false
			} else {
				if match(valuePath()) {
					return int64(start)
				}
				completeValue()
			}
		case c == ':' || c == ',':
			i++
		default:
			// Literal: true/false/null/angka — baca sampai pemisah.
			start := i
			for i < len(data) {
				d := data[i]
				if d == ' ' || d == '\t' || d == '\n' || d == '\r' || d == ',' || d == '}' || d == ']' {
					break
				}
				i++
			}
			if match(valuePath()) {
				return int64(start)
			}
			completeValue()
		}
	}
	return -1
}

// draftName membaca $schema bila ada; default pustaka adalah 2020-12.
func draftName(schemaDoc any) string {
	m, ok := schemaDoc.(map[string]any)
	if !ok {
		return "2020-12"
	}
	s, _ := m["$schema"].(string)
	switch {
	case strings.Contains(s, "2020-12"):
		return "2020-12"
	case strings.Contains(s, "2019-09"):
		return "2019-09"
	case strings.Contains(s, "draft-07") || strings.Contains(s, "draft/7"):
		return "7"
	case strings.Contains(s, "draft-06") || strings.Contains(s, "draft/6"):
		return "6"
	case strings.Contains(s, "draft-04") || strings.Contains(s, "draft/4"):
		return "4"
	case s == "":
		return "2020-12"
	default:
		return s
	}
}
