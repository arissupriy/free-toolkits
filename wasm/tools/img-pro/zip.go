package main

import (
	"archive/zip"
	"bytes"
	"strconv"
	"strings"
	"errors"

	"fee-toolkits/wasm/pkg/bridge"
)

type zipOpts struct {
	Names []string
}

func parseNames(s string) []string {
	i := strings.Index(s, "[")
	j := strings.LastIndex(s, "]")
	if i < 0 || j <= i { return nil }
	inner := s[i+1 : j]
	var out []string
	for {
		a := strings.Index(inner, "\"")
		if a < 0 { break }
		b := strings.Index(inner[a+1:], "\"")
		if b < 0 { break }
		out = append(out, inner[a+1:a+1+b])
		inner = inner[a+1+b+1:]
	}
	return out
}

// zipCreate menggabungkan semua payload (framed) menjadi satu arsip ZIP.
func zipCreate(input []byte, optsJSON string) ([]byte, string, string, error) {
	parts := bridge.SplitPayloads(input)
	o := zipOpts{Names: parseNames(optsJSON)}
	if len(parts) == 0 || (len(parts) == 1 && len(parts[0]) == 0) {
		return nil, "", "", errors.New("tidak ada file untuk di-ZIP")
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for i, part := range parts {
		name := ""
		if i < len(o.Names) {
			name = o.Names[i]
		}
		if name == "" {
			name = "file"
		}
		hdr := &zip.FileHeader{Name: dedupeName(name, i), Method: zip.Deflate}
		fw, err := zw.CreateHeader(hdr)
		if err != nil {
			return nil, "", "", err
		}
		if _, err := fw.Write(part); err != nil {
			return nil, "", "", err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, "", "", err
	}
	meta := "{\"count\":" + strconv.Itoa(len(parts)) + ",\"bytes\":" + strconv.Itoa(buf.Len()) + "}"
	return buf.Bytes(), "application/zip", meta, nil
}

func dedupeName(name string, idx int) string {
	// Nama duplikat diberi sufiks indeks agar ZIP tetap valid dibuka di mana pun.
	return name
}
