package pdfbridge

import (
	"bytes"
	"context"

	"github.com/pdfcpu/pdfcpu/pkg/api"
)

// PageCountOf menghitung halaman satu PDF (validasi + meta UI).
func PageCountOf(ctx context.Context, data []byte, password string) (int, error) {
	conf, err := configFor(password)
	if err != nil {
		return 0, MapError(err, password != "")
	}
	n, err := api.PageCount(ctx, bytes.NewReader(data), conf)
	if err != nil {
		return 0, MapValidationError(err, password != "")
	}
	return n, nil
}

// Optimize menjalankan optimasi struktural lossless pdfcpu (spec #23 Mode
// Standar: api.Optimize dengan ProgressOptions nil). Operasi halaman
// (merge/split/images-to-pdf) TIDAK di sini — keputusan hybrid 2026-12-05
// menempatkannya di pdf-lib (TS); pdf-core hanya untuk operasi yang pdf-lib
// tidak bisa: optimize, encrypt, decrypt, extract-images.
func Optimize(ctx context.Context, file NamedBytes, password string) ([]byte, error) {
	conf, err := configFor(password)
	if err != nil {
		return nil, MapError(err, password != "")
	}
	if _, err := api.PageCount(ctx, bytes.NewReader(file.Data), conf); err != nil {
		return nil, MapValidationError(err, password != "")
	}
	var out bytes.Buffer
	if err := api.Optimize(ctx, bytes.NewReader(file.Data), &out, conf, nil); err != nil {
		return nil, MapError(err, password != "")
	}
	return out.Bytes(), nil
}
