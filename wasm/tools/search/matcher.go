package main

import (
	"sort"
	"strings"
)

// tokenize: lowercase + pecah pada karakter non-alfanumerik (konsep §5C.1).
func tokenize(s string) []string {
	s = strings.ToLower(s)
	var toks []string
	var cur []rune
	flush := func() {
		if len(cur) > 0 {
			toks = append(toks, string(cur))
			cur = cur[:0]
		}
	}
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r > 127 {
			cur = append(cur, r)
		} else {
			flush()
		}
	}
	flush()
	return toks
}

// dlDistance: jarak Damerau-Levenshtein (varian optimal string alignment:
// satu transposisi karakter bersebelahan = 1 edit), dengan batas maxD —
// mengembalikan maxD+1 begitu jarak pasti melampaui batas.
func dlDistance(a, b string, maxD int) int {
	ra, rb := []rune(a), []rune(b)
	la, lb := len(ra), len(rb)
	if la == 0 {
		return lb
	}
	if lb == 0 {
		return la
	}
	if d := la - lb; d > maxD || -d > maxD {
		return maxD + 1
	}
	prev2 := make([]int, lb+1)
	prev := make([]int, lb+1)
	cur := make([]int, lb+1)
	for j := 0; j <= lb; j++ {
		prev[j] = j
	}
	for i := 1; i <= la; i++ {
		cur[0] = i
		rowMin := cur[0]
		for j := 1; j <= lb; j++ {
			cost := 1
			if ra[i-1] == rb[j-1] {
				cost = 0
			}
			v := prev[j] + 1
			if n := cur[j-1] + 1; n < v {
				v = n
			}
			if n := prev[j-1] + cost; n < v {
				v = n
			}
			if i > 1 && j > 1 && ra[i-1] == rb[j-2] && ra[i-2] == rb[j-1] {
				if n := prev2[j-2] + 1; n < v {
					v = n
				}
			}
			cur[j] = v
			if v < rowMin {
				rowMin = v
			}
		}
		if rowMin > maxD {
			return maxD + 1
		}
		copy(prev2, prev)
		copy(prev, cur)
	}
	return prev[lb]
}

// tokenScore: skor lapis terbaik s(q, d) sesuai bobot konsep §5C.2.
func tokenScore(q string, d *doc) int {
	for _, t := range d.titleTok {
		if t == q {
			return 120 // exact title
		}
	}
	for _, t := range d.titleTok {
		if strings.HasPrefix(t, q) {
			return 90 // title prefix
		}
	}
	if strings.Contains(d.title, q) {
		return 65 // title substring
	}
	for _, t := range d.kwTok {
		if strings.HasPrefix(t, q) {
			return 60 // keyword / sinonim prefix
		}
	}
	for _, t := range d.metaTok {
		if strings.HasPrefix(t, q) {
			return 35 // kategori / engine
		}
	}
	for _, t := range d.subTok {
		if strings.HasPrefix(t, q) {
			return 35 // subtitle
		}
	}
	if strings.Contains(d.sub, q) {
		return 35
	}
	// Fuzzy typo-tolerant: D<=1 untuk token 3-5 huruf, D<=2 untuk >=6 huruf.
	maxD := 0
	switch n := len([]rune(q)); {
	case n >= 6:
		maxD = 2
	case n >= 3:
		maxD = 1
	}
	if maxD == 0 {
		return 0
	}
	best := maxD + 1
	for _, t := range d.titleTok {
		if dd := dlDistance(q, t, maxD); dd < best {
			best = dd
		}
	}
	for _, t := range d.kwTok {
		if dd := dlDistance(q, t, maxD); dd < best {
			best = dd
		}
	}
	if best <= maxD {
		if w := 30 - 12*best; w > 0 {
			return w
		}
	}
	return 0
}

type hit struct {
	id     string
	title  string
	rank   int
	total2 int // skor akhir x2 (menghindari float; 0.5 * R_d selalu kelipatan 0.5)
}

// search: semantik AND antar token; total = Σ s(q,d) + 0.5 * R_d (konsep §5C.3).
// Bonus frasa judul +40 (TAM-10): urutan kata membedakan pasangan
// arah-berlawanan yang tokennya identik ("word ke pdf" vs
// "pdf ke word" seri 360 tanpa bonus dan tie-break alfabet
// memenangkan arah yang salah).
func search(query string, limit int) []hit {
	qtoks := tokenize(query)
	if len(qtoks) == 0 {
		return nil
	}
	frasa := strings.Join(qtoks, " ")
	var hits []hit
	for i := range docs {
		d := &docs[i]
		sum := 0
		ok := true
		for _, q := range qtoks {
			s := tokenScore(q, d)
			if s == 0 {
				ok = false
				break
			}
			sum += s
		}
		if !ok {
			continue
		}
		if len(qtoks) > 1 && strings.Contains(strings.Join(d.titleTok, " "), frasa) {
			sum += 40
		}
		// Bonus frasa keyword +70: frasa persis di keywords
		// ("docx to pdf" vs "convert pdf docx") membedakan
		// pasangan arah-berlawanan yang judulnya seri.
		if len(qtoks) > 1 && strings.Contains(strings.Join(d.kwTok, " "), frasa) {
			sum += 70
		}
		hits = append(hits, hit{id: d.id, title: d.title, rank: d.rank, total2: 2*sum + d.rank})
	}
	sort.Slice(hits, func(a, b int) bool {
		if hits[a].total2 != hits[b].total2 {
			return hits[a].total2 > hits[b].total2
		}
		if hits[a].rank != hits[b].rank {
			return hits[a].rank > hits[b].rank
		}
		return hits[a].title < hits[b].title
	})
	if len(hits) > limit {
		hits = hits[:limit]
	}
	return hits
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var buf [12]byte
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	return string(buf[i:])
}

// formatScore menulis total2 sebagai angka JSON: bulat, atau satu desimal .5.
func formatScore(total2 int) string {
	if total2%2 == 0 {
		return itoa(total2 / 2)
	}
	return itoa(total2/2) + ".5"
}

// formatMs menulis mikrodetik sebagai milidetik JSON dengan 2 angka desimal.
func formatMs(us int64) string {
	whole := us / 1000
	frac := (us % 1000) / 10
	fs := itoa(int(frac))
	if frac < 10 {
		fs = "0" + fs
	}
	return itoa(int(whole)) + "." + fs
}

// buildJSON merakit {"ms":..,"hits":[{"id":..,"score":..}]} tanpa encoding/json.
// id adalah slug [a-z0-9-] sehingga aman ditulis tanpa escaping.
func buildJSON(us int64, hits []hit) string {
	var b strings.Builder
	b.WriteString(`{"ms":`)
	b.WriteString(formatMs(us))
	b.WriteString(`,"hits":[`)
	for i, h := range hits {
		if i > 0 {
			b.WriteByte(',')
		}
		b.WriteString(`{"id":"`)
		b.WriteString(h.id)
		b.WriteString(`","score":`)
		b.WriteString(formatScore(h.total2))
		b.WriteByte('}')
	}
	b.WriteString(`]}`)
	return b.String()
}
