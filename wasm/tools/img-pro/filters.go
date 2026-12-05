package main

import (
	"errors"
	"math"

	"fee-toolkits/wasm/pkg/bridge"
)

// Filter piksel atas RGBA mentah (payload 0). UI mendekode gambar ke RGBA via
// Canvas, Go menerapkan penyesuaian + convolution, UI mengenkode hasil.
func imageFilters(input []byte, optsJSON string) ([]byte, string, string, error) {
	parts := bridge.SplitPayloads(input)
	px := append([]byte(nil), parts[0]...)
	w := int(optNum(optsJSON, "width", 0))
	h := int(optNum(optsJSON, "height", 0))
	if w <= 0 || h <= 0 || len(px) < w*h*4 {
		return nil, "", "", errors.New("payload RGBA / width / height tidak lengkap")
	}
	brightness := optNum(optsJSON, "brightness", 0)   // -100..100
	contrast := optNum(optsJSON, "contrast", 0)       // -100..100
	saturation := optNum(optsJSON, "saturation", 0)   // -100..100
	mode := optStr(optsJSON, "mode", "")              // "", grayscale, sepia, invert
	blur := optNum(optsJSON, "blur", 0)               // 0..5 radius box blur
	sharpen := optNum(optsJSON, "sharpen", 0)         // 0..2 jumlah unsharp sederhana
	cf := (259 * (contrast + 255)) / (255 * (259 - contrast))
	if contrast == 0 {
		cf = 1
	}
	for i := 0; i+3 < len(px); i += 4 {
		r, g, b := float64(px[i]), float64(px[i+1]), float64(px[i+2])
		r += brightness * 2.55
		g += brightness * 2.55
		b += brightness * 2.55
		if contrast != 0 {
			r = cf*(r-128) + 128
			g = cf*(g-128) + 128
			b = cf*(b-128) + 128
		}
		if saturation != 0 {
			gray := 0.299*r + 0.587*g + 0.114*b
			f := 1 + saturation/100
			r = gray + (r-gray)*f
			g = gray + (g-gray)*f
			b = gray + (b-gray)*f
		}
		switch mode {
		case "grayscale":
			gray := 0.299*r + 0.587*g + 0.114*b
			r, g, b = gray, gray, gray
		case "sepia":
			nr := 0.393*r + 0.769*g + 0.189*b
			ng := 0.349*r + 0.686*g + 0.168*b
			nb := 0.272*r + 0.534*g + 0.131*b
			r, g, b = nr, ng, nb
		case "invert":
			r, g, b = 255-r, 255-g, 255-b
		}
		px[i], px[i+1], px[i+2] = clamp8(r), clamp8(g), clamp8(b)
	}
	if blur >= 1 {
		px = boxBlur(px, w, h, int(blur))
	}
	if sharpen > 0 {
		px = applySharpen(px, w, h, sharpen)
	}
	meta := "{\"width\":" + itoa(w) + ",\"height\":" + itoa(h) + "}"
	return px, "application/x-rgba", meta, nil
}

func boxBlur(px []byte, w, h, radius int) []byte {
	out := make([]byte, len(px))
	tmp := make([]byte, len(px))
	// horizontal
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			var sr, sg, sb, sa, n float64
			for dx := -radius; dx <= radius; dx++ {
				xx := x + dx
				if xx < 0 {
					xx = 0
				}
				if xx >= w {
					xx = w - 1
				}
				o := (y*w + xx) * 4
				sr += float64(px[o])
				sg += float64(px[o+1])
				sb += float64(px[o+2])
				sa += float64(px[o+3])
				n++
			}
			o := (y*w + x) * 4
			tmp[o], tmp[o+1], tmp[o+2], tmp[o+3] = clamp8(sr/n), clamp8(sg/n), clamp8(sb/n), clamp8(sa/n)
		}
	}
	// vertical
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			var sr, sg, sb, sa, n float64
			for dy := -radius; dy <= radius; dy++ {
				yy := y + dy
				if yy < 0 {
					yy = 0
				}
				if yy >= h {
					yy = h - 1
				}
				o := (yy*w + x) * 4
				sr += float64(tmp[o])
				sg += float64(tmp[o+1])
				sb += float64(tmp[o+2])
				sa += float64(tmp[o+3])
				n++
			}
			o := (y*w + x) * 4
			out[o], out[o+1], out[o+2], out[o+3] = clamp8(sr/n), clamp8(sg/n), clamp8(sb/n), clamp8(sa/n)
		}
	}
	return out
}

func applySharpen(px []byte, w, h int, amount float64) []byte {
	blurred := boxBlur(px, w, h, 1)
	out := make([]byte, len(px))
	for i := 0; i+3 < len(px); i += 4 {
		for c := 0; c < 3; c++ {
			v := float64(px[i+c]) + amount*(float64(px[i+c])-float64(blurred[i+c]))
			out[i+c] = clamp8(v)
		}
		out[i+3] = px[i+3]
	}
	_ = math.Pi
	return out
}
