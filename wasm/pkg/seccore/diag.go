// Error berkode untuk dispatcher sec-core (cerminan seclite/diag.go).
// Modul Go standar boleh memakai encoding/json — tapi pesan error di sini
// tetap ditulis manual agar konsisten dengan format CodedError sec-lite.
package seccore

import (
	"encoding/json"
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
	b, _ := json.Marshal(e.Code)
	sb.Write(b)
	sb.WriteString(`,"message":`)
	b, _ = json.Marshal(e.Message)
	sb.Write(b)
	sb.WriteByte('}')
	return sb.String()
}

func validationFailed(msg string) *CodedError {
	return &CodedError{Code: "VALIDATION_FAILED", Message: msg}
}

func internalError(msg string) *CodedError {
	return &CodedError{Code: "INTERNAL_ERROR", Message: msg}
}

func errUnknownAction(action string) *CodedError {
	return internalError("Aksi tidak dikenal: " + action)
}
