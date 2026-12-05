package pdfbridge

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu"
)

// --- fixture: PNG terprogram -> PDF lewat api.ImportImages langsung
// (kode tes saja; jalur produk images-to-pdf memakai pdf-lib di TS) ---

func makePNG(t *testing.T, w, h int, c color.RGBA) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, c)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func makePDF(t *testing.T, pages int) []byte {
	t.Helper()
	conf, err := NewStatelessConfig()
	if err != nil {
		t.Fatal(err)
	}
	imgs := make([]io.Reader, 0, pages)
	for i := 0; i < pages; i++ {
		imgs = append(imgs, bytes.NewReader(makePNG(t, 120, 160, color.RGBA{uint8(40 + i*30), 80, 160, 255})))
	}
	var buf bytes.Buffer
	if err := api.ImportImages(context.Background(), nil, &buf, imgs, pdfcpu.DefaultImportConfig(), conf); err != nil {
		t.Fatalf("buat fixture PDF: %v", err)
	}
	if !bytes.HasPrefix(buf.Bytes(), []byte("%PDF-")) {
		t.Fatal("fixture tidak diawali %PDF-")
	}
	return buf.Bytes()
}

func pageCount(t *testing.T, data []byte) int {
	t.Helper()
	n, err := PageCountOf(context.Background(), data, "")
	if err != nil {
		t.Fatalf("PageCountOf: %v", err)
	}
	return n
}

// --- Sprint PDF-1: tes Go native untuk handler pdfcpu sprint ini (optimize) ---

func TestOptimizePreservesPages(t *testing.T) {
	src := NamedBytes{Name: "doc.pdf", Data: makePDF(t, 2)}
	out, err := Optimize(context.Background(), src, "")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(out, []byte("%PDF-")) {
		t.Fatal("hasil optimize tidak diawali %PDF-")
	}
	if n := pageCount(t, out); n != 2 {
		t.Fatalf("PageCount hasil optimize = %d, mau 2", n)
	}
}

func TestOptimizeRejectsInvalid(t *testing.T) {
	_, err := Optimize(context.Background(), NamedBytes{Name: "x.pdf", Data: []byte("bukan pdf")}, "")
	var be *Error
	if !errors.As(err, &be) || be.Code != CodeInvalidPDF {
		t.Fatalf("err = %v, mau kode INVALID_PDF", err)
	}
}

func TestMapErrorPasswordCodes(t *testing.T) {
	err := MapError(pdfcpu.ErrWrongPassword, false)
	var be *Error
	if !errors.As(err, &be) || be.Code != CodePasswordRequired {
		t.Fatalf("tanpa sandi: %v, mau PASSWORD_REQUIRED", err)
	}
	err = MapError(pdfcpu.ErrWrongPassword, true)
	if !errors.As(err, &be) || be.Code != CodeWrongPassword {
		t.Fatalf("dengan sandi: %v, mau WRONG_PASSWORD", err)
	}
	err = MapError(context.Canceled, false)
	if !errors.As(err, &be) || be.Code != CodeCancelled {
		t.Fatalf("context batal: %v, mau CANCELLED", err)
	}
}

func TestZipFiles(t *testing.T) {
	zipped, err := ZipFiles([]NamedBytes{
		{Name: "a.pdf", Data: []byte("%PDF-a")},
		{Name: "a.pdf", Data: []byte("%PDF-b")},
		{Name: "b.pdf", Data: []byte("%PDF-c")},
	})
	if err != nil {
		t.Fatal(err)
	}
	zr, err := zip.NewReader(bytes.NewReader(zipped), int64(len(zipped)))
	if err != nil {
		t.Fatal(err)
	}
	if len(zr.File) != 3 || zr.File[1].Name != "a-2.pdf" {
		names := []string{}
		for _, f := range zr.File {
			names = append(names, f.Name)
		}
		t.Fatalf("isi ZIP = %v, mau [a.pdf a-2.pdf b.pdf]", names)
	}
}

// --- Sprint PDF-2: extract-images (pdfcpu ExtractImagesRaw) ---

func TestExtractImagesFromFixture(t *testing.T) {
	src := NamedBytes{Name: "doc.pdf", Data: makePDF(t, 2)} // 2 halaman, 1 gambar/halaman
	imgs, err := ExtractImages(context.Background(), src, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(imgs) < 1 {
		t.Fatalf("diekstrak %d gambar, mau >= 1", len(imgs))
	}
	for _, im := range imgs {
		ext := filepath.Ext(im.Name)
		if ext == "" || len(im.Data) == 0 {
			t.Fatalf("gambar tidak wajar: %s (%d byte)", im.Name, len(im.Data))
		}
		t.Logf("gambar: %s (%d byte)", im.Name, len(im.Data))
	}
	// ZIP hasil harus bisa dibaca ulang dengan jumlah entri yang sama.
	zipped, err := ZipFiles(imgs)
	if err != nil {
		t.Fatal(err)
	}
	zr, err := zip.NewReader(bytes.NewReader(zipped), int64(len(zipped)))
	if err != nil {
		t.Fatal(err)
	}
	if len(zr.File) != len(imgs) {
		t.Fatalf("entri ZIP = %d, mau %d", len(zr.File), len(imgs))
	}
}

func TestExtractImagesRejectsInvalid(t *testing.T) {
	_, err := ExtractImages(context.Background(), NamedBytes{Name: "x.pdf", Data: []byte("bukan pdf")}, "")
	var be *Error
	if !errors.As(err, &be) || be.Code != CodeInvalidPDF {
		t.Fatalf("err = %v, mau kode INVALID_PDF", err)
	}
}

// TestEmitFixtures menulis fixture ke /tmp untuk smoke test browser (CDP).
func TestEmitFixtures(t *testing.T) {
	dir := "/tmp/pdf-fixtures"
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	write := func(name string, data []byte) {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("a.pdf", makePDF(t, 1))
	write("b.pdf", makePDF(t, 1))
	write("c.pdf", makePDF(t, 3))
	write("img1.png", makePNG(t, 160, 120, color.RGBA{220, 90, 40, 255}))
	write("img2.png", makePNG(t, 120, 160, color.RGBA{40, 120, 220, 255}))
}
