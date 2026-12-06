package seccore

import (
	"encoding/json"
	"strings"
	"testing"
)

const harFixture = `{"log":{"version":"1.2","creator":{"name":"test"},"entries":[
{"startedDateTime":"2026-12-06T10:00:00.000Z","time":120,"request":{"method":"GET","url":"https://api.contoh.com/v1/data?token=SECRETTOKEN123456&limit=10","headers":[{"name":"Authorization","value":"Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature"},{"name":"Accept","value":"application/json"}],"cookies":[]},"response":{"status":200,"headers":[{"name":"Set-Cookie","value":"sess=abc123; Path=/; HttpOnly"}],"cookies":[],"content":{"size":42,"mimeType":"application/json","text":"{\"ok\":true}"}}},
{"startedDateTime":"2026-12-06T10:01:00.000Z","time":45,"request":{"method":"POST","url":"http://lama.contoh.com/login","headers":[{"name":"Authorization","value":"Basic dXNlcjpwYXNzd29yZA=="},{"name":"Cookie","value":"sess=abc123"}],"cookies":[]},"response":{"status":302,"headers":[],"cookies":[],"content":{"size":0,"mimeType":"text/html","text":""}}},
{"startedDateTime":"2026-12-06T10:02:00.000Z","time":300,"request":{"method":"GET","url":"https://cdn.pihak-ketiga.net/lib.js","headers":[],"cookies":[]},"response":{"status":200,"headers":[{"name":"Set-Cookie","value":"track=xyz; Path=/"}],"cookies":[],"content":{"size":1234,"mimeType":"application/javascript","text":"console.log(1)"}}}
]}}`

func TestAuditHARFindings(t *testing.T) {
	rep, err := AuditHAR([]byte(harFixture), map[string]any{})
	if err != nil {
		t.Fatalf("AuditHAR gagal: %v", err)
	}
	if got, want := rep.Metadata["entries"], 3; got != want {
		t.Errorf("entries = %v, mau %v", got, want)
	}
	find := func(id string) bool {
		for _, f := range rep.Findings {
			if f.ID == id {
				return true
			}
		}
		return false
	}
	if !find("HAR-URL-TOKEN") {
		t.Error("token di URL (?token=) tidak terdeteksi")
	}
	if !find("HAR-AUTH-HTTP") {
		t.Error("Authorization Basic lewat HTTP tidak terdeteksi")
	}
	if !find("HAR-COOKIE-HTTP") {
		t.Error("Cookie lewat HTTP tidak terdeteksi")
	}
	if !find("HAR-COOKIE-NOSECURE") {
		t.Error("Set-Cookie tanpa Secure tidak terdeteksi")
	}
	if !find("HAR-COOKIE-NOSAMESITE") {
		t.Error("Set-Cookie tanpa SameSite tidak terdeteksi")
	}
	if !find("HAR-THIRDPARTY") {
		t.Error("domain pihak ketiga tidak terdeteksi")
	}
	// Bukti URL harus tersamar: nilai token asli tidak boleh muncul.
	for _, f := range rep.Findings {
		if strings.Contains(f.EvidenceMasked, "SECRETTOKEN123456") {
			t.Errorf("nilai token mentah bocor di evidence: %q", f.EvidenceMasked)
		}
	}
	if rep.Score >= 70 {
		t.Errorf("skor = %d, mestinya rendah karena ada temuan kritis", rep.Score)
	}
}

// Regresi: HAR pretty-print (spasi setelah ':' pada angka, mis. "time": 123)
// wajib terurai — parseNumber dulu tidak melewati whitespace (ditemukan
// saat smoke SEC-3: sample UI gagal dengan "JSON tidak dapat diurai").
func TestAuditHARPrettyPrinted(t *testing.T) {
	var v any
	if err := json.Unmarshal([]byte(harFixture), &v); err != nil {
		t.Fatalf("fixture tidak valid: %v", err)
	}
	pretty, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		t.Fatalf("MarshalIndent gagal: %v", err)
	}
	rep, err := AuditHAR(pretty, map[string]any{})
	if err != nil {
		t.Fatalf("AuditHAR pretty-print gagal: %v", err)
	}
	if got, want := rep.Metadata["entries"], 3; got != want {
		t.Errorf("entries = %v, mau %v", got, want)
	}
}

func TestWalkHARSkipsBigBody(t *testing.T) {
	big := strings.Repeat("A", 5*1024*1024) // 5 MB content.text
	har := `{"log":{"entries":[{"startedDateTime":"2026-12-06T10:00:00Z","time":10,"request":{"method":"GET","url":"https://contoh.com/app.js","headers":[],"cookies":[]},"response":{"status":200,"headers":[],"cookies":[],"content":{"size":5242880,"mimeType":"application/javascript","text":"` + big + `"}}}]}}`
	rep, err := AuditHAR([]byte(har), map[string]any{})
	if err != nil {
		t.Fatalf("AuditHAR gagal pada body 5 MB: %v", err)
	}
	if got := rep.Metadata["bodySkippedBytes"]; got == nil || got.(int64) <= 0 {
		t.Errorf("bodySkippedBytes = %v, mau > 0", got)
	}
	// Isi body tidak boleh muncul di laporan mana pun.
	for _, f := range rep.Findings {
		if strings.Contains(f.EvidenceMasked, big[:100]) {
			t.Error("isi body bocor ke evidence")
		}
	}
}

func TestAuditHARInvalid(t *testing.T) {
	if _, err := AuditHAR([]byte("{bukan json"), map[string]any{}); err == nil {
		t.Error("JSON rusak mestinya error")
	}
	if _, err := AuditHAR([]byte(`{"log":{"entries":[]}}`), map[string]any{}); err == nil {
		t.Error("entries kosong mestinya error")
	}
	if _, err := AuditHAR([]byte(""), map[string]any{}); err == nil {
		t.Error("input kosong mestinya error")
	}
}

func TestMaskURLQuery(t *testing.T) {
	got := maskURLQuery("https://api.contoh.com/v1?api_key=RAHASIA1234567890&page=2")
	if strings.Contains(got, "RAHASIA1234567890") {
		t.Errorf("nilai api_key mentah bocor: %q", got)
	}
	if !strings.Contains(got, "api_key=") || !strings.Contains(got, "page=<nilai>") {
		t.Errorf("format mask salah: %q", got)
	}
	if got := maskURLQuery("https://contoh.com/a/b"); got != "https://contoh.com/a/b" {
		t.Errorf("URL tanpa query berubah: %q", got)
	}
}

func TestScannerSkipsNested(t *testing.T) {
	// Objek/array bersarang + string ber-escape di field yang dilewati.
	har := `{"log":{"entries":[{"startedDateTime":"2026-12-06T10:00:00Z","time":1,"request":{"method":"GET","url":"https://contoh.com/","headers":[],"cookies":[],"extra":{"a":[1,{"b":"x\\\"y"}], "c":null}},"response":{"status":200,"headers":[],"cookies":[],"content":{"size":0,"mimeType":"text/plain","text":"ok"}}}],"creator":{"name":"x","v":[true,false]}}}`
	rep, err := AuditHAR([]byte(har), map[string]any{})
	if err != nil {
		t.Fatalf("AuditHAR gagal pada JSON bersarang: %v", err)
	}
	if rep.Metadata["entries"] != 1 {
		t.Errorf("entries = %v, mau 1", rep.Metadata["entries"])
	}
}
