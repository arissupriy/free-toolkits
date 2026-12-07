// Dispatcher modul text-lite — satu-satunya modul Wasm kategori
// Manipulasi Teks & Penulisan (delta 05-02/05-12). Aksi TXT-1:
// extract (#83), escape-codec (#85), lines-process + re2-replace
// (fondasi handler #73/#74 — diperluas TXT-2).
package textlite

import (
	"strconv"
	"strings"
)

// Dispatch menjalankan satu aksi text-lite.
// Mengembalikan (outputJSON, metaJSON, error).
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseFlatOptions(optionsJSON)

	var out []byte
	var err error
	switch action {
	case "extract":
		out, err = Extract(input, opts)
	case "escape-codec":
		out, err = EscapeCodec(input, opts)
	case "lines-process":
		out, err = LinesProcess(input, opts)
	case "re2-replace":
		out, err = Re2Replace(input, opts)
	default:
		return nil, "", internalError("aksi text-lite tidak dikenal: " + action)
	}
	if err != nil {
		return nil, "", err
	}

	var meta strings.Builder
	meta.WriteString(`{"tool":`)
	meta.WriteString(quoteJSON(action))
	meta.WriteString(`,"inputBytes":`)
	meta.WriteString(strconv.Itoa(len(input)))
	meta.WriteString(`}`)
	return out, meta.String(), nil
}
