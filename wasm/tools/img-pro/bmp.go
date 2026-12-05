package main

import (
	"bytes"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
)

// BMP codec manual (24/32-bit BI_RGB) — tanpa dependensi eksternal.

func encodeBMP(img image.Image) []byte {
	src := toNRGBA(img)
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	rowSize := (w*4 + 3) &^ 3
	dataSize := rowSize * h
	fileSize := 54 + dataSize
	out := make([]byte, fileSize)
	copy(out[0:2], "BM")
	binary.LittleEndian.PutUint32(out[2:6], uint32(fileSize))
	binary.LittleEndian.PutUint32(out[10:14], 54)
	binary.LittleEndian.PutUint32(out[14:18], 40)
	binary.LittleEndian.PutUint32(out[18:22], uint32(int32(w)))
	binary.LittleEndian.PutUint32(out[22:26], uint32(int32(h)))
	binary.LittleEndian.PutUint16(out[26:28], 1)
	binary.LittleEndian.PutUint16(out[28:30], 32)
	binary.LittleEndian.PutUint32(out[34:38], uint32(dataSize))
	for y := 0; y < h; y++ {
		row := 54 + (h-1-y)*rowSize // bottom-up
		for x := 0; x < w; x++ {
			c := src.NRGBAAt(x, y)
			o := row + x*4
			out[o], out[o+1], out[o+2], out[o+3] = c.B, c.G, c.R, c.A
		}
	}
	return out
}

func decodeBMP(data []byte) (image.Image, error) {
	if len(data) < 54 || data[0] != 'B' || data[1] != 'M' {
		return nil, errors.New("bukan file BMP")
	}
	off := int(binary.LittleEndian.Uint32(data[10:14]))
	w := int(int32(binary.LittleEndian.Uint32(data[18:22])))
	hRaw := int(int32(binary.LittleEndian.Uint32(data[22:26])))
	bpp := int(binary.LittleEndian.Uint16(data[28:30]))
	if bpp != 24 && bpp != 32 {
		return nil, errors.New("hanya BMP 24/32-bit yang didukung")
	}
	topDown := hRaw < 0
	h := hRaw
	if h < 0 {
		h = -h
	}
	if w <= 0 || h <= 0 {
		return nil, errors.New("dimensi BMP tidak valid")
	}
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	bytesPerPx := bpp / 8
	rowSize := (w*bytesPerPx + 3) &^ 3
	for y := 0; y < h; y++ {
		sy := y
		if !topDown {
			sy = h - 1 - y
		}
		row := off + sy*rowSize
		for x := 0; x < w; x++ {
			o := row + x*bytesPerPx
			if o+2 >= len(data) {
				return nil, errors.New("data BMP terpotong")
			}
			a := uint8(255)
			if bpp == 32 && o+3 < len(data) {
				a = data[o+3]
			}
			img.SetNRGBA(x, y, color.NRGBA{data[o+2], data[o+1], data[o], a})
		}
	}
	return img, nil
}

// bmpConvert: ke BMP dari PNG/JPEG, atau ke PNG dari BMP (opsi "to").
func bmpConvert(input []byte, optsJSON string) ([]byte, string, string, error) {
	input = splitFramed(input)[0]
	to := optStr(optsJSON, "to", "bmp")
	if to == "png" {
		img, err := decodeBMP(input)
		if err != nil {
			return nil, "", "", err
		}
		data, mime, err := encodeImage(img, "image/png", 0)
		if err != nil {
			return nil, "", "", err
		}
		return data, mime, "{}", nil
	}
	img, _, err := decodeImage(input)
	if err != nil {
		return nil, "", "", errors.New("gagal decode gambar: " + err.Error())
	}
	out := encodeBMP(img)
	return out, "image/bmp", "{}", nil
}

var _ = bytes.MinRead
