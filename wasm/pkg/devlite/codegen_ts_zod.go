package devlite

import (
	"strings"
)

// TSOptions untuk aksi json-to-ts-zod.
// Mode: "interface" | "type" | "zod".
type TSOptions struct {
	RootName string `json:"rootName"`
	Mode     string `json:"mode"`
}

// RenderTS menghasilkan TypeScript interface/type atau skema Zod dari AST.
// int/float -> number, nullable -> `T | null`, optional -> `field?: T`.
// Objek bersarang ditulis inline (idiomatis untuk interface/type/Zod).
func RenderTS(t *InferredType, opts TSOptions) string {
	root := opts.RootName
	if root == "" {
		root = "Root"
	}
	// Sanitasi nama root: harus identifier TS yang valid.
	root = sanitizeTSIdent(root, "Root")
	switch opts.Mode {
	case "zod":
		var b strings.Builder
		b.WriteString("import { z } from \"zod\";\n\n")
		b.WriteString("export const " + root + "Schema = " + zodType(t, 0) + ";\n\n")
		b.WriteString("export type " + root + " = z.infer<typeof " + root + "Schema>;\n")
		return b.String()
	case "type":
		var b strings.Builder
		b.WriteString("export type " + root + " = " + tsType(t, 0) + ";\n")
		return b.String()
	default: // interface — hanya untuk root objek; array/skalar jatuh ke type alias.
		if t.Kind != "object" {
			var b strings.Builder
			b.WriteString("export type " + root + " = " + tsType(t, 0) + ";\n")
			return b.String()
		}
		var b strings.Builder
		b.WriteString("export interface " + root + " " + tsObjectBody(t, 0) + "\n")
		return b.String()
	}
}

func sanitizeTSIdent(name, fallback string) string {
	if name == "" {
		return fallback
	}
	var b strings.Builder
	for i, r := range name {
		ok := (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || r == '_' || r == '$' || (i > 0 && r >= '0' && r <= '9')
		if ok {
			b.WriteRune(r)
		}
	}
	if b.Len() == 0 {
		return fallback
	}
	return b.String()
}

// tsType merender tipe TS untuk satu nilai (objek -> literal inline).
func tsType(t *InferredType, depth int) string {
	switch t.Kind {
	case "string":
		return withNull("string", t.Nullable)
	case "int", "float":
		return withNull("number", t.Nullable)
	case "bool":
		return withNull("boolean", t.Nullable)
	case "null":
		return "null"
	case "any":
		return "unknown"
	case "array":
		inner := tsType(t.Elem, depth)
		if t.Nullable {
			return "(" + inner + "[] | null)"
		}
		return inner + "[]"
	case "object":
		return tsObjectBody(t, depth)
	}
	return "unknown"
}

func withNull(base string, nullable bool) string {
	if nullable {
		return base + " | null"
	}
	return base
}

// tsObjectBody merender badan objek `{ ... }` dengan indentasi.
func tsObjectBody(t *InferredType, depth int) string {
	if len(t.Fields) == 0 {
		return "{}"
	}
	var b strings.Builder
	ind := strings.Repeat("  ", depth+1)
	b.WriteString("{\n")
	for _, f := range t.Fields {
		opt := ""
		if f.Optional {
			opt = "?"
		}
		b.WriteString(ind + tsFieldName(f.Name) + opt + ": " + tsType(f.Type, depth+1) + ";\n")
	}
	b.WriteString(strings.Repeat("  ", depth) + "}")
	return b.String()
}

// zodType merender ekspresi Zod untuk satu nilai.
func zodType(t *InferredType, depth int) string {
	switch t.Kind {
	case "string":
		return zodWrap("z.string()", t)
	case "int", "float":
		return zodWrap("z.number()", t)
	case "bool":
		return zodWrap("z.boolean()", t)
	case "null":
		return "z.null()"
	case "any":
		return zodWrap("z.unknown()", t)
	case "array":
		return zodWrap("z.array("+zodType(t.Elem, depth)+")", t)
	case "object":
		if len(t.Fields) == 0 {
			return zodWrap("z.object({})", t)
		}
		var b strings.Builder
		ind := strings.Repeat("  ", depth+1)
		b.WriteString("z.object({\n")
		for _, f := range t.Fields {
			b.WriteString(ind + tsFieldName(f.Name) + ": " + zodField(f, depth+1) + ",\n")
		}
		b.WriteString(strings.Repeat("  ", depth) + "})")
		return zodWrap(b.String(), t)
	}
	return "z.unknown()"
}

// zodField merender satu field Zod: nullable/optional ditempel di akhir.
func zodField(f *InferredField, depth int) string {
	base := zodType(f.Type, depth)
	// zodType sudah menempel .nullable() untuk tipe nullable; optional
	// ditambah di sini.
	if f.Optional {
		return base + ".optional()"
	}
	return base
}

// zodWrap menempel .nullable() bila tipe nullable (kecuali null murni).
func zodWrap(base string, t *InferredType) string {
	if t.Nullable && t.Kind != "null" {
		return base + ".nullable()"
	}
	return base
}
