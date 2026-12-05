package main

import (
	"encoding/base64"
	"errors"
	"strconv"
	"strings"

	"fee-toolkits/wasm/pkg/bridge"
)

// Image -> Base64 (streaming encode dari byte mentah file).
func imageToBase64(input []byte, opts string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	mime := sniffMime(input)
	dataURI := optBool(opts, "dataUri", true)
	enc := base64.StdEncoding.EncodeToString(input)
	out := enc
	if dataURI && strings.HasPrefix(mime, "image/") {
		out = "data:" + mime + ";base64," + enc
	}
	meta := "{\"mime\":\"" + mime + "\",\"base64Length\":" + strconv.Itoa(len(enc)) + ",\"originalBytes\":" + strconv.Itoa(len(input)) + "}"
	return []byte(out), "text/plain", meta, nil
}

// Base64 -> Image: input adalah teks base64 (boleh data URI), output byte gambar.
func base64ToImage(input []byte, _ string) ([]byte, string, string, error) {
	input = bridge.SplitPayloads(input)[0]
	s := strings.TrimSpace(string(input))
	mime := ""
	if strings.HasPrefix(s, "data:") {
		if i := strings.Index(s, ";base64,"); i > 5 {
			mime = s[5:i]
			s = s[i+8:]
		}
	}
	s = strings.Map(func(r rune) rune {
		if r == ' ' || r == '\n' || r == '\r' || r == '\t' {
			return -1
		}
		return r
	}, s)
	raw, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		raw, err = base64.RawStdEncoding.DecodeString(s)
		if err != nil {
			return nil, "", "", errors.New("base64 tidak valid: " + err.Error())
		}
	}
	sniffed := sniffMime(raw)
	if mime == "" {
		mime = sniffed
	}
	meta := "{\"mime\":\"" + mime + "\",\"bytes\":" + strconv.Itoa(len(raw)) + "}"
	return raw, mime, meta, nil
}
