package main

import (
	"strconv"
	"strings"
)

// Parser opsi JSON minimal untuk TinyGo (encoding/json menarik reflect dan
// membengkakkan wasm ~5x — pelajaran dari tool sha256-hash).
func optString(opts, key, def string) string {
	i := strings.Index(opts, "\""+key+"\"")
	if i < 0 {
		return def
	}
	rest := opts[i+len(key)+2:]
	c := strings.Index(rest, ":")
	if c < 0 {
		return def
	}
	rest = strings.TrimSpace(rest[c+1:])
	if !strings.HasPrefix(rest, "\"") {
		return def
	}
	end := strings.Index(rest[1:], "\"")
	if end < 0 {
		return def
	}
	return rest[1 : 1+end]
}

func optFloat(opts, key string, def float64) float64 {
	i := strings.Index(opts, "\""+key+"\"")
	if i < 0 {
		return def
	}
	rest := opts[i+len(key)+2:]
	c := strings.Index(rest, ":")
	if c < 0 {
		return def
	}
	rest = strings.TrimSpace(rest[c+1:])
	end := 0
	for end < len(rest) && (rest[end] == '-' || rest[end] == '.' || (rest[end] >= '0' && rest[end] <= '9') || rest[end] == 'e' || rest[end] == 'E' || rest[end] == '+') {
		end++
	}
	if end == 0 {
		return def
	}
	v, err := strconv.ParseFloat(rest[:end], 64)
	if err != nil {
		return def
	}
	return v
}

func optInt(opts, key string, def int) int { return int(optFloat(opts, key, float64(def))) }

func optBool(opts, key string, def bool) bool {
	i := strings.Index(opts, "\""+key+"\"")
	if i < 0 {
		return def
	}
	rest := opts[i+len(key)+2:]
	c := strings.Index(rest, ":")
	if c < 0 {
		return def
	}
	rest = strings.TrimSpace(rest[c+1:])
	if strings.HasPrefix(rest, "true") {
		return true
	}
	if strings.HasPrefix(rest, "false") {
		return false
	}
	return def
}

func jsonEscape(s string) string {
	var b strings.Builder
	for _, r := range s {
		switch r {
		case '"':
			b.WriteString("\\\"")
		case '\\':
			b.WriteString("\\\\")
		case '\n':
			b.WriteString("\\n")
		case '\r':
			b.WriteString("\\r")
		case '\t':
			b.WriteString("\\t")
		default:
			if r < 0x20 {
				b.WriteString("\\u00")
				const hex = "0123456789abcdef"
				b.WriteByte(hex[byte(r)>>4])
				b.WriteByte(hex[byte(r)&0xf])
			} else {
				b.WriteRune(r)
			}
		}
	}
	return b.String()
}

func sniffMime(b []byte) string {
	switch {
	case len(b) >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF:
		return "image/jpeg"
	case len(b) >= 4 && b[0] == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G':
		return "image/png"
	case len(b) >= 4 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8':
		return "image/gif"
	case len(b) >= 12 && string(b[0:4]) == "RIFF" && string(b[8:12]) == "WEBP":
		return "image/webp"
	case len(b) >= 2 && b[0] == 'B' && b[1] == 'M':
		return "image/bmp"
	case len(b) >= 4 && b[0] == 0 && b[1] == 0 && b[2] == 1 && b[3] == 0:
		return "image/x-icon"
	}
	return "application/octet-stream"
}
