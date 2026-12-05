package pdfbridge

import (
	"context"
	"errors"
	"strings"

	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu"
)

// Kode error terstruktur (spec §5A) — UI bereaksi pada kode, bukan pesan.
const (
	CodeInvalidPDF       = "INVALID_PDF"
	CodePasswordRequired = "PASSWORD_REQUIRED"
	CodeWrongPassword    = "WRONG_PASSWORD"
	CodePageRangeInvalid = "PAGE_RANGE_INVALID"
	CodeAllPagesDeleted  = "ALL_PAGES_DELETED"
	CodeNotEncrypted     = "NOT_ENCRYPTED"
	CodeCancelled        = "CANCELLED"
	CodeInternal         = "INTERNAL_ERROR"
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

// MapError memetakan error pdfcpu ke ErrorCode baku (spec §5B.2).
// passwordSupplied membedakan PASSWORD_REQUIRED (belum ada sandi) dari
// WRONG_PASSWORD (sandi diberikan tapi ditolak pdfcpu).
//
// Sentinel terverifikasi dari source pdfcpu v0.16.4 (pkg/pdfcpu/read.go):
// ErrWrongPassword ("please provide the correct password") dan
// ErrEncrypted ("this file is encrypted").
func MapError(err error, passwordSupplied bool) error {
	if err == nil {
		return nil
	}
	var be *Error
	if errors.As(err, &be) {
		return be
	}
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		return &Error{Code: CodeCancelled, Message: "Operasi dibatalkan.", Err: err}
	}
	// ErrNotEncrypted ("this file is not encrypted") WAJIB dicek sebelum
	// cabang sandi di bawah — pesannya mengandung kata "encrypted" dan akan
	// salah terpetakan menjadi PASSWORD_REQUIRED.
	if errors.Is(err, pdfcpu.ErrNotEncrypted) {
		return &Error{Code: CodeNotEncrypted, Message: "File ini tidak terenkripsi — tidak ada proteksi sandi yang perlu dibuka.", Err: err}
	}
	lower := strings.ToLower(err.Error())
	isPassword := errors.Is(err, pdfcpu.ErrWrongPassword) ||
		errors.Is(err, pdfcpu.ErrEncrypted) ||
		strings.Contains(lower, "password") ||
		strings.Contains(lower, "encrypted")
	if isPassword {
		if passwordSupplied {
			return &Error{Code: CodeWrongPassword, Message: "Sandi salah. Periksa kembali sandi PDF.", Err: err}
		}
		return &Error{Code: CodePasswordRequired, Message: "PDF ini dilindungi sandi. Masukkan sandi untuk melanjutkan.", Err: err}
	}
	return &Error{Code: CodeInternal, Message: err.Error(), Err: err}
}

// MapValidationError dipakai untuk tahap validasi awal (PageCount/parsing):
// kegagalan parse di tahap ini berarti file bukan PDF yang valid, kecuali
// bila sudah terpetakan sebagai sandi/batal.
func MapValidationError(err error, passwordSupplied bool) error {
	mapped := MapError(err, passwordSupplied)
	var be *Error
	if errors.As(mapped, &be) && be.Code == CodeInternal {
		return &Error{Code: CodeInvalidPDF, Message: "File bukan PDF yang valid atau rusak.", Err: err}
	}
	return mapped
}
