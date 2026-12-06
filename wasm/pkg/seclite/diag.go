// Error berkode untuk dispatcher sec-lite (cerminan wasm/pkg/devlite/diag.go).
// Tanpa fmt — pesan dibuat dengan concatenation.
package seclite

import (
	"strings"
)

// CodedError: error dengan kode mesin yang stabil untuk UI.
type CodedError struct {
	Code    string
	Message string
}

func (e *CodedError) Error() string {
	var sb strings.Builder
	sb.WriteString(`{"code":`)
	sb.WriteString(quoteJSON(e.Code))
	sb.WriteString(`,"message":`)
	sb.WriteString(quoteJSON(e.Message))
	sb.WriteByte('}')
	return sb.String()
}

// LineCol: posisi 1-based dalam input pengguna.
type LineCol struct {
	Line   int `json:"line"`
	Column int `json:"column"`
}

func validationFailed(msg string) *CodedError {
	return &CodedError{Code: "VALIDATION_FAILED", Message: msg}
}

func internalError(msg string) *CodedError {
	return &CodedError{Code: "INTERNAL_ERROR", Message: msg}
}
