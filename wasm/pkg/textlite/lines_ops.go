// Handler lines-process — tool #73 (mode code point, Wasm).
// Semantik baris mengikuti Jebakan 19 konsep: split pada \n; newline
// di akhir teks TIDAK membuat baris kosong ekstra dan dipertahankan
// pada keluaran; CRLF ditoleransi per baris (normalisasi CRLF→LF
// terjadi eksplisit di klien — delta 05-16 — handler ini hanya tidak
// menganggap \r bagian dari isi baris). Sortir byte atas kunci =
// urutan code point untuk UTF-8 valid — deterministik di semua
// perangkat, TIDAK PERNAH dilabeli "natural" (delta 05-17).
//
// Pra-proses (TXT-2) membentuk KUNCI pembanding, bukan keluaran:
// keluaran selalu baris asli yang dipertahankan. trim memangkas
// spasi di kunci; ignoreCase melipat kunci dengan strings.ToLower
// (pemetaan simple — cukup untuk kunci, bukan konversi case #72);
// nfc menormalisasi kunci ke NFC (x/text norm, perilaku dibuktikan
// probe + tes Node pada Wasm terbangun — Jebakan 13) sehingga é
// U+00E9 dan e+U+0301 dibandingkan sama (Jebakan 2).
package textlite

import (
	"sort"
	"strconv"
	"strings"

	"golang.org/x/text/unicode/norm"
)

// LinesProcess: opsi dedupe (off|first|last), sort (off|asc|desc),
// trim/ignoreCase/nfc (bool).
func LinesProcess(input []byte, opts map[string]string) ([]byte, error) {
	dedupe := optString(opts, "dedupe", "off")
	sortMode := optString(opts, "sort", "off")
	trim := optBool(opts, "trim", false)
	ignoreCase := optBool(opts, "ignoreCase", false)
	useNFC := optBool(opts, "nfc", false)
	switch dedupe {
	case "off", "first", "last":
	default:
		return nil, validationFailed("mode dedupe tidak dikenal: " + dedupe)
	}
	switch sortMode {
	case "off", "asc", "desc":
	default:
		return nil, validationFailed("mode urut tidak dikenal: " + sortMode)
	}

	text := string(input)
	if text == "" {
		return []byte(`{"tool":"lines-process","result":"","stats":{"linesIn":0,"linesOut":0,"removed":0}}`), nil
	}
	trailingNL := strings.HasSuffix(text, "\n")
	lines := strings.Split(text, "\n")
	if trailingNL {
		lines = lines[:len(lines)-1]
	}
	for i, ln := range lines {
		lines[i] = strings.TrimSuffix(ln, "\r")
	}
	linesIn := len(lines)

	// Tanpa pra-proses, kunci = baris itu sendiri (menghindari satu
	// alokasi irisan 100k entri + panggilan per baris pada input besar).
	preprocess := trim || ignoreCase || useNFC
	var keys []string
	if preprocess {
		keyOf := func(s string) string {
			k := s
			if useNFC {
				k = norm.NFC.String(k)
			}
			if trim {
				k = strings.TrimSpace(k)
			}
			if ignoreCase {
				k = strings.ToLower(k)
			}
			return k
		}
		keys = make([]string, len(lines))
		for i, ln := range lines {
			keys[i] = keyOf(ln)
		}
	} else {
		keys = lines
	}

	switch dedupe {
	case "first":
		seen := map[string]bool{}
		outL := lines[:0]
		outK := keys[:0]
		for i, ln := range lines {
			if seen[keys[i]] {
				continue
			}
			seen[keys[i]] = true
			outL = append(outL, ln)
			outK = append(outK, keys[i])
		}
		lines, keys = outL, outK
	case "last":
		lastIdx := map[string]int{}
		for i := range lines {
			lastIdx[keys[i]] = i
		}
		outL := make([]string, 0, len(lines))
		outK := make([]string, 0, len(lines))
		for i, ln := range lines {
			if lastIdx[keys[i]] == i {
				outL = append(outL, ln)
				outK = append(outK, keys[i])
			}
		}
		lines, keys = outL, outK
	}

	switch sortMode {
	case "asc", "desc":
		idx := make([]int, len(lines))
		for i := range idx {
			idx[i] = i
		}
		sort.SliceStable(idx, func(a, b int) bool {
			if sortMode == "asc" {
				return keys[idx[a]] < keys[idx[b]]
			}
			return keys[idx[a]] > keys[idx[b]]
		})
		sorted := make([]string, len(lines))
		for i, j := range idx {
			sorted[i] = lines[j]
		}
		lines = sorted
	}

	result := strings.Join(lines, "\n")
	if trailingNL && len(lines) > 0 {
		result += "\n"
	}
	linesOut := len(lines)
	// Bebaskan irisan besar sebelum serialisasi JSON agar heap hidup
	// selama pembangunan keluaran sekecil mungkin (GC TinyGo).
	lines, keys = nil, nil

	var sb strings.Builder
	sb.Grow(len(result) + 96)
	sb.WriteString(`{"tool":"lines-process","result":`)
	sb.WriteString(quoteJSON(result))
	sb.WriteString(`,"stats":{"linesIn":`)
	sb.WriteString(strconv.Itoa(linesIn))
	sb.WriteString(`,"linesOut":`)
	sb.WriteString(strconv.Itoa(linesOut))
	sb.WriteString(`,"removed":`)
	sb.WriteString(strconv.Itoa(linesIn - linesOut))
	sb.WriteString(`}}`)
	return []byte(sb.String()), nil
}
