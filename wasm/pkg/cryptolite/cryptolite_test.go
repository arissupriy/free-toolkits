package cryptolite

import (
	"strconv"
	"strings"
	"testing"
)

// Tes hash #56/#57: vektor dari Python hashlib (diverifikasi 2026-12-07)
// + vektor BLAKE3 dari testdata lukechampine/blake3 v1.5.3 (vectors.json).
// Tanpa pustaka JSON standar (aturan modul — juga di tes, preseden
// seclite): JSON keluaran encoder kita diekstrak dengan pencarian string,
// karena urutan field yang ditulis encoder sudah tetap
// ("algo","hex","b64",...), dan mustJSON memakai parser mini di bawah.

// fieldAfter mengambil nilai string field JSON yang muncul pertama setelah anchor.
func fieldAfter(t *testing.T, s, anchor, field string) string {
	t.Helper()
	i := strings.Index(s, anchor)
	if i < 0 {
		t.Fatalf("anchor %q tidak ditemukan di %s", anchor, s)
	}
	rest := s[i+len(anchor):]
	needle := `"` + field + `":"`
	j := strings.Index(rest, needle)
	if j < 0 {
		t.Fatalf("field %q tidak ditemukan setelah %q", field, anchor)
	}
	rest = rest[j+len(needle):]
	k := strings.IndexByte(rest, '"')
	if k < 0 {
		t.Fatalf("string JSON field %q tidak tertutup", field)
	}
	return rest[:k]
}

// rowSlice mengambil potongan objek baris hash untuk satu algo.
func rowSlice(t *testing.T, s, algo string) string {
	t.Helper()
	anchor := `"algo":"` + algo + `"`
	i := strings.Index(s, anchor)
	if i < 0 {
		t.Fatalf("algo %s tidak ditemukan di %s", algo, s)
	}
	rest := s[i:]
	j := strings.IndexByte(rest, '}')
	if j < 0 {
		t.Fatalf("baris JSON algo %s tidak tertutup", algo)
	}
	return rest[:j]
}

func hashHex(t *testing.T, b []byte, algo string) string {
	t.Helper()
	return fieldAfter(t, string(b), `"algo":"`+algo+`"`, "hex")
}

func hashField(t *testing.T, b []byte, algo, field string) string {
	t.Helper()
	return fieldAfter(t, string(b), `"algo":"`+algo+`"`, field)
}

func hashLegacy(t *testing.T, b []byte, algo string) bool {
	t.Helper()
	return strings.Contains(rowSlice(t, string(b), algo), `"legacy":true`)
}

func hashCount(t *testing.T, b []byte) int {
	t.Helper()
	return strings.Count(string(b), `"algo":"`)
}

func jsonString(t *testing.T, b []byte, field string) string {
	t.Helper()
	s := string(b)
	needle := `"` + field + `":"`
	i := strings.Index(s, needle)
	if i < 0 {
		t.Fatalf("field %q tidak ditemukan di %s", field, s)
	}
	rest := s[i+len(needle):]
	k := strings.IndexByte(rest, '"')
	if k < 0 {
		t.Fatalf("string JSON field %q tidak tertutup", field)
	}
	return rest[:k]
}

// --- Parser JSON mini untuk tes (objek/array/string/angka/bool/null) ---

type jsonParser struct {
	s string
	i int
}

func mustJSON(t *testing.T, b []byte) map[string]any {
	t.Helper()
	p := &jsonParser{s: string(b)}
	v := p.parseValue(t)
	p.skipWS()
	if p.i != len(p.s) {
		t.Fatalf("JSON ada data sisa di byte %d: %s", p.i, b)
	}
	m, ok := v.(map[string]any)
	if !ok {
		t.Fatalf("output bukan objek JSON: %s", b)
	}
	return m
}

func (p *jsonParser) skipWS() {
	for p.i < len(p.s) {
		switch p.s[p.i] {
		case ' ', '\t', '\n', '\r':
			p.i++
		default:
			return
		}
	}
}

func (p *jsonParser) expect(t *testing.T, lit string) {
	t.Helper()
	if !strings.HasPrefix(p.s[p.i:], lit) {
		t.Fatalf("JSON tidak valid di byte %d: %s", p.i, p.s)
	}
	p.i += len(lit)
}

func (p *jsonParser) parseValue(t *testing.T) any {
	t.Helper()
	p.skipWS()
	if p.i >= len(p.s) {
		t.Fatal("JSON berakhir prematur")
	}
	switch c := p.s[p.i]; {
	case c == '{':
		return p.parseObject(t)
	case c == '[':
		return p.parseArray(t)
	case c == '"':
		return p.parseString(t)
	case c == 't':
		p.expect(t, "true")
		return true
	case c == 'f':
		p.expect(t, "false")
		return false
	case c == 'n':
		p.expect(t, "null")
		return nil
	default:
		return p.parseNumber(t)
	}
}

func (p *jsonParser) parseObject(t *testing.T) map[string]any {
	t.Helper()
	out := map[string]any{}
	p.i++ // {
	p.skipWS()
	if p.i < len(p.s) && p.s[p.i] == '}' {
		p.i++
		return out
	}
	for {
		key := p.parseString(t)
		p.skipWS()
		if p.i >= len(p.s) || p.s[p.i] != ':' {
			t.Fatalf("JSON: ':' hilang di byte %d", p.i)
		}
		p.i++
		out[key] = p.parseValue(t)
		p.skipWS()
		if p.i >= len(p.s) {
			t.Fatal("JSON objek tidak tertutup")
		}
		if p.s[p.i] == '}' {
			p.i++
			return out
		}
		if p.s[p.i] != ',' {
			t.Fatalf("JSON: ',' hilang di byte %d", p.i)
		}
		p.i++
	}
}

func (p *jsonParser) parseArray(t *testing.T) []any {
	t.Helper()
	out := []any{}
	p.i++ // [
	p.skipWS()
	if p.i < len(p.s) && p.s[p.i] == ']' {
		p.i++
		return out
	}
	for {
		out = append(out, p.parseValue(t))
		p.skipWS()
		if p.i >= len(p.s) {
			t.Fatal("JSON array tidak tertutup")
		}
		if p.s[p.i] == ']' {
			p.i++
			return out
		}
		if p.s[p.i] != ',' {
			t.Fatalf("JSON: ',' hilang di byte %d", p.i)
		}
		p.i++
	}
}

func (p *jsonParser) parseString(t *testing.T) string {
	t.Helper()
	p.skipWS()
	if p.i >= len(p.s) || p.s[p.i] != '"' {
		t.Fatalf("JSON: string diharapkan di byte %d", p.i)
	}
	p.i++
	var sb strings.Builder
	for p.i < len(p.s) {
		c := p.s[p.i]
		if c == '"' {
			p.i++
			return sb.String()
		}
		if c == '\\' && p.i+1 < len(p.s) {
			p.i++
			switch e := p.s[p.i]; e {
			case 'n':
				sb.WriteByte('\n')
			case 't':
				sb.WriteByte('\t')
			case 'r':
				sb.WriteByte('\r')
			case 'b':
				sb.WriteByte('\b')
			case 'f':
				sb.WriteByte('\f')
			case 'u':
				if p.i+4 < len(p.s) {
					if n, err := strconv.ParseUint(p.s[p.i+1:p.i+5], 16, 32); err == nil {
						sb.WriteRune(rune(n))
						p.i += 4
					}
				}
			default:
				sb.WriteByte(e)
			}
			p.i++
			continue
		}
		sb.WriteByte(c)
		p.i++
	}
	t.Fatal("JSON string tidak tertutup")
	return ""
}

func (p *jsonParser) parseNumber(t *testing.T) float64 {
	t.Helper()
	start := p.i
	for p.i < len(p.s) && strings.ContainsRune("-+0123456789.eE", rune(p.s[p.i])) {
		p.i++
	}
	n, err := strconv.ParseFloat(p.s[start:p.i], 64)
	if err != nil {
		t.Fatalf("JSON angka tidak valid di byte %d: %v", start, err)
	}
	return n
}

func TestHashAllABC(t *testing.T) {
	out, err := HashAll([]byte("abc"), map[string]string{})
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]string{
		"md5":      "900150983cd24fb0d6963f7d28e17f72",
		"sha1":     "a9993e364706816aba3e25717850c26c9cd0d89d",
		"sha256":   "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
		"sha384":   "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
		"sha512":   "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
		"sha3-224": "e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf",
		"sha3-256": "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532",
		"sha3-384": "ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25",
		"sha3-512": "b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0",
	}
	for algo, hexWant := range want {
		if got := hashHex(t, out, algo); got != hexWant {
			t.Errorf("%s: got %s want %s", algo, got, hexWant)
		}
	}
	// Base64 SHA-256("abc") — dari Python base64 atas digest yang sama.
	if got := hashField(t, out, "sha256", "b64"); got != "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=" {
		t.Errorf("sha256 b64: got %v", got)
	}
	// Label lawas hanya di MD5/SHA-1.
	if !hashLegacy(t, out, "md5") || !hashLegacy(t, out, "sha1") {
		t.Error("md5/sha1 harus berlabel legacy")
	}
	if hashLegacy(t, out, "sha256") {
		t.Error("sha256 tidak boleh berlabel legacy")
	}
	if hashLegacy(t, out, "blake3") {
		t.Error("blake3 tidak boleh berlabel legacy")
	}
	if n := hashCount(t, out); n != 10 {
		t.Errorf("harus 10 algoritma, got %d", n)
	}
}

func TestHashAllEmptyRejected(t *testing.T) {
	if _, err := HashAll([]byte{}, map[string]string{}); err == nil {
		t.Error("input kosong harus ditolak")
	}
}

func TestBlake3Vectors(t *testing.T) {
	// Vektor dari lukechampine/blake3 testdata/vectors.json
	// (input = byte 0,1,2,...; hash = 32 byte pertama).
	cases := []struct {
		input []byte
		want  string
	}{
		{[]byte{}, "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262"},
		{[]byte{0x00}, "2d3adedff11b61f14c886e35afa036736dcd87a74d27b5c1510225d0f592e213"},
	}
	for _, c := range cases {
		out, err := HashAll(c.input, map[string]string{})
		if err != nil {
			// Input kosong ditolak HashAll — uji langsung computeHashes.
			if len(c.input) == 0 {
				rows := computeHashes(c.input)
				for _, r := range rows {
					if r.algo == "blake3" && r.hex != c.want {
						t.Errorf("blake3 empty: got %s want %s", r.hex, c.want)
					}
				}
				continue
			}
			t.Fatal(err)
		}
		h := hashHex(t, out, "blake3")
		if h != c.want {
			t.Errorf("blake3 len %d: got %s want %s", len(c.input), h, c.want)
		}
	}
}

func TestHashStreamRoundTrip(t *testing.T) {
	initOut, err := HashStreamInit()
	if err != nil {
		t.Fatal(err)
	}
	sess := jsonString(t, initOut, "session")
	data := []byte("abc")
	// Kirim per byte (chunk terkecil) — hasil harus sama dengan one-shot.
	for _, b := range data {
		if _, err := HashStreamUpdate([]byte{b}, map[string]string{"session": sess}); err != nil {
			t.Fatal(err)
		}
	}
	finalOut, err := HashStreamFinal(map[string]string{"session": sess})
	if err != nil {
		t.Fatal(err)
	}
	h := hashHex(t, finalOut, "sha256")
	if h != "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" {
		t.Errorf("stream sha256: got %v", h)
	}
	// Sesi sudah dihapus — final kedua harus gagal.
	if _, err := HashStreamFinal(map[string]string{"session": sess}); err == nil {
		t.Error("sesi yang sudah ditutup harus ditolak")
	}
}

func TestVerifyExpected(t *testing.T) {
	// Auto-detect dari panjang hex (64 -> sha256), cocok.
	out, err := HashAll([]byte("abc"), map[string]string{
		"expected": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
	})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	cmp := m["compare"].(map[string]any)
	if cmp["algorithm"] != "sha256" || cmp["match"] != true {
		t.Errorf("compare cocok: got %v", cmp)
	}
	// Tidak cocok.
	out, err = HashAll([]byte("abc"), map[string]string{
		"expected": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ae",
	})
	if err != nil {
		t.Fatal(err)
	}
	m = mustJSON(t, out)
	if m["compare"].(map[string]any)["match"] != false {
		t.Error("hash berbeda satu digit harus TIDAK COCOK")
	}
	// Panjang tidak dikenal tanpa algorithm manual -> error.
	if _, err := HashAll([]byte("abc"), map[string]string{"expected": "abcd"}); err == nil {
		t.Error("panjang hex tidak dikenal harus error")
	}
	// BLAKE3 manual: expected 64 hex + algorithm blake3.
	out, err = HashAll([]byte{0x00}, map[string]string{
		"expected":  "2d3adedff11b61f14c886e35afa036736dcd87a74d27b5c1510225d0f592e213",
		"algorithm": "blake3",
	})
	if err != nil {
		t.Fatal(err)
	}
	m = mustJSON(t, out)
	cmp = m["compare"].(map[string]any)
	if cmp["algorithm"] != "blake3" || cmp["match"] != true {
		t.Errorf("compare blake3: got %v", cmp)
	}
}

func TestDetectAlgoFromHex(t *testing.T) {
	if got := detectAlgoFromHex(strings.Repeat("a", 32)); got != "md5" {
		t.Errorf("32 -> %s", got)
	}
	if got := detectAlgoFromHex(strings.Repeat("a", 40)); got != "sha1" {
		t.Errorf("40 -> %s", got)
	}
	if got := detectAlgoFromHex(strings.Repeat("a", 96)); got != "sha384" {
		t.Errorf("96 -> %s", got)
	}
	if got := detectAlgoFromHex(strings.Repeat("a", 128)); got != "sha512" {
		t.Errorf("128 -> %s", got)
	}
	if got := detectAlgoFromHex("abcd"); got != "" {
		t.Errorf("panjang tak dikenal -> %q", got)
	}
}
