package main

import (
	"bytes"
	"strconv"
	"strings"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"image/png"
	"math"
)

type resizeOpts struct {
	Width   int
	Height  int
	Scale   float64
	Format  string
	Quality int
}

func optNum(s, key string, def float64) float64 {
	i := strings.Index(s, "\""+key+"\"")
	if i < 0 { return def }
	rest := s[i+len(key)+2:]
	c := strings.Index(rest, ":")
	if c < 0 { return def }
	rest = strings.TrimSpace(rest[c+1:])
	end := 0
	for end < len(rest) && (rest[end] == '-' || rest[end] == '.' || (rest[end] >= '0' && rest[end] <= '9')) { end++ }
	if end == 0 { return def }
	v, err := strconv.ParseFloat(rest[:end], 64)
	if err != nil { return def }
	return v
}
func optStr(s, key, def string) string {
	i := strings.Index(s, "\""+key+"\"")
	if i < 0 { return def }
	rest := s[i+len(key)+2:]
	c := strings.Index(rest, ":")
	if c < 0 { return def }
	rest = strings.TrimSpace(rest[c+1:])
	if !strings.HasPrefix(rest, "\"") { return def }
	end := strings.Index(rest[1:], "\"")
	if end < 0 { return def }
	return rest[1 : 1+end]
}
func parseResizeOpts(s string) resizeOpts {
	return resizeOpts{
		Width: int(optNum(s, "width", 0)), Height: int(optNum(s, "height", 0)),
		Scale: optNum(s, "scale", 0), Format: optStr(s, "format", ""), Quality: int(optNum(s, "quality", 0)),
	}
}

func decodeImage(b []byte) (image.Image, string, error) {
	img, format, err := image.Decode(bytes.NewReader(b))
	return img, format, err
}

func toNRGBA(src image.Image) *image.NRGBA {
	if n, ok := src.(*image.NRGBA); ok {
		return n
	}
	b := src.Bounds()
	dst := image.NewNRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))
	draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
	return dst
}

func lanczos(x float64) float64 {
	if x == 0 {
		return 1
	}
	if x <= -3 || x >= 3 {
		return 0
	}
	px := math.Pi * x
	return 3 * math.Sin(px) * math.Sin(px/3) / (px * px)
}

// resampleAxis mengubah ukuran di satu sumbu (horizontal=true untuk X).
func resampleAxis(src *image.NRGBA, newW, newH int) *image.NRGBA {
	sw, sh := src.Bounds().Dx(), src.Bounds().Dy()
	dst := image.NewNRGBA(image.Rect(0, 0, newW, newH))
	ratio := float64(sw) / float64(newW)
	support := 3.0
	scale := ratio
	if scale < 1 {
		scale = 1
	}
	for y := 0; y < newH; y++ {
		for x := 0; x < newW; x++ {
			center := (float64(x)+0.5)*ratio - 0.5
			start := int(math.Ceil(center - support*scale))
			end := int(math.Floor(center + support*scale))
			if start < 0 {
				start = 0
			}
			if end > sw-1 {
				end = sw - 1
			}
			var r, g, b, a, wsum float64
			for i := start; i <= end; i++ {
				wgt := lanczos((float64(i) - center) / scale)
				if wgt == 0 {
					continue
				}
				c := src.NRGBAAt(i, min(y, sh-1))
				af := float64(c.A) / 255
				r += float64(c.R) * af * wgt
				g += float64(c.G) * af * wgt
				b += float64(c.B) * af * wgt
				a += float64(c.A) * wgt
				wsum += wgt
			}
			if wsum == 0 {
				continue
			}
			av := a / wsum
			var out color.NRGBA
			out.A = clamp8(av)
			if av > 0 {
				out.R = clamp8(r / wsum / (av / 255))
				out.G = clamp8(g / wsum / (av / 255))
				out.B = clamp8(b / wsum / (av / 255))
			}
			dst.SetNRGBA(x, y, out)
		}
	}
	return dst
}

func resizeLanczos(src image.Image, newW, newH int) *image.NRGBA {
	img := toNRGBA(src)
	sw, sh := img.Bounds().Dx(), img.Bounds().Dy()
	if newW != sw {
		img = resampleRows(img, newW)
	}
	if newH != sh {
		img = resampleCols(img, newH)
	}
	return img
}

// resampleRows: skala X untuk setiap baris.
func resampleRows(src *image.NRGBA, newW int) *image.NRGBA {
	sh := src.Bounds().Dy()
	out := image.NewNRGBA(image.Rect(0, 0, newW, sh))
	row := image.NewNRGBA(image.Rect(0, 0, src.Bounds().Dx(), 1))
	for y := 0; y < sh; y++ {
		draw.Draw(row, row.Bounds(), src, image.Pt(0, y), draw.Src)
		r := resampleAxis(row, newW, 1)
		draw.Draw(out, image.Rect(0, y, newW, y+1), r, image.Pt(0, 0), draw.Src)
	}
	return out
}

// resampleCols: skala Y lewat transpos (skala X pada gambar yang ditukar sumbunya).
func resampleCols(src *image.NRGBA, newH int) *image.NRGBA {
	sw, sh := src.Bounds().Dx(), src.Bounds().Dy()
	t := image.NewNRGBA(image.Rect(0, 0, sh, sw))
	for y := 0; y < sh; y++ {
		for x := 0; x < sw; x++ {
			t.SetNRGBA(y, x, src.NRGBAAt(x, y))
		}
	}
	r := resampleRows(t, newH)
	out := image.NewNRGBA(image.Rect(0, 0, sw, newH))
	for y := 0; y < newH; y++ {
		for x := 0; x < sw; x++ {
			out.SetNRGBA(x, y, r.NRGBAAt(y, x))
		}
	}
	return out
}

func clamp8(v float64) uint8 {
	if v < 0 {
		return 0
	}
	if v > 255 {
		return 255
	}
	return uint8(v + 0.5)
}

func encodeImage(img image.Image, format string, quality int) ([]byte, string, error) {
	var buf bytes.Buffer
	switch format {
	case "image/jpeg":
		q := quality
		if q <= 0 {
			q = 90
		}
		if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: q}); err != nil {
			return nil, "", err
		}
		return buf.Bytes(), "image/jpeg", nil
	default:
		if err := png.Encode(&buf, img); err != nil {
			return nil, "", err
		}
		return buf.Bytes(), "image/png", nil
	}
}

func resizeImage(input []byte, optsJSON string) ([]byte, string, string, error) {
	input = splitFramed(input)[0]
	o := parseResizeOpts(optsJSON)
	img, _, err := decodeImage(input)
	if err != nil {
		return nil, "", "", errors.New("gagal decode gambar: " + err.Error())
	}
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	nw, nh := w, h
	switch {
	case o.Scale > 0:
		nw = max(1, int(float64(w)*o.Scale))
		nh = max(1, int(float64(h)*o.Scale))
	case o.Width > 0 && o.Height > 0:
		nw, nh = o.Width, o.Height
	case o.Width > 0:
		nw = o.Width
		nh = max(1, int(float64(h)*float64(o.Width)/float64(w)))
	case o.Height > 0:
		nh = o.Height
		nw = max(1, int(float64(w)*float64(o.Height)/float64(h)))
	}
	out := resizeLanczos(img, nw, nh)
	format := o.Format
	if format == "" {
		format = "image/png"
	}
	data, mime, err := encodeImage(out, format, o.Quality)
	if err != nil {
		return nil, "", "", err
	}
	meta := "{\"width\":" + strconv.Itoa(nw) + ",\"height\":" + strconv.Itoa(nh) + ",\"originalWidth\":" + strconv.Itoa(w) + ",\"originalHeight\":" + strconv.Itoa(h) + "}"
	return data, mime, meta, nil
}
