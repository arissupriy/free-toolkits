package compcore

// Kode error terstruktur — UI bereaksi pada kode, bukan pesan.
// Tiga kode pertama TER-PIN lintas Kategori 6 (konsep §3.B, delta 06-12/06-14)
// dan sama persis dengan src/lib/file-pipeline/types.ts.
const (
	CodeBudgetExceeded  = "OUTPUT_BUDGET_EXCEEDED"
	CodeUnsupported     = "UNSUPPORTED_FORMAT"
	CodeCorrupt         = "CORRUPT_STREAM"
	CodeInvalidOptions  = "INVALID_OPTIONS"
	CodeSessionNotFound = "SESSION_NOT_FOUND"
	CodeCancelled       = "CANCELLED"
	CodeInternal        = "INTERNAL_ERROR"
)

// Error adalah error berkode yang diteruskan apa adanya ke UI.
type Error struct {
	Code    string
	Message string
	Err     error
}

func (e *Error) Error() string {
	if e.Message != "" {
		return e.Message
	}
	if e.Err != nil {
		return e.Err.Error()
	}
	return e.Code
}

func (e *Error) Unwrap() error { return e.Err }

// NewError membuat Error berkode dengan pesan ramah pengguna (Bahasa Indonesia).
func NewError(code, message string) *Error { return &Error{Code: code, Message: message} }
