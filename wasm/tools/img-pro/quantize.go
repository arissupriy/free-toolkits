package main

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/png"
	"sort"
)

// PNG quantization (lossy seperti TinyPNG): median-cut ke palet <= 256 warna,
// alpha dipertahankan dalam bucket kasar. Output PNG paletted.

type pxSample struct{ r, g, b, a uint8 }

func quantizePNG(input []byte, optsJSON string) ([]byte, string, string, error) {
	input = splitFramed(input)[0]
	img, _, err := decodeImage(input)
	if err != nil {
		return nil, "", "", errors.New("gagal decode gambar: " + err.Error())
	}
	src := toNRGBA(img)
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	maxColors := int(optNum(optsJSON, "colors", 256))
	if maxColors < 2 {
		maxColors = 2
	}
	if maxColors > 256 {
		maxColors = 256
	}
	// Kumpulkan sampel unik (cap 65536 demi kecepatan).
	seen := map[pxSample]int{}
	var samples []pxSample
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			c := src.NRGBAAt(x, y)
			s := pxSample{c.R, c.G, c.B, c.A}
			if _, ok := seen[s]; !ok {
				seen[s] = len(samples)
				samples = append(samples, s)
				if len(samples) >= 65536 {
					break
				}
			}
		}
	}
	type box struct{ items []pxSample }
	boxes := []box{{samples}}
	for len(boxes) < maxColors {
		// pilih box dengan rentang kanal terbesar
		bi, bRange, bCh := -1, -1, 0
		for i, bx := range boxes {
			if len(bx.items) < 2 {
				continue
			}
			mins := [4]int{255, 255, 255, 255}
			maxs := [4]int{0, 0, 0, 0}
			for _, s := range bx.items {
				v := [4]int{int(s.r), int(s.g), int(s.b), int(s.a)}
				for ch := 0; ch < 4; ch++ {
					if v[ch] < mins[ch] {
						mins[ch] = v[ch]
					}
					if v[ch] > maxs[ch] {
						maxs[ch] = v[ch]
					}
				}
			}
			for ch := 0; ch < 4; ch++ {
				if r := maxs[ch] - mins[ch]; r > bRange {
					bRange, bi, bCh = r, i, ch
				}
			}
		}
		if bi < 0 {
			break
		}
		bx := boxes[bi]
		sort.Slice(bx.items, func(i, j int) bool {
			vi := [4]uint8{bx.items[i].r, bx.items[i].g, bx.items[i].b, bx.items[i].a}[bCh]
			vj := [4]uint8{bx.items[j].r, bx.items[j].g, bx.items[j].b, bx.items[j].a}[bCh]
			return vi < vj
		})
		mid := len(bx.items) / 2
		boxes[bi] = box{bx.items[:mid]}
		boxes = append(boxes, box{bx.items[mid:]})
	}
	palette := make(color.Palette, 0, len(boxes))
	centers := make([]pxSample, len(boxes))
	for i, bx := range boxes {
		var sr, sg, sb, sa int
		for _, s := range bx.items {
			sr += int(s.r)
			sg += int(s.g)
			sb += int(s.b)
			sa += int(s.a)
		}
		n := max(1, len(bx.items))
		c := pxSample{uint8(sr / n), uint8(sg / n), uint8(sb / n), uint8(sa / n)}
		centers[i] = c
		palette = append(palette, color.NRGBA{c.r, c.g, c.b, c.a})
	}
	out := image.NewPaletted(image.Rect(0, 0, w, h), palette)
	cache := map[pxSample]uint8{}
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			c := src.NRGBAAt(x, y)
			s := pxSample{c.R, c.G, c.B, c.A}
			idx, ok := cache[s]
			if !ok {
				best, bd := 0, 1<<62
				for i, cc := range centers {
					dr := int(s.r) - int(cc.r)
					dg := int(s.g) - int(cc.g)
					db := int(s.b) - int(cc.b)
					da := int(s.a) - int(cc.a)
					d := dr*dr + dg*dg + db*db + da*da
					if d < bd {
						bd, best = d, i
					}
				}
				idx = uint8(best)
				cache[s] = idx
			}
			out.SetColorIndex(x, y, idx)
		}
	}
	var buf bytes.Buffer
	enc := png.Encoder{CompressionLevel: png.BestCompression}
	if err := enc.Encode(&buf, out); err != nil {
		return nil, "", "", err
	}
	meta := "{\"colors\":" + itoa(len(palette)) + ",\"originalBytes\":" + itoa(len(input)) + ",\"outputBytes\":" + itoa(buf.Len()) + "}"
	return buf.Bytes(), "image/png", meta, nil
}

func itoa(v int) string {
	if v == 0 {
		return "0"
	}
	neg := v < 0
	if neg {
		v = -v
	}
	var buf [12]byte
	i := len(buf)
	for v > 0 {
		i--
		buf[i] = byte('0' + v%10)
		v /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
