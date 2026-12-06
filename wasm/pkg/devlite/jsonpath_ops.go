package devlite

import (
	"bytes"
	"encoding/json/v2"
	"encoding/json/jsontext"

	"github.com/theory/jsonpath"
)

// JSONPathMatch adalah satu hasil query: nilai + normalized path RFC 9535.
type JSONPathMatch struct {
	Path  string         `json:"path"`
	Value jsontext.Value `json:"value"`
}

// QueryJSONPath menjalankan kueri JSONPath (RFC 9535) dan mengembalikan
// nilai beserta normalized path-nya ($['a'][0]). Hasil di-deduplicate dan
// diurutkan agar stabil. Angka di-decode sebagai float64 (json/v2 default);
// bilangan bulat besar di atas 2^53 dapat kehilangan presisi.
func QueryJSONPath(input []byte, query string) ([]JSONPathMatch, error) {
	trimmed := bytes.TrimSpace(input)
	if len(trimmed) == 0 {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Input kosong — tempel JSON dulu."}
	}
	var v any
	if err := json.Unmarshal(trimmed, &v); err != nil {
		return nil, syntaxError(trimmed, err)
	}
	p, err := jsonpath.Parse(query)
	if err != nil {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Kueri JSONPath tidak valid: " + err.Error()}
	}
	located := p.SelectLocated(v).Deduplicate()
	located.Sort()
	matches := make([]JSONPathMatch, 0, len(located))
	for _, ln := range located {
		raw, err := json.Marshal(ln.Node)
		if err != nil {
			continue
		}
		matches = append(matches, JSONPathMatch{Path: ln.Path.String(), Value: raw})
	}
	return matches, nil
}
