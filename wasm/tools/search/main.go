// Mesin pencari katalog fee-toolkits (konsep §5): TinyGo Wasm dengan indeks
// tertanam //go:embed. Kontrak mengikuti bridge standar repo:
//   input  = kueri UTF-8 (bytes mentah), optionsJson = {"limit":12}
//   output = JSON ringkas {"ms":<angka>,"hits":[{"id":..,"score":..}]}
// Tanpa encoding/json & fmt (aturan ukuran TinyGo): JSON ditulis manual.
package main

import (
	_ "embed"
	"strings"
	"time"

	"fee-toolkits/wasm/pkg/bridge"
)

//go:embed index.bin
var indexBin string

type doc struct {
	id       string
	title    string // judul ternormalisasi (lowercase)
	titleTok []string
	kwTok    []string
	metaTok  []string // kategori + engine
	sub      string   // subtitle ternormalisasi
	subTok   []string
	rank     int // R_d dalam [0,10]
}

var docs []doc

func parseIndex(data string) {
	for _, line := range strings.Split(data, "\n") {
		if line == "" {
			continue
		}
		f := strings.Split(line, "\x1f")
		if len(f) < 7 {
			continue
		}
		rank := 0
		for _, c := range f[6] {
			if c >= '0' && c <= '9' {
				rank = rank*10 + int(c-'0')
			}
		}
		docs = append(docs, doc{
			id:       f[0],
			title:    strings.ToLower(f[1]),
			titleTok: tokenize(f[1]),
			kwTok:    tokenize(f[5]),
			metaTok:  tokenize(f[3] + " " + f[4]),
			sub:      strings.ToLower(f[2]),
			subTok:   tokenize(f[2]),
			rank:     rank,
		})
	}
}

// parseLimit membaca "limit" dari optionsJson secara manual. Default 12.
func parseLimit(options string) int {
	i := strings.Index(options, "\"limit\"")
	if i < 0 {
		return 12
	}
	rest := options[i+7:]
	j := strings.IndexByte(rest, ':')
	if j < 0 {
		return 12
	}
	rest = rest[j+1:]
	n, seen := 0, false
	for _, c := range rest {
		if c >= '0' && c <= '9' {
			n = n*10 + int(c-'0')
			seen = true
		} else if seen {
			break
		}
	}
	if !seen || n <= 0 {
		return 12
	}
	if n > 50 {
		return 50
	}
	return n
}

func searchHandler(input []byte, optionsJSON string) ([]byte, string, error) {
	start := time.Now()
	hits := search(string(input), parseLimit(optionsJSON))
	us := time.Since(start).Microseconds()
	return []byte(buildJSON(us, hits)), "application/json", nil
}

func main() {
	parseIndex(indexBin)
	bridge.Register(searchHandler)
	bridge.Wait()
}
