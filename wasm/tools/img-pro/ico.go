package main

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"errors"
	"image"
	"image/png"
	"strconv"
	"strings"
)

// ICO: ICONDIR + entri PNG (format modern yang didukung semua OS modern).

func buildICO(pngs [][]byte, dims []int) []byte {
	var buf bytes.Buffer
	hdr := make([]byte, 6)
	binary.LittleEndian.PutUint16(hdr[2:4], 1)
	binary.LittleEndian.PutUint16(hdr[4:6], uint16(len(pngs)))
	buf.Write(hdr)
	offset := 6 + 16*len(pngs)
	for i, p := range pngs {
		e := make([]byte, 16)
		d := dims[i]
		if d >= 256 {
			e[0] = 0
			e[1] = 0
		} else {
			e[0] = byte(d)
			e[1] = byte(d)
		}
		binary.LittleEndian.PutUint16(e[4:6], 1)
		binary.LittleEndian.PutUint16(e[6:8], 32)
		binary.LittleEndian.PutUint32(e[8:12], uint32(len(p)))
		binary.LittleEndian.PutUint32(e[12:16], uint32(offset))
		buf.Write(e)
		offset += len(p)
	}
	for _, p := range pngs {
		buf.Write(p)
	}
	return buf.Bytes()
}

// pngToICO: semua payload adalah gambar sumber (didekode lalu diskalakan ke
// ukuran standar 16/24/32/48/64/128/256 dari gambar pertama), atau bila opsi
// "asis" true, tiap payload PNG dipakai apa adanya sebagai layer.
func pngToICO(input []byte, optsJSON string) ([]byte, string, string, error) {
	parts := splitFramed(input)
	if len(parts) == 0 {
		return nil, "", "", errors.New("tidak ada gambar sumber")
	}
	img, _, err := decodeImage(parts[0])
	if err != nil {
		return nil, "", "", errors.New("gagal decode gambar: " + err.Error())
	}
	sizes := []int{16, 24, 32, 48, 64, 128, 256}
	var pngs [][]byte
	var dims []int
	for _, s := range sizes {
		small := resizeLanczos(img, s, s)
		var buf bytes.Buffer
		if err := png.Encode(&buf, small); err != nil {
			return nil, "", "", err
		}
		pngs = append(pngs, buf.Bytes())
		dims = append(dims, s)
	}
	ico := buildICO(pngs, dims)
	meta := "{\"layers\":" + strconv.Itoa(len(pngs)) + "}"
	return ico, "image/x-icon", meta, nil
}

// icoToPNG: ekstrak semua layer ICO menjadi ZIP berisi PNG per ukuran.
func icoToPNG(input []byte, _ string) ([]byte, string, string, error) {
	input = splitFramed(input)[0]
	if len(input) < 6 || input[0] != 0 || input[1] != 0 {
		return nil, "", "", errors.New("bukan file ICO")
	}
	typ := binary.LittleEndian.Uint16(input[2:4])
	count := int(binary.LittleEndian.Uint16(input[4:6]))
	if typ != 1 || count == 0 || count > 64 {
		return nil, "", "", errors.New("header ICO tidak valid")
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	names := []string{}
	for i := 0; i < count; i++ {
		e := 6 + i*16
		if e+16 > len(input) {
			break
		}
		w := int(input[e])
		if w == 0 {
			w = 256
		}
		size := int(binary.LittleEndian.Uint32(input[e+8 : e+12]))
		off := int(binary.LittleEndian.Uint32(input[e+12 : e+16]))
		if off+size > len(input) {
			continue
		}
		data := input[off : off+size]
		name := "icon-" + strconv.Itoa(w) + "x" + strconv.Itoa(w) + ".png"
		if len(data) >= 4 && data[0] == 0x89 && data[1] == 'P' {
			fw, _ := zw.Create(name)
			fw.Write(data)
		} else {
			// Layer BMP klasik di dalam ICO: bungkus sebagai BMP lalu decode ke PNG.
			img, err := decodeICOEntryBMP(data, w)
			if err != nil {
				continue
			}
			fw, _ := zw.Create(name)
			png.Encode(fw, img)
		}
		names = append(names, name)
	}
	if err := zw.Close(); err != nil {
		return nil, "", "", err
	}
	if len(names) == 0 {
		return nil, "", "", errors.New("tidak ada layer ICO yang bisa dibaca")
	}
	meta := "{\"layers\":" + strconv.Itoa(len(names)) + ",\"names\":[\"" + strings.Join(names, "\",\"") + "\"]}"
	return buf.Bytes(), "application/zip", meta, nil
}

func decodeICOEntryBMP(data []byte, size int) (image.Image, error) {
	// Data BMP di ICO tidak punya file header 14 byte dan tingginya 2x (termasuk mask).
	if len(data) < 40 {
		return nil, errors.New("entry BMP terlalu kecil")
	}
	fake := make([]byte, 0, len(data)+14)
	hdr := make([]byte, 14)
	copy(hdr, "BM")
	binary.LittleEndian.PutUint32(hdr[10:14], 14+40)
	fake = append(fake, hdr...)
	fake = append(fake, data...)
	// Perbaiki tinggi: bagi dua (gambar + AND mask).
	h := int(int32(binary.LittleEndian.Uint32(fake[22:26])))
	binary.LittleEndian.PutUint32(fake[22:26], uint32(int32(h/2)))
	return decodeBMP(fake)
}
