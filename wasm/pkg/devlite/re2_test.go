package devlite

import (
	"encoding/json/v2"
	"strings"
	"testing"
)

// --- #47 Regex mode RE2 (Go regexp, linear-time) ---

type re2MatchJSON struct {
	Start  int `json:"start"`
	End    int `json:"end"`
	Text   string `json:"text"`
	Groups []any `json:"groups"`
}

type re2OutJSON struct {
	Matches []re2MatchJSON `json:"matches"`
	Count   int            `json:"count"`
}

func decodeRE2(t *testing.T, out []byte) re2OutJSON {
	t.Helper()
	var o re2OutJSON
	if err := json.Unmarshal(out, &o); err != nil {
		t.Fatalf("output RE2 bukan JSON: %v (%s)", err, out)
	}
	return o
}

func TestRegexRE2FindAll(t *testing.T) {
	out, meta, err := RegexRE2([]byte("abc 123 def 45"), `\d+`, "g", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 2 || len(o.Matches) != 2 {
		t.Fatalf("harus 2 match, dapat %+v", o)
	}
	if o.Matches[0].Text != "123" || o.Matches[0].Start != 4 || o.Matches[0].End != 7 {
		t.Fatalf("match pertama salah: %+v", o.Matches[0])
	}
	if o.Matches[1].Text != "45" || o.Matches[1].Start != 12 || o.Matches[1].End != 14 {
		t.Fatalf("match kedua salah: %+v", o.Matches[1])
	}
	if meta["count"] != 2 {
		t.Fatalf("meta count salah: %+v", meta)
	}
}

func TestRegexRE2FirstOnlyWithoutGlobal(t *testing.T) {
	out, _, err := RegexRE2([]byte("a1 b2 c3"), `\d`, "", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 1 || o.Matches[0].Text != "1" {
		t.Fatalf("tanpa flag g harus 1 match pertama: %+v", o)
	}
}

func TestRegexRE2Groups(t *testing.T) {
	out, _, err := RegexRE2([]byte("hubungi ara@contoh.id ya"), `(\w+)@(\w+)`, "g", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 1 {
		t.Fatalf("harus 1 match: %+v", o)
	}
	m := o.Matches[0]
	if m.Text != "ara@contoh" {
		t.Fatalf("teks match salah: %+v", m)
	}
	// groups[0] = seluruh match, groups[1..] = capture groups.
	if len(m.Groups) != 3 {
		t.Fatalf("harus 3 grup (0 + 2 capture): %+v", m.Groups)
	}
	g1, _ := m.Groups[1].(map[string]any)
	if g1["text"] != "ara" {
		t.Fatalf("grup 1 harus 'ara': %+v", m.Groups)
	}
	g2, _ := m.Groups[2].(map[string]any)
	if g2["text"] != "contoh" {
		t.Fatalf("grup 2 harus 'contoh': %+v", m.Groups)
	}
}

func TestRegexRE2FlagInsensitive(t *testing.T) {
	out, _, err := RegexRE2([]byte("HELLO dunia"), `hello`, "i", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 1 || o.Matches[0].Text != "HELLO" {
		t.Fatalf("flag i harus cocok case-insensitive: %+v", o)
	}
}

func TestRegexRE2RunePositionsNonASCII(t *testing.T) {
	// Posisi harus rune, bukan byte: "aééb" — é kedua di rune 1..3.
	out, _, err := RegexRE2([]byte("aééb"), `é+`, "g", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 1 || o.Matches[0].Start != 1 || o.Matches[0].End != 3 {
		t.Fatalf("posisi rune salah (mau 1..3): %+v", o)
	}
}

func TestRegexRE2InvalidPattern(t *testing.T) {
	_, _, err := RegexRE2([]byte("abc"), `(?=a)`, "g", "", false)
	if err == nil {
		t.Fatal("lookahead harus ditolak RE2")
	}
	ce, ok := err.(*CodedError)
	if !ok || ce.Code != "SYNTAX_ERROR" {
		t.Fatalf("error harus CodedError SYNTAX_ERROR: %T %v", err, err)
	}
	if !strings.Contains(ce.Message, "lookahead") && !strings.Contains(ce.Message, "Perl") {
		t.Fatalf("pesan harus menjelaskan lookahead tidak didukung: %s", ce.Message)
	}
}

func TestRegexRE2EmptyPattern(t *testing.T) {
	_, _, err := RegexRE2([]byte("abc"), ``, "g", "", false)
	if err == nil {
		t.Fatal("pola kosong harus ditolak")
	}
}

func TestRegexRE2Replace(t *testing.T) {
	out, meta, err := RegexRE2([]byte("a1b22c333"), `\d+`, "g", "N", true)
	if err != nil {
		t.Fatalf("replace gagal: %v", err)
	}
	if string(out) != "aNbNcN" {
		t.Fatalf("hasil replace salah: %s", out)
	}
	if meta["count"] != 3 {
		t.Fatalf("meta count replace salah: %+v", meta)
	}
}

func TestRegexRE2ReplaceGroupRef(t *testing.T) {
	out, _, err := RegexRE2([]byte("2026-12-06"), `(\d+)-(\d+)-(\d+)`, "", "$3/$2/$1", true)
	if err != nil {
		t.Fatalf("replace gagal: %v", err)
	}
	if string(out) != "06/12/2026" {
		t.Fatalf("referensi grup $1/$2/$3 salah: %s", out)
	}
}

func TestRegexRE2NoMatch(t *testing.T) {
	out, meta, err := RegexRE2([]byte("abc"), `z+`, "g", "", false)
	if err != nil {
		t.Fatalf("regex gagal: %v", err)
	}
	o := decodeRE2(t, out)
	if o.Count != 0 || len(o.Matches) != 0 {
		t.Fatalf("tanpa match harus count 0: %+v", o)
	}
	if meta["count"] != 0 {
		t.Fatalf("meta count salah: %+v", meta)
	}
}
