package devschema

import (
	"math"

	"github.com/tdewolff/minify/v2"
	"github.com/tdewolff/minify/v2/css"
	"github.com/tdewolff/minify/v2/html"
	"github.com/tdewolff/minify/v2/js"
)

// minifyMediaTypes memetakan bahasa UI #46 ke media type tdewolff.
// TypeScript sengaja tidak ada: minifier JS tidak memahami sintaks TS
// (interface, anotasi tipe) — pengguna TS diarahkan ke Beautify.
var minifyMediaTypes = map[string]string{
	"html": "text/html",
	"css":  "text/css",
	"js":   "application/javascript",
}

// MinifyCode meminifikasi HTML/CSS/JS lewat satu API seragam
// (tdewolff/minify/v2). Mengembalikan kode hasil + meta penghematan.
func MinifyCode(input []byte, language string) ([]byte, map[string]any, error) {
	mt, ok := minifyMediaTypes[language]
	if !ok {
		return nil, nil, &CodedError{
			Code:    "VALIDATION_FAILED",
			Message: "mode Minify mendukung HTML, CSS, dan JavaScript; TypeScript belum didukung — pakai Beautify untuk TypeScript",
		}
	}
	m := minify.New()
	m.AddFunc("text/html", html.Minify)
	m.AddFunc("text/css", css.Minify)
	m.AddFunc("application/javascript", js.Minify)
	out, err := m.Bytes(mt, input)
	if err != nil {
		return nil, nil, &CodedError{Code: "SYNTAX_ERROR", Message: "kode tidak bisa di-minify: " + err.Error()}
	}
	inB := len(input)
	outB := len(out)
	saved := inB - outB
	pct := 0.0
	if inB > 0 {
		pct = math.Round(float64(saved)/float64(inB)*1000) / 10
	}
	return out, map[string]any{
		"language":   language,
		"inputBytes": inB,
		"outputBytes": outB,
		"savedBytes": saved,
		"savedPct":   pct,
	}, nil
}
