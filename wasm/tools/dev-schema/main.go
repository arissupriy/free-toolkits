// Entrypoint dev-schema.wasm (Go standar) — satu modul domain untuk
// semua tool Tier-2 Kategori 3. Dispatcher __devSchemaExec merutekan
// berdasarkan nama aksi (lihat devschema.Dispatch). Jangan campur dengan
// glue TinyGo.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/devschema"
)

func wrap(action, mime string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := devschema.Dispatch(action, input, optionsJSON)
		return out, mime, meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__devSchemaExec", map[string]bridge.DHandler{
		"json-to-yaml":         wrap("json-to-yaml", "text/plain"),
		"yaml-to-json":         wrap("yaml-to-json", "application/json"),
		"json-to-toml":         wrap("json-to-toml", "text/plain"),
		"toml-to-json":         wrap("toml-to-json", "application/json"),
		"json-schema-validate": wrap("json-schema-validate", "application/json"),
		"code-minify":          wrap("code-minify", "text/plain"),
		"openapi-validate":     wrap("openapi-validate", "application/json"),
	})
	bridge.Wait()
}
