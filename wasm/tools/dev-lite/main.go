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
		"json-to-csv":    wrap("json-to-csv", "text/csv"),
		"csv-to-json":    wrap("csv-to-json", "application/json"),
		"json-to-xml":    wrap("json-to-xml", "application/xml"),
		"xml-to-json":    wrap("xml-to-json", "application/json"),
		"text-diff":      wrap("text-diff", "application/json"),
		"cron-parse":     wrap("cron-parse", "application/json"),
		"curl-convert":   wrap("curl-convert", "application/json"),
		"regex-re2":      wrap("regex-re2", "application/json"),
	})
	bridge.Wait()
}
