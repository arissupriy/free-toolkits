package main

import (
	"encoding/binary"
	"errors"
	"hash/crc32"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

// DPI inspector: PNG pHYs & JPEG JFIF APP0. Setter menulis ulang secara lossless.

func pngChunks(b []byte) (chunks [][3]int, ok bool) { // [offset, dataLen, totalLen]
	if len(b) < 8 || sniffMime(b) != "image/png" {
		return nil, false
	}
	i := 8
	for i+8 <= len(b) {
		l := int(binary.BigEndian.Uint32(b[i : i+4]))
		total := 8 + l + 4
		if i+total > len(b) {
			return chunks, true
		}
		chunks = append(chunks, [3]int{i, l, total})
		i += total
	}
	return chunks, true
}

func dpiInspect(input []byte, _ string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	mime := sniffMime(input)
	var xDPI, yDPI float64
	var unit string
	found := false
	switch mime {
	case "image/png":
		chunks, _ := pngChunks(input)
		for _, c := range chunks {
			if string(input[c[0]+4:c[0]+8]) == "pHYs" && c[1] >= 9 {
				d := input[c[0]+8 : c[0]+8+c[1]]
				ppux := binary.BigEndian.Uint32(d[0:4])
				ppuy := binary.BigEndian.Uint32(d[4:8])
				if d[8] == 1 {
					xDPI = float64(ppux) * 0.0254
					yDPI = float64(ppuy) * 0.0254
					unit = "meter"
				} else {
					xDPI, yDPI, unit = float64(ppux), float64(ppuy), "unknown"
				}
				found = true
			}
		}
	case "image/jpeg":
		for _, s := range jpegSegments(input) {
			off, ln := s[0], s[1]
			if input[off+1] == 0xE0 && ln >= 16 && string(input[off+4:off+9]) == "JFIF\x00" {
				u := input[off+11]
				xd := float64(binary.BigEndian.Uint16(input[off+12 : off+14]))
				yd := float64(binary.BigEndian.Uint16(input[off+14 : off+16]))
				switch u {
				case 1:
					xDPI, yDPI, unit = xd, yd, "inch"
				case 2:
					xDPI, yDPI, unit = xd*2.54, yd*2.54, "cm"
				default:
					xDPI, yDPI, unit = xd, yd, "aspect-only"
				}
				found = true
			}
		}
	default:
		return nil, "", "", errors.New("DPI inspector mendukung PNG & JPEG, bukan " + mime)
	}
	if !found {
		js := "{\"format\":\"" + mime + "\",\"hasDensity\":false,\"note\":\"tidak ada info densitas; browser mengasumsikan 96 DPI\"}"
		return []byte(js), "application/json", js, nil
	}
	js := "{\"format\":\"" + mime + "\",\"hasDensity\":true,\"xDpi\":" + strconv.FormatFloat(xDPI, 'f', 2, 64) +
		",\"yDpi\":" + strconv.FormatFloat(yDPI, 'f', 2, 64) + ",\"unit\":\"" + unit + "\"}"
	return []byte(js), "application/json", js, nil
}

func makePNGChunk(typ string, data []byte) []byte {
	out := make([]byte, 0, len(data)+12)
	var lb [4]byte
	binary.BigEndian.PutUint32(lb[:], uint32(len(data)))
	out = append(out, lb[:]...)
	out = append(out, typ...)
	out = append(out, data...)
	crc := crc32.ChecksumIEEE(out[4:])
	var cb [4]byte
	binary.BigEndian.PutUint32(cb[:], crc)
	out = append(out, cb[:]...)
	return out
}

func dpiSet(input []byte, opts string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	dpi := optInt(opts, "dpi", 300)
	if dpi <= 0 || dpi > 10000 {
		return nil, "", "", errors.New("DPI harus 1..10000")
	}
	mime := sniffMime(input)
	switch mime {
	case "image/png":
		ppu := uint32(float64(dpi) / 0.0254)
		data := make([]byte, 9)
		binary.BigEndian.PutUint32(data[0:4], ppu)
		binary.BigEndian.PutUint32(data[4:8], ppu)
		data[8] = 1
		chunk := makePNGChunk("pHYs", data)
		chunks, _ := pngChunks(input)
		var out []byte
		out = append(out, input[:8]...)
		inserted := false
		for _, c := range chunks {
			typ := string(input[c[0]+4 : c[0]+8])
			if typ == "pHYs" {
				if !inserted {
					out = append(out, chunk...)
					inserted = true
				}
				continue
			}
			if typ == "IDAT" && !inserted {
				out = append(out, chunk...)
				inserted = true
			}
			out = append(out, input[c[0]:c[0]+c[2]]...)
		}
		meta := "{\"dpi\":" + strconv.Itoa(dpi) + ",\"format\":\"image/png\"}"
		return out, "image/png", meta, nil
	case "image/jpeg":
		segs := jpegSegments(input)
		if segs == nil {
			return nil, "", "", errors.New("JPEG tidak valid")
		}
		out := append([]byte{}, input[:2]...)
		pos := 2
		done := false
		for _, s := range segs {
			off, ln := s[0], s[1]
			seg := append([]byte{}, input[off:off+ln]...)
			if input[off+1] == 0xE0 && ln >= 16 && string(input[off+4:off+9]) == "JFIF\x00" {
				seg[11] = 1
				binary.BigEndian.PutUint16(seg[12:14], uint16(dpi))
				binary.BigEndian.PutUint16(seg[14:16], uint16(dpi))
				done = true
			}
			out = append(out, seg...)
			pos = off + ln
		}
		if !done {
			// bangun ulang: SOI + APP0 baru + sisa dari pos awal segmen pertama
			app0 := make([]byte, 18)
			app0[0], app0[1] = 0xFF, 0xE0
			binary.BigEndian.PutUint16(app0[2:4], 16)
			copy(app0[4:9], "JFIF\x00")
			app0[9], app0[10] = 1, 1
			app0[11] = 1
			binary.BigEndian.PutUint16(app0[12:14], uint16(dpi))
			binary.BigEndian.PutUint16(app0[14:16], uint16(dpi))
			rebuilt := append([]byte{}, input[:2]...)
			rebuilt = append(rebuilt, app0...)
			rebuilt = append(rebuilt, out[2:]...)
			out = rebuilt
		} else {
			out = append(out, input[pos:]...)
		}
		meta := "{\"dpi\":" + strconv.Itoa(dpi) + ",\"format\":\"image/jpeg\"}"
		return out, "image/jpeg", meta, nil
	}
	return nil, "", "", errors.New("DPI setter mendukung PNG & JPEG, bukan " + mime)
}

var _ = strings.TrimSpace
