// Package devopenapi adalah logika murni validator OpenAPI/Swagger (#55,
// dev-openapi.wasm). Dipisah dari devschema agar libopenapi tidak membebani
// modul dev-schema (keputusan Aris 2026-12-06, Delta 16).
// Tanpa syscall/js — 100% unit-testable dengan go test.
package devopenapi

import (
	"bytes"
	"encoding/json/v2"
	"fmt"
	"io"
	"log/slog"
	"regexp"
	"sort"
	"strings"

	"github.com/pb33f/libopenapi"
	validator "github.com/pb33f/libopenapi-validator"
	"github.com/pb33f/libopenapi/datamodel"
	v3high "github.com/pb33f/libopenapi/datamodel/high/v3"
)

// ValidateOpenAPI memvalidasi dokumen OpenAPI 3.0/3.1/3.2 atau Swagger 2.0.
//
// Zero remote $ref (Jebakan 3 konsep): DocumentConfiguration memakai
// AllowRemoteReferences:false + AllowFileReferences:false sehingga tidak
// ada koneksi jaringan; $ref eksternal/file dilaporkan sebagai warning
// dan hasilnya berkode UNSUPPORTED_REMOTE_REF.
//
// Pre-konversi YAML->JSON (Jebakan 3): dokumen YAML yang memakai
// allOf/oneOf/anyOf dikonversi dulu ke JSON sebelum validasi; dokumen
// lain divalidasi apa adanya agar nomor baris SpecLine tetap mengacu
// ke dokumen asli pengguna.
//
// Keterbatasan jujur: libopenapi-validator hanya mendukung model v3
// (NewValidator memanggil BuildV3Model). Swagger 2.0 divalidasi lewat
// BuildV2Model libopenapi + pemeriksaan field wajib — dicatat di meta
// sebagai validator "libopenapi-v2-model".

var (
	// allOf/oneOf/anyOf di YAML mentah -> pemicu pre-konversi.
	compositionRe = regexp.MustCompile(`(?m)^\s*(allOf|oneOf|anyOf)\s*:`)
	jsonRefRe     = regexp.MustCompile(`"\$ref"\s*:\s*"([^"]+)"`)
	yamlRefRe     = regexp.MustCompile(`\$ref\s*:\s*['"]?([^'"\s#]+)`)
)

type refFinding struct {
	ref      string
	external bool // http(s):// atau //
}

type endpointMethod struct {
	Method      string `json:"method"`
	OperationID string `json:"operationId,omitempty"`
	Summary     string `json:"summary,omitempty"`
}

type endpointEntry struct {
	Path    string           `json:"path"`
	Methods []endpointMethod `json:"methods"`
}

type openAPIResult struct {
	Valid        bool            `json:"valid"`
	Version      string          `json:"version"`
	Format       string          `json:"format"`
	Endpoints    []endpointEntry `json:"endpoints"`
	ErrorCount   int             `json:"errorCount"`
	WarningCount int             `json:"warningCount"`
}

// ValidateOpenAPI adalah entry point handler "openapi-validate".
func ValidateOpenAPI(input []byte) ([]byte, map[string]any, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "dokumen OpenAPI kosong"}
	}
	isJSON := trimmed[0] == '{'

	// 1. Pre-konversi YAML -> JSON hanya bila ada komposisi dalam.
	docBytes := input
	preconverted := false
	if !isJSON && compositionRe.Match(input) {
		converted, _, err := YAMLToJSON(input, 2)
		if err != nil {
			return nil, nil, err
		}
		docBytes = converted
		preconverted = true
	}

	// 2. Pindai $ref dari dokumen ASLI (sebelum konversi apa pun).
	refs := scanRefs(input, isJSON)
	var refDiags []Diagnostic
	for _, r := range refs {
		kind := "file lokal"
		if r.external {
			kind = "eksternal"
		}
		refDiags = append(refDiags, Diagnostic{
			Severity: "warning",
			Message:  fmt.Sprintf("$ref %s %q tidak diambil — validasi hanya mencakup isi dokumen ini (zero-upload)", kind, r.ref),
		})
	}

	// 3. Bangun dokumen dengan resolusi remote/file dimatikan total.
	// Logger internal libopenapi dibuang (io.Discard): kegagalan membuka
	// $ref eksternal adalah hasil yang diharapkan di sini dan sudah
	// dilaporkan sebagai diagnostik — jangan sampai bocor ke console
	// browser sebagai console.error (stderr Go wasm -> console).
	doc, err := libopenapi.NewDocumentWithConfiguration(docBytes, &datamodel.DocumentConfiguration{
		AllowRemoteReferences: false,
		AllowFileReferences:   false,
		Logger:                slog.New(slog.NewTextHandler(io.Discard, nil)),
	})
	if err != nil {
		if len(refDiags) > 0 {
			return nil, nil, &CodedError{
				Code:        "UNSUPPORTED_REMOTE_REF",
				Message:     "dokumen memakai $ref yang tidak bisa diselesaikan tanpa mengambil file/URL eksternal",
				Diagnostics: append(refDiags, errorLinesToDiags(err)...),
			}
		}
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "dokumen tidak bisa dibaca: " + err.Error(), Diagnostics: errorLinesToDiags(err)}
	}
	version := doc.GetVersion()
	format := doc.GetSpecInfo().SpecFormat

	if strings.HasPrefix(version, "2.") {
		return validateSwagger2(doc, docBytes, version, format, preconverted, refDiags)
	}
	return validateOpenAPI3(doc, version, format, preconverted, refDiags)
}

// validateOpenAPI3: model v3 + libopenapi-validator.ValidateDocument.
func validateOpenAPI3(doc libopenapi.Document, version, format string, preconverted bool, refDiags []Diagnostic) ([]byte, map[string]any, error) {
	model, err := doc.BuildV3Model()
	if err != nil {
		return nil, nil, codedFromModelError(err, refDiags)
	}
	validator, verrs := validator.NewValidator(doc)
	if len(verrs) > 0 {
		return nil, nil, codedFromModelError(verrs[0], refDiags)
	}
	valid, valErrs := validator.ValidateDocument()
	var diags []Diagnostic
	for _, e := range valErrs {
		msg := e.Message
		if e.Reason != "" && e.Reason != e.Message {
			msg += " — " + e.Reason
		}
		diags = append(diags, Diagnostic{
			Severity: "error",
			Line:     e.SpecLine,
			Column:   e.SpecCol,
			Path:     e.SpecPath,
			Message:  msg,
		})
	}
	endpoints := endpointsFromV3(model.Model)
	return finishOpenAPI(version, format, preconverted, refDiags, diags, valid, endpoints)
}

// validateSwagger2: model v2 + pemeriksaan field wajib (validator
// libopenapi-validator hanya mendukung v3).
func validateSwagger2(doc libopenapi.Document, docBytes []byte, version, format string, preconverted bool, refDiags []Diagnostic) ([]byte, map[string]any, error) {
	if _, err := doc.BuildV2Model(); err != nil {
		return nil, nil, codedFromModelError(err, refDiags)
	}
	var diags []Diagnostic
	// Field wajib Swagger 2.0 (spesifikasi): info.title, info.version.
	var root map[string]any
	if j, _, err := yamlToJSONForTree(docBytes); err == nil {
		_ = json.Unmarshal(j, &root)
	}
	if info, _ := root["info"].(map[string]any); info != nil {
		if _, ok := info["title"]; !ok {
			diags = append(diags, Diagnostic{Severity: "error", Path: "/info", Message: "info.title wajib ada di Swagger 2.0"})
		}
		if _, ok := info["version"]; !ok {
			diags = append(diags, Diagnostic{Severity: "error", Path: "/info", Message: "info.version wajib ada di Swagger 2.0"})
		}
	} else {
		diags = append(diags, Diagnostic{Severity: "error", Path: "/info", Message: "bagian info wajib ada di Swagger 2.0"})
	}
	endpoints := endpointsFromJSONMap(root)
	return finishOpenAPI(version, "swagger-2.0", preconverted, refDiags, diags, len(diags) == 0, endpoints)
}

// finishOpenAPI merangkai output ringkasan + meta, atau CodedError bila
// ada error validasi / $ref yang tidak didukung.
func finishOpenAPI(version, format string, preconverted bool, refDiags, diags []Diagnostic, valid bool, endpoints []endpointEntry) ([]byte, map[string]any, error) {
	if endpoints == nil {
		endpoints = []endpointEntry{}
	}
	if len(diags) > 0 || len(refDiags) > 0 {
		all := append(append([]Diagnostic{}, diags...), refDiags...)
		code := "VALIDATION_FAILED"
		if len(refDiags) > 0 {
			code = "UNSUPPORTED_REMOTE_REF"
		}
		msg := fmt.Sprintf("dokumen tidak valid (%d kesalahan)", len(diags))
		if len(diags) == 0 {
			msg = "dokumen memakai $ref yang tidak bisa diselesaikan tanpa mengambil file/URL eksternal"
		}
		return nil, nil, &CodedError{Code: code, Message: msg, Diagnostics: all}
	}
	out, _ := json.Marshal(openAPIResult{
		Valid:        true,
		Version:      version,
		Format:       format,
		Endpoints:    endpoints,
		ErrorCount:   0,
		WarningCount: 0,
	})
	return out, map[string]any{
		"valid":        true,
		"version":      version,
		"format":       format,
		"errorCount":   0,
		"warningCount": 0,
		"preconverted": preconverted,
		"endpoints":    len(endpoints),
		"validator":    validatorName(format),
	}, nil
}

func validatorName(format string) string {
	if format == "swagger-2.0" {
		return "libopenapi-v2-model"
	}
	return "libopenapi-validator"
}

// codedFromModelError mengubah error build model menjadi CodedError;
// bila ada $ref eksternal, kodenya UNSUPPORTED_REMOTE_REF.
func codedFromModelError(err error, refDiags []Diagnostic) error {
	diags := errorLinesToDiags(err)
	all := append(append([]Diagnostic{}, diags...), refDiags...)
	if len(refDiags) > 0 {
		return &CodedError{
			Code:        "UNSUPPORTED_REMOTE_REF",
			Message:     "dokumen memakai $ref yang tidak bisa diselesaikan tanpa mengambil file/URL eksternal",
			Diagnostics: all,
		}
	}
	return &CodedError{
		Code:        "VALIDATION_FAILED",
		Message:     fmt.Sprintf("model dokumen tidak bisa dibangun (%d masalah)", len(diags)),
		Diagnostics: all,
	}
}

// errorLinesToDiags memecah pesan error multi-baris menjadi diagnostics.
func errorLinesToDiags(err error) []Diagnostic {
	var out []Diagnostic
	for _, line := range strings.Split(err.Error(), "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		d := Diagnostic{Severity: "error", Message: line}
		if m := yamlLineRe.FindStringSubmatch(line); m != nil {
			fmt.Sscan(m[1], &d.Line)
		}
		out = append(out, d)
	}
	if len(out) == 0 {
		out = []Diagnostic{{Severity: "error", Message: err.Error()}}
	}
	return out
}

// scanRefs mengumpulkan semua nilai $ref dari dokumen mentah.
func scanRefs(input []byte, isJSON bool) []refFinding {
	re := yamlRefRe
	if isJSON {
		re = jsonRefRe
	}
	var out []refFinding
	seen := map[string]bool{}
	for _, m := range re.FindAllSubmatch(input, -1) {
		ref := string(m[1])
		if ref == "" || seen[ref] {
			continue
		}
		seen[ref] = true
		if strings.HasPrefix(ref, "#") {
			continue // internal, selalu didukung
		}
		out = append(out, refFinding{
			ref:      ref,
			external: strings.Contains(ref, "://") || strings.HasPrefix(ref, "//"),
		})
	}
	return out
}

// endpointsFromV3 membangun pohon endpoint dari model v3 (terurut sesuai
// dokumen, berkat ordered-map).
func endpointsFromV3(doc v3high.Document) []endpointEntry {
	if doc.Paths == nil || doc.Paths.PathItems == nil {
		return nil
	}
	var out []endpointEntry
	for path, item := range doc.Paths.PathItems.FromOldest() {
		if item == nil {
			continue
		}
		entry := endpointEntry{Path: path}
		ops := item.GetOperations()
		if ops != nil {
			for method, op := range ops.FromOldest() {
				m := endpointMethod{Method: method}
				if op != nil {
					m.OperationID = op.OperationId
					m.Summary = op.Summary
				}
				entry.Methods = append(entry.Methods, m)
			}
		}
		out = append(out, entry)
	}
	return out
}

// yamlToJSONForTree mengonversi dokumen (YAML/JSON) ke JSON untuk dibaca
// sebagai map — dipakai jalur Swagger 2.0 (tree + field wajib).
func yamlToJSONForTree(docBytes []byte) ([]byte, map[string]any, error) {
	trimmed := bytes.TrimSpace(docBytes)
	if len(trimmed) > 0 && trimmed[0] == '{' {
		return docBytes, nil, nil
	}
	return YAMLToJSON(docBytes, 2)
}

// endpointsFromJSONMap membangun pohon endpoint dari map paths hasil
// konversi JSON (jalur Swagger 2.0), path terurut alfabetis.
func endpointsFromJSONMap(root map[string]any) []endpointEntry {
	paths, _ := root["paths"].(map[string]any)
	if len(paths) == 0 {
		return nil
	}
	keys := make([]string, 0, len(paths))
	for k := range paths {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	methods := []string{"get", "put", "post", "delete", "options", "head", "patch", "trace"}
	var out []endpointEntry
	for _, p := range keys {
		item, _ := paths[p].(map[string]any)
		if item == nil {
			continue
		}
		entry := endpointEntry{Path: p}
		for _, m := range methods {
			op, _ := item[m].(map[string]any)
			if op == nil {
				continue
			}
			id, _ := op["operationId"].(string)
			summary, _ := op["summary"].(string)
			entry.Methods = append(entry.Methods, endpointMethod{Method: m, OperationID: id, Summary: summary})
		}
		out = append(out, entry)
	}
	return out
}
