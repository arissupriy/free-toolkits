// Entrypoint dev-openapi.wasm (Go standar) — modul domain khusus #55
// OpenAPI / Swagger Validator (Kategori 3). Dipisah dari dev-schema
// karena libopenapi terlalu besar untuk satu modul (keputusan Aris
// 2026-12-06, Delta 16). Dispatcher __devOpenApiExec merutekan
// berdasarkan nama aksi (lihat devopenapi.Dispatch). Jangan campur dengan
// glue TinyGo.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/devopenapi"
)

func wrap(action, mime string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := devopenapi.Dispatch(action, input, optionsJSON)
		return out, mime, meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__devOpenApiExec", map[string]bridge.DHandler{
		"openapi-validate": wrap("openapi-validate", "application/json"),
	})
	bridge.Wait()
}
