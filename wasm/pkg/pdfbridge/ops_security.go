package pdfbridge

import (
	"bytes"
	"context"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
)

// EncryptOptions adalah opsi typed untuk aksi encrypt (spec §5B.1:
// dilarang map[string]any tanpa pengecekan tipe di handler).
type EncryptOptions struct {
	UserPassword  string `json:"userPassword"`
	OwnerPassword string `json:"ownerPassword"`
	AllowPrint    bool   `json:"allowPrint"`
	AllowCopy     bool   `json:"allowCopy"`
	AllowModify   bool   `json:"allowModify"`
}

// Encrypt melindungi PDF dengan AES-256 (spec #30). Jebakan 4 (spec §2):
// pdfcpu MENOLAK enkripsi bila OwnerPW kosong (ErrOwnerPasswordRequired dari
// handleUnencryptedFile di pkg/pdfcpu/read.go) — jadi bila pengguna hanya
// mengisi satu sandi, sandi yang terisi disalin ke peran satunya di sini,
// dan perilaku ini ditampilkan apa adanya di UI.
//
// currentPassword adalah sandi file SAAT INI bila input sudah terenkripsi
// (dari prompt sandi); dalam kasus itu sandi baru diteruskan lewat field
// UserPWNew/OwnerPWNew (mekanisme ganti sandi pdfcpu).
func Encrypt(ctx context.Context, file NamedBytes, currentPassword string, opts EncryptOptions) ([]byte, error) {
	effUser := opts.UserPassword
	effOwner := opts.OwnerPassword
	if effUser == "" && effOwner == "" {
		return nil, NewError(CodePasswordRequired, "Isi sandi buka dokumen terlebih dahulu.")
	}
	if effOwner == "" {
		effOwner = effUser
	}
	if effUser == "" {
		effUser = effOwner
	}

	// Validasi awal: bedakan file rusak (INVALID_PDF) dan input terenkripsi
	// tanpa sandi saat ini (PASSWORD_REQUIRED -> UI menampilkan prompt).
	openConf, err := configFor(currentPassword)
	if err != nil {
		return nil, MapError(err, currentPassword != "")
	}
	if _, err := api.PageCount(ctx, bytes.NewReader(file.Data), openConf); err != nil {
		return nil, MapValidationError(err, currentPassword != "")
	}

	conf, err := NewStatelessConfig()
	if err != nil {
		return nil, MapError(err, false)
	}
	conf.EncryptUsingAES = true
	conf.EncryptKeyLength = 256
	// Izin: mulai dari PermissionsNone (bit cadangan wajib per PDF 32000
	// tabel 22), tambahkan bit operasi yang diizinkan pengguna — pola yang
	// sama dengan konstanta PermissionsPrint bawaan pdfcpu.
	perms := model.PermissionsNone
	if opts.AllowPrint {
		perms += model.PermissionPrintRev2 + model.PermissionPrintRev3
	}
	if opts.AllowCopy {
		perms += model.PermissionExtract + model.PermissionExtractRev3
	}
	if opts.AllowModify {
		perms += model.PermissionModify
	}
	conf.Permissions = perms
	if currentPassword != "" {
		conf.UserPW = currentPassword
		conf.OwnerPW = currentPassword
		conf.UserPWNew = &effUser
		conf.OwnerPWNew = &effOwner
	} else {
		conf.UserPW = effUser
		conf.OwnerPW = effOwner
	}

	var out bytes.Buffer
	if err := api.Encrypt(ctx, bytes.NewReader(file.Data), &out, conf); err != nil {
		return nil, MapError(err, currentPassword != "")
	}
	return out.Bytes(), nil
}

// Decrypt membuka proteksi sandi PDF (spec #31): sandi pengguna dicoba
// sebagai user password sekaligus owner password (pola configFor yang sama
// dengan Optimize). File yang tidak terenkripsi menghasilkan NOT_ENCRYPTED;
// sandi salah menghasilkan WRONG_PASSWORD dari MapError.
func Decrypt(ctx context.Context, file NamedBytes, password string) ([]byte, error) {
	conf, err := configFor(password)
	if err != nil {
		return nil, MapError(err, password != "")
	}
	// Validasi awal (pola yang sama dengan Optimize): file sampah terpetakan
	// INVALID_PDF di sini, bukan INTERNAL_ERROR dari dalam api.Decrypt.
	if _, err := api.PageCount(ctx, bytes.NewReader(file.Data), conf); err != nil {
		return nil, MapValidationError(err, password != "")
	}
	var out bytes.Buffer
	if err := api.Decrypt(ctx, bytes.NewReader(file.Data), &out, conf); err != nil {
		return nil, MapError(err, password != "")
	}
	return out.Bytes(), nil
}
