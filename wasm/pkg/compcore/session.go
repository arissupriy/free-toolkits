// Package compcore adalah handler murni modul Go standar comp-core
// (fallback Wasm tool #87 — konsep Kategori 6 §3.A). Semua pekerjaan
// berjalan sebagai SESI streaming: Begin -> Feed(chunk)* -> Finish,
// sehingga file besar tidak pernah dimuat utuh dalam satu panggilan dan
// dekompresi ditegakkan oleh anggaran byte AKTUAL (delta 06-12) —
// penghitung berjalan di goroutine decoder dan menghentikan stream
// tepat saat byte keluaran melewati anggaran, bukan dari header.
package compcore

import (
	"bytes"
	"compress/flate"
	"compress/gzip"
	"compress/zlib"
	"errors"
	"fmt"
	"io"
	"runtime"
	"sync"

	"github.com/andybalholm/brotli"
	"github.com/klauspost/compress/zstd"
)

// Format yang didukung (nama kanonik lintas UI/worker/modul).
const (
	FormatGzip    = "gzip"
	FormatDeflate = "deflate" // DEFLATE mentah (RFC 1951)
	FormatZlib    = "zlib"    // DEFLATE + header/trailer zlib (RFC 1950)
	FormatBrotli  = "brotli"
	FormatZstd    = "zstd" // format Zstandard (RFC 8878) — versi modul klauspost BUKAN versi format (Jebakan 3)
)

// Mode sesi.
const (
	ModeCompress   = "compress"
	ModeDecompress = "decompress"
)

// DefaultMaxOutputBytes adalah anggaran dekompresi bersama delta 06-12:
// maks 2 GiB keluaran per operasi, dihitung dari byte aktual.
const DefaultMaxOutputBytes int64 = 2 * 1024 * 1024 * 1024

// Options membuka sesi. Level bersifat per-format:
// gzip/zlib/deflate: -1..9 (ala flate; -1 = default), brotli: 0..11,
// zstd: preset klauspost 1..4 (1 tercepat, 2 default, 3 lebih baik,
// 4 terbaik). MaxOutputBytes hanya berlaku untuk dekompresi (0 = default).
type Options struct {
	Format         string
	Mode           string
	Level          int
	LevelSet       bool
	MaxOutputBytes int64
}

func (o Options) maxOut() int64 {
	if o.MaxOutputBytes > 0 {
		return o.MaxOutputBytes
	}
	return DefaultMaxOutputBytes
}

func validFormat(f string) bool {
	switch f {
	case FormatGzip, FormatDeflate, FormatZlib, FormatBrotli, FormatZstd:
		return true
	}
	return false
}

// Session adalah satu operasi kompresi/dekompresi yang sedang berjalan.
type Session struct {
	format string
	mode   string
	maxOut int64

	inTotal  int64
	outTotal int64

	// Jalur kompresi (model dorong: Write tidak pernah memblokir).
	enc    io.WriteCloser
	encBuf *bytes.Buffer

	// Jalur dekompresi (io.Pipe + goroutine decoder).
	pr       *io.PipeReader
	pw       *io.PipeWriter
	decMu    sync.Mutex
	decBuf   bytes.Buffer
	decErr   error // *Error terminal dari goroutine decoder
	decClean bool   // decoder berakhir pada EOF bersih
	decDone  chan struct{}
}

func (s *Session) meta() map[string]any {
	return map[string]any{
		"format":   s.format,
		"mode":     s.mode,
		"inBytes":  s.inTotal,
		"outBytes": s.outTotal,
	}
}

// --- konstruksi encoder/decoder ---

func flateLevel(o Options) (int, error) {
	if !o.LevelSet {
		return flate.DefaultCompression, nil
	}
	if o.Level < -1 || o.Level > 9 {
		return 0, NewError(CodeInvalidOptions, "Level kompresi harus antara -1 dan 9.")
	}
	return o.Level, nil
}

func newEncoder(o Options, buf *bytes.Buffer) (io.WriteCloser, error) {
	switch o.Format {
	case FormatGzip:
		lvl, err := flateLevel(o)
		if err != nil {
			return nil, err
		}
		w, err := gzip.NewWriterLevel(buf, lvl)
		if err != nil {
			return nil, NewError(CodeInvalidOptions, err.Error())
		}
		return w, nil
	case FormatZlib:
		lvl, err := flateLevel(o)
		if err != nil {
			return nil, err
		}
		w, err := zlib.NewWriterLevel(buf, lvl)
		if err != nil {
			return nil, NewError(CodeInvalidOptions, err.Error())
		}
		return w, nil
	case FormatDeflate:
		lvl, err := flateLevel(o)
		if err != nil {
			return nil, err
		}
		w, err := flate.NewWriter(buf, lvl)
		if err != nil {
			return nil, NewError(CodeInvalidOptions, err.Error())
		}
		return w, nil
	case FormatBrotli:
		lvl := 6
		if o.LevelSet {
			lvl = o.Level
		}
		if lvl < 0 || lvl > 11 {
			return nil, NewError(CodeInvalidOptions, "Level Brotli harus antara 0 dan 11.")
		}
		return brotli.NewWriterLevel(buf, lvl), nil
	case FormatZstd:
		preset := zstd.SpeedDefault
		if o.LevelSet {
			switch o.Level {
			case 1:
				preset = zstd.SpeedFastest
			case 2:
				preset = zstd.SpeedDefault
			case 3:
				preset = zstd.SpeedBetterCompression
			case 4:
				preset = zstd.SpeedBestCompression
			default:
				return nil, NewError(CodeInvalidOptions, "Preset level Zstd harus 1 (tercepat) sampai 4 (terbaik).")
			}
		}
		w, err := zstd.NewWriter(buf, zstd.WithEncoderLevel(preset))
		if err != nil {
			return nil, NewError(CodeInternal, err.Error())
		}
		return w, nil
	}
	return nil, NewError(CodeUnsupported, "Format tidak didukung: "+o.Format)
}

func newDecoder(format string, r io.Reader) (io.Reader, func(), error) {
	switch format {
	case FormatGzip:
		zr, err := gzip.NewReader(r)
		if err != nil {
			return nil, nil, err
		}
		return zr, func() { _ = zr.Close() }, nil
	case FormatZlib:
		zr, err := zlib.NewReader(r)
		if err != nil {
			return nil, nil, err
		}
		return zr, func() { _ = zr.Close() }, nil
	case FormatDeflate:
		fr := flate.NewReader(r)
		return fr, func() { _ = fr.Close() }, nil
	case FormatBrotli:
		return brotli.NewReader(r), func() {}, nil
	case FormatZstd:
		dec, err := zstd.NewReader(r)
		if err != nil {
			return nil, nil, err
		}
		return dec, func() { dec.Close() }, nil
	}
	return nil, nil, NewError(CodeUnsupported, "Format tidak didukung: "+format)
}

// corruptErr memetakan error codec apa pun menjadi CORRUPT_STREAM ter-pin.
func corruptErr(err error) *Error {
	return &Error{
		Code:    CodeCorrupt,
		Message: "Stream terkompresi rusak, terpotong, atau formatnya tidak cocok: " + err.Error(),
		Err:     err,
	}
}

func budgetErr(maxOut int64) *Error {
	return &Error{
		Code: CodeBudgetExceeded,
		Message: fmt.Sprintf("Hasil dekompresi melewati anggaran %d byte keluaran per operasi — proses dihentikan dari byte aktual (kemungkinan file bom dekompresi).",
			maxOut),
	}
}

// --- goroutine decoder (dekompresi) ---

func (s *Session) setDecErr(err error) {
	s.decMu.Lock()
	defer s.decMu.Unlock()
	if s.decErr == nil {
		s.decErr = err
	}
}

func (s *Session) decError() error {
	s.decMu.Lock()
	defer s.decMu.Unlock()
	return s.decErr
}

func (s *Session) drainDec() []byte {
	s.decMu.Lock()
	defer s.decMu.Unlock()
	if s.decBuf.Len() == 0 {
		return nil
	}
	out := make([]byte, s.decBuf.Len())
	copy(out, s.decBuf.Bytes())
	s.decBuf.Reset()
	return out
}

// runDecoder membaca decoder sampai EOF/error/anggaran jebol. Anggaran
// dihitung dari byte AKTUAL yang diproduksi decoder (delta 06-12).
func (s *Session) runDecoder() {
	dec, closeFn, err := newDecoder(s.format, s.pr)
	if err != nil {
		s.setDecErr(corruptErr(err))
		close(s.decDone)
		return
	}
	if closeFn != nil {
		defer closeFn()
	}
	tmp := make([]byte, 64*1024)
	for {
		n, rerr := dec.Read(tmp)
		if n > 0 {
			s.decMu.Lock()
			s.outTotal += int64(n)
			if s.outTotal > s.maxOut {
				s.decErr = budgetErr(s.maxOut)
				s.decMu.Unlock()
				// Bebaskan Feed yang mungkin terblokir menulis ke pipe.
				_ = s.pr.CloseWithError(errors.New("anggaran keluaran terlampaui"))
				close(s.decDone)
				return
			}
			s.decBuf.Write(tmp[:n])
			s.decMu.Unlock()
		}
		if rerr != nil {
			if errors.Is(rerr, io.EOF) {
				s.decMu.Lock()
				s.decClean = true
				s.decMu.Unlock()
			} else if s.decError() == nil {
				s.setDecErr(corruptErr(rerr))
			}
			close(s.decDone)
			return
		}
	}
}

// close menghentikan sesi dari luar (abort/batal): menutup pipe agar
// goroutine decoder dan Feed yang terblokir sama-sama terbebas.
func (s *Session) close() {
	if s.mode == ModeDecompress && s.pr != nil {
		_ = s.pr.CloseWithError(NewError(CodeCancelled, "Operasi dibatalkan."))
		_ = s.pw.CloseWithError(NewError(CodeCancelled, "Operasi dibatalkan."))
	}
}

// --- Manager ---

// Manager memegang semua sesi aktif (satu worker = satu manager).
type Manager struct {
	mu       sync.Mutex
	sessions map[string]*Session
}

// NewManager membuat manager sesi kosong.
func NewManager() *Manager {
	return &Manager{sessions: map[string]*Session{}}
}

// Begin membuka sesi baru untuk jobID; sesi lama dengan ID sama diabort.
func (m *Manager) Begin(id string, o Options) (map[string]any, error) {
	if !validFormat(o.Format) {
		return nil, NewError(CodeUnsupported, "Format tidak didukung: "+o.Format)
	}
	if o.Mode != ModeCompress && o.Mode != ModeDecompress {
		return nil, NewError(CodeInvalidOptions, "Mode harus \"compress\" atau \"decompress\".")
	}
	s := &Session{format: o.Format, mode: o.Mode, maxOut: o.maxOut()}
	switch o.Mode {
	case ModeCompress:
		s.encBuf = &bytes.Buffer{}
		enc, err := newEncoder(o, s.encBuf)
		if err != nil {
			return nil, err
		}
		s.enc = enc
	case ModeDecompress:
		s.pr, s.pw = io.Pipe()
		s.decDone = make(chan struct{})
		go s.runDecoder()
	}
	m.mu.Lock()
	if old, ok := m.sessions[id]; ok {
		old.close()
	}
	m.sessions[id] = s
	m.mu.Unlock()
	return s.meta(), nil
}

func (m *Manager) get(id string) (*Session, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	s, ok := m.sessions[id]
	if !ok {
		return nil, NewError(CodeSessionNotFound, "Sesi tidak ditemukan (sudah selesai atau dibatalkan).")
	}
	return s, nil
}

func (m *Manager) drop(id string) {
	m.mu.Lock()
	s, ok := m.sessions[id]
	if ok {
		delete(m.sessions, id)
	}
	m.mu.Unlock()
	if ok {
		s.close()
	}
}

// Feed memproses satu potongan masukan dan mengembalikan potongan
// keluaran yang siap (boleh kosong untuk kompresi yang masih menahan
// buffer internal codec).
func (m *Manager) Feed(id string, chunk []byte) ([]byte, map[string]any, error) {
	s, err := m.get(id)
	if err != nil {
		return nil, nil, err
	}
	if s.mode == ModeCompress {
		s.inTotal += int64(len(chunk))
		if len(chunk) > 0 {
			if _, werr := s.enc.Write(chunk); werr != nil {
				m.drop(id)
				return nil, nil, NewError(CodeInternal, "Gagal mengompresi: "+werr.Error())
			}
		}
		out := drainBuf(s.encBuf)
		s.outTotal += int64(len(out))
		return out, s.meta(), nil
	}
	out, ferr := s.feedDecompress(chunk)
	if ferr != nil {
		m.drop(id)
		return nil, nil, ferr
	}
	return out, s.meta(), nil
}

func (s *Session) feedDecompress(chunk []byte) ([]byte, error) {
	if err := s.decError(); err != nil {
		return nil, err
	}
	s.inTotal += int64(len(chunk))
	if len(chunk) > 0 {
		wch := make(chan error, 1)
		go func() {
			_, werr := s.pw.Write(chunk)
			wch <- werr
		}()
		select {
		case werr := <-wch:
			if werr != nil {
				if err := s.decError(); err != nil {
					return nil, err
				}
				return nil, NewError(CodeInternal, "Gagal menyalurkan data ke decoder: "+werr.Error())
			}
		case <-s.decDone:
			// Decoder berhenti lebih dulu. Dua kemungkinan: (a) stream
			// berakhir persis di batas potongan ini — tulisan sebenarnya
			// sudah tuntas dan goroutine penulis hanya belum sempat
			// mengirim hasilnya; (b) decoder mati (error/anggaran) atau
			// stream sudah selesai dan potongan ini memang berlebih.
			if err := s.decError(); err != nil {
				return nil, err
			}
			for i := 0; i < 1000; i++ {
				select {
				case werr := <-wch:
					if werr != nil {
						if err := s.decError(); err != nil {
							return nil, err
						}
						return nil, NewError(CodeInternal, "Gagal menyalurkan data ke decoder: "+werr.Error())
					}
					// Tulisan tuntas — lanjut ke drain di bawah.
					return s.drainDec(), nil
				default:
					runtime.Gosched()
				}
			}
			return nil, NewError(CodeCorrupt, "Data berlebih setelah akhir stream terkompresi.")
		}
	}
	if err := s.decError(); err != nil {
		return nil, err
	}
	return s.drainDec(), nil
}

// Finish menutup sesi: flush encoder / tutup pipe decoder, lalu
// kembalikan sisa keluaran + meta final.
func (m *Manager) Finish(id string) ([]byte, map[string]any, error) {
	s, err := m.get(id)
	if err != nil {
		return nil, nil, err
	}
	defer m.drop(id)
	if s.mode == ModeCompress {
		if cerr := s.enc.Close(); cerr != nil {
			return nil, nil, NewError(CodeInternal, "Gagal menutup stream kompresi: "+cerr.Error())
		}
		out := drainBuf(s.encBuf)
		s.outTotal += int64(len(out))
		return out, s.meta(), nil
	}
	_ = s.pw.Close()
	<-s.decDone
	if err := s.decError(); err != nil {
		return nil, nil, err
	}
	s.decMu.Lock()
	clean := s.decClean
	s.decMu.Unlock()
	if !clean {
		return nil, nil, NewError(CodeCorrupt, "Stream terkompresi berakhir tidak wajar.")
	}
	return s.drainDec(), s.meta(), nil
}

// Abort membuang sesi tanpa hasil (jalur batal best-effort dari worker).
func (m *Manager) Abort(id string) {
	m.drop(id)
}

func drainBuf(buf *bytes.Buffer) []byte {
	if buf.Len() == 0 {
		return nil
	}
	out := make([]byte, buf.Len())
	copy(out, buf.Bytes())
	buf.Reset()
	return out
}
