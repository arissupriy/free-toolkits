package pdfbridge

import (
	"archive/zip"
	"bytes"
	"fmt"
	"path"
	"strings"
)

// NamedBytes adalah satu file bernama di memori (input maupun output).
type NamedBytes struct {
	Name string
	Data []byte
}

// ZipFiles mengemas file-file menjadi satu arsip ZIP di memori (spec §3 #22).
// Nama didedup: nama yang sama mendapat akhiran -2, -3, dst.
func ZipFiles(files []NamedBytes) ([]byte, error) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	seen := map[string]int{}
	for _, f := range files {
		name := zipEntryName(f.Name, seen)
		w, err := zw.Create(name)
		if err != nil {
			return nil, err
		}
		if _, err := w.Write(f.Data); err != nil {
			return nil, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func zipEntryName(name string, seen map[string]int) string {
	base := path.Base(strings.ReplaceAll(name, "\\", "/"))
	if base == "" || base == "." || base == "/" {
		base = "file.pdf"
	}
	seen[base]++
	if seen[base] == 1 {
		return base
	}
	ext := path.Ext(base)
	stem := strings.TrimSuffix(base, ext)
	return fmt.Sprintf("%s-%d%s", stem, seen[base], ext)
}

// BaseNoExt mengembalikan nama file tanpa direktori dan tanpa ekstensi.
func BaseNoExt(name string) string {
	base := path.Base(strings.ReplaceAll(name, "\\", "/"))
	return strings.TrimSuffix(base, path.Ext(base))
}
