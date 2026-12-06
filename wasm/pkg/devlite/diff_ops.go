// Diff Checker (konsep §4 #48): sergi/go-diff (Myers, rune-safe).
// Diff per baris (DiffLinesToChars) + DiffCleanupSemantic, lalu baris
// del/ins yang berurutan dipasangkan untuk tampilan side-by-side.
// Unified patch memakai PatchMake/PatchToText dari teks yang sama
// dengan yang dibandingkan (teks ternormalisasi bila ignoreWhitespace).
package devlite

import (
	"encoding/json/v2"
	"strings"

	dmp "github.com/sergi/go-diff/diffmatchpatch"
)

// DiffRow adalah satu baris tampilan side-by-side.
// Op: "equal" | "del" | "ins" | "change" (pasangan del+ins).
// NOTE: encoding/json/v2 `omitempty` TIDAK menghilangkan angka 0 —
// pakai `omitzero` agar baris tanpa nomor tidak mengirim "aLine":0.
type DiffRow struct {
	Op    string `json:"op"`
	ALine int    `json:"aLine,omitzero"`
	BLine int    `json:"bLine,omitzero"`
	A     string `json:"a,omitempty"`
	B     string `json:"b,omitempty"`
}

type diffStats struct {
	Added   int `json:"added"`
	Deleted int `json:"deleted"`
	Equal   int `json:"equal"`
	ALines  int `json:"aLines"`
	BLines  int `json:"bLines"`
}

// splitLines memecah teks menjadi baris (tanpa newline; \r\n dinormalisasi).
func splitLines(s string) []string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	s = strings.ReplaceAll(s, "\r", "\n")
	if s == "" {
		return []string{}
	}
	lines := strings.Split(s, "\n")
	// Trailing newline tidak menciptakan baris kosong tambahan.
	if len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1]
	}
	return lines
}

// normalizeLineWhitespace merapatkan spasi (trim + runtun whitespace
// menjadi satu spasi) — dipakai mode abaikan-whitespace.
func normalizeLineWhitespace(s string) string {
	return strings.Join(strings.Fields(s), " ")
}

// DiffTexts menghitung diff dua teks. Mengembalikan baris side-by-side,
// teks unified patch, dan statistik.
func DiffTexts(a, b string, ignoreWhitespace bool) ([]DiffRow, string, diffStats, error) {
	aLines := splitLines(a)
	bLines := splitLines(b)
	compA, compB := a, b
	if ignoreWhitespace {
		compA = normalizeLinesText(aLines)
		compB = normalizeLinesText(bLines)
	}
	// DiffLinesToChars memetakan baris terakhir tanpa newline secara
	// berbeda (ikut tersedot ke chunk del/ins) — pastikan kedua teks
	// berakhir dengan newline agar pemetaan baris bersih.
	if compA != "" && !strings.HasSuffix(compA, "\n") {
		compA += "\n"
	}
	if compB != "" && !strings.HasSuffix(compB, "\n") {
		compB += "\n"
	}
	d := dmp.New()
	chars1, chars2, lineArray := d.DiffLinesToChars(compA, compB)
	diffs := d.DiffMain(chars1, chars2, false)
	// JANGAN DiffCleanupSemantic: ia menggeser batas edit hingga baris
	// yang sama tersedot ke blok del/ins (terbukti di tes). Lossless aman.
	diffs = d.DiffCleanupSemanticLossless(diffs)
	diffs = d.DiffCharsToLines(diffs, lineArray)

	rows, stats := diffsToRows(diffs, aLines, bLines)
	stats.ALines = len(aLines)
	stats.BLines = len(bLines)

	// Unified patch dari teks yang dibandingkan.
	patches := d.PatchMake(compA, diffs)
	unified := d.PatchToText(patches)
	return rows, unified, stats, nil
}

func normalizeLinesText(lines []string) string {
	norm := make([]string, len(lines))
	for i, l := range lines {
		norm[i] = normalizeLineWhitespace(l)
	}
	return strings.Join(norm, "\n")
}

// diffsToRows mengubah diff per baris menjadi baris side-by-side.
// Blok del yang langsung diikuti blok ins dipasangkan baris-per-baris
// (op "change"); sisanya "equal"/"del"/"ins".
func diffsToRows(diffs []dmp.Diff, aLines, bLines []string) ([]DiffRow, diffStats) {
	type chunk struct {
		op    dmp.Operation
		lines []string
	}
	var chunks []chunk
	for _, df := range diffs {
		lines := splitLines(df.Text)
		if len(lines) == 0 {
			continue
		}
		chunks = append(chunks, chunk{op: df.Type, lines: lines})
	}
	var rows []DiffRow
	stats := diffStats{}
	aNo, bNo := 1, 1
	flushPair := func(del, ins []string) {
		n := len(del)
		if len(ins) > n {
			n = len(ins)
		}
		for i := 0; i < n; i++ {
			row := DiffRow{Op: "change"}
			if i < len(del) {
				row.A = del[i]
				row.ALine = aNo
				aNo++
				stats.Deleted++
			}
			if i < len(ins) {
				row.B = ins[i]
				row.BLine = bNo
				bNo++
				stats.Added++
			}
			rows = append(rows, row)
		}
	}
	for i := 0; i < len(chunks); i++ {
		c := chunks[i]
		switch c.op {
		case dmp.DiffEqual:
			for _, l := range c.lines {
				rows = append(rows, DiffRow{Op: "equal", ALine: aNo, BLine: bNo, A: l, B: l})
				aNo++
				bNo++
				stats.Equal++
			}
		case dmp.DiffDelete:
			// Pasangkan dengan blok insert berikutnya bila ada.
			if i+1 < len(chunks) && chunks[i+1].op == dmp.DiffInsert {
				flushPair(c.lines, chunks[i+1].lines)
				i++
			} else {
				for _, l := range c.lines {
					rows = append(rows, DiffRow{Op: "del", ALine: aNo, A: l})
					aNo++
					stats.Deleted++
				}
			}
		case dmp.DiffInsert:
			for _, l := range c.lines {
				rows = append(rows, DiffRow{Op: "ins", BLine: bNo, B: l})
				bNo++
				stats.Added++
			}
		}
	}
	return rows, stats
}

// DiffJSON adalah bentuk JSON output aksi text-diff.
func DiffTextsJSON(a, b string, ignoreWhitespace bool) ([]byte, map[string]any, error) {
	rows, unified, stats, err := DiffTexts(a, b, ignoreWhitespace)
	if err != nil {
		return nil, nil, err
	}
	out, err := json.Marshal(map[string]any{
		"rows":    rows,
		"unified": unified,
		"stats":   stats,
	})
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
	}
	return out, map[string]any{
		"added":   stats.Added,
		"deleted": stats.Deleted,
		"equal":   stats.Equal,
		"aLines":  stats.ALines,
		"bLines":  stats.BLines,
	}, nil
}
