package devschema

import (
	"bytes"
	"encoding/json/v2"
	"encoding/json/jsontext"
	"errors"
	"fmt"
	"strings"

	"github.com/pelletier/go-toml/v2"
)

// JSONToTOML mengubah JSON menjadi TOML v1.1.0. TOML tidak mengenal null
// dan tidak mengenal array di tingkat atas — keduanya ditolak eksplisit.
func JSONToTOML(input []byte) ([]byte, map[string]any, error) {
	var v any
	if err := json.Unmarshal(input, &v); err != nil {
		return nil, nil, jsonSyntaxError(input, err)
	}
	v = normalizeJSONNumbers(v)
	obj, ok := v.(map[string]any)
	if !ok {
		return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: "TOML butuh objek JSON di tingkat atas, bukan array atau nilai tunggal"}
	}
	if err := rejectNulls(obj, ""); err != nil {
		return nil, nil, err
	}
	out, err := toml.Marshal(obj)
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: "gagal menulis TOML: " + err.Error()}
	}
	return out, map[string]any{"lines": bytes.Count(out, []byte("\n"))}, nil
}

// rejectNulls menolak nilai null di mana pun (TOML v1.1.0 tidak punya null).
func rejectNulls(v any, path string) error {
	switch t := v.(type) {
	case nil:
		label := path
		if label == "" {
			label = "nilai tingkat atas"
		}
		return &CodedError{
			Code:    "VALIDATION_FAILED",
			Message: fmt.Sprintf("nilai null di %q tidak bisa diwakili TOML (TOML tidak mengenal null)", label),
			Diagnostics: []Diagnostic{
				{Severity: "error", Path: path, Message: "nilai null tidak bisa diwakili TOML"},
			},
		}
	case map[string]any:
		for k, val := range t {
			if err := rejectNulls(val, path+"/"+escapePointer(k)); err != nil {
				return err
			}
		}
	case []any:
		for i, item := range t {
			if err := rejectNulls(item, fmt.Sprintf("%s/%d", path, i)); err != nil {
				return err
			}
		}
	}
	return nil
}

// TOMLToJSON mengubah TOML menjadi JSON (indent 2). DecodeError
// diterjemahkan ke baris/kolom agar bisa diklik ke baris di editor.
func TOMLToJSON(input []byte) ([]byte, map[string]any, error) {
	var v any
	if err := toml.Unmarshal(input, &v); err != nil {
		return nil, nil, tomlError(err)
	}
	out, err := json.Marshal(v, jsontext.WithIndent("  "))
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: "gagal menulis JSON: " + err.Error()}
	}
	return out, map[string]any{"lines": bytes.Count(out, []byte("\n")) + 1}, nil
}

// tomlError mengubah error go-toml menjadi CodedError. DecodeError
// membawa Position() (baris, kolom) + String() yang manusiawi.
func tomlError(err error) error {
	var de *toml.DecodeError
	if errors.As(err, &de) {
		row, col := de.Position()
		msg := strings.TrimSpace(de.String())
		// String() menyertakan konteks multi-baris ("... | ..."); baris
		// pertama adalah pesan ringkas untuk daftar diagnostik.
		short := msg
		if i := strings.IndexByte(msg, '\n'); i >= 0 {
			short = strings.TrimSpace(msg[:i])
		}
		return &CodedError{
			Code:    "SYNTAX_ERROR",
			Message: short,
			Diagnostics: []Diagnostic{
				{Severity: "error", Line: row, Column: col, Message: short},
			},
		}
	}
	return &CodedError{Code: "SYNTAX_ERROR", Message: err.Error()}
}
