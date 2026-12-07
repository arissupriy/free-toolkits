package compcore

import (
	"bytes"
	"errors"
	"math/rand"
	"testing"
)

// roundTrip menjalankan satu sesi penuh dengan potongan kecil (7 byte)
// untuk menekan interleaving feed/drain pada kedua arah.
func runSession(t *testing.T, m *Manager, id string, opts Options, input []byte) []byte {
	t.Helper()
	if _, err := m.Begin(id, opts); err != nil {
		t.Fatalf("begin %s/%s: %v", opts.Format, opts.Mode, err)
	}
	var out []byte
	const step = 7
	for off := 0; off < len(input); off += step {
		end := off + step
		if end > len(input) {
			end = len(input)
		}
		chunk, _, err := m.Feed(id, input[off:end])
		if err != nil {
			t.Fatalf("feed %s/%s @%d: %v", opts.Format, opts.Mode, off, err)
		}
		out = append(out, chunk...)
	}
	if len(input) == 0 {
		chunk, _, err := m.Feed(id, nil)
		if err != nil {
			t.Fatalf("feed kosong %s/%s: %v", opts.Format, opts.Mode, err)
		}
		out = append(out, chunk...)
	}
	rest, _, err := m.Finish(id)
	if err != nil {
		t.Fatalf("finish %s/%s: %v", opts.Format, opts.Mode, err)
	}
	return append(out, rest...)
}

func codeOf(err error) string {
	var ce *Error
	if errors.As(err, &ce) {
		return ce.Code
	}
	return ""
}

func TestRoundTripSemuaFormat(t *testing.T) {
	inputs := map[string][]byte{
		"kosong":           {},
		"satu-byte":        {0x42},
		"teks-berulang":    bytes.Repeat([]byte("Halo free-toolkits! Kompresi Kategori 6. "), 500),
		"acak-64k":         randBytes(64 * 1024),
		"nol-100k":         make([]byte, 100*1024),
		"teks-level-brotli": bytes.Repeat([]byte("brotli level sebelas "), 300),
	}
	levels := map[string][]Options{
		FormatGzip: {
			{Format: FormatGzip, Mode: ModeCompress, Level: -1, LevelSet: true},
			{Format: FormatGzip, Mode: ModeCompress, Level: 9, LevelSet: true},
			{Format: FormatGzip, Mode: ModeCompress, Level: 1, LevelSet: true},
		},
		FormatZlib: {
			{Format: FormatZlib, Mode: ModeCompress},
			{Format: FormatZlib, Mode: ModeCompress, Level: 9, LevelSet: true},
		},
		FormatDeflate: {
			{Format: FormatDeflate, Mode: ModeCompress},
			{Format: FormatDeflate, Mode: ModeCompress, Level: 9, LevelSet: true},
		},
		FormatBrotli: {
			{Format: FormatBrotli, Mode: ModeCompress, Level: 0, LevelSet: true},
			{Format: FormatBrotli, Mode: ModeCompress, Level: 11, LevelSet: true},
			{Format: FormatBrotli, Mode: ModeCompress, Level: 5, LevelSet: true},
		},
		FormatZstd: {
			{Format: FormatZstd, Mode: ModeCompress, Level: 1, LevelSet: true},
			{Format: FormatZstd, Mode: ModeCompress, Level: 2, LevelSet: true},
			{Format: FormatZstd, Mode: ModeCompress, Level: 4, LevelSet: true},
		},
	}
	m := NewManager()
	n := 0
	for format, variants := range levels {
		for _, compOpts := range variants {
			for name, input := range inputs {
				n++
				id := "rt-" + string(rune('a'+n%26)) + "-" + name
				comp := runSession(t, m, id+"-c", compOpts, input)
				decOpts := Options{Format: format, Mode: ModeDecompress}
				back := runSession(t, m, id+"-d", decOpts, comp)
				if !bytes.Equal(back, input) {
					t.Fatalf("round-trip %s %q: hasil %d byte, masukan %d byte", format, name, len(back), len(input))
				}
			}
		}
	}
}

func randBytes(n int) []byte {
	r := rand.New(rand.NewSource(42))
	b := make([]byte, n)
	_, _ = r.Read(b)
	return b
}

func TestMagicBytes(t *testing.T) {
	m := NewManager()
	input := []byte("cek magic bytes keluaran comp-core")
	gz := runSession(t, m, "mg-gz", Options{Format: FormatGzip, Mode: ModeCompress}, input)
	if len(gz) < 2 || gz[0] != 0x1F || gz[1] != 0x8B {
		t.Fatalf("magic gzip salah: % x", gz[:2])
	}
	zs := runSession(t, m, "mg-zs", Options{Format: FormatZstd, Mode: ModeCompress}, input)
	if len(zs) < 4 || !bytes.Equal(zs[:4], []byte{0x28, 0xB5, 0x2F, 0xFD}) {
		t.Fatalf("magic zstd salah: % x", zs[:4])
	}
	zl := runSession(t, m, "mg-zl", Options{Format: FormatZlib, Mode: ModeCompress}, input)
	if len(zl) < 2 || zl[0] != 0x78 {
		t.Fatalf("magic zlib salah: % x", zl[:2])
	}
}

func TestAnggaranDekompresi(t *testing.T) {
	m := NewManager()
	// 1 MB nol terkompresi kecil; anggaran uji 100 KB harus menghentikan
	// dekompresi dari byte AKTUAL dengan OUTPUT_BUDGET_EXCEEDED.
	big := make([]byte, 1024*1024)
	comp := runSession(t, m, "bg-c", Options{Format: FormatGzip, Mode: ModeCompress, Level: 9, LevelSet: true}, big)
	if len(comp) > 4096 {
		t.Fatalf("fixture bom tidak cukup kecil: %d byte", len(comp))
	}
	_, err := m.Begin("bg-d", Options{Format: FormatGzip, Mode: ModeDecompress, MaxOutputBytes: 100 * 1024})
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	var ferr error
	for off := 0; off < len(comp) && ferr == nil; off += 64 {
		end := off + 64
		if end > len(comp) {
			end = len(comp)
		}
		_, _, ferr = m.Feed("bg-d", comp[off:end])
	}
	if ferr == nil {
		_, _, ferr = m.Finish("bg-d")
	}
	if codeOf(ferr) != CodeBudgetExceeded {
		t.Fatalf("anggaran: kode = %q (err=%v), mau %q", codeOf(ferr), ferr, CodeBudgetExceeded)
	}
}

func TestStreamRusak(t *testing.T) {
	m := NewManager()
	garbage := []byte("ini bukan stream terkompresi sama sekali, hanya teks biasa yang panjang")
	for _, format := range []string{FormatGzip, FormatZlib, FormatBrotli, FormatZstd} {
		id := "rk-" + format
		if _, err := m.Begin(id, Options{Format: format, Mode: ModeDecompress}); err != nil {
			t.Fatalf("begin %s: %v", format, err)
		}
		_, _, ferr := m.Feed(id, garbage)
		if ferr == nil {
			_, _, ferr = m.Finish(id)
		}
		if codeOf(ferr) != CodeCorrupt {
			t.Fatalf("stream rusak %s: kode = %q (err=%v), mau %q", format, codeOf(ferr), ferr, CodeCorrupt)
		}
	}
}

func TestStreamTerpotong(t *testing.T) {
	m := NewManager()
	input := bytes.Repeat([]byte("data yang akan dipotong di tengah "), 100)
	comp := runSession(t, m, "tp-c", Options{Format: FormatZstd, Mode: ModeCompress}, input)
	trunc := comp[:len(comp)-3]
	if _, err := m.Begin("tp-d", Options{Format: FormatZstd, Mode: ModeDecompress}); err != nil {
		t.Fatalf("begin: %v", err)
	}
	_, _, ferr := m.Feed("tp-d", trunc)
	if ferr == nil {
		_, _, ferr = m.Finish("tp-d")
	}
	if codeOf(ferr) != CodeCorrupt {
		t.Fatalf("stream terpotong: kode = %q (err=%v), mau %q", codeOf(ferr), ferr, CodeCorrupt)
	}
}

func TestValidasiOpsi(t *testing.T) {
	m := NewManager()
	if _, err := m.Begin("v1", Options{Format: "rar", Mode: ModeCompress}); codeOf(err) != CodeUnsupported {
		t.Fatalf("format asing: kode = %q, mau UNSUPPORTED_FORMAT", codeOf(err))
	}
	if _, err := m.Begin("v2", Options{Format: FormatBrotli, Mode: ModeCompress, Level: 12, LevelSet: true}); codeOf(err) != CodeInvalidOptions {
		t.Fatalf("level brotli 12: kode = %q, mau INVALID_OPTIONS", codeOf(err))
	}
	if _, err := m.Begin("v3", Options{Format: FormatZstd, Mode: ModeCompress, Level: 9, LevelSet: true}); codeOf(err) != CodeInvalidOptions {
		t.Fatalf("preset zstd 9: kode = %q, mau INVALID_OPTIONS", codeOf(err))
	}
	if _, err := m.Begin("v4", Options{Format: FormatGzip, Mode: "sideways"}); codeOf(err) != CodeInvalidOptions {
		t.Fatalf("mode asing: kode = %q, mau INVALID_OPTIONS", codeOf(err))
	}
	if _, _, err := m.Feed("tidak-ada", []byte{1}); codeOf(err) != CodeSessionNotFound {
		t.Fatalf("feed tanpa sesi: kode = %q, mau SESSION_NOT_FOUND", codeOf(err))
	}
}
