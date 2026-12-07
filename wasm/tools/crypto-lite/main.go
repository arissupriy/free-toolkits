// Entrypoint crypto-lite.wasm (TinyGo) — modul domain Kategori 4.
// Dispatcher __cryptoLiteExec merutekan berdasarkan nama aksi
// (lihat cryptolite.Dispatch). Glue TinyGo, jangan campur dengan
// glue Go standar.
package main

import (
	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/cryptolite"
)

func wrap(action string) bridge.DHandler {
	return func(input []byte, optionsJSON string) ([]byte, string, string, error) {
		out, meta, err := cryptolite.Dispatch(action, input, optionsJSON)
		return out, "application/json", meta, err
	}
}

func main() {
	bridge.RegisterDispatcher("__cryptoLiteExec", map[string]bridge.DHandler{
		"hash-all":           wrap("hash-all"),
		"hash-stream-init":   wrap("hash-stream-init"),
		"hash-stream-update": wrap("hash-stream-update"),
		"hash-stream-final":  wrap("hash-stream-final"),
		"hmac":               wrap("hmac"),
		"hmac-random-key":    wrap("hmac-random-key"),
		"base-codec":         wrap("base-codec"),
		"uuid-bulk":          wrap("uuid-bulk"),
		"aes-encrypt":        wrap("aes-encrypt"),
		"aes-decrypt":        wrap("aes-decrypt"),
		"keygen":             wrap("keygen"),
		"password-hash":      wrap("password-hash"),
		"password-verify":    wrap("password-verify"),
		"bip39-generate":     wrap("bip39-generate"),
		"bip39-validate":     wrap("bip39-validate"),
		"bip39-seed":         wrap("bip39-seed"),
		"totp-enroll":        wrap("totp-enroll"),
		"totp-code":          wrap("totp-code"),
		"totp-verify":        wrap("totp-verify"),
		"hotp-code":          wrap("hotp-code"),
		"hotp-verify":        wrap("hotp-verify"),
		"totp-parse":         wrap("totp-parse"),
	})
	bridge.Wait()
}
