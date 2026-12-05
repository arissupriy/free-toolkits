package main

import (
	"errors"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

const ramp = " .:-=+*#%@"

// ASCII art dari piksel RGBA mentah (payload 0), width/height di opsi.
func asciiArt(input []byte, opts string) ([]byte, string, string, error) {
	parts := bridge.SplitPayloads(input)
	px := parts[0]
	w := optInt(opts, "width", 0)
	h := optInt(opts, "height", 0)
	cols := optInt(opts, "cols", 100)
	invert := optBool(opts, "invert", false)
	if w <= 0 || h <= 0 || len(px) < w*h*4 {
		return nil, "", "", errors.New("payload RGBA / width / height tidak lengkap")
	}
	if cols < 10 {
		cols = 10
	}
	if cols > 400 {
		cols = 400
	}
	rows := int(float64(cols) * float64(h) / float64(w) * 0.5)
	if rows < 1 {
		rows = 1
	}
	if rows > 400 {
		rows = 400
	}
	var b strings.Builder
	for r := 0; r < rows; r++ {
		y0 := r * h / rows
		y1 := (r + 1) * h / rows
		for c := 0; c < cols; c++ {
			x0 := c * w / cols
			x1 := (c + 1) * w / cols
			var sum, n float64
			for y := y0; y < y1; y++ {
				for x := x0; x < x1; x++ {
					o := (y*w + x) * 4
					lum := 0.299*float64(px[o]) + 0.587*float64(px[o+1]) + 0.114*float64(px[o+2])
					sum += lum
					n++
				}
			}
			if n == 0 {
				n = 1
			}
			v := sum / n / 255
			if invert {
				v = 1 - v
			}
			idx := int(v * float64(len(ramp)-1))
			b.WriteByte(ramp[idx])
		}
		b.WriteByte('\n')
	}
	meta := "{\"cols\":" + strconv.Itoa(cols) + ",\"rows\":" + strconv.Itoa(rows) + "}"
	return []byte(b.String()), "text/plain", meta, nil
}
