package devlite

import (
	"strings"
	"testing"
)

func TestFormatJSONValid(t *testing.T) {
	out, meta, err := FormatJSON([]byte(`{"b":1,"a":[1,2,{"c":true}]}`), FormatOptions{Indent: 2})
	if err != nil {
		t.Fatalf("format gagal: %v", err)
	}
	want := "{\n  \"b\": 1,\n  \"a\": [\n    1,\n    2,\n    {\n      \"c\": true\n    }\n  ]\n}"
	if string(out) != want {
		t.Fatalf("output salah:\n%s", out)
	}
	if meta["keys"] != 3 || meta["topKind"] != "object" || meta["lines"] != 10 {
		t.Fatalf("meta salah: %+v", meta)
	}
}

func TestFormatJSONMinify(t *testing.T) {
	out, _, err := FormatJSON([]byte("{ \"a\" : 1 , \"b\" : [ 2 , 3 ] }"), FormatOptions{Indent: 2, Minify: true})
	if err != nil {
		t.Fatalf("minify gagal: %v", err)
	}
	if string(out) != `{"a":1,"b":[2,3]}` {
		t.Fatalf("minify salah: %s", out)
	}
}

func TestFormatJSONTabIndent(t *testing.T) {
	out, _, err := FormatJSON([]byte(`{"a":1,"b":{"c":2}}`), FormatOptions{Indent: 2, Tab: true})
	if err != nil {
		t.Fatalf("format tab gagal: %v", err)
	}
	if string(out) != "{\n\t\"a\": 1,\n\t\"b\": {\n\t\t\"c\": 2\n\t}\n}" {
		t.Fatalf("indent tab salah: %q", out)
	}
}

func TestFormatJSONDuplicateStrict(t *testing.T) {
	_, _, err := FormatJSON([]byte("{\n  \"a\": 1,\n  \"a\": 2\n}"), FormatOptions{Indent: 2})
	if err == nil {
		t.Fatal("mode ketat harus menolak duplicate keys")
	}
	ce, ok := err.(*CodedError)
	if !ok || ce.Code != "SYNTAX_ERROR" {
		t.Fatalf("error harus CodedError SYNTAX_ERROR, dapat %T %v", err, err)
	}
	if len(ce.Diagnostics) != 1 {
		t.Fatalf("harus ada 1 diagnostic, dapat %+v", ce.Diagnostics)
	}
	d := ce.Diagnostics[0]
	if d.Line != 3 || d.Column != 3 {
		t.Fatalf("posisi duplicate salah: baris %d kolom %d (mau 3,3)", d.Line, d.Column)
	}
	if d.Path != "/a" || !strings.Contains(d.Message, `"a"`) {
		t.Fatalf("diagnostic harus menyebut kunci /a: %+v", d)
	}
}

func TestFormatJSONDuplicateLoose(t *testing.T) {
	out, _, err := FormatJSON([]byte(`{"a":1,"a":2}`), FormatOptions{Indent: 2, AllowDuplicateKeys: true})
	if err != nil {
		t.Fatalf("mode longgar harus meloloskan duplicate keys: %v", err)
	}
	if !strings.Contains(string(out), `"a": 2`) {
		t.Fatalf("mode longgar harus mempertahankan kunci terakhir: %s", out)
	}
}

func TestFormatJSONSyntaxErrorPosition(t *testing.T) {
	_, _, err := FormatJSON([]byte("{\n  \"a\": 1,\n  \"b\": \n}"), FormatOptions{Indent: 2})
	if err == nil {
		t.Fatal("JSON rusak harus gagal")
	}
	ce := err.(*CodedError)
	d := ce.Diagnostics[0]
	if d.Line != 4 || d.Column != 1 {
		t.Fatalf("posisi error salah: baris %d kolom %d (mau 4,1)", d.Line, d.Column)
	}
	if d.Path != "/b" {
		t.Fatalf("path harus /b, dapat %q", d.Path)
	}
}

func TestFormatJSONInvalidUTF8(t *testing.T) {
	_, _, err := FormatJSON([]byte("{\"a\": \"\xff\"}"), FormatOptions{Indent: 2})
	if err == nil {
		t.Fatal("UTF-8 invalid harus ditolak")
	}
}

func TestFormatJSONEmpty(t *testing.T) {
	_, _, err := FormatJSON([]byte("   \n "), FormatOptions{Indent: 2})
	if err == nil {
		t.Fatal("input kosong harus gagal")
	}
}

func TestValidateJSON(t *testing.T) {
	meta, err := ValidateJSON([]byte(`{"a":1,"b":{"c":2}}`), false)
	if err != nil {
		t.Fatalf("validasi gagal: %v", err)
	}
	if meta["valid"] != true || meta["keys"] != 3 || meta["maxDepth"] != 2 {
		t.Fatalf("meta validasi salah: %+v", meta)
	}
	if _, err := ValidateJSON([]byte(`{"a":1,"a":2}`), false); err == nil {
		t.Fatal("validasi ketat harus menolak duplicate")
	}
	if _, err := ValidateJSON([]byte(`{"a":1,"a":2}`), true); err != nil {
		t.Fatalf("validasi longgar harus lolos: %v", err)
	}
}

func TestJSONPathRFC9535(t *testing.T) {
	doc := []byte(`{"store":{"book":[
		{"category":"reference","author":"Nigel Rees","title":"Sayings of the Century","price":8.95},
		{"category":"fiction","author":"Evelyn Waugh","title":"Sword of Honour","price":12.99},
		{"category":"fiction","author":"Herman Melville","title":"Moby Dick","isbn":"0-553-21311-3","price":8.99},
		{"category":"fiction","author":"J. R. R. Tolkien","title":"The Lord of the Rings","isbn":"0-395-19395-8","price":22.99}
	]}}`)
	matches, err := QueryJSONPath(doc, `$.store.book[?@.price < 10].title`)
	if err != nil {
		t.Fatalf("query gagal: %v", err)
	}
	if len(matches) != 2 {
		t.Fatalf("mau 2 hasil, dapat %d: %+v", len(matches), matches)
	}
	if matches[0].Path != `$['store']['book'][0]['title']` || string(matches[0].Value) != `"Sayings of the Century"` {
		t.Fatalf("hasil 0 salah: %+v", matches[0])
	}
	if matches[1].Path != `$['store']['book'][2]['title']` || string(matches[1].Value) != `"Moby Dick"` {
		t.Fatalf("hasil 1 salah: %+v", matches[1])
	}
}

func TestJSONPathInvalidQuery(t *testing.T) {
	_, err := QueryJSONPath([]byte(`{"a":1}`), `$.a[`)
	if err == nil {
		t.Fatal("kueri rusak harus gagal")
	}
	if ce, ok := err.(*CodedError); !ok || ce.Code != "SYNTAX_ERROR" {
		t.Fatalf("harus CodedError SYNTAX_ERROR: %T %v", err, err)
	}
}

func TestJSONPathNoMatch(t *testing.T) {
	matches, err := QueryJSONPath([]byte(`{"a":1}`), `$.b`)
	if err != nil {
		t.Fatalf("query tanpa hasil tidak boleh error: %v", err)
	}
	if len(matches) != 0 {
		t.Fatalf("mau 0 hasil, dapat %+v", matches)
	}
}

func TestLineCol(t *testing.T) {
	input := []byte("ab\ncdé\nx")
	line, col := LineCol(input, 5)
	if line != 2 || col != 3 {
		t.Fatalf("LineCol(5) = %d,%d (mau 2,3)", line, col)
	}
	line, col = LineCol(input, 8)
	if line != 3 || col != 1 {
		t.Fatalf("LineCol(8) = %d,%d (mau 3,1)", line, col)
	}
}
