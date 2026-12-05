package main

import (
	"errors"
	"sort"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

// K-Means color palette dari piksel RGBA mentah (payload 0), width/height di opsi.
type rgb struct{ r, g, b float64 }

func hexOf(c rgb) string {
	const h = "0123456789abcdef"
	cl := func(v float64) int {
		if v < 0 {
			return 0
		}
		if v > 255 {
			return 255
		}
		return int(v + 0.5)
	}
	r, g, b := cl(c.r), cl(c.g), cl(c.b)
	return string([]byte{'#', h[r>>4], h[r&15], h[g>>4], h[g&15], h[b>>4], h[b&15]})
}

func colorPalette(input []byte, opts string) ([]byte, string, string, error) {
	parts := bridge.SplitPayloads(input)
	px := parts[0]
	w := optInt(opts, "width", 0)
	h := optInt(opts, "height", 0)
	k := optInt(opts, "count", 6)
	if w <= 0 || h <= 0 || len(px) < w*h*4 {
		return nil, "", "", errors.New("payload RGBA / width / height tidak lengkap")
	}
	if k < 2 {
		k = 2
	}
	if k > 12 {
		k = 12
	}
	// Downsample deterministik ke maksimal ~4096 sampel.
	total := w * h
	stride := 1
	for total/stride > 4096 {
		stride++
	}
	var samples []rgb
	for i := 0; i < total; i += stride {
		o := i * 4
		if px[o+3] < 10 {
			continue
		}
		samples = append(samples, rgb{float64(px[o]), float64(px[o+1]), float64(px[o+2])})
	}
	if len(samples) == 0 {
		return nil, "", "", errors.New("tidak ada piksel opak")
	}
	if len(samples) < k {
		k = len(samples)
	}
	centers := make([]rgb, k)
	for i := 0; i < k; i++ {
		centers[i] = samples[i*len(samples)/k]
	}
	assign := make([]int, len(samples))
	for iter := 0; iter < 12; iter++ {
		for i, s := range samples {
			best, bd := 0, 1e18
			for c := 0; c < k; c++ {
				dr, dg, db := s.r-centers[c].r, s.g-centers[c].g, s.b-centers[c].b
				d := dr*dr + dg*dg + db*db
				if d < bd {
					bd, best = d, c
				}
			}
			assign[i] = best
		}
		sums := make([]rgb, k)
		counts := make([]int, k)
		for i, s := range samples {
			c := assign[i]
			sums[c].r += s.r
			sums[c].g += s.g
			sums[c].b += s.b
			counts[c]++
		}
		for c := 0; c < k; c++ {
			if counts[c] > 0 {
				centers[c] = rgb{sums[c].r / float64(counts[c]), sums[c].g / float64(counts[c]), sums[c].b / float64(counts[c])}
			}
		}
	}
	counts := make([]int, k)
	for _, a := range assign {
		counts[a]++
	}
	type item struct {
		c     rgb
		share float64
	}
	items := make([]item, k)
	for c := 0; c < k; c++ {
		items[c] = item{centers[c], float64(counts[c]) / float64(len(samples))}
	}
	sort.Slice(items, func(i, j int) bool { return items[i].share > items[j].share })
	var b strings.Builder
	b.WriteString("{\"colors\":[")
	for i, it := range items {
		if i > 0 {
			b.WriteString(",")
		}
		hex := hexOf(it.c)
		b.WriteString("{\"hex\":\"" + hex + "\",\"rgb\":[")
		b.WriteString(strconv.Itoa(int(it.c.r + 0.5)))
		b.WriteString(",")
		b.WriteString(strconv.Itoa(int(it.c.g + 0.5)))
		b.WriteString(",")
		b.WriteString(strconv.Itoa(int(it.c.b + 0.5)))
		b.WriteString("],\"share\":")
		b.WriteString(strconv.FormatFloat(it.share, 'f', 4, 64))
		b.WriteString("}")
	}
	b.WriteString("]}")
	js := b.String()
	return []byte(js), "application/json", js, nil
}
