// #56 Hash Generator + #57 File Checksum Verifier (konsep §2).
// Menghitung MD5, SHA-1, SHA-256/384/512, SHA-3 224/256/384/512, dan
// BLAKE3 dari input sekaligus. MD5/SHA-1 selalu berlabel lawas (Jebakan 10).
// Streaming: #57 mengirim file per chunk (4 MB) lewat hash-stream-* agar
// file tidak pernah dimuat utuh ke memori JS.
package cryptolite

import (
	"crypto/md5"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/sha3"
	"crypto/sha512"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"hash"
	"strconv"
	"strings"

	"lukechampine.com/blake3"
)

// hashAlgo: satu algoritma hash dengan nama tampilan + penanda lawas.
type hashAlgo struct {
	id     string
	legacy bool
	newFn  func() hash.Hash
}

// newBlake3 mengembalikan hash.Hash BLAKE3-256 tanpa kunci
// (lukechampine/blake3 v1.5.3: New(size, key)).
func newBlake3() hash.Hash { return blake3.New(32, nil) }

var hashAlgos = []hashAlgo{
	{id: "md5", legacy: true, newFn: func() hash.Hash { return md5.New() }},
	{id: "sha1", legacy: true, newFn: func() hash.Hash { return sha1.New() }},
	{id: "sha256", newFn: func() hash.Hash { return sha256.New() }},
	{id: "sha384", newFn: func() hash.Hash { return sha512.New384() }},
	{id: "sha512", newFn: func() hash.Hash { return sha512.New() }},
	{id: "sha3-224", newFn: func() hash.Hash { return sha3.New224() }},
	{id: "sha3-256", newFn: func() hash.Hash { return sha3.New256() }},
	{id: "sha3-384", newFn: func() hash.Hash { return sha3.New384() }},
	{id: "sha3-512", newFn: func() hash.Hash { return sha3.New512() }},
	{id: "blake3", newFn: newBlake3},
}

// hashRow adalah satu baris hasil: hex huruf kecil + Base64.
type hashRow struct {
	algo   string
	legacy bool
	hex    string
	b64    string
}

func computeHashes(input []byte) []hashRow {
	rows := make([]hashRow, 0, len(hashAlgos))
	for _, a := range hashAlgos {
		h := a.newFn()
		h.Write(input)
		sum := h.Sum(nil)
		rows = append(rows, hashRow{
			algo:   a.id,
			legacy: a.legacy,
			hex:    hex.EncodeToString(sum),
			b64:    base64.StdEncoding.EncodeToString(sum),
		})
	}
	return rows
}

func writeHashRow(sb *strings.Builder, r hashRow) {
	sb.WriteString(`{"algo":`)
	sb.WriteString(quoteJSON(r.algo))
	sb.WriteString(`,"hex":`)
	sb.WriteString(quoteJSON(r.hex))
	sb.WriteString(`,"b64":`)
	sb.WriteString(quoteJSON(r.b64))
	if r.legacy {
		sb.WriteString(`,"legacy":true`)
	}
	sb.WriteByte('}')
}

// detectAlgoFromHex menebak algoritma dari panjang hex yang ditempel
// (32 MD5 / 40 SHA-1 / 64 SHA-256 / 96 SHA-384 / 128 SHA-512). BLAKE3 dan
// SHA-3 harus dipilih manual karena panjangnya sama dengan SHA-2.
func detectAlgoFromHex(s string) string {
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "sha256-") || strings.HasPrefix(s, "sha384-") || strings.HasPrefix(s, "sha512-") {
		return s[:strings.Index(s, "-")]
	}
	switch len(s) {
	case 32:
		return "md5"
	case 40:
		return "sha1"
	case 64:
		return "sha256"
	case 96:
		return "sha384"
	case 128:
		return "sha512"
	}
	return ""
}

// verifyExpected membandingkan hash yang diharapkan dengan digest yang
// dihitung memakai subtle.ConstantTimeCompare bila panjang sama (dan
// perbandingan panjang dulu bila berbeda). expected boleh hex polos atau
// "algo-hex" (mis. "sha256-..."). Mengembalikan (algo, cocok, error).
func verifyExpected(rows []hashRow, expected, algoOpt string) (string, bool, error) {
	expected = strings.TrimSpace(expected)
	if expected == "" {
		return "", false, nil
	}
	algo := strings.ToLower(strings.TrimSpace(algoOpt))
	want := expected
	if idx := strings.Index(expected, "-"); idx > 0 {
		prefix := strings.ToLower(expected[:idx])
		for _, r := range rows {
			if r.algo == prefix {
				algo = prefix
				want = expected[idx+1:]
				break
			}
		}
	}
	if algo == "" {
		algo = detectAlgoFromHex(want)
	}
	if algo == "" {
		return "", false, validationFailed("Tidak bisa menebak algoritma dari hash yang ditempel (panjang hex tidak dikenal) — pilih algoritma secara manual (BLAKE3 / SHA-3).")
	}
	var got string
	for _, r := range rows {
		if r.algo == algo {
			got = r.hex
			break
		}
	}
	if got == "" {
		return algo, false, validationFailed("Algoritma tidak dikenal: " + algo)
	}
	wantLower := strings.ToLower(want)
	if len(wantLower) != len(got) {
		return algo, false, nil
	}
	wantBytes, err1 := hex.DecodeString(wantLower)
	gotBytes, err2 := hex.DecodeString(got)
	if err1 != nil || err2 != nil {
		return algo, false, validationFailed("Hash yang ditempel bukan hex yang valid.")
	}
	return algo, subtle.ConstantTimeCompare(wantBytes, gotBytes) == 1, nil
}

// HashAll menghitung semua hash sekaligus (dipakai #56 teks/file kecil
// dan #57). opts: expected (hash yang diharapkan), algorithm (manual).
func HashAll(input []byte, opts map[string]string) ([]byte, error) {
	if len(input) == 0 {
		return nil, validationFailed("Tempel teks atau pilih file yang ingin dihitung hash-nya.")
	}
	rows := computeHashes(input)
	algo, match, err := verifyExpected(rows, optString(opts, "expected", ""), optString(opts, "algorithm", ""))
	if err != nil {
		return nil, err
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"hash-generator","inputBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteString(`,"hashes":[`)
	for i, r := range rows {
		if i > 0 {
			sb.WriteByte(',')
		}
		writeHashRow(&sb, r)
	}
	sb.WriteString(`]`)
	if optString(opts, "expected", "") != "" {
		sb.WriteString(`,"compare":{"algorithm":`)
		sb.WriteString(quoteJSON(algo))
		sb.WriteString(`,"match":`)
		if match {
			sb.WriteString("true")
		} else {
			sb.WriteString("false")
		}
		sb.WriteString(`}`)
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// --- Streaming untuk #57 (file besar per chunk) ---

type hashSession struct {
	hashers []hash.Hash
	bytes   int
}

var hashSessions = map[string]*hashSession{}
var hashSessionSeq int

// HashStreamInit membuat sesi streaming (semua 10 hasher) dan
// mengembalikan id sesi.
func HashStreamInit() ([]byte, error) {
	hashSessionSeq++
	id := "hs" + strconv.Itoa(hashSessionSeq)
	hs := &hashSession{hashers: make([]hash.Hash, 0, len(hashAlgos))}
	for _, a := range hashAlgos {
		hs.hashers = append(hs.hashers, a.newFn())
	}
	hashSessions[id] = hs
	return []byte(`{"tool":"file-checksum-verifier","session":` + quoteJSON(id) + `}`), nil
}

// HashStreamUpdate memberi satu chunk ke sesi.
func HashStreamUpdate(input []byte, opts map[string]string) ([]byte, error) {
	hs, ok := hashSessions[optString(opts, "session", "")]
	if !ok {
		return nil, validationFailed("Sesi checksum tidak ditemukan — mulai ulang verifikasi file.")
	}
	for _, h := range hs.hashers {
		h.Write(input)
	}
	hs.bytes += len(input)
	return []byte(`{"tool":"file-checksum-verifier","session":` + quoteJSON(optString(opts, "session", "")) + `,"bytes":` + strconv.Itoa(hs.bytes) + `}`), nil
}

// HashStreamFinal menutup sesi dan mengembalikan semua digest (+ verdict
// bila expected diisi). Sesi dihapus agar tidak bocor antar file.
func HashStreamFinal(opts map[string]string) ([]byte, error) {
	id := optString(opts, "session", "")
	hs, ok := hashSessions[id]
	if !ok {
		return nil, validationFailed("Sesi checksum tidak ditemukan — mulai ulang verifikasi file.")
	}
	delete(hashSessions, id)
	rows := make([]hashRow, 0, len(hashAlgos))
	for i, a := range hashAlgos {
		sum := hs.hashers[i].Sum(nil)
		rows = append(rows, hashRow{
			algo:   a.id,
			legacy: a.legacy,
			hex:    hex.EncodeToString(sum),
			b64:    base64.StdEncoding.EncodeToString(sum),
		})
	}
	algo, match, err := verifyExpected(rows, optString(opts, "expected", ""), optString(opts, "algorithm", ""))
	if err != nil {
		return nil, err
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"file-checksum-verifier","inputBytes":`)
	sb.WriteString(strconv.Itoa(hs.bytes))
	sb.WriteString(`,"hashes":[`)
	for i, r := range rows {
		if i > 0 {
			sb.WriteByte(',')
		}
		writeHashRow(&sb, r)
	}
	sb.WriteString(`]`)
	if optString(opts, "expected", "") != "" {
		sb.WriteString(`,"compare":{"algorithm":`)
		sb.WriteString(quoteJSON(algo))
		sb.WriteString(`,"match":`)
		if match {
			sb.WriteString("true")
		} else {
			sb.WriteString("false")
		}
		sb.WriteString(`}`)
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
