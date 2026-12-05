package main

import (
	"encoding/binary"
	"errors"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

// ---------- TIFF/EXIF parsing (JPEG APP1, WebP EXIF, PNG eXIf) ----------

var tagNames = map[uint16]string{
	0x010F: "Make", 0x0110: "Model", 0x0112: "Orientation", 0x011A: "XResolution",
	0x011B: "YResolution", 0x0128: "ResolutionUnit", 0x0131: "Software",
	0x0132: "DateTime", 0x013B: "Artist", 0x8298: "Copyright",
	0x9000: "ExifVersion", 0x9003: "DateTimeOriginal", 0x9004: "DateTimeDigitized",
	0xA002: "PixelXDimension", 0xA003: "PixelYDimension",
	0x0001: "GPSLatitudeRef", 0x0002: "GPSLatitude", 0x0003: "GPSLongitudeRef",
	0x0004: "GPSLongitude", 0x0005: "GPSAltitudeRef", 0x0006: "GPSAltitude",
}

type field struct{ name, value string }

func typeSize(t uint16) int {
	switch t {
	case 1, 2, 6, 7:
		return 1
	case 3, 8:
		return 2
	case 4, 9, 11:
		return 4
	case 5, 10, 12:
		return 8
	}
	return 1
}

func parseTIFF(tiff []byte, fields *[]field) {
	if len(tiff) < 8 {
		return
	}
	var bo binary.ByteOrder = binary.LittleEndian
	if string(tiff[0:2]) == "MM" {
		bo = binary.BigEndian
	} else if string(tiff[0:2]) != "II" {
		return
	}
	if bo.Uint16(tiff[2:4]) != 42 {
		return
	}
	var parseIFD func(off int, gps bool) (exifPtr, gpsPtr int)
	parseIFD = func(off int, gps bool) (int, int) {
		exifPtr, gpsPtr := 0, 0
		if off < 0 || off+2 > len(tiff) {
			return 0, 0
		}
		n := int(bo.Uint16(tiff[off : off+2]))
		for i := 0; i < n; i++ {
			e := off + 2 + i*12
			if e+12 > len(tiff) {
				break
			}
			tag := bo.Uint16(tiff[e : e+2])
			typ := bo.Uint16(tiff[e+2 : e+4])
			count := int(bo.Uint32(tiff[e+4 : e+8]))
			if tag == 0x8769 {
				exifPtr = int(bo.Uint32(tiff[e+8 : e+12]))
				continue
			}
			if tag == 0x8825 {
				gpsPtr = int(bo.Uint32(tiff[e+8 : e+12]))
				continue
			}
			name, known := tagNames[tag]
			if !known {
				name = "Tag0x" + strconv.FormatInt(int64(tag), 16)
			}
			total := count * typeSize(typ)
			var valOff int
			if total <= 4 {
				valOff = e + 8
			} else {
				valOff = int(bo.Uint32(tiff[e+8 : e+12]))
			}
			if valOff < 0 || valOff+total > len(tiff) {
				continue
			}
			raw := tiff[valOff : valOff+total]
			var val string
			switch typ {
			case 2: // ASCII
				val = strings.TrimRight(string(raw), "\x00")
			case 3:
				parts := []string{}
				for j := 0; j+2 <= len(raw) && j < 8; j += 2 {
					parts = append(parts, strconv.Itoa(int(bo.Uint16(raw[j:j+2]))))
				}
				val = strings.Join(parts, ",")
			case 4:
				parts := []string{}
				for j := 0; j+4 <= len(raw) && j < 8; j += 4 {
					parts = append(parts, strconv.FormatInt(int64(bo.Uint32(raw[j:j+4])), 10))
				}
				val = strings.Join(parts, ",")
			case 5:
				parts := []string{}
				for j := 0; j+8 <= len(raw) && j < 8; j += 8 {
					num := bo.Uint32(raw[j : j+4])
					den := bo.Uint32(raw[j+4 : j+8])
					if den != 0 {
						parts = append(parts, strconv.FormatFloat(float64(num)/float64(den), 'f', 4, 64))
					}
				}
				val = strings.Join(parts, ",")
			default:
				continue
			}
			if val != "" {
				*fields = append(*fields, field{name, val})
			}
		}
		return exifPtr, gpsPtr
	}
	ifd0 := int(bo.Uint32(tiff[4:8]))
	ex, gp := parseIFD(ifd0, false)
	if ex > 0 {
		parseIFD(ex, false)
	}
	if gp > 0 {
		parseIFD(gp, true)
	}
}

func fieldsJSON(fields []field, format string, extra string) string {
	var b strings.Builder
	b.WriteString("{\"format\":\"")
	b.WriteString(format)
	b.WriteString("\",\"fields\":{")
	for i, f := range fields {
		if i > 0 {
			b.WriteString(",")
		}
		b.WriteString("\"")
		b.WriteString(jsonEscape(f.name))
		b.WriteString("\":\"")
		b.WriteString(jsonEscape(f.value))
		b.WriteString("\"")
	}
	b.WriteString("}")
	if extra != "" {
		b.WriteString(",")
		b.WriteString(extra)
	}
	b.WriteString("}")
	return b.String()
}

// ---------- format scanners ----------

func jpegSegments(b []byte) [][2]int { // [offset, totalLen] termasuk 2 byte marker
	var segs [][2]int
	if len(b) < 2 || b[0] != 0xFF || b[1] != 0xD8 {
		return nil
	}
	i := 2
	for i+4 <= len(b) {
		if b[i] != 0xFF {
			break
		}
		m := b[i+1]
		if m == 0xDA { // SOS: sisanya data scan
			break
		}
		if m == 0x01 || (m >= 0xD0 && m <= 0xD9) {
			segs = append(segs, [2]int{i, 2})
			i += 2
			continue
		}
		l := int(binary.BigEndian.Uint16(b[i+2 : i+4]))
		if l < 2 || i+2+l > len(b) {
			break
		}
		segs = append(segs, [2]int{i, 2 + l})
		i += 2 + l
	}
	return segs
}

func exifView(input []byte, _ string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	mime := sniffMime(input)
	var fields []field
	extra := ""
	switch mime {
	case "image/jpeg":
		for _, s := range jpegSegments(input) {
			off, ln := s[0], s[1]
			if input[off+1] == 0xE1 && ln > 10 && string(input[off+4:off+10]) == "Exif\x00\x00" {
				parseTIFF(input[off+10:off+ln], &fields)
			}
			if input[off+1] == 0xE0 && ln > 6 {
				extra = "\"jfif\":true"
			}
		}
		if len(fields) == 0 {
			return nil, "", "", errors.New("tidak ada metadata EXIF pada JPEG ini")
		}
	case "image/png":
		i := 8
		for i+8 <= len(input) {
			l := int(binary.BigEndian.Uint32(input[i : i+4]))
			typ := string(input[i+4 : i+8])
			if i+8+l+4 > len(input) {
				break
			}
			data := input[i+8 : i+8+l]
			switch typ {
			case "eXIf":
				parseTIFF(data, &fields)
			case "tEXt", "iTXt", "zTXt":
				if k := strings.IndexByte(string(data), 0); k > 0 && k < 80 {
					fields = append(fields, field{string(data[:k]), "(teks)"})
				}
			}
			i += 8 + l + 4
		}
		if len(fields) == 0 {
			return nil, "", "", errors.New("tidak ada metadata EXIF/teks pada PNG ini")
		}
	case "image/webp":
		i := 12
		for i+8 <= len(input) {
			typ := string(input[i : i+4])
			l := int(binary.LittleEndian.Uint32(input[i+4 : i+8]))
			if i+8+l > len(input) {
				break
			}
			if typ == "EXIF" {
				parseTIFF(input[i+8:i+8+l], &fields)
			}
			i += 8 + l + (l % 2)
		}
		if len(fields) == 0 {
			return nil, "", "", errors.New("tidak ada metadata EXIF pada WebP ini")
		}
	default:
		return nil, "", "", errors.New("format tidak didukung untuk EXIF: " + mime)
	}
	js := fieldsJSON(fields, mime, extra)
	return []byte(js), "application/json", js, nil
}

func exifStrip(input []byte, _ string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	mime := sniffMime(input)
	var removed []string
	var out []byte
	switch mime {
	case "image/jpeg":
		segs := jpegSegments(input)
		if segs == nil {
			return nil, "", "", errors.New("JPEG tidak valid")
		}
		buf := append([]byte{}, input[:2]...)
		pos := 2
		for _, s := range segs {
			off, ln := s[0], s[1]
			m := input[off+1]
			drop := false
			if m == 0xE1 {
				payload := string(input[off+4 : off+ln])
				if strings.HasPrefix(payload, "Exif\x00\x00") {
					removed = append(removed, "EXIF (APP1)")
					drop = true
				} else if strings.Contains(payload, "ns.adobe.com/xap") {
					removed = append(removed, "XMP (APP1)")
					drop = true
				}
			}
			if m == 0xFE {
				removed = append(removed, "Comment")
				drop = true
			}
			if !drop {
				buf = append(buf, input[off:off+ln]...)
			}
			pos = off + ln
		}
		buf = append(buf, input[pos:]...)
		out = buf
	case "image/png":
		buf := append([]byte{}, input[:8]...)
		i := 8
		for i+8 <= len(input) {
			l := int(binary.BigEndian.Uint32(input[i : i+4]))
			typ := string(input[i+4 : i+8])
			total := 8 + l + 4
			if i+total > len(input) {
				break
			}
			switch typ {
			case "eXIf", "tEXt", "iTXt", "zTXt":
				removed = append(removed, typ)
			default:
				buf = append(buf, input[i:i+total]...)
			}
			i += total
			if typ == "IEND" {
				break
			}
		}
		out = buf
	case "image/webp":
		if len(input) < 20 {
			return nil, "", "", errors.New("WebP tidak valid")
		}
		var chunks [][]byte
		i := 12
		for i+8 <= len(input) {
			typ := string(input[i : i+4])
			l := int(binary.LittleEndian.Uint32(input[i+4 : i+8]))
			total := 8 + l + (l % 2)
			if i+total > len(input) {
				break
			}
			switch typ {
			case "EXIF", "XMP ":
				removed = append(removed, strings.TrimSpace(typ))
			default:
				c := append([]byte{}, input[i:i+total]...)
				if typ == "VP8X" && len(c) >= 9 {
					c[8] &^= 0x0C // matikan flag EXIF(0x08) + XMP(0x04)
				}
				chunks = append(chunks, c)
			}
			i += total
		}
		size := 4
		for _, c := range chunks {
			size += len(c)
		}
		buf := make([]byte, 0, 8+size)
		buf = append(buf, input[:8]...)
		var sz [4]byte
		binary.LittleEndian.PutUint32(sz[:], uint32(size))
		buf = append(buf, sz[:]...)
		buf = append(buf, input[8:12]...)
		for _, c := range chunks {
			buf = append(buf, c...)
		}
		out = buf
	default:
		return nil, "", "", errors.New("format tidak didukung untuk strip: " + mime)
	}
	meta := "{\"removed\":["
	for i, r := range removed {
		if i > 0 {
			meta += ","
		}
		meta += "\"" + jsonEscape(r) + "\""
	}
	meta += "],\"originalBytes\":" + strconv.Itoa(len(input)) + ",\"cleanBytes\":" + strconv.Itoa(len(out)) + "}"
	return out, mime, meta, nil
}
