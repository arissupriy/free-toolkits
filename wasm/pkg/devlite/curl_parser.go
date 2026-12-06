// cURL Converter (konsep §4 #54, Jebakan 8): POSIX Shell Lexer murni +
// codegen Fetch (JS) dan Go net/http. Literal output di-escape dengan
// JSON.stringify (Fetch) dan strconv.Quote (Go) — input cURL berbahaya
// tidak boleh merusak sintaks kode hasil.
package devlite

import (
	"encoding/json/v2"
	"fmt"
	"net/url"
	"strconv"
	"strings"
)

// --- POSIX Shell Lexer ---

// lexShell memecah perintah shell menjadi token, memahami: '...' (literal),
// "..." (escape $, `, ", \, newline), $'...' (ANSI-C), backslash escape,
// dan penyambungan baris \\\n.
func lexShell(s string) ([]string, error) {
	var toks []string
	var cur strings.Builder
	started := false
	i := 0
	n := len(s)
	flush := func() {
		if started {
			toks = append(toks, cur.String())
			cur.Reset()
			started = false
		}
	}
	for i < n {
		c := s[i]
		switch {
		case c == ' ' || c == '\t' || c == '\n' || c == '\r':
			flush()
			i++
		case c == '\\':
			// Penyambungan baris: backslash + newline hilang.
			if i+1 < n && s[i+1] == '\n' {
				i += 2
				continue
			}
			if i+1 < n {
				started = true
				cur.WriteByte(s[i+1])
				i += 2
			} else {
				i++
			}
		case c == '\'':
			started = true
			i++
			closed := false
			for i < n {
				if s[i] == '\'' {
					closed = true
					i++
					break
				}
				cur.WriteByte(s[i])
				i++
			}
			if !closed {
				return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Tanda kutip tunggal (') tidak ditutup."}
			}
		case c == '$' && i+1 < n && s[i+1] == '\'':
			// ANSI-C quoting $'...'.
			started = true
			i += 2
			closed := false
			for i < n {
				if s[i] == '\'' {
					closed = true
					i++
					break
				}
				if s[i] == '\\' && i+1 < n {
					adv, r, ok := ansiEscape(s, i+1)
					if ok {
						cur.WriteRune(r)
						i += adv + 1 // backslash + karakter escape
						continue
					}
					cur.WriteByte(s[i+1])
					i += 2
					continue
				}
				cur.WriteByte(s[i])
				i++
			}
			if !closed {
				return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Kutipan ANSI-C ($'...') tidak ditutup."}
			}
		case c == '"':
			started = true
			i++
			closed := false
			for i < n {
				if s[i] == '"' {
					closed = true
					i++
					break
				}
				if s[i] == '\\' && i+1 < n {
					nc := s[i+1]
					switch nc {
					case '$', '`', '"', '\\':
						cur.WriteByte(nc)
						i += 2
						continue
					case '\n':
						i += 2
						continue
					}
				}
				cur.WriteByte(s[i])
				i++
			}
			if !closed {
				return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Tanda kutip ganda (\") tidak ditutup."}
			}
		default:
			started = true
			cur.WriteByte(c)
			i++
		}
	}
	flush()
	return toks, nil
}

// ansiEscape membaca satu escape ANSI-C mulai dari s[i] (setelah backslash).
// Mengembalikan (jumlah byte escape yang dikonsumsi, rune, ok).
func ansiEscape(s string, i int) (int, rune, bool) {
	c := s[i]
	switch c {
	case 'a':
		return 1, '\a', true
	case 'b':
		return 1, '\b', true
	case 'e', 'E':
		return 1, 0x1b, true
	case 'f':
		return 1, '\f', true
	case 'n':
		return 1, '\n', true
	case 'r':
		return 1, '\r', true
	case 't':
		return 1, '\t', true
	case 'v':
		return 1, '\v', true
	case '\\':
		return 1, '\\', true
	case '\'':
		return 1, '\'', true
	case '"':
		return 1, '"', true
	case 'x':
		// \xHH (1-2 digit heksa).
		j := i + 1
		v := 0
		d := 0
		for j < len(s) && d < 2 {
			h := hexVal(s[j])
			if h < 0 {
				break
			}
			v = v*16 + h
			j++
			d++
		}
		if d == 0 {
			return 0, 0, false
		}
		return j - i, rune(v), true
	case 'u':
		// \uHHHH.
		if i+4 < len(s) {
			v := 0
			ok := true
			for k := 1; k <= 4; k++ {
				h := hexVal(s[i+k])
				if h < 0 {
					ok = false
					break
				}
				v = v*16 + h
			}
			if ok {
				return 5, rune(v), true
			}
		}
		return 0, 0, false
	case '0', '1', '2', '3', '4', '5', '6', '7':
		// Oktal hingga 3 digit.
		j := i
		v := 0
		d := 0
		for j < len(s) && d < 3 && s[j] >= '0' && s[j] <= '7' {
			v = v*8 + int(s[j]-'0')
			j++
			d++
		}
		return j - i, rune(v), true
	}
	return 0, 0, false
}

func hexVal(c byte) int {
	switch {
	case c >= '0' && c <= '9':
		return int(c - '0')
	case c >= 'a' && c <= 'f':
		return int(c-'a') + 10
	case c >= 'A' && c <= 'F':
		return int(c-'A') + 10
	}
	return -1
}

// --- Parser argumen curl ---

type curlHeader struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

type curlForm struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	IsFile bool   `json:"isFile"`
}

type curlRequest struct {
	Method          string       `json:"method"`
	URL             string       `json:"url"`
	Headers         []curlHeader `json:"headers"`
	Body            string       `json:"body"`
	HasBody         bool         `json:"hasBody"`
	AuthUser        string       `json:"authUser"`
	AuthPass        string       `json:"authPass"`
	HasAuth         bool         `json:"hasAuth"`
	Form            []curlForm   `json:"form"`
	IsForm          bool         `json:"isForm"`
	FollowRedirects bool         `json:"followRedirects"`
	Insecure        bool         `json:"insecure"`
	Warnings        []string     `json:"warnings"`
	getFlag         bool
}

var curlValueLong = map[string]bool{
	"request": true, "header": true, "data": true, "data-raw": true,
	"data-binary": true, "data-urlencode": true, "data-ascii": true,
	"user": true, "user-agent": true, "cookie": true, "form": true,
	"url": true, "max-time": true, "connect-timeout": true,
}

var curlBoolLong = map[string]bool{
	"head": true, "get": true, "location": true, "insecure": true,
	"compressed": true, "silent": true, "show-error": true, "fail": true,
	"globoff": true, "http1.1": true, "http2": true, "include": true,
}

var curlValueShort = map[byte]bool{
	'X': true, 'H': true, 'd': true, 'u': true, 'A': true, 'b': true,
	'F': true, 'm': true,
}

var curlBoolShort = map[byte]bool{
	'I': true, 'G': true, 'L': true, 'k': true, 's': true, 'S': true,
	'f': true, 'i': true,
}

func parseCurl(input string) (*curlRequest, error) {
	toks, err := lexShell(input)
	if err != nil {
		return nil, err
	}
	if len(toks) == 0 {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Perintah kosong — tempel perintah cURL dulu."}
	}
	if toks[0] != "curl" {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Perintah harus diawali \"curl\"."}
	}
	req := &curlRequest{Method: "GET"}
	var dataParts []string
	var urlencodeParts []string
	setMethod := func(m string) { req.Method = strings.ToUpper(m) }
	addHeader := func(h string) {
		if idx := strings.Index(h, ":"); idx >= 0 {
			name := strings.TrimSpace(h[:idx])
			val := strings.TrimSpace(h[idx+1:])
			if name == "" {
				req.Warnings = append(req.Warnings, "Header kosong diabaikan: "+h)
				return
			}
			req.Headers = append(req.Headers, curlHeader{Name: name, Value: val})
		} else if strings.HasSuffix(h, ";") {
			req.Warnings = append(req.Warnings, "Header "+strings.TrimSuffix(h, ";")+" dihapus (\"Nama;\") — tidak diteruskan ke codegen.")
		} else {
			req.Warnings = append(req.Warnings, "Header tanpa titik dua diabaikan: "+h)
		}
	}
	addData := func(kind, v string) {
		if kind == "urlencode" {
			urlencodeParts = append(urlencodeParts, v)
		} else {
			dataParts = append(dataParts, v)
		}
		if req.Method == "GET" && !req.getFlag {
			setMethod("POST")
		}
	}
	addForm := func(f string) {
		req.IsForm = true
		if idx := strings.Index(f, "="); idx >= 0 {
			name, val := f[:idx], f[idx+1:]
			if strings.HasPrefix(val, "@") {
				req.Form = append(req.Form, curlForm{Name: name, Value: val[1:], IsFile: true})
			} else if strings.HasPrefix(val, "<") {
				req.Form = append(req.Form, curlForm{Name: name, Value: val[1:], IsFile: true})
			} else {
				req.Form = append(req.Form, curlForm{Name: name, Value: val})
			}
		} else {
			req.Warnings = append(req.Warnings, "Form tanpa '=' diabaikan: "+f)
		}
		if req.Method == "GET" {
			setMethod("POST")
		}
	}

	positionalOnly := false
	for i := 1; i < len(toks); i++ {
		t := toks[i]
		if positionalOnly {
			if req.URL == "" {
				req.URL = t
			} else {
				req.Warnings = append(req.Warnings, "Argumen posisi tambahan diabaikan: "+t)
			}
			continue
		}
		if t == "--" {
			positionalOnly = true
			continue
		}
		if strings.HasPrefix(t, "--") {
			name := t[2:]
			val := ""
			hasVal := false
			if idx := strings.Index(name, "="); idx >= 0 {
				val = name[idx+1:]
				name = name[:idx]
				hasVal = true
			}
			switch {
			case curlValueLong[name]:
				if !hasVal {
					if i+1 >= len(toks) {
						return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "Flag --" + name + " membutuhkan nilai."}
					}
					i++
					val = toks[i]
				}
				applyCurlLong(req, name, val, addHeader, addData, addForm, setMethod)
			case curlBoolLong[name]:
				applyCurlBool(req, name)
			default:
				req.Warnings = append(req.Warnings, "Flag --"+name+" tidak didukung — diabaikan.")
			}
			continue
		}
		if strings.HasPrefix(t, "-") && len(t) > 1 {
			// Short flags (boleh digabung, mis. -sSL).
			rest := t[1:]
			for j := 0; j < len(rest); j++ {
				ch := rest[j]
				if curlValueShort[ch] {
					val := ""
					if j+1 < len(rest) {
						val = rest[j+1:]
					} else {
						if i+1 >= len(toks) {
							return nil, &CodedError{Code: "SYNTAX_ERROR", Message: fmt.Sprintf("Flag -%c membutuhkan nilai.", ch)}
						}
						i++
						val = toks[i]
					}
					applyCurlShort(req, ch, val, addHeader, addData, addForm, setMethod)
					break
				} else if curlBoolShort[ch] {
					applyCurlBoolShort(req, ch)
				} else {
					req.Warnings = append(req.Warnings, fmt.Sprintf("Flag -%c tidak didukung — diabaikan.", ch))
				}
			}
			continue
		}
		// Argumen posisi = URL.
		if req.URL == "" {
			req.URL = t
		} else {
			req.Warnings = append(req.Warnings, "Argumen posisi tambahan diabaikan: "+t)
		}
	}
	if req.URL == "" {
		return nil, &CodedError{Code: "SYNTAX_ERROR", Message: "URL tidak ditemukan — tambahkan URL tujuan."}
	}
	if !strings.Contains(req.URL, "://") {
		req.URL = "http://" + req.URL
		req.Warnings = append(req.Warnings, "URL tanpa skema — diasumsikan http://.")
	}
	// Rakit body.
	if req.IsForm {
		req.HasBody = len(req.Form) > 0
	} else {
		var parts []string
		parts = append(parts, dataParts...)
		for _, p := range urlencodeParts {
			// --data-urlencode: nama sebelum '=' pertama dibiarkan,
			// hanya nilainya yang di-URL-encode (perilaku curl).
			if idx := strings.Index(p, "="); idx >= 0 {
				parts = append(parts, p[:idx+1]+url.QueryEscape(p[idx+1:]))
			} else {
				parts = append(parts, url.QueryEscape(p))
			}
		}
		if len(parts) > 0 {
			req.Body = strings.Join(parts, "&")
			req.HasBody = true
		}
	}
	// --get: pindahkan body ke query string (diterapkan di akhir agar
	// urutan flag -G/-d tidak memengaruhi hasil).
	if req.getFlag && req.HasBody && !req.IsForm {
		req.Method = "GET"
		u, err := url.Parse(req.URL)
		if err == nil {
			q := u.Query()
			for _, kv := range strings.Split(req.Body, "&") {
				if kv == "" {
					continue
				}
				if idx := strings.Index(kv, "="); idx >= 0 {
					q.Add(kv[:idx], kv[idx+1:])
				} else {
					q.Add(kv, "")
				}
			}
			u.RawQuery = q.Encode()
			req.URL = u.String()
			req.Body = ""
			req.HasBody = false
		}
	}
	return req, nil
}

func applyCurlLong(req *curlRequest, name, val string, addHeader func(string), addData func(string, string), addForm func(string), setMethod func(string)) {
	switch name {
	case "request":
		setMethod(val)
	case "header":
		addHeader(val)
	case "data", "data-raw", "data-binary", "data-ascii":
		addData("raw", val)
	case "data-urlencode":
		addData("urlencode", val)
	case "user":
		setCurlAuth(req, val)
	case "user-agent":
		req.Headers = append(req.Headers, curlHeader{Name: "User-Agent", Value: val})
	case "cookie":
		req.Headers = append(req.Headers, curlHeader{Name: "Cookie", Value: val})
	case "form":
		addForm(val)
	case "url":
		if req.URL == "" {
			req.URL = val
		}
	case "max-time", "connect-timeout":
		req.Warnings = append(req.Warnings, "Timeout (--"+name+") tidak diterjemahkan ke codegen — atur manual bila perlu.")
	}
}

func applyCurlShort(req *curlRequest, ch byte, val string, addHeader func(string), addData func(string, string), addForm func(string), setMethod func(string)) {
	switch ch {
	case 'X':
		setMethod(val)
	case 'H':
		addHeader(val)
	case 'd':
		addData("raw", val)
	case 'u':
		setCurlAuth(req, val)
	case 'A':
		req.Headers = append(req.Headers, curlHeader{Name: "User-Agent", Value: val})
	case 'b':
		req.Headers = append(req.Headers, curlHeader{Name: "Cookie", Value: val})
	case 'F':
		addForm(val)
	case 'm':
		req.Warnings = append(req.Warnings, "Timeout (-m) tidak diterjemahkan ke codegen — atur manual bila perlu.")
	}
}

func applyCurlBool(req *curlRequest, name string) {
	switch name {
	case "head":
		req.Method = "HEAD"
	case "get":
		req.Method = "GET"
		req.getFlag = true
	case "location":
		req.FollowRedirects = true
	case "insecure":
		req.Insecure = true
	case "compressed", "silent", "show-error", "fail", "globoff", "http1.1", "http2", "include":
		// Perilaku transport/UI — tidak memengaruhi codegen.
	}
}

func applyCurlBoolShort(req *curlRequest, ch byte) {
	switch ch {
	case 'I':
		req.Method = "HEAD"
	case 'G':
		req.Method = "GET"
		req.getFlag = true
	case 'L':
		req.FollowRedirects = true
	case 'k':
		req.Insecure = true
	case 's', 'S', 'f', 'i':
		// Perilaku transport/UI — tidak memengaruhi codegen.
	}
}

func setCurlAuth(req *curlRequest, v string) {
	req.HasAuth = true
	if idx := strings.Index(v, ":"); idx >= 0 {
		req.AuthUser, req.AuthPass = v[:idx], v[idx+1:]
	} else {
		req.AuthUser = v
	}
}

// --- Codegen ---

// ConvertCurl mem-parse perintah cURL dan menghasilkan kode Fetch + Go.
func ConvertCurl(input []byte) ([]byte, map[string]any, error) {
	req, err := parseCurl(string(input))
	if err != nil {
		return nil, nil, err
	}
	out, err := json.Marshal(map[string]any{
		"fetch":           genFetch(req),
		"go":              genGo(req),
		"method":          req.Method,
		"url":             req.URL,
		"headers":         req.Headers,
		"body":            req.Body,
		"hasBody":         req.HasBody,
		"auth":            authKind(req),
		"form":            req.IsForm,
		"followRedirects": req.FollowRedirects,
		"warnings":        req.Warnings,
	})
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
	}
	return out, map[string]any{
		"method":     req.Method,
		"url":        req.URL,
		"headers":    len(req.Headers),
		"hasBody":    req.HasBody,
		"auth":       authKind(req),
		"warnings":   len(req.Warnings),
		"fetchBytes": len(genFetch(req)),
		"goBytes":    len(genGo(req)),
	}, nil
}

func authKind(req *curlRequest) string {
	if req.HasAuth {
		return "basic"
	}
	return ""
}

// jsStr menghasilkan literal string JS yang aman (JSON.stringify).
func jsStr(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}

func genFetch(req *curlRequest) string {
	var sb strings.Builder
	if req.IsForm {
		sb.WriteString("const form = new FormData();\n")
		for _, f := range req.Form {
			if f.IsFile {
				sb.WriteString(fmt.Sprintf("form.append(%s, new Blob([])); // file: %s (isi berkas tidak ikut disalin)\n", jsStr(f.Name), f.Value))
			} else {
				sb.WriteString(fmt.Sprintf("form.append(%s, %s);\n", jsStr(f.Name), jsStr(f.Value)))
			}
		}
		sb.WriteString("\n")
	}
	sb.WriteString("const res = await fetch(" + jsStr(req.URL) + ", {\n")
	sb.WriteString("  method: " + jsStr(req.Method) + ",\n")
	var headers []curlHeader
	headers = append(headers, req.Headers...)
	if req.HasAuth {
		headers = append(headers, curlHeader{Name: "Authorization", Value: `"Basic " + btoa(` + jsStr(req.AuthUser+":"+req.AuthPass) + `)`})
	}
	if len(headers) > 0 {
		sb.WriteString("  headers: {\n")
		for _, h := range headers {
			if strings.HasPrefix(h.Value, `"Basic " + btoa(`) {
				sb.WriteString(fmt.Sprintf("    %s: %s,\n", jsStr(h.Name), h.Value))
			} else {
				sb.WriteString(fmt.Sprintf("    %s: %s,\n", jsStr(h.Name), jsStr(h.Value)))
			}
		}
		sb.WriteString("  },\n")
	}
	if req.IsForm {
		sb.WriteString("  body: form,\n")
	} else if req.HasBody {
		sb.WriteString("  body: " + jsStr(req.Body) + ",\n")
	}
	if req.FollowRedirects {
		sb.WriteString("  redirect: \"follow\",\n")
	}
	sb.WriteString("});\n")
	return sb.String()
}

func genGo(req *curlRequest) string {
	var sb strings.Builder
	sb.WriteString("package main\n\nimport (\n\t\"fmt\"\n\t\"io\"\n\t\"net/http\"\n")
	if req.IsForm {
		sb.WriteString("\t\"bytes\"\n\t\"mime/multipart\"\n")
	}
	if req.Insecure {
		sb.WriteString("\t\"crypto/tls\"\n")
	}
	sb.WriteString("\t\"strings\"\n)\n\nfunc main() {\n")
	if req.IsForm {
		sb.WriteString("\tbody := &bytes.Buffer{}\n\tw := multipart.NewWriter(body)\n")
		for _, f := range req.Form {
			if f.IsFile {
				sb.WriteString(fmt.Sprintf("\t// file: %s (isi berkas tidak ikut disalin)\n", f.Value))
				sb.WriteString(fmt.Sprintf("\tfw, _ := w.CreateFormFile(%s, %s)\n\tfw.Write([]byte{})\n", strconv.Quote(f.Name), strconv.Quote(f.Value)))
			} else {
				sb.WriteString(fmt.Sprintf("\tw.WriteField(%s, %s)\n", strconv.Quote(f.Name), strconv.Quote(f.Value)))
			}
		}
		sb.WriteString("\tw.Close()\n")
	} else if req.HasBody {
		sb.WriteString(fmt.Sprintf("\tbody := strings.NewReader(%s)\n", strconv.Quote(req.Body)))
	}
	var bodyArg string
	switch {
	case req.IsForm:
		bodyArg = "body"
	case req.HasBody:
		bodyArg = "body"
	default:
		bodyArg = "nil"
	}
	sb.WriteString(fmt.Sprintf("\treq, err := http.NewRequest(%s, %s, %s)\n", strconv.Quote(req.Method), strconv.Quote(req.URL), bodyArg))
	sb.WriteString("\tif err != nil {\n\t\tpanic(err)\n\t}\n")
	if req.IsForm {
		sb.WriteString("\treq.Header.Set(\"Content-Type\", w.FormDataContentType())\n")
	}
	for _, h := range req.Headers {
		sb.WriteString(fmt.Sprintf("\treq.Header.Set(%s, %s)\n", strconv.Quote(h.Name), strconv.Quote(h.Value)))
	}
	if req.HasAuth {
		sb.WriteString(fmt.Sprintf("\treq.SetBasicAuth(%s, %s)\n", strconv.Quote(req.AuthUser), strconv.Quote(req.AuthPass)))
	}
	if req.Insecure {
		sb.WriteString("\t// -k: melewati verifikasi TLS (tidak aman — hanya untuk pengujian lokal).\n")
		sb.WriteString("\tclient := &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}}\n")
	} else {
		sb.WriteString("\tclient := http.DefaultClient\n")
	}
	sb.WriteString("\tresp, err := client.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer resp.Body.Close()\n\tdata, _ := io.ReadAll(resp.Body)\n\tfmt.Println(resp.Status)\n\tfmt.Println(string(data))\n}\n")
	return sb.String()
}
