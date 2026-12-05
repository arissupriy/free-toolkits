package main

import (
	"archive/zip"
	"bytes"
	"errors"
	"image/png"
	"strconv"
)

// faviconPack: satu gambar sumber -> ZIP berisi favicon.ico, PNG berbagai
// ukuran, apple-touch-icon, dan site.webmanifest.
func faviconPack(input []byte, optsJSON string) ([]byte, string, string, error) {
	parts := splitFramed(input)
	img, _, err := decodeImage(parts[0])
	if err != nil {
		return nil, "", "", errors.New("gagal decode gambar: " + err.Error())
	}
	name := optStr(optsJSON, "name", "fee-toolkits")
	pngAt := func(size int) []byte {
		var buf bytes.Buffer
		png.Encode(&buf, resizeLanczos(img, size, size))
		return buf.Bytes()
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	add := func(n string, data []byte) {
		fw, _ := zw.Create(n)
		fw.Write(data)
	}
	sizes := []int{16, 32, 48, 180, 192, 512}
	bySize := map[int][]byte{}
	for _, s := range sizes {
		bySize[s] = pngAt(s)
		add("favicon-"+strconv.Itoa(s)+".png", bySize[s])
	}
	add("apple-touch-icon.png", bySize[180])
	icoPngs := [][]byte{bySize[16], bySize[32], bySize[48]}
	ico := buildICO(icoPngs, []int{16, 32, 48})
	add("favicon.ico", ico)
	manifest := "{\"name\":\"" + name + "\",\"short_name\":\"" + name + "\",\"icons\":[" +
		"{\"src\":\"favicon-192.png\",\"sizes\":\"192x192\",\"type\":\"image/png\"}," +
		"{\"src\":\"favicon-512.png\",\"sizes\":\"512x512\",\"type\":\"image/png\"}]," +
		"\"theme_color\":\"#ffffff\",\"background_color\":\"#ffffff\",\"display\":\"standalone\"}"
	add("site.webmanifest", []byte(manifest))
	if err := zw.Close(); err != nil {
		return nil, "", "", err
	}
	meta := "{\"files\":9,\"bytes\":" + strconv.Itoa(buf.Len()) + "}"
	return buf.Bytes(), "application/zip", meta, nil
}

var _ = bytes.MinRead
