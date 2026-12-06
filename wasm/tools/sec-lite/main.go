// Entrypoint sec-lite.wasm (TinyGo) — satu modul domain untuk semua tool
// Tier-1 Kategori 12. Dispatcher __secLiteExec merutekan berdasarkan nama
// aksi (lihat seclite.Dispatch). Jangan campur dengan glue Go standar.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/seclite"
)

func wrap(action string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := seclite.Dispatch(action, input, optionsJSON)
		return out, "application/json", meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__secLiteExec", map[string]bridge.DHandler{
		"headers-audit":          wrap("headers-audit"),
		"cookie-audit":           wrap("cookie-audit"),
		"cors-check":             wrap("cors-check"),
		"sri-hash":               wrap("sri-hash"),
		"secret-scan":            wrap("secret-scan"),
		"pii-redact":             wrap("pii-redact"),
		"email-auth":             wrap("email-auth"),
		"security-txt-validate":  wrap("security-txt-validate"),
		"webserver-audit":        wrap("webserver-audit"),
		"dockerfile-audit":       wrap("dockerfile-audit"),
		"cvss-calc":              wrap("cvss-calc"),
	})
	bridge.Wait()
}
