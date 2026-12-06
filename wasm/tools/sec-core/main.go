// Entrypoint sec-core.wasm (Go standar) — satu modul domain untuk tool
// Tier-2 Kategori 12. Dispatcher __secCoreExec merutekan berdasarkan nama
// aksi (lihat seccore.Dispatch). Jangan campur dengan glue TinyGo.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/seccore"
)

func wrap(action string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := seccore.Dispatch(action, input, optionsJSON)
		return out, "application/json", meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__secCoreExec", map[string]bridge.DHandler{
		"har-audit":      wrap("har-audit"),
		"sbom-audit":     wrap("sbom-audit"),
		"lockfile-audit": wrap("lockfile-audit"),
		"x509-audit":     wrap("x509-audit"),
		"saml-inspect":   wrap("saml-inspect"),
	})
	bridge.Wait()
}
