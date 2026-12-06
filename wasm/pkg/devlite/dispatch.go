package devlite

import (
	"bytes"
	"encoding/json/v2"
)

// Dispatch merutekan satu aksi dev-lite ke handler-nya.
// Mengembalikan (output, metaJSON, error). Error terstruktur dikembalikan
// sebagai *CodedError (Error()-nya JSON) agar diagnostics sampai ke UI.
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseOptions(optionsJSON)
	switch action {
	case "json-format":
		fo := FormatOptions{
			Indent:             optInt(opts, "indent", 2),
			Minify:             optBool(opts, "minify", false),
			AllowDuplicateKeys: optBool(opts, "allowDuplicateKeys", false),
			Tab:                optBool(opts, "tab", false),
		}
		out, meta, err := FormatJSON(input, fo)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "json-validate":
		meta, err := ValidateJSON(input, optBool(opts, "allowDuplicateKeys", false))
		if err != nil {
			return nil, "", err
		}
		return []byte{}, metaJSON(nil, meta), nil
	case "jsonpath-query":
		matches, err := QueryJSONPath(input, optString(opts, "query", "$"))
		if err != nil {
			return nil, "", err
		}
		out, err := json.Marshal(matches)
		if err != nil {
			return nil, "", &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
		}
		return out, metaJSON(nil, map[string]any{"count": len(matches)}), nil
	case "json-to-go":
		t, err := InferJSON(input)
		if err != nil {
			return nil, "", err
		}
		code := RenderGo(t, GoOptions{
			PackageName: optString(opts, "packageName", "main"),
			RootName:    optString(opts, "rootName", "Root"),
			Nested:      optBool(opts, "nested", false),
		})
		return []byte(code), metaJSON(nil, map[string]any{
			"structs": countGoStructs(code),
			"lines":   bytes.Count([]byte(code), []byte("\n")) + 1,
			"bytes":   len(code),
		}), nil
	case "json-to-ts-zod":
		t, err := InferJSON(input)
		if err != nil {
			return nil, "", err
		}
		code := RenderTS(t, TSOptions{
			RootName: optString(opts, "rootName", "Root"),
			Mode:     optString(opts, "mode", "interface"),
		})
		return []byte(code), metaJSON(nil, map[string]any{
			"lines": bytes.Count([]byte(code), []byte("\n")) + 1,
			"bytes": len(code),
		}), nil
	case "html-entities":
		out, count := HTMLEntities(string(input), optString(opts, "mode", "minimal"), optBool(opts, "encode", true))
		return []byte(out), metaJSON(nil, map[string]any{
			"count":     count,
			"encode":    optBool(opts, "encode", true),
			"inputLen":  len(input),
			"outputLen": len(out),
		}), nil
	case "json-to-csv":
		out, meta, err := JSONToCSV(input, optDelim(opts), optBool(opts, "header", true))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "csv-to-json":
		out, meta, err := CSVToJSON(input, optDelim(opts), optBool(opts, "hasHeader", true), optBool(opts, "infer", true))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "json-to-xml":
		out, meta, err := JSONToXML(input, optString(opts, "rootName", "root"), "  ")
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "xml-to-json":
		out, meta, err := XMLToJSON(input)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "text-diff":
		// Teks B lewat options.secondary (worker hanya membawa satu input).
		out, meta, err := DiffTextsJSON(string(input), optString(opts, "secondary", ""), optBool(opts, "ignoreWhitespace", false))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "cron-parse":
		out, meta, err := CronParse(string(input), optInt64(opts, "refMs", 0), optInt(opts, "count", 10), optInt(opts, "tzOffsetMin", 0))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "curl-convert":
		out, meta, err := ConvertCurl(input)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "regex-re2":
		// Pola + flags lewat options; replaceMode=true mengembalikan teks
		// hasil replace, mode match mengembalikan JSON re2Result.
		out, meta, err := RegexRE2(input, optString(opts, "pattern", ""), optString(opts, "flags", ""), optString(opts, "replace", ""), optBool(opts, "replaceMode", false))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	default:
		return nil, "", &CodedError{Code: "INTERNAL_ERROR", Message: "aksi dev-lite tidak dikenal: " + action}
	}
}

func countGoStructs(code string) int {
	n := 0
	for _, line := range bytes.Split([]byte(code), []byte("\n")) {
		if bytes.HasPrefix(line, []byte("type ")) && bytes.Contains(line, []byte(" struct")) {
			n++
		}
	}
	return n
}

func parseOptions(s string) map[string]any {
	m := map[string]any{}
	if s == "" {
		return m
	}
	_ = json.Unmarshal([]byte(s), &m)
	return m
}

func optString(opts map[string]any, key, def string) string {
	if v, ok := opts[key].(string); ok {
		return v
	}
	return def
}

func optBool(opts map[string]any, key string, def bool) bool {
	if v, ok := opts[key].(bool); ok {
		return v
	}
	return def
}

func optInt(opts map[string]any, key string, def int) int {
	switch v := opts[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	}
	return def
}

func optInt64(opts map[string]any, key string, def int64) int64 {
	switch v := opts[key].(type) {
	case float64:
		return int64(v)
	case int:
		return int64(v)
	case int64:
		return v
	}
	return def
}

// optDelim membaca pemisah CSV dari options ("," / ";" / TAB).
func optDelim(opts map[string]any) rune {
	s := optString(opts, "delimiter", ",")
	if s == "" {
		return ','
	}
	return []rune(s)[0]
}
