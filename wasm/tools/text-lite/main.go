// Entrypoint text-lite.wasm (TinyGo) — modul domain Kategori 5
// Manipulasi Teks & Penulisan. Dispatcher __textLiteExec merutekan
// berdasarkan nama aksi (lihat textlite.Dispatch). Glue TinyGo,
// jangan campur dengan glue Go standar.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/textlite"
)

func wrap(action string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := textlite.Dispatch(action, input, optionsJSON)
		return out, "application/json", meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__textLiteExec", map[string]bridge.DHandler{
		"extract":       wrap("extract"),
		"escape-codec":  wrap("escape-codec"),
		"lines-process": wrap("lines-process"),
		"re2-replace":   wrap("re2-replace"),
	})
	bridge.Wait()
}
