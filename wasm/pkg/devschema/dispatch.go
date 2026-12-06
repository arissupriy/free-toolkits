package devschema

// Dispatch merutekan satu aksi dev-schema ke handler-nya.
// Mengembalikan (output, metaJSON, error). Error terstruktur dikembalikan
// sebagai *CodedError (Error()-nya JSON) agar diagnostics sampai ke UI.
// Secondary input (mis. skema untuk json-schema-validate) lewat
// options["secondary"], mengikuti pola text-diff di devlite.
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseOptions(optionsJSON)
	switch action {
	case "json-to-yaml":
		out, meta, err := JSONToYAML(input, optInt(opts, "indent", 2))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "yaml-to-json":
		out, meta, err := YAMLToJSON(input, optInt(opts, "indent", 2))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "json-to-toml":
		out, meta, err := JSONToTOML(input)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "toml-to-json":
		out, meta, err := TOMLToJSON(input)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	case "json-schema-validate":
		meta, err := ValidateJSONSchema([]byte(optString(opts, "secondary", "")), input)
		if err != nil {
			return nil, "", err
		}
		return []byte{}, metaJSON(nil, meta), nil
	case "code-minify":
		out, meta, err := MinifyCode(input, optString(opts, "language", "html"))
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	default:
		return nil, "", &CodedError{Code: "INTERNAL_ERROR", Message: "aksi dev-schema tidak dikenal: " + action}
	}
}
