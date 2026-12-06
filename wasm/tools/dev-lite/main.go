// Entrypoint dev-lite.wasm (TinyGo) — satu modul domain untuk semua tool
// Tier-1 Kategori 3. Dispatcher __devLiteExec merutekan berdasarkan nama
// aksi (lihat devlite.Dispatch). Jangan campur dengan glue Go standar.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/devlite"
)

func wrap(action, mime string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := devlite.Dispatch(action, input, optionsJSON)
		return out, mime, meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__devLiteExec", map[string]bridge.DHandler{
		"json-format":    wrap("json-format", "application/json"),
		"json-validate":  wrap("json-validate", "application/json"),
		"jsonpath-query": wrap("jsonpath-query", "application/json"),
		"json-to-go":     wrap("json-to-go", "text/plain"),
		"json-to-ts-zod": wrap("json-to-ts-zod", "text/plain"),
		"html-entities":  wrap("html-entities", "text/plain"),
	})
	bridge.Wait()
}
