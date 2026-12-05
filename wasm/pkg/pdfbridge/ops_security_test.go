package pdfbridge

import (
	"bytes"
	"context"
	"errors"
	"testing"
)

// --- Sprint PDF-3: encrypt/decrypt (pdfcpu AES-256) ---

// TestEncryptOwnerPWGuardPath: hanya UserPassword diisi (OwnerPassword
// kosong) — jalur guard jebakan 4. Enkripsi harus berhasil, hasil harus
// menolak validasi tanpa sandi, dan Decrypt dengan sandi yang benar harus
// mengembalikan dokumen dengan jumlah halaman sama.
func TestEncryptDecryptRoundTrip(t *testing.T) {
	ctx := context.Background()
	src := NamedBytes{Name: "doc.pdf", Data: makePDF(t, 2)}

	enc, err := Encrypt(ctx, src, "", EncryptOptions{
		UserPassword: "rahasia-123",
		AllowPrint:   true,
		AllowCopy:    true,
		AllowModify:  false,
	})
	if err != nil {
		t.Fatalf("Encrypt (hanya UserPW): %v", err)
	}
	if !bytes.HasPrefix(enc, []byte("%PDF-")) {
		t.Fatal("hasil encrypt tidak diawali %PDF-")
	}

	// Tanpa sandi: validasi harus gagal dengan PASSWORD_REQUIRED.
	if _, err := PageCountOf(ctx, enc, ""); err == nil {
		t.Fatal("PageCountOf tanpa sandi pada PDF terenkripsi harus gagal")
	} else {
		var be *Error
		if !errors.As(err, &be) || be.Code != CodePasswordRequired {
			t.Fatalf("PageCountOf tanpa sandi: kode = %v, mau PASSWORD_REQUIRED (err=%v)", be, err)
		}
	}

	// Sandi salah: WRONG_PASSWORD.
	if _, err := Decrypt(ctx, NamedBytes{Name: "doc.pdf", Data: enc}, "bukan-sandi"); err == nil {
		t.Fatal("Decrypt dengan sandi salah harus gagal")
	} else {
		var be *Error
		if !errors.As(err, &be) || be.Code != CodeWrongPassword {
			t.Fatalf("Decrypt sandi salah: kode = %v, mau WRONG_PASSWORD (err=%v)", be, err)
		}
	}

	// Sandi benar: terbuka, halaman utuh.
	dec, err := Decrypt(ctx, NamedBytes{Name: "doc.pdf", Data: enc}, "rahasia-123")
	if err != nil {
		t.Fatalf("Decrypt sandi benar: %v", err)
	}
	if n := pageCount(t, dec); n != 2 {
		t.Fatalf("PageCount hasil decrypt = %d, mau 2", n)
	}
}

// TestEncryptRequiresPassword: kedua sandi kosong ditolak di bridge sebelum
// memanggil pdfcpu.
func TestEncryptRequiresPassword(t *testing.T) {
	src := NamedBytes{Name: "doc.pdf", Data: makePDF(t, 1)}
	_, err := Encrypt(context.Background(), src, "", EncryptOptions{})
	var be *Error
	if !errors.As(err, &be) || be.Code != CodePasswordRequired {
		t.Fatalf("err = %v, mau kode PASSWORD_REQUIRED", err)
	}
}

// TestDecryptPlainFileNotEncrypted: file tanpa proteksi -> NOT_ENCRYPTED,
// bukan PASSWORD_REQUIRED (pesan pdfcpu mengandung kata "encrypted").
func TestDecryptPlainFileNotEncrypted(t *testing.T) {
	src := NamedBytes{Name: "doc.pdf", Data: makePDF(t, 1)}
	_, err := Decrypt(context.Background(), src, "apa-saja")
	var be *Error
	if !errors.As(err, &be) || be.Code != CodeNotEncrypted {
		t.Fatalf("err = %v, mau kode NOT_ENCRYPTED", err)
	}
}

func TestDecryptRejectsInvalid(t *testing.T) {
	_, err := Decrypt(context.Background(), NamedBytes{Name: "x.pdf", Data: []byte("bukan pdf")}, "x")
	var be *Error
	if !errors.As(err, &be) || be.Code != CodeInvalidPDF {
		t.Fatalf("err = %v, mau kode INVALID_PDF", err)
	}
}
