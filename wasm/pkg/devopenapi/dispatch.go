package devopenapi

// Dispatch merutekan satu aksi dev-openapi ke handler-nya.
// Mengembalikan (output, metaJSON, error). Error terstruktur dikembalikan
// sebagai *CodedError (Error()-nya JSON) agar diagnostics sampai ke UI.
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	_ = optionsJSON // openapi-validate tidak memakai opsi
	switch action {
	case "openapi-validate":
		out, meta, err := ValidateOpenAPI(input)
		if err != nil {
			return nil, "", err
		}
		return out, metaJSON(nil, meta), nil
	default:
		return nil, "", &CodedError{Code: "INTERNAL_ERROR", Message: "aksi dev-openapi tidak dikenal: " + action}
	}
}
