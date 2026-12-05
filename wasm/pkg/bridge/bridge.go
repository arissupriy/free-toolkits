// Package bridge adalah kontrak standar JS <-> Go Wasm untuk semua tool.
//
// Input : wasmRun(inputBytes Uint8Array, optionsJson string)
// Output: objek JS { ok, data?: Uint8Array, mimeType?: string, error?: string }
package bridge

import (
	"errors"
	"syscall/js"
)

// Handler adalah fungsi murni satu tool.
type Handler func(input []byte, optionsJSON string) (output []byte, mimeType string, err error)

// Register memasang handler sebagai global wasmRun.
func Register(handler Handler) {
	fn := js.FuncOf(func(this js.Value, args []js.Value) any {
		result := js.Global().Get("Object").New()
		if len(args) < 1 {
			result.Set("ok", false)
			result.Set("error", "missing inputBytes argument")
			return result
		}
		input := make([]byte, args[0].Get("length").Int())
		js.CopyBytesToGo(input, args[0])
		options := ""
		if len(args) > 1 && args[1].Type() == js.TypeString {
			options = args[1].String()
		}
		out, mime, err := func() (o []byte, m string, e error) {
			defer func() {
				if r := recover(); r != nil {
					e = errors.New("panic during tool execution")
				}
			}()
			return handler(input, options)
		}()
		if err != nil {
			result.Set("ok", false)
			result.Set("error", err.Error())
			return result
		}
		data := js.Global().Get("Uint8Array").New(len(out))
		js.CopyBytesToJS(data, out)
		result.Set("ok", true)
		result.Set("data", data)
		result.Set("mimeType", mime)
		return result
	})
	js.Global().Set("wasmRun", fn)
}

// Wait menjaga program Wasm tetap hidup untuk melayani panggilan berikutnya.
func Wait() { select {} }

// DHandler adalah handler untuk modul domain (banyak tool dalam satu .wasm).
// meta adalah string JSON bebas (boleh kosong) yang diteruskan ke UI.
type DHandler func(input []byte, optionsJSON string) (output []byte, mimeType string, meta string, err error)

// RegisterDispatcher memasang satu fungsi global (mis. __imgLiteExec) yang
// merutekan panggilan berdasarkan nama tool:
// exec(toolName string, inputBytes Uint8Array, optionsJson string) -> WasmResult (+ metaJson)
func RegisterDispatcher(execName string, handlers map[string]DHandler) {
	fn := js.FuncOf(func(this js.Value, args []js.Value) any {
		result := js.Global().Get("Object").New()
		fail := func(msg string) any {
			result.Set("ok", false)
			result.Set("error", msg)
			return result
		}
		if len(args) < 2 {
			return fail("missing arguments: toolName, inputBytes")
		}
		tool := args[0].String()
		handler, ok := handlers[tool]
		if !ok {
			return fail("unknown tool: " + tool)
		}
		input := make([]byte, args[1].Get("length").Int())
		js.CopyBytesToGo(input, args[1])
		options := ""
		if len(args) > 2 && args[2].Type() == js.TypeString {
			options = args[2].String()
		}
		out, mime, meta, err := func() (o []byte, m string, mt string, e error) {
			defer func() {
				if r := recover(); r != nil {
					e = errors.New("panic during tool execution")
				}
			}()
			return handler(input, options)
		}()
		if err != nil {
			return fail(err.Error())
		}
		data := js.Global().Get("Uint8Array").New(len(out))
		js.CopyBytesToJS(data, out)
		result.Set("ok", true)
		result.Set("data", data)
		result.Set("mimeType", mime)
		result.Set("metaJson", meta)
		return result
	})
	js.Global().Set(execName, fn)
}

// SplitPayloads memecah input hasil framing JS: rangkaian [uint32 LE panjang][bytes].
// Input tanpa framing (satu payload mentah) dikembalikan sebagai satu payload.
func SplitPayloads(input []byte) [][]byte {
	var parts [][]byte
	rest := input
	for len(rest) >= 4 {
		n := int(uint32(rest[0]) | uint32(rest[1])<<8 | uint32(rest[2])<<16 | uint32(rest[3])<<24)
		if n < 0 || 4+n > len(rest) {
			return [][]byte{input}
		}
		part := make([]byte, n)
		copy(part, rest[4:4+n])
		parts = append(parts, part)
		rest = rest[4+n:]
	}
	if len(rest) != 0 || len(parts) == 0 {
		return [][]byte{input}
	}
	return parts
}
