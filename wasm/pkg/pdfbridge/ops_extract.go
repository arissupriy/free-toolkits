package pdfbridge

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"sort"
	"strings"

	"github.com/pdfcpu/pdfcpu/pkg/api"
)

// ExtractImages mengekstrak semua gambar tertanam via api.ExtractImagesRaw
// (spec §3 #34, tanda tangan terverifikasi dari source pdfcpu v0.16.4).
// Gambar dikembalikan sebagai file bernama mengikuti konvensi pdfcpu:
// <base>_halaman-<hal>-<namaSumber>.<tipeAsli> — format/ekstensi asli dari
// pdfcpu (model.Image.FileType) dipertahankan. Kebijakan bawaan pdfcpu
// adalah UnsupportedResourceSkip: gambar yang tidak didukung dilewati,
// bukan menggagalkan seluruh ekstraksi.
func ExtractImages(ctx context.Context, file NamedBytes, password string) ([]NamedBytes, error) {
	conf, err := configFor(password)
	if err != nil {
		return nil, MapError(err, password != "")
	}
	if _, err := api.PageCount(ctx, bytes.NewReader(file.Data), conf); err != nil {
		return nil, MapValidationError(err, password != "")
	}
	pages, extractErr := api.ExtractImagesRaw(ctx, bytes.NewReader(file.Data), nil, conf)

	base := BaseNoExt(file.Name)
	type keyed struct {
		page, obj int
		img       NamedBytes
	}
	var found []keyed
	for _, byObj := range pages {
		for objNr, img := range byObj {
			if img.Reader == nil {
				continue
			}
			data, err := io.ReadAll(img.Reader)
			if err != nil || len(data) == 0 {
				continue
			}
			qual := img.Name
			if img.Thumb {
				qual = "thumb"
			}
			name := fmt.Sprintf("%s_halaman-%d_%s.%s",
				base, img.PageNr, sanitizePart(qual, "gambar"), sanitizePart(img.FileType, "bin"))
			found = append(found, keyed{img.PageNr, objNr, NamedBytes{Name: name, Data: data}})
		}
	}
	if len(found) == 0 && extractErr != nil {
		// Tidak ada gambar yang berhasil diekstrak: bedakan "PDF tanpa gambar
		// yang didukung" (hasil kosong yang sah) dari kegagalan nyata.
		if strings.Contains(extractErr.Error(), "unsupported") {
			return nil, nil
		}
		return nil, MapError(extractErr, password != "")
	}
	sort.Slice(found, func(i, j int) bool {
		if found[i].page != found[j].page {
			return found[i].page < found[j].page
		}
		return found[i].obj < found[j].obj
	})
	out := make([]NamedBytes, len(found))
	for i, f := range found {
		out[i] = f.img
	}
	return out, nil
}

// sanitizePart membersihkan potongan nama file (nama sumber/tipe dari PDF
// tidak tepercaya): hanya huruf, angka, dash, underscore yang dipertahankan.
func sanitizePart(s, fallback string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(strings.TrimSpace(s)) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9', r == '-', r == '_':
			b.WriteRune(r)
		default:
			b.WriteRune('-')
		}
	}
	out := strings.Trim(b.String(), "-")
	if out == "" {
		return fallback
	}
	return out
}
