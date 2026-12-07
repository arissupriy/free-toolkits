// Tes handler textlite TXT-1: #83 extract (vektor wajib rencana:
// file@2x.png ditolak, 010.0.0.1 ditolak, ::ffff:192.0.2.1 diterima,
// tanda baca penutup URL dipangkas), #85 escape (O”Brien Standard vs
// backslash MySQL, vektor JSON yang berbeda dari strconv.Quote,
// unescape tepat satu lapis), fondasi lines-process/re2-replace
// (PATTERN_UNSUPPORTED_IN_RE2), dan vektor punycode RFC 3492.
// Tanpa pustaka JSON standar/fmt (aturan modul, termasuk berkas tes):
// ekstraksi field JSON via pencarian string seperti preseden
// cryptolite/seclite. Needle hasil escape memakai string mentah
// (backtick) yang mencerminkan teks JSON persis — termasuk
// penggandaan backslash oleh quoteJSON.
package textlite

import (
	"strconv"
	"strings"
	"testing"
)

func mustOK(t *testing.T, out []byte, err error) string {
	t.Helper()
	if err != nil {
		t.Fatalf("error tak terduga: %v", err)
	}
	return string(out)
}

func extractStr(t *testing.T, input []byte, opts map[string]string) string {
	t.Helper()
	out, err := Extract(input, opts)
	return mustOK(t, out, err)
}

func linesStr(t *testing.T, input []byte, opts map[string]string) string {
	t.Helper()
	out, err := LinesProcess(input, opts)
	return mustOK(t, out, err)
}

func re2Str(t *testing.T, input []byte, opts map[string]string) string {
	t.Helper()
	out, err := Re2Replace(input, opts)
	return mustOK(t, out, err)
}

func errCode(t *testing.T, err error) string {
	t.Helper()
	if err == nil {
		t.Fatalf("diharapkan error, dapat nil")
	}
	ce, ok := err.(*CodedError)
	if !ok {
		t.Fatalf("error bukan CodedError: %v", err)
	}
	return ce.Code
}

// --- #83 extract ---

const extractFixture = `Hubungi budi@example.co.id atau budi@example.co.id lagi.
Gambar: file@2x.png bukan email. IP lama 010.0.0.1 dan 999.1.1.1 salah.
Server di 192.0.2.10 dan ::ffff:192.0.2.1 serta 2001:db8::1.
Kunjungi https://contoh.id/halaman. Mirror (https://contoh.id/a(b)) ya.
Login https://user@host.id/masuk bukan email tersendiri.
Situs https://münchen.de/start dan https://xn--mnchen-3ya.de/start.`

func TestExtractFixture(t *testing.T) {
	out := extractStr(t, []byte(extractFixture), map[string]string{})
	// Email valid + dedupe dengan occurrences=2.
	if !strings.Contains(out, `"value":"budi@example.co.id","occurrences":2`) {
		t.Errorf("email budi@example.co.id occurrences=2 tidak ditemukan: %s", out)
	}
	// file@2x.png DITOLAK dengan alasan ekstensi berkas.
	if !strings.Contains(out, `"value":"file@2x.png","kind":"email"`) ||
		!strings.Contains(out, "ekstensi berkas .png") {
		t.Errorf("file@2x.png harus ditolak sebagai nama berkas: %s", out)
	}
	// 010.0.0.1 DITOLAK (leading zero), 999.1.1.1 DITOLAK (>255).
	if !strings.Contains(out, `"value":"010.0.0.1","kind":"ipv4"`) ||
		!strings.Contains(out, "leading zero") {
		t.Errorf("010.0.0.1 harus ditolak (leading zero): %s", out)
	}
	if !strings.Contains(out, `"value":"999.1.1.1","kind":"ipv4"`) {
		t.Errorf("999.1.1.1 harus ditolak: %s", out)
	}
	// ::ffff:192.0.2.1 diterima sebagai IPv6; ekornya BUKAN IPv4 sendiri.
	if !strings.Contains(out, `"value":"::ffff:192.0.2.1","version":6`) {
		t.Errorf("::ffff:192.0.2.1 harus diterima sebagai IPv6: %s", out)
	}
	if strings.Contains(out, `"value":"192.0.2.1","version":4`) {
		t.Errorf("192.0.2.1 tidak boleh muncul sebagai IPv4 tersendiri: %s", out)
	}
	if !strings.Contains(out, `"value":"192.0.2.10","version":4`) {
		t.Errorf("192.0.2.10 harus diterima sebagai IPv4: %s", out)
	}
	if !strings.Contains(out, `"value":"2001:db8::1","version":6`) {
		t.Errorf("2001:db8::1 harus diterima: %s", out)
	}
	// URL: titik penutup kalimat dipangkas; kurung seimbang dipertahankan.
	if !strings.Contains(out, `"value":"https://contoh.id/halaman"`) {
		t.Errorf("URL harus terpotong dari titik penutup: %s", out)
	}
	if !strings.Contains(out, `"value":"https://contoh.id/a(b)"`) {
		t.Errorf("URL kurung seimbang salah pangkas: %s", out)
	}
	// Email di dalam URL bukan temuan email.
	if strings.Contains(out, `"value":"user@host.id"`) {
		t.Errorf("user@host.id di dalam URL tidak boleh jadi email: %s", out)
	}
	// IDN dua arah.
	if !strings.Contains(out, `"punycodeHost":"xn--mnchen-3ya.de"`) {
		t.Errorf("host Unicode harus menampilkan punycode: %s", out)
	}
	if !strings.Contains(out, `"unicodeHost":"münchen.de"`) {
		t.Errorf("host xn-- harus menampilkan Unicode: %s", out)
	}
}

func TestExtractEmpty(t *testing.T) {
	out := extractStr(t, nil, map[string]string{})
	if !strings.Contains(out, `"emailCount":0`) || !strings.Contains(out, `"rejectedCount":0`) {
		t.Errorf("input kosong harus menghasilkan daftar kosong: %s", out)
	}
}

// --- punycode ---

func TestPunycodeVectors(t *testing.T) {
	cases := []struct{ unicode, ascii string }{
		{"münchen", "mnchen-3ya"},
		{"bücher", "bcher-kva"},
		{"☃", "n3h"},
	}
	for _, c := range cases {
		if got := punycodeEncode(c.unicode); got != c.ascii {
			t.Errorf("encode(%q) = %q, mau %q", c.unicode, got, c.ascii)
		}
		dec, err := punycodeDecode(c.ascii)
		if err != nil || dec != c.unicode {
			t.Errorf("decode(%q) = %q, %v; mau %q", c.ascii, dec, err, c.unicode)
		}
	}
	if got := hostToPunycode("münchen.de"); got != "xn--mnchen-3ya.de" {
		t.Errorf("hostToPunycode = %q", got)
	}
	if got := hostToUnicode("xn--mnchen-3ya.de"); got != "münchen.de" {
		t.Errorf("hostToUnicode = %q", got)
	}
}

// --- #85 escape ---

func esc(t *testing.T, input string, opts map[string]string) string {
	t.Helper()
	out, err := EscapeCodec([]byte(input), opts)
	return mustOK(t, out, err)
}

func TestEscapeSQLDialects(t *testing.T) {
	// Standard: penggandaan apostrof.
	out := esc(t, "O'Brien", map[string]string{"target": "sql", "dialect": "standard", "mode": "escape"})
	if !strings.Contains(out, `"result":"O''Brien"`) {
		t.Errorf("SQL standard harus O''Brien: %s", out)
	}
	// MySQL: backslash (di JSON tampil ganda).
	out = esc(t, "O'Brien", map[string]string{"target": "sql", "dialect": "mysql", "mode": "escape"})
	if !strings.Contains(out, `"result":"O\\'Brien"`) {
		t.Errorf("SQL MySQL harus O\\'Brien: %s", out)
	}
	// Round-trip keduanya.
	back := esc(t, "O''Brien", map[string]string{"target": "sql", "dialect": "standard", "mode": "unescape"})
	if !strings.Contains(back, `"result":"O'Brien"`) {
		t.Errorf("unescape standard gagal: %s", back)
	}
	back = esc(t, `O\'Brien`, map[string]string{"target": "sql", "dialect": "mysql", "mode": "unescape"})
	if !strings.Contains(back, `"result":"O'Brien"`) {
		t.Errorf("unescape MySQL gagal: %s", back)
	}
	// PostgreSQL E'': newline menjadi \n dengan awalan E.
	out = esc(t, "a\nb", map[string]string{"target": "sql", "dialect": "postgresql", "mode": "escape", "pgE": "true"})
	if !strings.Contains(out, `"result":"E'a\\nb'"`) {
		t.Errorf("PostgreSQL E'' salah: %s", out)
	}
	back = esc(t, `E'a\nb'`, map[string]string{"target": "sql", "dialect": "postgresql", "mode": "unescape", "pgE": "true"})
	if !strings.Contains(back, `"result":"a\nb"`) {
		t.Errorf("unescape PostgreSQL E'' gagal: %s", back)
	}
}

func TestEscapeJSONVsStrconv(t *testing.T) {
	// Kasus pembeda dari strconv.Quote: DEL (U+007F) — Quote menulis
	// \x7f, JSON RFC 8259 membiarkannya mentah (hanya <U+0020 yang
	// wajib di-escape). Juga "/" tidak pernah di-escape di JSON.
	in := "a\x7f/b"
	out := esc(t, in, map[string]string{"target": "json", "mode": "escape"})
	if strings.Contains(out, `\x7f`) {
		t.Errorf("JSON tidak boleh memakai \\x7f ala strconv: %s", out)
	}
	if !strings.Contains(out, "a\x7f/b") {
		t.Errorf("DEL dan / harus mentah di JSON: %s", out)
	}
	if strconv.Quote(in) == "\"a\x7f/b\"" {
		t.Errorf("premis tes salah: strconv.Quote ternyata sama dengan JSON")
	}
	// Kontrol + kutip + backslash (needle = teks JSON persis).
	out = esc(t, "x\"y\\z\n", map[string]string{"target": "json", "mode": "escape"})
	if !strings.Contains(out, `"result":"x\\\"y\\\\z\\n"`) {
		t.Errorf("escape JSON salah: %s", out)
	}
	// Round-trip lewat literal lengkap.
	back := esc(t, `"x\"y\\z\n"`, map[string]string{"target": "json", "mode": "unescape"})
	if !strings.Contains(back, `"result":"x\"y\\z\n"`) {
		t.Errorf("unescape JSON gagal: %s", back)
	}
	// Pasangan surrogate.
	back = esc(t, `"\uD83D\uDE00"`, map[string]string{"target": "json", "mode": "unescape"})
	if !strings.Contains(back, "😀") {
		t.Errorf("pasangan surrogate harus menyatu: %s", back)
	}
}

func TestEscapeJSONErrors(t *testing.T) {
	_, err := EscapeCodec([]byte(`"\q"`), map[string]string{"target": "json", "mode": "unescape"})
	if code := errCode(t, err); code != "INVALID_ESCAPE_SEQUENCE" {
		t.Errorf("escape tak dikenal harus INVALID_ESCAPE_SEQUENCE, dapat %s", code)
	}
	_, err = EscapeCodec([]byte(`"\ud800"`), map[string]string{"target": "json", "mode": "unescape"})
	if code := errCode(t, err); code != "INVALID_ESCAPE_SEQUENCE" {
		t.Errorf("surrogate tunggal harus error, dapat %s", code)
	}
}

func TestEscapeOneLayerResidual(t *testing.T) {
	// Masukan berisi \\n (backslash backslash n): satu lapis unescape
	// menghasilkan \n literal (2 karakter) + peringatan residual.
	out := esc(t, `\\n`, map[string]string{"target": "json", "mode": "unescape"})
	if !strings.Contains(out, `"result":"\\n"`) {
		t.Errorf("satu lapis unescape salah: %s", out)
	}
	if !strings.Contains(out, `"residualEscape":true`) {
		t.Errorf("residualEscape harus true: %s", out)
	}
}

func TestEscapeGo(t *testing.T) {
	out := esc(t, "halo\n", map[string]string{"target": "go", "mode": "escape"})
	if !strings.Contains(out, `"result":"\"halo\\n\""`) {
		t.Errorf("Go escape harus literal terkutip: %s", out)
	}
	out = esc(t, "café", map[string]string{"target": "go", "mode": "escape", "goAscii": "true"})
	if !strings.Contains(out, `caf\\u00e9`) {
		t.Errorf("Go ASCII harus \\u00e9: %s", out)
	}
	back := esc(t, `"a\nb"`, map[string]string{"target": "go", "mode": "unescape"})
	if !strings.Contains(back, `"result":"a\nb"`) {
		t.Errorf("Go unescape gagal: %s", back)
	}
	_, err := EscapeCodec([]byte(`"\q"`), map[string]string{"target": "go", "mode": "unescape"})
	if code := errCode(t, err); code != "INVALID_ESCAPE_SEQUENCE" {
		t.Errorf("Go unescape \\q harus error, dapat %s", code)
	}
}

func TestEscapeJavaScript(t *testing.T) {
	// Template literal: newline tetap literal, backtick di-escape.
	out := esc(t, "a`b\nc", map[string]string{"target": "javascript", "mode": "escape", "jsQuote": "template"})
	if !strings.Contains(out, `a\\`+"`"+`b\nc`) {
		t.Errorf("JS template salah: %s", out)
	}
	// String tunggal: apostrof di-escape, newline menjadi \n.
	out = esc(t, "it's\nok", map[string]string{"target": "javascript", "mode": "escape", "jsQuote": "single"})
	if !strings.Contains(out, `it\\'s\\nok`) {
		t.Errorf("JS single salah: %s", out)
	}
	back := esc(t, `\x41\u{1F600}`, map[string]string{"target": "javascript", "mode": "unescape"})
	if !strings.Contains(back, "A😀") {
		t.Errorf("JS unescape \\xHH/\\u{…} gagal: %s", back)
	}
	back = esc(t, `\d`, map[string]string{"target": "javascript", "mode": "unescape"})
	if !strings.Contains(back, `"result":"d"`) {
		t.Errorf("JS unescape tak dikenal harus identitas: %s", back)
	}
}

func TestEscapeXML(t *testing.T) {
	out := esc(t, `<a href="x">&'`, map[string]string{"target": "xml", "mode": "escape"})
	if !strings.Contains(out, `&lt;a href=&quot;x&quot;&gt;&amp;&apos;`) {
		t.Errorf("XML escape salah: %s", out)
	}
	out = esc(t, "café", map[string]string{"target": "xml", "mode": "escape", "xmlNumeric": "true"})
	if !strings.Contains(out, `caf&#xE9;`) {
		t.Errorf("XML numerik salah: %s", out)
	}
	back := esc(t, `&lt;&#x41;&#65;`, map[string]string{"target": "xml", "mode": "unescape"})
	if !strings.Contains(back, `"result":"<AA"`) {
		t.Errorf("XML unescape gagal: %s", back)
	}
	_, err := EscapeCodec([]byte(`&nbsp;`), map[string]string{"target": "xml", "mode": "unescape"})
	if code := errCode(t, err); code != "INVALID_ESCAPE_SEQUENCE" {
		t.Errorf("entitas tak dikenal harus error eksplisit, dapat %s", code)
	}
}

func TestEscapeNoHTMLNoURL(t *testing.T) {
	// Delta 05-11: target html/url TIDAK ada di #85.
	_, err := EscapeCodec([]byte("x"), map[string]string{"target": "html", "mode": "escape"})
	if code := errCode(t, err); code != "VALIDATION_FAILED" {
		t.Errorf("target html harus ditolak, dapat %s", code)
	}
	_, err = EscapeCodec([]byte("x"), map[string]string{"target": "url", "mode": "escape"})
	if code := errCode(t, err); code != "VALIDATION_FAILED" {
		t.Errorf("target url harus ditolak, dapat %s", code)
	}
}

// --- fondasi #73/#74 ---

func TestLinesProcess(t *testing.T) {
	out := linesStr(t, []byte("b\na\nb\n"), map[string]string{"dedupe": "first", "sort": "asc"})
	if !strings.Contains(out, `"result":"a\nb\n"`) || !strings.Contains(out, `"linesIn":3,"linesOut":2,"removed":1`) {
		t.Errorf("dedupe+sort salah: %s", out)
	}
	out = linesStr(t, []byte("x\r\ny\r\n"), map[string]string{})
	if !strings.Contains(out, `"result":"x\ny\n"`) {
		t.Errorf("CRLF harus ditoleransi: %s", out)
	}
	out = linesStr(t, []byte("a\nb\na"), map[string]string{"dedupe": "last"})
	if !strings.Contains(out, `"result":"b\na"`) {
		t.Errorf("dedupe last salah: %s", out)
	}
	out = linesStr(t, nil, map[string]string{})
	if !strings.Contains(out, `"linesIn":0`) {
		t.Errorf("input kosong salah: %s", out)
	}
}

func TestRe2Replace(t *testing.T) {
	out := re2Str(t, []byte("harga 42 dan 7"), map[string]string{"pattern": `(\d+)`, "replacement": "<$1>"})
	if !strings.Contains(out, `"result":"harga <42> dan <7>","matches":2`) {
		t.Errorf("replace grup salah: %s", out)
	}
	// $& tetap literal di RE2/Go Expand.
	out = re2Str(t, []byte("aaa"), map[string]string{"pattern": "a+", "replacement": "[$&]"})
	if !strings.Contains(out, `"result":"[$&]"`) {
		t.Errorf("$& harus literal: %s", out)
	}
	// Grup bernama didukung.
	out = re2Str(t, []byte("2026-12"), map[string]string{"pattern": `(?P<y>\d{4})-\d{2}`, "replacement": "${y}"})
	if !strings.Contains(out, `"result":"2026"`) {
		t.Errorf("grup bernama salah: %s", out)
	}
}

func TestRe2Unsupported(t *testing.T) {
	for _, p := range []string{`(?=x)a`, `(?!x)a`, `(?<=x)a`, `(?<!x)a`, `(?>a)`, `(a)\1`} {
		_, err := Re2Replace([]byte("a"), map[string]string{"pattern": p, "replacement": "b"})
		if code := errCode(t, err); code != "PATTERN_UNSUPPORTED_IN_RE2" {
			t.Errorf("pola %q harus PATTERN_UNSUPPORTED_IN_RE2, dapat %s", p, code)
		}
	}
	_, err := Re2Replace([]byte("a"), map[string]string{"pattern": "(", "replacement": "b"})
	if code := errCode(t, err); code != "INVALID_REGEX" {
		t.Errorf("pola rusak harus INVALID_REGEX, dapat %s", code)
	}
}

// --- TXT-2: pra-proses baris #73 (trim / abaikan kasus / NFC) ---

func TestLinesPreprocessTrim(t *testing.T) {
	// Dengan trim, " a " dan "a" adalah duplikat (kunci dibandingkan
	// setelah trim); keluaran tetap baris asli yang dipertahankan.
	out := linesStr(t, []byte(" a \na\n a\n"), map[string]string{"dedupe": "first", "trim": "true"})
	if !strings.Contains(out, `"result":" a \n"`) || !strings.Contains(out, `"linesIn":3,"linesOut":1,"removed":2`) {
		t.Errorf("dedupe trim salah: %s", out)
	}
	// Tanpa trim ketiganya berbeda.
	out = linesStr(t, []byte(" a \na\n a\n"), map[string]string{"dedupe": "first"})
	if !strings.Contains(out, `"linesOut":3`) {
		t.Errorf("tanpa trim harus 3 baris unik: %s", out)
	}
}

func TestLinesPreprocessIgnoreCase(t *testing.T) {
	out := linesStr(t, []byte("Apple\napple\nAPPLE\n"), map[string]string{"dedupe": "first", "ignoreCase": "true"})
	if !strings.Contains(out, `"result":"Apple\n"`) || !strings.Contains(out, `"linesOut":1`) {
		t.Errorf("dedupe abaikan kasus salah (asli pertama dipertahankan): %s", out)
	}
	// Urut dengan kunci abaikan-kasus: apple < Zebra; code point murni
	// menaruh Zebra lebih dulu (Z=90 < a=97).
	out = linesStr(t, []byte("Zebra\napple"), map[string]string{"sort": "asc", "ignoreCase": "true"})
	if !strings.Contains(out, `"result":"apple\nZebra"`) {
		t.Errorf("sort abaikan kasus salah: %s", out)
	}
	out = linesStr(t, []byte("Zebra\napple"), map[string]string{"sort": "asc"})
	if !strings.Contains(out, `"result":"Zebra\napple"`) {
		t.Errorf("sort code point salah: %s", out)
	}
}

func TestLinesPreprocessNFC(t *testing.T) {
	nfcLine := "café"       // é = U+00E9 (satu code point)
	nfdLine := "cafe\u0301" // e + U+0301 (dua code point)
	input := []byte(nfcLine + "\n" + nfdLine + "\n")
	// Tanpa NFC: dua baris berbeda byte → keduanya dipertahankan.
	out := linesStr(t, input, map[string]string{"dedupe": "first"})
	if !strings.Contains(out, `"linesOut":2`) {
		t.Errorf("tanpa NFC harus 2 baris: %s", out)
	}
	// Dengan NFC: kunci sama → NFD dianggap duplikat dari NFC.
	out = linesStr(t, input, map[string]string{"dedupe": "first", "nfc": "true"})
	if !strings.Contains(out, `"linesOut":1`) || !strings.Contains(out, `"result":"café\n"`) {
		t.Errorf("dedupe NFC salah: %s", out)
	}
}

func TestLinesSortStable(t *testing.T) {
	// Kunci sama (b/B) mempertahankan urutan asli (sort stabil).
	out := linesStr(t, []byte("b\nB\na"), map[string]string{"sort": "asc", "ignoreCase": "true"})
	if !strings.Contains(out, `"result":"a\nb\nB"`) {
		t.Errorf("sort harus stabil: %s", out)
	}
}

// --- TXT-2: flag + whole word + sampel pratinjau #74 RE2 ---

func TestRe2Flags(t *testing.T) {
	out := re2Str(t, []byte("ABC abc"), map[string]string{"pattern": "abc", "replacement": "x", "flags": "i"})
	if !strings.Contains(out, `"result":"x x","matches":2`) {
		t.Errorf("flag i salah: %s", out)
	}
	out = re2Str(t, []byte("a\nb"), map[string]string{"pattern": "a.b", "replacement": "x"})
	if !strings.Contains(out, `"matches":0`) {
		t.Errorf("tanpa flag s titik tidak boleh menyeberang baris: %s", out)
	}
	out = re2Str(t, []byte("a\nb"), map[string]string{"pattern": "a.b", "replacement": "x", "flags": "s"})
	if !strings.Contains(out, `"result":"x","matches":1`) {
		t.Errorf("flag s (dotall) salah: %s", out)
	}
	out = re2Str(t, []byte("a\nb"), map[string]string{"pattern": "^b", "replacement": "x"})
	if !strings.Contains(out, `"matches":0`) {
		t.Errorf("tanpa flag m ^ hanya awal teks: %s", out)
	}
	out = re2Str(t, []byte("a\nb"), map[string]string{"pattern": "^b", "replacement": "x", "flags": "m"})
	if !strings.Contains(out, `"result":"a\nx","matches":1`) {
		t.Errorf("flag m (multiline) salah: %s", out)
	}
	_, err := Re2Replace([]byte("a"), map[string]string{"pattern": "a", "replacement": "x", "flags": "x"})
	if code := errCode(t, err); code != "VALIDATION_FAILED" {
		t.Errorf("flag tak dikenal harus VALIDATION_FAILED, dapat %s", code)
	}
}

func TestRe2WholeWord(t *testing.T) {
	out := re2Str(t, []byte("cat concat cat"), map[string]string{"pattern": "cat", "replacement": "dog", "wholeWord": "true"})
	if !strings.Contains(out, `"result":"dog concat dog","matches":2`) {
		t.Errorf("whole word salah: %s", out)
	}
}

func TestRe2Samples(t *testing.T) {
	out := re2Str(t, []byte("a 42 b 7"), map[string]string{"pattern": `(\d+)`, "replacement": "<$1>"})
	if !strings.Contains(out, `"samples":[{"match":"42","replacement":"<42>"},{"match":"7","replacement":"<7>"}]`) {
		t.Errorf("sampel pratinjau salah: %s", out)
	}
}

// Dispatch: aksi tak dikenal = INTERNAL_ERROR berkode.
func TestDispatchUnknown(t *testing.T) {
	_, _, err := Dispatch("tidak-ada", nil, "")
	if code := errCode(t, err); code != "INTERNAL_ERROR" {
		t.Errorf("aksi tak dikenal harus INTERNAL_ERROR, dapat %s", code)
	}
}
