package devlite

import (
	"fmt"
	"strings"
)

// GoOptions untuk aksi json-to-go.
type GoOptions struct {
	PackageName string `json:"packageName"`
	RootName    string `json:"rootName"`
	Nested      bool   `json:"nested"` // false = struct bersarang inline
}

// RenderGo menghasilkan kode struct Go dari AST tipe.
// int -> int64, float -> float64, nullable skalar -> pointer, field
// optional/nullable mendapat `omitempty`. Indentasi ditulis langsung
// (tanpa go/format agar aman di TinyGo).
func RenderGo(t *InferredType, opts GoOptions) string {
	pkg := opts.PackageName
	if pkg == "" {
		pkg = "main"
	}
	root := pascalCase(opts.RootName)
	if opts.RootName == "" {
		root = "Root"
	}
	var b strings.Builder
	b.WriteString("package " + pkg + "\n\n")
	if !opts.Nested {
		b.WriteString("type " + root + " " + goTypeInline(t, 0) + "\n")
		return b.String()
	}
	// Mode nested: satu pass penamaan (root dulu, lalu turunan sesuai
	// urutan penemuan; benturan nama diberi sufiks angka), lalu render.
	names := map[*InferredType]string{}
	used := map[string]bool{}
	defs := []*goStructDef{}
	assignGoNames(t, root, names, used, &defs)
	for _, d := range defs {
		b.WriteString("type " + d.Name + " struct {\n")
		for _, f := range d.Type.Fields {
			tag := f.Name
			if f.Optional || f.Type.Nullable {
				tag += ",omitempty"
			}
			b.WriteString("\t" + pascalCase(f.Name) + " " + goTypeNamed(f.Type, f.Name, false, names) + " `json:\"" + tag + "\"`\n")
		}
		b.WriteString("}\n\n")
	}
	return b.String()
}

type goStructDef struct {
	Name string
	Type *InferredType
}

// assignGoNames memberi nama unik untuk t dan semua tipe objek turunannya.
func assignGoNames(t *InferredType, want string, names map[*InferredType]string, used map[string]bool, defs *[]*goStructDef) {
	if t.Kind != "object" {
		return
	}
	if _, ok := names[t]; ok {
		return
	}
	name := want
	for i := 2; used[name]; i++ {
		name = fmt.Sprintf("%s%d", want, i)
	}
	used[name] = true
	names[t] = name
	*defs = append(*defs, &goStructDef{Name: name, Type: t})
	for _, f := range t.Fields {
		if f.Type.Kind == "object" {
			assignGoNames(f.Type, pascalCase(f.Name), names, used, defs)
		} else if f.Type.Kind == "array" && f.Type.Elem != nil && f.Type.Elem.Kind == "object" {
			assignGoNames(f.Type.Elem, pascalCase(f.Name)+"Item", names, used, defs)
		}
	}
}

// goTypeNamed merender tipe Go; objek dirujuk dengan nama struct-nya.
func goTypeNamed(t *InferredType, fieldName string, isElem bool, names map[*InferredType]string) string {
	switch t.Kind {
	case "string":
		if t.Nullable {
			return "*string"
		}
		return "string"
	case "int":
		if t.Nullable {
			return "*int64"
		}
		return "int64"
	case "float":
		if t.Nullable {
			return "*float64"
		}
		return "float64"
	case "bool":
		if t.Nullable {
			return "*bool"
		}
		return "bool"
	case "null", "any":
		return "any"
	case "array":
		return "[]" + goTypeNamed(t.Elem, fieldName, true, names)
	case "object":
		if n, ok := names[t]; ok {
			return n
		}
		return pascalCase(fieldName)
	}
	return "any"
}

// goTypeInline merender tipe Go inline (mode non-nested) dengan indentasi.
func goTypeInline(t *InferredType, depth int) string {
	switch t.Kind {
	case "string":
		if t.Nullable {
			return "*string"
		}
		return "string"
	case "int":
		if t.Nullable {
			return "*int64"
		}
		return "int64"
	case "float":
		if t.Nullable {
			return "*float64"
		}
		return "float64"
	case "bool":
		if t.Nullable {
			return "*bool"
		}
		return "bool"
	case "null", "any":
		return "any"
	case "array":
		return "[]" + goTypeInline(t.Elem, depth)
	case "object":
		if len(t.Fields) == 0 {
			return "struct{}"
		}
		var b strings.Builder
		ind := strings.Repeat("\t", depth+1)
		b.WriteString("struct {\n")
		for _, f := range t.Fields {
			tag := f.Name
			if f.Optional || f.Type.Nullable {
				tag += ",omitempty"
			}
			b.WriteString(ind + pascalCase(f.Name) + " " + goTypeInline(f.Type, depth+1) + " `json:\"" + tag + "\"`\n")
		}
		b.WriteString(strings.Repeat("\t", depth) + "}")
		return b.String()
	}
	return "any"
}
