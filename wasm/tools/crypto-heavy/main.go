// Entrypoint crypto-heavy.wasm (TinyGo) — modul domain Kategori 4
// (#67 X.509/CSR, #69 SSH). Dispatcher __cryptoHeavyExec
// merutekan berdasarkan nama aksi (lihat cryptoheavy.Dispatch).
// #61 PQC pindah ke Tier-3 JS (@noble/post-quantum) — delta 04-19:
// kode FIPS ML-DSA Go tidak bisa diproses wasm-opt di VM build.
// Glue TinyGo, jangan campur dengan glue Go standar.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/cryptoheavy"
)

func wrap(action string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := cryptoheavy.Dispatch(action, input, optionsJSON)
		return out, "application/json", meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__cryptoHeavyExec", map[string]bridge.DHandler{
		"x509-decode": wrap("x509-decode"),
		"ssh-inspect": wrap("ssh-inspect"),
	})
	bridge.Wait()
}
