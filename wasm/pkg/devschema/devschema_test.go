// Tes devschema — logika murni Tier-2 Kategori 3 (go test -race).
// Kasus mengikat dari konsep §7 Sprint DEV-4 + plan-dev.md.
package devschema

import (
	"encoding/json/v2"
	"reflect"
	"strings"
	"testing"
)

func mustOK(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

// mustErr mengambil error dari hasil Dispatch (output + meta diabaikan).
func mustErr(_ []byte, _ string, err error) error { return err }

func marshalStringMap(m map[string]string) (string, error) {
	b, err := json.Marshal(m)
	return string(b), err
}

func mustCoded(t *testing.T, err error, code string) *CodedError {
	t.Helper()
	if err == nil {
		t.Fatalf("expected error with code %s, got nil", code)
	}
	ce, ok := err.(*CodedError)
	if !ok {
		t.Fatalf("expected *CodedError, got %T (%v)", err, err)
	}
	if ce.Code != code {
		t.Fatalf("expected code %s, got %s (%s)", code, ce.Code, ce.Message)
	}
	return ce
}

// --- #38 YAML ---

// jsonEqual membandingkan dua dokumen JSON secara struktural (abaikan
// spasi/indentasi output).
func jsonEqual(t *testing.T, got []byte, want string) {
	t.Helper()
	var g, w any
	if err := json.Unmarshal(got, &g); err != nil {
		t.Fatalf("output bukan JSON valid: %v (%s)", err, got)
	}
	if err := json.Unmarshal([]byte(want), &w); err != nil {
		t.Fatalf("want bukan JSON valid: %v", err)
	}
	// encoding/json/v2 TIDAK mengurutkan kunci map saat Marshal (urutan
	// iterasi map acak) — bandingkan struktur, bukan byte.
	if !reflect.DeepEqual(g, w) {
		t.Fatalf("JSON mismatch:\n got: %s\nwant: %s", got, want)
	}
}

func TestYAMLMultiDocToJSONArray(t *testing.T) {
	out, _, err := Dispatch("yaml-to-json", []byte("nama: Aris\n---\nnama: Budi\n"), "")
	mustOK(t, err)
	jsonEqual(t, out, `[{"nama":"Aris"},{"nama":"Budi"}]`)
}

func TestYAMLNumericKeyBecomesString(t *testing.T) {
	out, _, err := Dispatch("yaml-to-json", []byte("123: value\n"), "")
	mustOK(t, err)
	jsonEqual(t, out, `{"123":"value"}`)
}

func TestYAMLNaNInfRejected(t *testing.T) {
	for _, doc := range []string{"nilai: .nan\n", "nilai: .inf\n", "nilai: -.inf\n"} {
		_, _, err := Dispatch("yaml-to-json", []byte(doc), "")
		mustCoded(t, err, "VALIDATION_FAILED")
	}
}

func TestYAMLJSONRoundTripIndent(t *testing.T) {
	out, _, err := Dispatch("json-to-yaml", []byte(`{"a":{"b":[1,2]}}`), `{"indent":4}`)
	mustOK(t, err)
	if !strings.Contains(string(out), "    b:") {
		t.Fatalf("indent 4 not applied: %s", out)
	}
	out2, _, err := Dispatch("yaml-to-json", out, "")
	mustOK(t, err)
	jsonEqual(t, out2, `{"a":{"b":[1,2]}}`)
}

func TestYAMLDuplicateKeyRejected(t *testing.T) {
	_, _, err := Dispatch("yaml-to-json", []byte("a: 1\na: 2\n"), "")
	mustCoded(t, err, "SYNTAX_ERROR")
}

func TestYAMLSyntaxErrorHasLine(t *testing.T) {
	ce := mustCoded(t, mustErr(Dispatch("yaml-to-json", []byte("a: 1\nb: [unclosed\n"), "")), "SYNTAX_ERROR")
	if len(ce.Diagnostics) == 0 || ce.Diagnostics[0].Line == 0 {
		t.Fatalf("expected line diagnostic, got %+v", ce.Diagnostics)
	}
}

// --- #41 TOML ---

func TestTOMLRoundTrip(t *testing.T) {
	out, _, err := Dispatch("json-to-toml", []byte(`{"judul":"demo","angka":42,"aktif":true}`), "")
	mustOK(t, err)
	// go-toml memakai kutip tunggal bila memungkinkan; angka bulat tetap 42.
	if !strings.Contains(string(out), `judul = "demo"`) && !strings.Contains(string(out), `judul = 'demo'`) {
		t.Fatalf("toml output unexpected: %s", out)
	}
	if !strings.Contains(string(out), "angka = 42\n") {
		t.Fatalf("angka bulat harus tertulis 42, bukan 42.0: %s", out)
	}
	back, _, err := Dispatch("toml-to-json", out, "")
	mustOK(t, err)
	jsonEqual(t, back, `{"aktif":true,"angka":42,"judul":"demo"}`)
}

func TestTOMLDecodeErrorLineCol(t *testing.T) {
	ce := mustCoded(t, mustErr(Dispatch("toml-to-json", []byte("judul = 1\n[bad\n"), "")), "SYNTAX_ERROR")
	if len(ce.Diagnostics) == 0 || ce.Diagnostics[0].Line == 0 {
		t.Fatalf("expected line/col diagnostic, got %+v", ce.Diagnostics)
	}
}

func TestTOMLNullRejected(t *testing.T) {
	_, _, err := Dispatch("json-to-toml", []byte(`{"a":null}`), "")
	mustCoded(t, err, "VALIDATION_FAILED")
}

// --- #44 JSON Schema ---

const schemaSample = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["nama", "email"],
  "properties": {
    "nama": {"type": "string", "minLength": 1},
    "email": {"type": "string", "format": "email"},
    "umur": {"type": "integer", "minimum": 0}
  }
}`

func schemaOpts(schema string) string {
	// secondaryInput lewat options.secondary, seperti text-diff di devlite.
	b, _ := marshalStringMap(map[string]string{"secondary": schema})
	return b
}

func TestSchemaValidData(t *testing.T) {
	_, meta, err := Dispatch("json-schema-validate", []byte(`{"nama":"Aris","email":"aris@example.com","umur":30}`), schemaOpts(schemaSample))
	mustOK(t, err)
	if !strings.Contains(meta, `"valid":true`) {
		t.Fatalf("expected valid:true in meta: %s", meta)
	}
}

func TestSchemaInvalidDataErrorTree(t *testing.T) {
	ce := mustCoded(t, mustErr(Dispatch("json-schema-validate",
		[]byte("{\n  \"nama\": \"\",\n  \"email\": \"bukan-email\",\n  \"umur\": -1\n}"), schemaOpts(schemaSample))), "VALIDATION_FAILED")
	if len(ce.Diagnostics) < 3 {
		t.Fatalf("expected >=3 diagnostics, got %d: %+v", len(ce.Diagnostics), ce.Diagnostics)
	}
	paths := map[string]bool{}
	lines := map[string]int{}
	for _, d := range ce.Diagnostics {
		paths[d.Path] = true
		lines[d.Path] = d.Line
	}
	for _, want := range []string{"/nama", "/email", "/umur"} {
		if !paths[want] {
			t.Fatalf("missing diagnostic path %s in %+v", want, ce.Diagnostics)
		}
	}
	// Click-to-line: /email ada di baris 3, /umur di baris 4.
	if lines["/email"] != 3 || lines["/umur"] != 4 {
		t.Fatalf("expected /email line 3, /umur line 4, got %+v", lines)
	}
}

func TestLocateJSONPointerNested(t *testing.T) {
	data := []byte("{\n  \"a\": [\n    {\"b\": 1},\n    {\"b\": 2}\n  ]\n}")
	if off := locateJSONPointer(data, "/a/1/b"); off < 0 {
		t.Fatalf("pointer not found")
	} else {
		line, col := LineCol(data, off)
		if line != 4 || col != 11 {
			t.Fatalf("expected line 4 col 11, got %d:%d", line, col)
		}
	}
	if off := locateJSONPointer(data, "/tidak-ada"); off != -1 {
		t.Fatalf("expected -1 for missing pointer, got %d", off)
	}
}

func TestSchemaFormatEmailEnforced(t *testing.T) {
	// Tanpa AssertFormat, format di draft 2020-12 hanya anotasi.
	ce := mustCoded(t, mustErr(Dispatch("json-schema-validate",
		[]byte(`{"nama":"Aris","email":"bukan-email"}`), schemaOpts(schemaSample))), "VALIDATION_FAILED")
	found := false
	for _, d := range ce.Diagnostics {
		if d.Path == "/email" {
			found = true
		}
	}
	if !found {
		t.Fatalf("format email tidak ditegakkan: %+v", ce.Diagnostics)
	}
}

func TestSchemaDraft7(t *testing.T) {
	schema := `{"$schema": "http://json-schema.org/draft-07/schema#","type":"object","properties":{"id":{"type":"string","format":"uuid"}}}`
	_, _, err := Dispatch("json-schema-validate", []byte(`{"id":"550e8400-e29b-41d4-a716-446655440000"}`), schemaOpts(schema))
	mustOK(t, err)
	mustCoded(t, mustErr(Dispatch("json-schema-validate", []byte(`{"id":"bukan-uuid"}`), schemaOpts(schema))), "VALIDATION_FAILED")
}

func TestSchemaExternalRefRejected(t *testing.T) {
	schema := `{"type":"object","properties":{"a":{"$ref":"https://example.com/schema.json"}}}`
	ce := mustCoded(t, mustErr(Dispatch("json-schema-validate", []byte(`{"a":1}`), schemaOpts(schema))), "UNSUPPORTED_REMOTE_REF")
	_ = ce
}

func TestSchemaDepthLimit(t *testing.T) {
	deep := strings.Repeat(`{"a":`, 120) + `1` + strings.Repeat(`}`, 120)
	_, _, err := Dispatch("json-schema-validate", []byte(deep), schemaOpts(`{"type":"object"}`))
	mustCoded(t, err, "VALIDATION_FAILED")
}

// --- #46 Minify ---

func TestMinifyHTMLCSSJS(t *testing.T) {
	cases := []struct {
		lang  string
		input string
	}{
		{"html", "<div  class=\"a\" >\n  <p> Halo </p>\n</div>"},
		{"css", "a  {\n  color :  #ff0000 ;\n  margin : 0 ;\n}"},
		{"js", "function  tambah( a , b ) {\n  return a + b ;\n}\n"},
	}
	for _, c := range cases {
		out, meta, err := Dispatch("code-minify", []byte(c.input), `{"language":"`+c.lang+`"}`)
		mustOK(t, err)
		if len(out) >= len(c.input) {
			t.Fatalf("%s: no byte reduction (%d -> %d): %s", c.lang, len(c.input), len(out), out)
		}
		if !strings.Contains(meta, `"savedBytes"`) || !strings.Contains(meta, `"savedPct"`) {
			t.Fatalf("%s: meta lacks savings: %s", c.lang, meta)
		}
	}
}

func TestMinifyUnknownLanguage(t *testing.T) {
	_, _, err := Dispatch("code-minify", []byte("x"), `{"language":"python"}`)
	mustCoded(t, err, "VALIDATION_FAILED")
}

func TestDispatchUnknownAction(t *testing.T) {
	_, _, err := Dispatch("tidak-ada", []byte("x"), "")
	mustCoded(t, err, "INTERNAL_ERROR")
}
