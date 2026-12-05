// Package pdfbridge adalah lapisan logika PDF murni (io.ReadSeeker/io.Writer)
// di atas pdfcpu v0.16.4 — terpisah dari syscall/js agar bisa diuji native
// dengan `go test`. Kontrak mengikuti docs/concepts/kategori-2/spec.md §4–§5.
package pdfbridge

import (
	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// NewStatelessConfig memuat konfigurasi pdfcpu stateless (spec §5B.3):
// tanpa akses filesystem sama sekali — wajib di Wasm. Panggil di awal setiap
// job; JANGAN mutasi konfigurasi bersama antar job (spec §2 jebakan 1.7).
func NewStatelessConfig() (*model.Configuration, error) {
	return api.LoadConfiguration(api.ConfigurationOptions{
		Mode: api.ConfigurationModeStateless,
	})
}

// configFor membuat konfigurasi segar untuk satu operasi, dengan sandi
// pengguna bila diberikan (untuk PDF terenkripsi).
func configFor(password string) (*model.Configuration, error) {
	conf, err := NewStatelessConfig()
	if err != nil {
		return nil, err
	}
	if password != "" {
		conf.UserPW = password
		conf.OwnerPW = password
	}
	return conf, nil
}
