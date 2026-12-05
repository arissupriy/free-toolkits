// pdf-core: modul domain Go standar untuk operasi PDF yang pdf-lib tidak
// bisa lakukan (keputusan hybrid 2026-12-05): optimize — dan nanti encrypt,
// decrypt, extract-images. Operasi halaman (merge/split/images-to-pdf) hidup
// di pdf-lib (src/lib/pdf-pipeline/pdflib-engine.ts), BUKAN di sini.
// Dispatcher tipis syscall/js di atas fee-toolkits/wasm/pkg/pdfbridge.
//
// Protokol (dipakai src/workers/pdf-worker.ts):
//
//	__pdfCoreExec(jobId, action, framedFiles Uint8Array, optionsJson string)
//	  -> { ok, data?, mimeType?, metaJson?, code?, error? }
//	__pdfCoreCancel(jobId)  — best-effort: membatalkan context job (spec §4B.4);
//	  fallback kerasnya adalah terminate+respawn worker di sisi klien.
//
// framedFiles: rangkaian [uint32 LE panjang][bytes] (bridge.SplitPayloads).
// optionsJson: {"names":[...], "password":"", "options":{...}}.
// Output dibingkai dengan format yang sama; metaJson mendeskripsikan
// outputs [{filename, mimeType}] + meta per aksi.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"syscall/js"

	"fee-toolkits/wasm/pkg/bridge"
	"fee-toolkits/wasm/pkg/pdfbridge"
)

type envelope struct {
	Names    []string       `json:"names"`
	Password string         `json:"password"`
	Options  map[string]any `json:"options"`
}

type outputDesc struct {
	Filename string `json:"filename"`
	MimeType string `json:"mimeType"`
}

var (
	mu      sync.Mutex
	cancels = map[string]context.CancelFunc{}
)

func registerCancel(jobID string, cancel context.CancelFunc) {
	mu.Lock()
	defer mu.Unlock()
	cancels[jobID] = cancel
}

func unregisterCancel(jobID string) {
	mu.Lock()
	defer mu.Unlock()
	delete(cancels, jobID)
}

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
			return fail(pdfbridge.CodeInternal, "argumen kurang: jobId, action, files, optionsJson")
		}
		jobID := args[0].String()
		action := args[1].String()
		input := make([]byte, args[2].Get("length").Int())
		js.CopyBytesToGo(input, args[2])
		optionsJSON := ""
		if args[3].Type() == js.TypeString {
			optionsJSON = args[3].String()
		}

		out, mime, meta, err := func() (o []byte, m string, mt string, e error) {
			defer func() {
				if r := recover(); r != nil {
					e = pdfbridge.NewError(pdfbridge.CodeInternal, fmt.Sprintf("panic: %v", r))
				}
			}()
			return dispatch(jobID, action, input, optionsJSON)
		}()
		if err != nil {
			var be *pdfbridge.Error
			if errors.As(err, &be) {
				return fail(be.Code, be.Error())
			}
			return fail(pdfbridge.CodeInternal, err.Error())
		}
		data := js.Global().Get("Uint8Array").New(len(out))
		js.CopyBytesToJS(data, out)
		result.Set("ok", true)
		result.Set("data", data)
		result.Set("mimeType", mime)
		result.Set("metaJson", meta)
		return result
	})
	js.Global().Set("__pdfCoreExec", execFn)

	cancelFn := js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) < 1 {
			return nil
		}
		mu.Lock()
		cancel, ok := cancels[args[0].String()]
		mu.Unlock()
		if ok {
			cancel()
		}
		return nil
	})
	js.Global().Set("__pdfCoreCancel", cancelFn)

	select {}
}

func dispatch(jobID, action string, input []byte, optionsJSON string) ([]byte, string, string, error) {
	var env envelope
	if optionsJSON != "" {
		if err := json.Unmarshal([]byte(optionsJSON), &env); err != nil {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInternal, "optionsJson tidak valid: "+err.Error())
		}
	}
	parts := bridge.SplitPayloads(input)
	files := make([]pdfbridge.NamedBytes, 0, len(parts))
	for i, p := range parts {
		name := fmt.Sprintf("file-%d.pdf", i+1)
		if i < len(env.Names) && env.Names[i] != "" {
			name = env.Names[i]
		}
		files = append(files, pdfbridge.NamedBytes{Name: name, Data: p})
	}

	ctx, cancel := context.WithCancel(context.Background())
	registerCancel(jobID, cancel)
	defer func() {
		unregisterCancel(jobID)
		cancel()
	}()

	done := func(outputs []pdfbridge.NamedBytes, meta map[string]any) ([]byte, string, string, error) {
		framed := make([][]byte, 0, len(outputs))
		descs := make([]outputDesc, 0, len(outputs))
		for _, o := range outputs {
			framed = append(framed, o.Data)
			descs = append(descs, outputDesc{Filename: o.Name, MimeType: mimeOf(o.Name)})
		}
		if meta == nil {
			meta = map[string]any{}
		}
		meta["outputs"] = descs
		metaJSON, _ := json.Marshal(meta)
		return pdfbridge.FrameOutputs(framed), "application/octet-stream", string(metaJSON), nil
	}

	switch action {
	case "extract-images":
		if len(files) != 1 {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInvalidPDF, "Extract Images membutuhkan tepat 1 file PDF.")
		}
		imgs, err := pdfbridge.ExtractImages(ctx, files[0], env.Password)
		if err != nil {
			return nil, "", "", err
		}
		meta := map[string]any{"imageCount": len(imgs), "pages": 0}
		if n, perr := pdfbridge.PageCountOf(ctx, files[0].Data, env.Password); perr == nil {
			meta["pages"] = n
		}
		if len(imgs) == 0 {
			// ZIP kosong yang sah (22 byte EOCD) + imageCount=0 di meta;
			// UI menampilkan status jujur dan tidak menawarkan unduhan.
			zipData, zerr := pdfbridge.ZipFiles(nil)
			if zerr != nil {
				return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInternal, zerr.Error())
			}
			name := pdfbridge.BaseNoExt(files[0].Name) + "-gambar.zip"
			return done([]pdfbridge.NamedBytes{{Name: name, Data: zipData}}, meta)
		}
		zipData, err := pdfbridge.ZipFiles(imgs)
		if err != nil {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInternal, err.Error())
		}
		name := pdfbridge.BaseNoExt(files[0].Name) + "-gambar.zip"
		return done([]pdfbridge.NamedBytes{{Name: name, Data: zipData}}, meta)

	case "optimize":
		if len(files) != 1 {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInvalidPDF, "Compress membutuhkan tepat 1 file PDF.")
		}
		out, err := pdfbridge.Optimize(ctx, files[0], env.Password)
		if err != nil {
			return nil, "", "", err
		}
		pages, _ := pdfbridge.PageCountOf(ctx, out, env.Password)
		name := pdfbridge.BaseNoExt(files[0].Name) + "-compressed.pdf"
		return done([]pdfbridge.NamedBytes{{Name: name, Data: out}},
			map[string]any{"pages": pages, "inputBytes": len(files[0].Data), "outputBytes": len(out)})

	case "encrypt":
		if len(files) != 1 {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInvalidPDF, "Protect membutuhkan tepat 1 file PDF.")
		}
		var opts pdfbridge.EncryptOptions
		if raw, merr := json.Marshal(env.Options); merr == nil && len(env.Options) > 0 {
			if uerr := json.Unmarshal(raw, &opts); uerr != nil {
				return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInternal, "opsi encrypt tidak valid: "+uerr.Error())
			}
		}
		out, err := pdfbridge.Encrypt(ctx, files[0], env.Password, opts)
		if err != nil {
			return nil, "", "", err
		}
		pages, _ := pdfbridge.PageCountOf(ctx, out, "")
		name := pdfbridge.BaseNoExt(files[0].Name) + "-terlindungi.pdf"
		return done([]pdfbridge.NamedBytes{{Name: name, Data: out}},
			map[string]any{"pages": pages, "outputBytes": len(out)})

	case "decrypt":
		if len(files) != 1 {
			return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInvalidPDF, "Unlock membutuhkan tepat 1 file PDF.")
		}
		out, err := pdfbridge.Decrypt(ctx, files[0], env.Password)
		if err != nil {
			return nil, "", "", err
		}
		pages, _ := pdfbridge.PageCountOf(ctx, out, "")
		name := pdfbridge.BaseNoExt(files[0].Name) + "-terbuka.pdf"
		return done([]pdfbridge.NamedBytes{{Name: name, Data: out}},
			map[string]any{"pages": pages, "outputBytes": len(out)})

	default:
		return nil, "", "", pdfbridge.NewError(pdfbridge.CodeInternal, "aksi pdf-core tidak dikenal: "+action)
	}
}

func mimeOf(name string) string {
	switch {
	case strings.HasSuffix(name, ".pdf"):
		return "application/pdf"
	case strings.HasSuffix(name, ".zip"):
		return "application/zip"
	default:
		return "application/octet-stream"
	}
}
