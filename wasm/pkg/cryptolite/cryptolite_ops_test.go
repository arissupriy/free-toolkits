package cryptolite

import (
	"bytes"
	"encoding/base64"
	"encoding/hex"
	"strings"
	"testing"
)

// Tes HMAC #62: vektor RFC 4231 (diverifikasi dengan Python hmac 2026-12-07).
// Tes Base #64: vektor RFC 4648 §10 (dicek di teks RFC + Python + coreutils),
// Ascii85 dari Python base64.a85encode, Z85 dari RFC 32 (ZeroMQ).
// Tes UUID #65: format + monotonisitas v7 + duplikat.

func codec(t *testing.T, variant, mode, input string, extra map[string]string) map[string]any {
	t.Helper()
	opts := map[string]string{"variant": variant, "mode": mode}
	for k, v := range extra {
		opts[k] = v
	}
	out, err := BaseCodec([]byte(input), opts)
	if err != nil {
		t.Fatalf("base %s %s: %v", variant, mode, err)
	}
	return mustJSON(t, out)
}

func TestHMACRFC4231(t *testing.T) {
	key20 := strings.Repeat("\x0b", 20)
	// Kasus 1: key 0x0b*20, data "Hi There".
	out, err := HMAC([]byte("Hi There"), map[string]string{
		"algo": "sha256", "keyFormat": "text", "key": key20,
	})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	if m["hex"] != "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7" {
		t.Errorf("hmac-sha256 tc1: got %v", m["hex"])
	}
	// Kasus 2: key "Jefe".
	out, err = HMAC([]byte("what do ya want for nothing?"), map[string]string{
		"algo": "sha256", "keyFormat": "text", "key": "Jefe",
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out)["hex"] != "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" {
		t.Errorf("hmac-sha256 tc2: got %v", mustJSON(t, out)["hex"])
	}
	// HMAC-SHA-1 tc1 + label lawas.
	out, err = HMAC([]byte("Hi There"), map[string]string{
		"algo": "sha1", "keyFormat": "text", "key": key20,
	})
	if err != nil {
		t.Fatal(err)
	}
	m = mustJSON(t, out)
	if m["hex"] != "b617318655057264e28bc0b6fb378c8ef146be00" {
		t.Errorf("hmac-sha1 tc1: got %v", m["hex"])
	}
	if m["legacy"] != true {
		t.Error("hmac-sha1 harus berlabel legacy")
	}
	// HMAC-SHA-512 tc1.
	out, err = HMAC([]byte("Hi There"), map[string]string{
		"algo": "sha512", "keyFormat": "text", "key": key20,
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out)["hex"] != "87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854" {
		t.Errorf("hmac-sha512 tc1: got %v", mustJSON(t, out)["hex"])
	}
}

func TestHMACVerify(t *testing.T) {
	key20 := strings.Repeat("\x0b", 20)
	want := "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7"
	out, err := HMAC([]byte("Hi There"), map[string]string{
		"algo": "sha256", "keyFormat": "text", "key": key20,
		"mode": "verify", "expected": want,
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out)["match"] != true {
		t.Error("verify HMAC yang cocok harus match=true")
	}
	out, err = HMAC([]byte("Hi There"), map[string]string{
		"algo": "sha256", "keyFormat": "text", "key": key20,
		"mode": "verify", "expected": "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff8",
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out)["match"] != false {
		t.Error("verify HMAC yang berbeda harus match=false")
	}
	// Kunci hex + Base64 menghasilkan HMAC yang sama dengan kunci teks.
	hexKey := "4a656665" // "Jefe"
	out, err = HMAC([]byte("what do ya want for nothing?"), map[string]string{
		"algo": "sha256", "keyFormat": "hex", "key": hexKey,
	})
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out)["hex"] != "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" {
		t.Errorf("hmac kunci hex: got %v", mustJSON(t, out)["hex"])
	}
	// Kunci kosong ditolak; algo tidak dikenal ditolak.
	if _, err := HMAC([]byte("x"), map[string]string{"algo": "sha256", "key": ""}); err == nil {
		t.Error("kunci kosong harus ditolak")
	}
	if _, err := HMAC([]byte("x"), map[string]string{"algo": "md5", "key": "k"}); err == nil {
		t.Error("algo md5 harus ditolak untuk HMAC")
	}
}

func TestHMACRandomKey(t *testing.T) {
	out, err := HMACRandomKey()
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	if m["keyBytes"] != float64(32) {
		t.Errorf("keyBytes: got %v", m["keyBytes"])
	}
	hexKey := m["keyHex"].(string)
	if len(hexKey) != 64 {
		t.Errorf("keyHex harus 64 karakter, got %d", len(hexKey))
	}
	out2, err := HMACRandomKey()
	if err != nil {
		t.Fatal(err)
	}
	if mustJSON(t, out2)["keyHex"] == hexKey {
		t.Error("dua kunci acak tidak boleh sama")
	}
}

func TestBase64RFC4648(t *testing.T) {
	cases := []struct{ plain, b64, b32 string }{
		{"f", "Zg==", "MY======"},
		{"fo", "Zm8=", "MZXQ===="},
		{"foo", "Zm9v", "MZXW6==="},
		{"foob", "Zm9vYg==", "MZXW6YQ="},
		{"fooba", "Zm9vYmE=", "MZXW6YTB"},
		{"foobar", "Zm9vYmFy", "MZXW6YTBOI======"},
	}
	for _, c := range cases {
		if got := codec(t, "base64", "encode", c.plain, nil)["result"]; got != c.b64 {
			t.Errorf("b64 encode %q: got %v want %s", c.plain, got, c.b64)
		}
		if got := codec(t, "base64", "decode", c.b64, nil)["result"]; got != c.plain {
			t.Errorf("b64 decode %q: got %v want %s", c.b64, got, c.plain)
		}
		if got := codec(t, "base32", "encode", c.plain, nil)["result"]; got != c.b32 {
			t.Errorf("b32 encode %q: got %v want %s", c.plain, got, c.b32)
		}
		if got := codec(t, "base32", "decode", c.b32, nil)["result"]; got != c.plain {
			t.Errorf("b32 decode %q: got %v want %s", c.b32, got, c.plain)
		}
	}
	// Tanpa padding.
	if got := codec(t, "base64", "encode", "foo", map[string]string{"padding": "false"})["result"]; got != "Zm9v" {
		t.Errorf("b64 tanpa padding: got %v", got)
	}
	if got := codec(t, "base64", "encode", "f", map[string]string{"padding": "false"})["result"]; got != "Zg" {
		t.Errorf("b64 tanpa padding f: got %v", got)
	}
	// URL-safe: byte 0xfb 0xff -> "+/8=" standar, "-_8=" URL-safe.
	if got := codec(t, "base64url", "encode", "\xfb\xff", nil)["result"]; got != "-_8=" {
		t.Errorf("b64url: got %v", got)
	}
}

func TestBase58RoundTrip(t *testing.T) {
	// Vektor dikenal dari hardening_test.go mr-tron/base58 v1.3.1.
	vectors := []struct{ hexIn, enc string }{
		{"61", "2g"},
		{"626262", "a3gV"},
		{"516b6fcd0f", "ABnLTmg"},
		{"73696d706c792061206c6f6e6720737472696e67", "2cFupjhnEsSn59qHXstmK2ffpLv2"},
		{"00000000000000000000", "1111111111"},
	}
	for _, v := range vectors {
		raw, err := hex.DecodeString(v.hexIn)
		if err != nil {
			t.Fatal(err)
		}
		if got := codec(t, "base58", "encode", string(raw), nil)["result"]; got != v.enc {
			t.Errorf("b58 encode %s: got %v want %s", v.hexIn, got, v.enc)
		}
		dec := codec(t, "base58", "decode", v.enc, nil)
		var gotBytes []byte
		if dec["binary"] == true {
			gotBytes, err = base64.StdEncoding.DecodeString(dec["result"].(string))
			if err != nil {
				t.Fatal(err)
			}
		} else {
			gotBytes = []byte(dec["result"].(string))
		}
		if !bytes.Equal(gotBytes, raw) {
			t.Errorf("b58 decode %s: got %x want %s", v.enc, gotBytes, v.hexIn)
		}
	}
	// Round-trip biner acak (byte tidak valid UTF-8 -> binary + base64).
	for _, in := range []string{"\x00\x01\x02\xff\xfe", "foobar", "\x00"} {
		enc := codec(t, "base58", "encode", in, nil)["result"].(string)
		dec := codec(t, "base58", "decode", enc, nil)
		var gotBytes []byte
		var err error
		if dec["binary"] == true {
			gotBytes, err = base64.StdEncoding.DecodeString(dec["result"].(string))
			if err != nil {
				t.Fatal(err)
			}
		} else {
			gotBytes = []byte(dec["result"].(string))
		}
		if !bytes.Equal(gotBytes, []byte(in)) {
			t.Errorf("b58 round-trip %q: got %x", in, gotBytes)
		}
	}
	if _, err := BaseCodec([]byte("0"), map[string]string{"variant": "base58", "mode": "decode"}); err == nil {
		t.Error("Base58 '0' (bukan alfabet) harus ditolak")
	}
}

func TestAscii85(t *testing.T) {
	// Vektor dari Python base64.a85encode (adobe=False).
	cases := []struct{ plain, enc string }{
		{"Man ", "9jqo^"},
		{"Man sure", "9jqo^F*2M7"},
		{"pleasure.", "E,9)oF*2M7/c"},
		{"", ""},
		{"\x00\x00\x00\x00", "z"},
		{"abc", "@:E^"},
	}
	for _, c := range cases {
		if got := codec(t, "ascii85", "encode", c.plain, nil)["result"]; got != c.enc {
			t.Errorf("a85 encode %q: got %v want %s", c.plain, got, c.enc)
		}
		if got := codec(t, "ascii85", "decode", c.enc, nil)["result"]; got != c.plain {
			t.Errorf("a85 decode %q: got %v want %q", c.enc, got, c.plain)
		}
	}
	// Wrapper <~ ~> diterima saat decode.
	if got := codec(t, "ascii85", "decode", "<~9jqo^~>", nil)["result"]; got != "Man " {
		t.Errorf("a85 wrapper: got %v", got)
	}
}

func TestZ85(t *testing.T) {
	// Vektor uji RFC 32 (ZeroMQ): 8 byte -> "HelloWorld".
	in := "\x86\x4f\xd2\x6f\xb5\x59\xf7\x5b"
	if got := codec(t, "z85", "encode", in, nil)["result"]; got != "HelloWorld" {
		t.Errorf("z85 encode: got %v", got)
	}
	dec := codec(t, "z85", "decode", "HelloWorld", nil)
	if dec["binary"] != true {
		t.Errorf("z85 decode harus binary, got %v", dec)
	}
	// Panjang bukan kelipatan 4 ditolak saat encode.
	if _, err := BaseCodec([]byte("abc"), map[string]string{"variant": "z85", "mode": "encode"}); err == nil {
		t.Error("z85 encode panjang 3 harus ditolak")
	}
}

func TestAscii85NotZ85(t *testing.T) {
	// Jebakan 8: Ascii85 TIDAK bisa didekode sebagai Z85 dan sebaliknya.
	// "9jqo^" (Ascii85 dari "Man ") sebagai Z85 menghasilkan 4 byte yang
	// BUKAN "Man " — bandingkan byte-nya langsung.
	orig := []byte{0x86, 0x4f, 0xd2, 0x6f, 0xb5, 0x59, 0xf7, 0x5b}
	decZ, err := z85Decode("9jqo^")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(decZ, []byte("Man ")) {
		t.Error("z85('9jqo^') tidak boleh sama dengan 'Man '")
	}
	decA, err := ascii85Decode("HelloWorld")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(decA, orig) {
		t.Error("ascii85('HelloWorld') tidak boleh mendekode ke byte Z85")
	}
}

func TestUUIDBulk(t *testing.T) {
	// UUID v4: format + unik.
	out, err := UUIDBulk(map[string]string{"kind": "uuid4", "count": "100"})
	if err != nil {
		t.Fatal(err)
	}
	m := mustJSON(t, out)
	ids := m["ids"].([]any)
	if len(ids) != 100 {
		t.Fatalf("uuid4 count: got %d", len(ids))
	}
	if m["duplicates"] != float64(0) {
		t.Errorf("uuid4 duplicates: got %v", m["duplicates"])
	}
	for _, id := range ids {
		s := id.(string)
		if len(s) != 36 || s[14] != '4' {
			t.Errorf("uuid4 format salah: %s", s)
		}
	}
	// UUID v7: monotonik dalam satu batch (RFC 9562 §6.2 metode 2).
	out, err = UUIDBulk(map[string]string{"kind": "uuid7", "count": "100"})
	if err != nil {
		t.Fatal(err)
	}
	ids = mustJSON(t, out)["ids"].([]any)
	for i := 1; i < len(ids); i++ {
		if ids[i].(string) <= ids[i-1].(string) {
			t.Fatalf("uuid7 tidak monotonik di indeks %d: %s <= %s", i, ids[i], ids[i-1])
		}
		if ids[i].(string)[14] != '7' {
			t.Fatalf("uuid7 version salah: %s", ids[i])
		}
	}
	// ULID: 26 karakter Crockford Base32 + unik.
	out, err = UUIDBulk(map[string]string{"kind": "ulid", "count": "100"})
	if err != nil {
		t.Fatal(err)
	}
	ids = mustJSON(t, out)["ids"].([]any)
	if len(ids[0].(string)) != 26 {
		t.Errorf("ulid panjang: got %d", len(ids[0].(string)))
	}
	if mustJSON(t, out)["duplicates"] != float64(0) {
		t.Error("ulid duplicates harus 0")
	}
	// NanoID: panjang default 21 + alfabet kustom.
	out, err = UUIDBulk(map[string]string{"kind": "nanoid", "count": "50"})
	if err != nil {
		t.Fatal(err)
	}
	ids = mustJSON(t, out)["ids"].([]any)
	for _, id := range ids {
		if len(id.(string)) != 21 {
			t.Errorf("nanoid panjang: got %d", len(id.(string)))
		}
	}
	out, err = UUIDBulk(map[string]string{"kind": "nanoid", "count": "10", "nanoidLength": "8", "nanoidAlphabet": "abc"})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range mustJSON(t, out)["ids"].([]any) {
		s := id.(string)
		if len(s) != 8 {
			t.Errorf("nanoid kustom panjang: got %d", len(s))
		}
		for _, r := range s {
			if r != 'a' && r != 'b' && r != 'c' {
				t.Errorf("nanoid kustom alfabet salah: %s", s)
			}
		}
	}
	// Batas jumlah.
	if _, err := UUIDBulk(map[string]string{"kind": "uuid4", "count": "0"}); err == nil {
		t.Error("count 0 harus ditolak")
	}
	if _, err := UUIDBulk(map[string]string{"kind": "uuid4", "count": "10001"}); err == nil {
		t.Error("count 10001 harus ditolak")
	}
	// 10.000 ID sekaligus (batas atas).
	out, err = UUIDBulk(map[string]string{"kind": "uuid4", "count": "10000"})
	if err != nil {
		t.Fatal(err)
	}
	if len(mustJSON(t, out)["ids"].([]any)) != 10000 {
		t.Error("bulk 10000 harus menghasilkan 10000 ID")
	}
	if mustJSON(t, out)["duplicates"] != float64(0) {
		t.Error("bulk 10000 uuid4 duplicates harus 0")
	}
}

func TestDispatchUnknown(t *testing.T) {
	if _, _, err := Dispatch("tidak-ada", nil, "{}"); err == nil {
		t.Error("aksi tidak dikenal harus error")
	}
	// Dispatch hash-all end-to-end (JSON valid + meta).
	out, meta, err := Dispatch("hash-all", []byte("abc"), "{}")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") {
		t.Errorf("dispatch hash-all: %s", out)
	}
	if !strings.Contains(meta, "hash-all") {
		t.Errorf("meta: %s", meta)
	}
}
