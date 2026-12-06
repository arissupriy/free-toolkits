//go:build !tinygo

package devlite

import (
	"go/parser"
	"go/token"
	"testing"
)

// Pemeriksaan go/parser hanya jalan di go test (bukan tinygo test):
// go/parser tidak didukung penuh di TinyGo.
func TestCodegenGoParses(t *testing.T) {
	typ, err := InferJSON([]byte(`[{"id":1,"name":"A"},{"id":2,"name":null,"extra":{"x":[1,2]}}]`))
	if err != nil {
		t.Fatalf("infer gagal: %v", err)
	}
	for _, nested := range []bool{false, true} {
		code := RenderGo(typ, GoOptions{PackageName: "main", RootName: "User", Nested: nested})
		fset := token.NewFileSet()
		if _, err := parser.ParseFile(fset, "gen.go", code, 0); err != nil {
			t.Fatalf("output Go tidak bisa di-parse (nested=%v): %v\n%s", nested, err, code)
		}
	}
}
