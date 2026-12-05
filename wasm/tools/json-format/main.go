package main

import (
	"encoding/json/v2"
	"encoding/json/jsontext"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

type options struct {
	Indent int  `json:"indent"`
	Minify bool `json:"minify"`
}

func main() {
	bridge.Register(func(input []byte, optionsJSON string) ([]byte, string, error) {
		opts := options{Indent: 2}
		if strings.TrimSpace(optionsJSON) != "" {
			if err := json.Unmarshal([]byte(optionsJSON), &opts); err != nil {
				return nil, "", err
			}
		}
		if opts.Indent < 0 {
			opts.Indent = 0
		}
		if opts.Indent > 8 {
			opts.Indent = 8
		}
		var v any
		if err := json.Unmarshal(input, &v); err != nil {
			return nil, "", err
		}
		if opts.Minify {
			out, err := json.Marshal(v)
			if err != nil {
				return nil, "", err
			}
			return out, "application/json", nil
		}
		out, err := json.Marshal(v, jsontext.WithIndent(strings.Repeat(" ", opts.Indent)))
		if err != nil {
			return nil, "", err
		}
		return out, "application/json", nil
	})
	bridge.Wait()
}
