// comp-core: SATU-SATUNYA modul Go standar Kategori 6 — fallback Wasm
// tool #87 (konsep §3.A). Compression Streams platform adalah jalur
// utama #87; modul ini melayani Brotli (bila platform absen), Zstd
// (selalu — platform tidak punya Zstd sama sekali, Jebakan 1), dan
// gzip/deflate/zlib (bila platform absen total).
// Dispatcher tipis syscall/js di atas fee-toolkits/wasm/pkg/compcore.
//
// Protokol sesi streaming (dipakai src/workers/comp-core-worker.ts):
//
//	__compCoreExec(jobId, action, chunk Uint8Array, optionsJson string)
//	  -> { ok, data?, mimeType?, metaJson?, code?, error? }
//	__compCoreCancel(jobId) — best-effort: membuang sesi job; fallback
//	  kerasnya adalah terminate+respawn worker di sisi klien.
//
// action: "begin" (optionsJson: {format, mode, level?, maxOutputBytes?}),
// "feed" (chunk = potongan masukan; data = potongan keluaran yang siap),
// "finish" (flush/tutup; data = sisa keluaran), "abort".
// metaJson selalu {format, mode, inBytes, outBytes} kumulatif.
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"syscall/js"

	"fee-toolkits/wasm/pkg/compcore"
)

type beginOptions struct {
	Format         string `json:"format"`
	Mode           string `json:"mode"`
	Level          *int   `json:"level"`
	MaxOutputBytes int64  `json:"maxOutputBytes"`
}

var manager = compcore.NewManager()

func main() {
	execFn := js.FuncOf(func(this js.Value, args []js.Value) any {
		result := js.Global().Get("Object").New()
		fail := func(code, msg string) any {
			result.Set("ok", false)
			result.Set("code", code)
			result.Set("error", msg)
			return result
		}
		if len(args) < 4 {
			return fail(compcore.CodeInternal, "argumen kurang: jobId, action, chunk, optionsJson")
		}
		jobID := args[0].String()
		action := args[1].String()
		input := make([]byte, args[2].Get("length").Int())
		js.CopyBytesToGo(input, args[2])
		optionsJSON := ""
		if args[3].Type() == js.TypeString {
			optionsJSON = args[3].String()
		}

		out, meta, err := func() (o []byte, mt map[string]any, e error) {
			defer func() {
				if r := recover(); r != nil {
					e = compcore.NewError(compcore.CodeInternal, fmt.Sprintf("panic: %v", r))
				}
			}()
			return dispatch(jobID, action, input, optionsJSON)
		}()
		if err != nil {
			var ce *compcore.Error
			if errors.As(err, &ce) {
				return fail(ce.Code, ce.Error())
			}
			return fail(compcore.CodeInternal, err.Error())
		}
		data := js.Global().Get("Uint8Array").New(len(out))
		js.CopyBytesToJS(data, out)
		result.Set("ok", true)
		result.Set("data", data)
		result.Set("mimeType", "application/octet-stream")
		metaJSON, _ := json.Marshal(meta)
		result.Set("metaJson", string(metaJSON))
		return result
	})
	js.Global().Set("__compCoreExec", execFn)

	cancelFn := js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) >= 1 {
			manager.Abort(args[0].String())
		}
		return nil
	})
	js.Global().Set("__compCoreCancel", cancelFn)

	select {}
}

func dispatch(jobID, action string, input []byte, optionsJSON string) ([]byte, map[string]any, error) {
	switch action {
	case "begin":
		var raw beginOptions
		if optionsJSON != "" {
			if err := json.Unmarshal([]byte(optionsJSON), &raw); err != nil {
				return nil, nil, compcore.NewError(compcore.CodeInvalidOptions, "optionsJson tidak valid: "+err.Error())
			}
		}
		opts := compcore.Options{
			Format:         raw.Format,
			Mode:           raw.Mode,
			MaxOutputBytes: raw.MaxOutputBytes,
		}
		if raw.Level != nil {
			opts.Level = *raw.Level
			opts.LevelSet = true
		}
		meta, err := manager.Begin(jobID, opts)
		return nil, meta, err
	case "feed":
		return manager.Feed(jobID, input)
	case "finish":
		return manager.Finish(jobID)
	case "abort":
		manager.Abort(jobID)
		return nil, map[string]any{"aborted": true}, nil
	default:
		return nil, nil, compcore.NewError(compcore.CodeInternal, "aksi comp-core tidak dikenal: "+action)
	}
}
