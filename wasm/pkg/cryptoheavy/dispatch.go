// Dispatcher cryptoheavy: merutekan aksi tool ke handler murni.
// Output selalu JSON (kontrak src/lib/crypto-pipeline/types.ts).
package cryptoheavy

import (
	"strconv"
)

// Dispatch menjalankan satu aksi dan mengembalikan (output JSON, meta JSON, error).
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	var out []byte
	var err error
	switch action {
	case "x509-decode":
		out, err = X509Decode(input)
	case "ssh-inspect":
		out, err = SSHInspect(input)
	default:
		return nil, "", internalError("Aksi tidak dikenal: " + action)
	}
	if err != nil {
		return nil, "", err
	}
	meta := `{"tool":` + quoteJSON(action) + `,"inputBytes":` + strconv.Itoa(len(input)) + `}`
	return out, meta, nil
}
