package main

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

// Catatan ukuran: tool TinyGo menghindari encoding/json dan fmt karena keduanya
// menarik reflect dan membengkakkan .wasm dari ~190 KB menjadi >1 MB.
// Opsi boolean sederhana dibaca langsung dari string JSON-nya.
func main() {
	bridge.Register(func(input []byte, optionsJSON string) ([]byte, string, error) {
		compact := strings.ReplaceAll(optionsJSON, " ", "")
		uppercase := strings.Contains(compact, `"uppercase":true`)
		sum := sha256.Sum256(input)
		digest := hex.EncodeToString(sum[:])
		if uppercase {
			digest = strings.ToUpper(digest)
		}
		return []byte(digest), "text/plain; charset=utf-8", nil
	})
	bridge.Wait()
}
