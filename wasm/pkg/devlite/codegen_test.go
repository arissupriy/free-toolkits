package devlite

import (
	"strings"
	"testing"
)

const heteroDoc = `[{"id":1,"name":"A"},{"id":2,"name":null}]`

func TestCodegenHeterogeneousArray(t *testing.T) {
	typ, err := InferJSON([]byte(heteroDoc))
	if err != nil {
		t.Fatalf("infer gagal: %v", err)
	}
	if typ.Kind != "array" || typ.Elem.Kind != "object" {
		t.Fatalf("mau array of object, dapat %+v", typ)
	}
	name := findField(typ.Elem, "name")
	if name == nil {
		t.Fatal("field name hilang")
	}
	if !name.Type.Nullable {
		t.Fatal("field name harus nullable (elemen kedua null)")
	}
	if name.Optional {
		t.Fatal("field name ada di semua elemen, tidak boleh optional")
	}
	id := findField(typ.Elem, "id")
	if id == nil || id.Type.Kind != "int" {
		t.Fatalf("field id harus int: %+v", id)
	}
}

func TestCodegenGoStruct(t *testing.T) {
	typ, _ := InferJSON([]byte(heteroDoc))
	code := RenderGo(typ, GoOptions{PackageName: "main", RootName: "User"})
	// Root berupa array -> type User []struct{...} dengan field nullable.
	if !strings.Contains(code, "type User []struct") {
		t.Fatalf("root array harus jadi []struct: \n%s", code)
	}
	if !strings.Contains(code, "Name *string `json:\"name,omitempty\"`") {
		t.Fatalf("field Name harus *string omitempty: \n%s", code)
	}
	if !strings.Contains(code, "ID int64 `json:\"id\"`") {
		t.Fatalf("field id harus ID int64: \n%s", code)
	}
}

func TestCodegenGoNested(t *testing.T) {
	typ, _ := InferJSON([]byte(`{"user":{"name":"A","addr":{"city":"Jakarta"}},"tags":["x"]}`))
	code := RenderGo(typ, GoOptions{PackageName: "main", RootName: "Root", Nested: true})
	if !strings.Contains(code, "type Root struct") || !strings.Contains(code, "type User struct") || !strings.Contains(code, "type Addr struct") {
		t.Fatalf("mode nested harus memecah struct: \n%s", code)
	}
	if !strings.Contains(code, "User User `json:\"user\"`") || !strings.Contains(code, "Addr Addr `json:\"addr\"`") {
		t.Fatalf("field nested harus merujuk tipe bernama: \n%s", code)
	}
}

func TestCodegenGoIdentifiers(t *testing.T) {
	if got := pascalCase("2fa-enabled"); got != "Field2faEnabled" {
		t.Fatalf("2fa-enabled -> %q", got)
	}
	if got := pascalCase("type"); got != "Type" {
		t.Fatalf("type -> %q", got)
	}
	if got := pascalCase("userID"); got != "UserID" {
		t.Fatalf("userID -> %q", got)
	}
	if got := pascalCase("url"); got != "URL" {
		t.Fatalf("url -> %q", got)
	}
	if got := pascalCase("http_status"); got != "HTTPStatus" {
		t.Fatalf("http_status -> %q", got)
	}
}

func TestCodegenTSInterface(t *testing.T) {
	typ, _ := InferJSON([]byte(`{"id":1,"name":null,"email":"a@b.c"}`))
	code := RenderTS(typ, TSOptions{RootName: "User", Mode: "interface"})
	if !strings.Contains(code, "export interface User") {
		t.Fatalf("harus ada export interface User: \n%s", code)
	}
	// name murni null di sampel -> tipe null (jujur: tidak ada bukti string).
	if !strings.Contains(code, "name: null;") {
		t.Fatalf("field name murni null harus bertipe null: \n%s", code)
	}
	if !strings.Contains(code, "id: number;") {
		t.Fatalf("field id harus number: \n%s", code)
	}
}

func TestCodegenTSArrayRoot(t *testing.T) {
	typ, _ := InferJSON([]byte(heteroDoc))
	code := RenderTS(typ, TSOptions{RootName: "User", Mode: "interface"})
	// Root array tidak bisa interface -> jatuh ke type alias.
	if !strings.Contains(code, "export type User = {") || !strings.Contains(code, "}[];") {
		t.Fatalf("root array harus jadi type alias array: \n%s", code)
	}
	if !strings.Contains(code, "name: string | null;") {
		t.Fatalf("field name harus nullable: \n%s", code)
	}
}

func TestCodegenTSZod(t *testing.T) {
	typ, _ := InferJSON([]byte(heteroDoc))
	code := RenderTS(typ, TSOptions{RootName: "User", Mode: "zod"})
	if !strings.Contains(code, `import { z } from "zod";`) {
		t.Fatalf("harus import zod: \n%s", code)
	}
	if !strings.Contains(code, "name: z.string().nullable(),") {
		t.Fatalf("field name harus z.string().nullable(): \n%s", code)
	}
	if !strings.Contains(code, "export type User = z.infer<typeof UserSchema>;") {
		t.Fatalf("harus ada z.infer: \n%s", code)
	}
	// Field yang hilang di satu elemen dan null di elemen lain -> null + optional.
	typ2, _ := InferJSON([]byte(`[{"id":1},{"id":2,"name":null}]`))
	code2 := RenderTS(typ2, TSOptions{RootName: "User", Mode: "zod"})
	if !strings.Contains(code2, "name: z.null().optional(),") {
		t.Fatalf("field hilang+null harus z.null().optional(): \n%s", code2)
	}
	typ3, _ := InferJSON([]byte(`{"id":1}`))
	code3 := RenderTS(typ3, TSOptions{RootName: "User", Mode: "interface"})
	if !strings.Contains(code3, "export interface User") {
		t.Fatalf("root objek harus interface: \n%s", code3)
	}
}

func TestCodegenTSQuotedField(t *testing.T) {
	typ, _ := InferJSON([]byte(`{"2fa-enabled":true}`))
	code := RenderTS(typ, TSOptions{RootName: "Root", Mode: "interface"})
	if !strings.Contains(code, `"2fa-enabled": boolean;`) {
		t.Fatalf("field ilegal harus dikutip: \n%s", code)
	}
}

func TestCodegenIntFloat(t *testing.T) {
	typ, _ := InferJSON([]byte(`{"a":1,"b":1.5,"c":[1,"x"]}`))
	if findField(typ, "a").Type.Kind != "int" {
		t.Fatal("1 harus int")
	}
	if findField(typ, "b").Type.Kind != "float" {
		t.Fatal("1.5 harus float")
	}
	if findField(typ, "c").Type.Elem.Kind != "any" {
		t.Fatal("[1,\"x\"] harus any")
	}
}

func TestCodegenEmptyArray(t *testing.T) {
	typ, _ := InferJSON([]byte(`{"items":[]}`))
	if findField(typ, "items").Type.Elem.Kind != "any" {
		t.Fatal("array kosong harus any")
	}
}

func TestCodegenInvalidJSON(t *testing.T) {
	if _, err := InferJSON([]byte(`{"a":}`)); err == nil {
		t.Fatal("JSON rusak harus gagal")
	}
	if _, err := InferJSON([]byte(`{"a":1} {"b":2}`)); err == nil {
		t.Fatal("konten berlebih harus gagal")
	}
}

func TestHTMLEntitiesEncodeMinimal(t *testing.T) {
	out, n := HTMLEntities(`<a href="x">&'`, "minimal", true)
	// html.EscapeString Go memakai &#34; dan &#39; (bukan &quot;/&apos;).
	if out != `&lt;a href=&#34;x&#34;&gt;&amp;&#39;` {
		t.Fatalf("encode minimal salah: %s", out)
	}
	if n != 6 {
		t.Fatalf("jumlah diganti harus 6, dapat %d", n)
	}
}

func TestHTMLEntitiesEncodeAll(t *testing.T) {
	out, n := HTMLEntities(`café <b>`, "all", true)
	if out != `caf&#xE9; &lt;b&gt;` {
		t.Fatalf("encode all salah: %s", out)
	}
	if n != 3 {
		t.Fatalf("jumlah diganti harus 3, dapat %d", n)
	}
}

func TestHTMLEntitiesDecode(t *testing.T) {
	out, n := HTMLEntities(`&#x1F600; &copy; &lt;tag&gt; &#65;`, "minimal", false)
	if out != "😀 © <tag> A" {
		t.Fatalf("decode salah: %s", out)
	}
	if n != 5 {
		t.Fatalf("jumlah entitas harus 5, dapat %d", n)
	}
}

func TestDispatchUnknownAction(t *testing.T) {
	_, _, err := Dispatch("nope", []byte(`{}`), "")
	if err == nil {
		t.Fatal("aksi tak dikenal harus gagal")
	}
	if ce, ok := err.(*CodedError); !ok || ce.Code != "INTERNAL_ERROR" {
		t.Fatalf("harus CodedError INTERNAL_ERROR: %T %v", err, err)
	}
}

func TestDispatchJSONFormat(t *testing.T) {
	out, meta, err := Dispatch("json-format", []byte(`{"a":1}`), `{"indent":4}`)
	if err != nil {
		t.Fatalf("dispatch format gagal: %v", err)
	}
	if string(out) != "{\n    \"a\": 1\n}" {
		t.Fatalf("output dispatch salah: %s", out)
	}
	if !strings.Contains(meta, `"keys":1`) {
		t.Fatalf("meta harus memuat keys: %s", meta)
	}
}
