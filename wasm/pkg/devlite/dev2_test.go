package devlite

import (
	"encoding/json/v2"
	"go/parser"
	"go/token"
	"strings"
	"testing"
	"time"
)

// --- #39 JSON ↔ CSV ---

func TestJSONToCSVFlatten(t *testing.T) {
	in := []byte(`[{"id":1,"user":{"name":"Ara","age":30},"tags":["a","b"],"active":true},{"id":2,"user":{"name":"Budi"},"active":false}]`)
	out, meta, err := JSONToCSV(in, ',', true)
	if err != nil {
		t.Fatalf("csv gagal: %v", err)
	}
	// Header harus urut kemunculan pertama, flatten user.name.
	got := strings.ReplaceAll(string(out), "\r\n", "\n")
	want := "id,user.name,user.age,tags,active\n1,Ara,30,\"[\"\"a\"\",\"\"b\"\"]\",true\n2,Budi,,,false\n"
	if got != want {
		t.Fatalf("CSV salah:\n%s\nmau:\n%s", got, want)
	}
	if meta["rows"] != 2 || meta["columns"] != 5 {
		t.Fatalf("meta salah: %+v", meta)
	}
}

func TestJSONToCSVDelimiterSemicolon(t *testing.T) {
	out, _, err := JSONToCSV([]byte(`[{"a":"x;y","b":2}]`), ';', true)
	if err != nil {
		t.Fatalf("csv ; gagal: %v", err)
	}
	got := strings.ReplaceAll(string(out), "\r\n", "\n")
	if got != "a;b\n\"x;y\";2\n" {
		t.Fatalf("delimiter ; salah: %q", got)
	}
}

func TestJSONToCSVRawNumbers(t *testing.T) {
	out, _, err := JSONToCSV([]byte(`[{"price":1.50,"qty":100}]`), ',', true)
	if err != nil {
		t.Fatalf("csv gagal: %v", err)
	}
	if !strings.Contains(string(out), "1.50") {
		t.Fatalf("angka mentah 1.50 harus terjaga: %s", out)
	}
}

func TestCSVToJSONRoundTrip(t *testing.T) {
	csvIn := "id,user.name,score\n1,Ara,9.5\n2,Budi,8\n"
	out, meta, err := CSVToJSON([]byte(csvIn), ',', true, true)
	if err != nil {
		t.Fatalf("csv->json gagal: %v", err)
	}
	if meta["rows"] != 2 {
		t.Fatalf("rows harus 2: %+v", meta)
	}
	if !strings.Contains(string(out), `"name": "Ara"`) || !strings.Contains(string(out), `"score": 9.5`) {
		t.Fatalf("round-trip salah:\n%s", out)
	}
	// Unflatten: user.name harus menjadi objek bersarang.
	if !strings.Contains(string(out), `"user": {`) {
		t.Fatalf("user harus bersarang:\n%s", out)
	}
}

func TestCSVToJSONNoHeader(t *testing.T) {
	out, _, err := CSVToJSON([]byte("a,1\nb,2\n"), ',', false, false)
	if err != nil {
		t.Fatalf("csv no-header gagal: %v", err)
	}
	if !strings.Contains(string(out), `"col1": "a"`) || !strings.Contains(string(out), `"col2": "2"`) {
		t.Fatalf("kolom col1/col2 diharapkan:\n%s", out)
	}
}

func TestCSVToJSONBadCSV(t *testing.T) {
	_, _, err := CSVToJSON([]byte("a,b\n\"tidak ditutup,2\n"), ',', true, true)
	if err == nil {
		t.Fatal("CSV rusak harus error")
	}
}

// --- #40 JSON ↔ XML ---

func TestJSONToXMLConventions(t *testing.T) {
	in := []byte(`{"user":{"@id":"7","name":"Ara","#text":" halo ","tags":["x","y"]}}`)
	out, _, err := JSONToXML(in, "root", "  ")
	if err != nil {
		t.Fatalf("xml gagal: %v", err)
	}
	got := string(out)
	if !strings.Contains(got, `<user id="7">`) {
		t.Fatalf("@id harus jadi atribut:\n%s", got)
	}
	if !strings.Contains(got, `<tags>x</tags>`) || !strings.Contains(got, `<tags>y</tags>`) {
		t.Fatalf("array harus jadi elemen berulang:\n%s", got)
	}
}

func TestXMLToJSONRoundTrip(t *testing.T) {
	xmlIn := `<root><user id="7"><name>Ara</name><tags>x</tags><tags>y</tags></user></root>`
	out, _, err := XMLToJSON([]byte(xmlIn))
	if err != nil {
		t.Fatalf("xml->json gagal: %v", err)
	}
	got := string(out)
	if !strings.Contains(got, `"@id": "7"`) || !strings.Contains(got, `"tags": [`) {
		t.Fatalf("konvensi @attr/array salah:\n%s", got)
	}
	// Elemen berisi teks saja menjadi string.
	if !strings.Contains(got, `"name": "Ara"`) {
		t.Fatalf("teks saja harus string:\n%s", got)
	}
}

func TestXMLToJSONTextOnlyRoot(t *testing.T) {
	out, _, err := XMLToJSON([]byte(`<note>Halo</note>`))
	if err != nil {
		t.Fatalf("gagal: %v", err)
	}
	if !strings.Contains(string(out), `"note": "Halo"`) {
		t.Fatalf("root teks saja salah: %s", out)
	}
}

func TestXMLInvalid(t *testing.T) {
	_, _, err := XMLToJSON([]byte(`<root><a>1</b></root>`))
	if err == nil {
		t.Fatal("XML tidak seimbang harus error")
	}
	ce, ok := err.(*CodedError)
	if !ok || ce.Code != "SYNTAX_ERROR" || len(ce.Diagnostics) == 0 || ce.Diagnostics[0].Line == 0 {
		t.Fatalf("error harus SYNTAX_ERROR + nomor baris: %v", err)
	}
}

func TestJSONToXMLInvalidTag(t *testing.T) {
	_, _, err := JSONToXML([]byte(`{"2bad": 1}`), "root", "  ")
	if err == nil {
		t.Fatal("nama tag diawali angka harus ditolak")
	}
}

// --- #48 Diff ---

func TestDiffBasic(t *testing.T) {
	rows, unified, stats, err := DiffTexts("a\nb\nc\n", "a\nB\nc\nd\n", false)
	if err != nil {
		t.Fatalf("diff gagal: %v", err)
	}
	if stats.Added != 2 || stats.Deleted != 1 || stats.Equal != 2 {
		t.Fatalf("statistik salah: %+v", stats)
	}
	if !strings.Contains(unified, "@@") {
		t.Fatalf("unified patch harus berisi @@: %q", unified)
	}
	// Baris berubah harus berpasangan (op change).
	changed := 0
	for _, r := range rows {
		if r.Op == "change" {
			changed++
			if r.A != "b" || r.B != "B" {
				t.Fatalf("pasangan change salah: %+v", r)
			}
		}
	}
	if changed != 1 {
		t.Fatalf("harus ada 1 baris change, dapat %d: %+v", changed, rows)
	}
}

// Baris tambah murni tidak boleh mengirim "aLine":0 — encoding/json/v2
// `omitempty` tidak menghilangkan angka 0 (butuh `omitzero`).
func TestDiffRowsOmitZeroLine(t *testing.T) {
	out, _, err := DiffTextsJSON("a\nb\nc\n", "a\nB\nc\nd\n", false)
	if err != nil {
		t.Fatalf("diff gagal: %v", err)
	}
	if strings.Contains(string(out), `"aLine":0`) || strings.Contains(string(out), `"bLine":0`) {
		t.Fatalf("nomor baris 0 tidak boleh muncul di JSON: %s", out)
	}
}

func TestDiffIgnoreWhitespace(t *testing.T) {
	_, _, stats, err := DiffTexts("a  b\nc\n", "a b\nc\n", true)
	if err != nil {
		t.Fatalf("diff gagal: %v", err)
	}
	if stats.Added != 0 || stats.Deleted != 0 {
		t.Fatalf("abaikan whitespace harus 0 perubahan: %+v", stats)
	}
	_, _, stats2, _ := DiffTexts("a  b\nc\n", "a b\nc\n", false)
	if stats2.Deleted == 0 {
		t.Fatalf("tanpa abaikan whitespace harus ada perubahan")
	}
}

func TestDiffJSONOutput(t *testing.T) {
	out, meta, err := DiffTextsJSON("x\ny\n", "x\nz\n", false)
	if err != nil {
		t.Fatalf("diff json gagal: %v", err)
	}
	var parsed map[string]any
	if err := json.Unmarshal(out, &parsed); err != nil {
		t.Fatalf("output diff harus JSON valid: %v", err)
	}
	if meta["added"] != 1 || meta["deleted"] != 1 {
		t.Fatalf("meta salah: %+v", meta)
	}
}

// --- #49 Cron ---

func TestCronValidSegments(t *testing.T) {
	// Referensi: 2026-12-06 00:00 UTC (Minggu). "0 9 * * *" → 09:00 hari yang sama.
	ref := time.Date(2026, 12, 6, 0, 0, 0, 0, time.UTC).UnixMilli()
	out, meta, err := CronParse("0 9 * * *", ref, 3, 0)
	if err != nil {
		t.Fatalf("cron gagal: %v", err)
	}
	var parsed struct {
		Segments []string `json:"segments"`
		NextRuns []int64  `json:"nextRuns"`
	}
	if err := json.Unmarshal(out, &parsed); err != nil {
		t.Fatalf("output cron harus JSON: %v", err)
	}
	// gronx menormalisasi 5 segmen menjadi 6: [detik menit jam tgl bln hari].
	// (Tanpa tahun; 7 segmen hanya bila tahun ditulis eksplisit.)
	if len(parsed.Segments) != 6 || parsed.Segments[0] != "0" || parsed.Segments[1] != "0" || parsed.Segments[2] != "9" {
		t.Fatalf("segmen ternormalisasi salah: %v", parsed.Segments)
	}
	if len(parsed.NextRuns) != 3 {
		t.Fatalf("harus 3 next runs: %v", parsed.NextRuns)
	}
	first := time.UnixMilli(parsed.NextRuns[0]).UTC()
	if first.Hour() != 9 || first.Day() != 6 {
		t.Fatalf("next run pertama harus 2026-12-06 09:00 UTC, dapat %v", first)
	}
	if meta["count"] != 3 {
		t.Fatalf("meta count salah: %+v", meta)
	}
}

func TestCronModifiers(t *testing.T) {
	// L (hari terakhir bulan), W (hari kerja terdekat), # (Jumat ke-3).
	for _, expr := range []string{"0 0 12 L * *", "0 0 9 15W * *", "0 0 10 * * 5#3"} {
		_, _, err := CronParse(expr, 0, 2, 0)
		if err != nil {
			t.Fatalf("cron %q harus valid: %v", expr, err)
		}
	}
}

func TestCronSixSevenSegments(t *testing.T) {
	// 6 segmen dengan detik, 7 segmen dengan tahun.
	for _, expr := range []string{"30 * * * * *", "0 0 0 1 1 * 2027"} {
		_, _, err := CronParse(expr, 0, 2, 0)
		if err != nil {
			t.Fatalf("cron %q harus valid: %v", expr, err)
		}
	}
}

func TestCronInvalid(t *testing.T) {
	for _, expr := range []string{"", "0 9 * *", "99 99 * * *", "0 0 31 2 *"} {
		_, _, err := CronParse(expr, 0, 2, 0)
		if err == nil {
			t.Fatalf("cron %q harus ditolak", expr)
		}
		ce, ok := err.(*CodedError)
		if !ok || ce.Code != "VALIDATION_FAILED" {
			t.Fatalf("cron %q harus VALIDATION_FAILED: %v", expr, err)
		}
	}
}

func TestCronTimezoneOffset(t *testing.T) {
	// Referensi 2026-12-06 00:00 UTC; zona +07:00 (Asia/Jakarta) = 07:00 lokal.
	// "0 9 * * *" dalam zona +7 → 09:00 lokal = 02:00 UTC.
	ref := time.Date(2026, 12, 6, 0, 0, 0, 0, time.UTC).UnixMilli()
	out, _, err := CronParse("0 9 * * *", ref, 1, 420)
	if err != nil {
		t.Fatalf("cron gagal: %v", err)
	}
	var parsed struct {
		NextRuns []int64 `json:"nextRuns"`
	}
	_ = json.Unmarshal(out, &parsed)
	first := time.UnixMilli(parsed.NextRuns[0]).UTC()
	if first.Hour() != 2 || first.Day() != 6 {
		t.Fatalf("09:00 +07:00 harus 02:00 UTC, dapat %v", first)
	}
}

// --- #54 cURL ---

const curlSample = "curl -X POST 'https://api.contoh.id/v1/data' \\\n" +
	"  -H 'Content-Type: application/json' \\\n" +
	"  -H \"Authorization: Bearer abc\" \\\n" +
	"  -d '{\"a\":\"b\"}' \\\n" +
	"  -u user:pass"

func TestCurlConvertBasic(t *testing.T) {
	out, meta, err := ConvertCurl([]byte(curlSample))
	if err != nil {
		t.Fatalf("curl gagal: %v", err)
	}
	var parsed struct {
		Fetch  string `json:"fetch"`
		Go     string `json:"go"`
		Method string `json:"method"`
		URL    string `json:"url"`
	}
	if err := json.Unmarshal(out, &parsed); err != nil {
		t.Fatalf("output curl harus JSON: %v", err)
	}
	if parsed.Method != "POST" || parsed.URL != "https://api.contoh.id/v1/data" {
		t.Fatalf("method/url salah: %+v", parsed)
	}
	if !strings.Contains(parsed.Fetch, `fetch("https://api.contoh.id/v1/data"`) {
		t.Fatalf("fetch harus memanggil URL:\n%s", parsed.Fetch)
	}
	if !strings.Contains(parsed.Fetch, `btoa("user:pass")`) {
		t.Fatalf("fetch harus Basic auth via btoa:\n%s", parsed.Fetch)
	}
	if !strings.Contains(parsed.Fetch, `"Content-Type": "application/json"`) {
		t.Fatalf("fetch harus membawa header:\n%s", parsed.Fetch)
	}
	if !strings.Contains(parsed.Go, `http.NewRequest("POST", "https://api.contoh.id/v1/data", body)`) {
		t.Fatalf("go harus NewRequest POST:\n%s", parsed.Go)
	}
	if !strings.Contains(parsed.Go, `req.SetBasicAuth("user", "pass")`) {
		t.Fatalf("go harus SetBasicAuth:\n%s", parsed.Go)
	}
	if meta["headers"] != 2 {
		t.Fatalf("header harus 2: %+v", meta)
	}
	// Kode Go hasil harus bisa di-parse (uji sintaks via go/parser).
	fset := token.NewFileSet()
	if _, err := parser.ParseFile(fset, "main.go", parsed.Go, 0); err != nil {
		t.Fatalf("kode Go hasil tidak valid: %v\n%s", err, parsed.Go)
	}
}

func TestCurlNestedQuotes(t *testing.T) {
	// Kutip bersarang + ANSI-C $'...' + line continuation.
	cmd := "curl -X POST https://x.id/a -d $'line1\\nline2' -H 'X-Note: it'\"'\"'s ok'"
	_, _, err := ConvertCurl([]byte(cmd))
	if err != nil {
		t.Fatalf("kutip bersarang gagal: %v", err)
	}
	// Data dengan newline dari $'...' harus sampai ke body.
	out, _, _ := ConvertCurl([]byte(cmd))
	var parsed struct {
		Fetch string `json:"fetch"`
	}
	_ = json.Unmarshal(out, &parsed)
	if !strings.Contains(parsed.Fetch, `line1\nline2`) {
		t.Fatalf("escape ANSI-C harus jadi newline di body:\n%s", parsed.Fetch)
	}
}

func TestCurlGetAndForm(t *testing.T) {
	out, _, err := ConvertCurl([]byte(`curl -G https://x.id/search -d "q=hello world" -d "page=2"`))
	if err != nil {
		t.Fatalf("curl -G gagal: %v", err)
	}
	var parsed struct {
		URL string `json:"url"`
	}
	_ = json.Unmarshal(out, &parsed)
	if !strings.Contains(parsed.URL, "q=hello+world") || !strings.Contains(parsed.URL, "page=2") {
		t.Fatalf("-G harus memindahkan data ke query: %s", parsed.URL)
	}
	out2, _, err := ConvertCurl([]byte(`curl https://x.id/up -F "name=Ara" -F "avatar=@foto.png"`))
	if err != nil {
		t.Fatalf("curl -F gagal: %v", err)
	}
	var p2 struct {
		Fetch string `json:"fetch"`
		Go    string `json:"go"`
	}
	_ = json.Unmarshal(out2, &p2)
	if !strings.Contains(p2.Fetch, "new FormData()") || !strings.Contains(p2.Fetch, `form.append("name", "Ara")`) {
		t.Fatalf("fetch form salah:\n%s", p2.Fetch)
	}
	if !strings.Contains(p2.Go, "multipart.NewWriter") {
		t.Fatalf("go form harus multipart:\n%s", p2.Go)
	}
}

func TestCurlErrorsAndWarnings(t *testing.T) {
	if _, _, err := ConvertCurl([]byte("wget https://x.id/")); err == nil {
		t.Fatal("bukan curl harus ditolak")
	}
	if _, _, err := ConvertCurl([]byte("curl -H 'tidak ditutup https://x.id/")); err == nil {
		t.Fatal("kutip tidak ditutup harus ditolak")
	}
	out, meta, err := ConvertCurl([]byte("curl https://x.id/ --unknown-flag -Z"))
	if err != nil {
		t.Fatalf("flag tak dikenal harus jadi warning, bukan error: %v", err)
	}
	if meta["warnings"] != 2 {
		t.Fatalf("harus 2 warning: %+v", meta)
	}
	var parsed struct {
		Warnings []string `json:"warnings"`
	}
	_ = json.Unmarshal(out, &parsed)
	if len(parsed.Warnings) != 2 {
		t.Fatalf("warnings harus 2: %+v", parsed.Warnings)
	}
}
