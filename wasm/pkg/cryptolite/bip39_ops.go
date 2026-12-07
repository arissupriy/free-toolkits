// #66 BIP39 Mnemonic / Passphrase Generator (konsep §2).
// IMPLEMENTASI SENDIRI dari stdlib — tyler-smith/go-bip39 DIHAPUS dari
// GitHub dan cosmos/go-bip39 tidak dipakai (Jebakan 2). Wordlist Inggris
// resmi bitcoin/bips (2.048 kata, lisensi MIT) di-embed dan hash
// SHA-256-nya diasertasi saat build oleh scripts/check-bip39-wordlist.mjs
// (delta 04-16, pin 2f5eed53…). Normalisasi NFKD dilakukan lapisan JS
// klien sebelum mnemonic/passphrase dikirim ke sini.
// Seed: PBKDF2-HMAC-SHA-512, 2.048 iterasi, salt "mnemonic"+passphrase,
// 64 byte (tanda tangan generik stdlib crypto/pbkdf2 — Jebakan 9).
package cryptolite

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/sha512"
	_ "embed"
	"encoding/hex"
	"strconv"
	"strings"
)

//go:embed wordlist/english.txt
var bip39WordlistRaw string

var bip39Words []string
var bip39Index map[string]int

func bip39Load() {
	if bip39Words != nil {
		return
	}
	lines := strings.Split(strings.TrimRight(bip39WordlistRaw, "\n"), "\n")
	bip39Words = make([]string, 0, len(lines))
	bip39Index = make(map[string]int, len(lines))
	for i, w := range lines {
		w = strings.TrimSpace(w)
		bip39Words = append(bip39Words, w)
		bip39Index[w] = i
	}
}

// entropyToMnemonicWords mengubah entropi (128–256 bit, kelipatan 32)
// menjadi indeks kata BIP39 (checksum = bit pertama ENT/32 dari
// SHA-256(entropi), lalu bitstream dipotong per 11 bit).
func entropyToMnemonicWords(entropy []byte) ([]int, error) {
	ent := len(entropy) * 8
	if ent < 128 || ent > 256 || ent%32 != 0 {
		return nil, validationFailed("Entropi harus 128/160/192/224/256 bit.")
	}
	cs := ent / 32
	sum := sha256.Sum256(entropy)
	// Bitstream: entropi || bit pertama checksum.
	totalBits := ent + cs
	idx := make([]int, 0, totalBits/11)
	for pos := 0; pos < totalBits; pos += 11 {
		v := 0
		for b := 0; b < 11; b++ {
			bitPos := pos + b
			var bit byte
			if bitPos < ent {
				bit = (entropy[bitPos/8] >> (7 - bitPos%8)) & 1
			} else {
				cb := bitPos - ent
				bit = (sum[cb/8] >> (7 - cb%8)) & 1
			}
			v = v<<1 | int(bit)
		}
		idx = append(idx, v)
	}
	return idx, nil
}

// mnemonicToEntropy membalikkan mnemonic menjadi entropi, memvalidasi
// keanggotaan wordlist + checksum. Mengembalikan (entropy, kataSalah,
// indeksSalah, checksumOk).
func mnemonicToEntropy(words []string) ([]byte, string, int, bool) {
	bip39Load()
	n := len(words)
	if n != 12 && n != 15 && n != 18 && n != 21 && n != 24 {
		return nil, "", -1, false
	}
	totalBits := n * 11
	cs := totalBits / 33 // ENT = total*32/33, CS = total/33
	ent := totalBits - cs
	entropy := make([]byte, ent/8)
	var checksumBits uint32
	for i, w := range words {
		v, ok := bip39Index[w]
		if !ok {
			return nil, w, i, false
		}
		for b := 0; b < 11; b++ {
			bit := (v >> (10 - b)) & 1
			bitPos := i*11 + b
			if bitPos < ent {
				if bit == 1 {
					entropy[bitPos/8] |= 1 << (7 - bitPos%8)
				}
			} else {
				checksumBits = checksumBits<<1 | uint32(bit)
			}
		}
	}
	sum := sha256.Sum256(entropy)
	var want uint32
	for b := 0; b < cs; b++ {
		want = want<<1 | uint32((sum[b/8]>>(7-b%8))&1)
	}
	return entropy, "", -1, checksumBits == want
}

func splitMnemonic(s string) []string {
	return strings.Fields(strings.TrimSpace(s))
}

// Bip39Generate membuat mnemonic baru dari entropi crypto/rand.
// opts: words (12|15|18|21|24, default 12).
func Bip39Generate(opts map[string]string) ([]byte, error) {
	bip39Load()
	if len(bip39Words) != 2048 {
		return nil, internalError("Wordlist BIP39 tidak lengkap (bukan 2.048 kata).")
	}
	count := optInt(opts, "words", 12)
	if count != 12 && count != 15 && count != 18 && count != 21 && count != 24 {
		return nil, validationFailed("Jumlah kata harus 12, 15, 18, 21, atau 24.")
	}
	entropy := make([]byte, count*4/3) // 12 kata -> 16 byte (128 bit)
	if _, err := rand.Read(entropy); err != nil {
		return nil, internalError("Gagal membuat entropi acak.")
	}
	idx, err := entropyToMnemonicWords(entropy)
	if err != nil {
		return nil, err
	}
	words := make([]string, len(idx))
	for i, v := range idx {
		words[i] = bip39Words[v]
	}
	return bip39GenerateJSON(words, entropy), nil
}

func bip39GenerateJSON(words []string, entropy []byte) []byte {
	var sb strings.Builder
	sb.WriteString(`{"tool":"bip39-mnemonic-generator","mnemonic":`)
	sb.WriteString(quoteJSON(strings.Join(words, " ")))
	sb.WriteString(`,"words":[`)
	for i, w := range words {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(quoteJSON(w))
	}
	sb.WriteString(`],"wordCount":`)
	sb.WriteString(strconv.Itoa(len(words)))
	sb.WriteString(`,"entropyHex":`)
	sb.WriteString(quoteJSON(hex.EncodeToString(entropy)))
	sb.WriteByte('}')
	return []byte(sb.String())
}

// Bip39Validate memeriksa mnemonic tempelan: keanggotaan wordlist +
// checksum. Hasil selalu JSON sukses (valid true/false) kecuali input
// kosong / jumlah kata salah.
func Bip39Validate(input []byte) ([]byte, error) {
	words := splitMnemonic(string(input))
	if len(words) == 0 {
		return nil, validationFailed("Mnemonic kosong — tempel frasa 12/15/18/21/24 kata.")
	}
	if len(words) != 12 && len(words) != 15 && len(words) != 18 && len(words) != 21 && len(words) != 24 {
		return nil, codedError("INVALID_MNEMONIC", "Jumlah kata harus 12, 15, 18, 21, atau 24 — diterima "+strconv.Itoa(len(words))+" kata.")
	}
	entropy, wrongWord, wrongIdx, checksumOk := mnemonicToEntropy(words)
	var sb strings.Builder
	sb.WriteString(`{"tool":"bip39-mnemonic-generator","wordCount":`)
	sb.WriteString(strconv.Itoa(len(words)))
	if wrongWord != "" {
		sb.WriteString(`,"valid":false,"checksumOk":false,"unknownWord":`)
		sb.WriteString(quoteJSON(wrongWord))
		sb.WriteString(`,"unknownIndex":`)
		sb.WriteString(strconv.Itoa(wrongIdx))
	} else if !checksumOk {
		sb.WriteString(`,"valid":false,"checksumOk":false`)
	} else {
		sb.WriteString(`,"valid":true,"checksumOk":true,"entropyHex":`)
		sb.WriteString(quoteJSON(hex.EncodeToString(entropy)))
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// Bip39Seed menurunkan seed 64 byte dari mnemonic + passphrase opsional.
// Mnemonic divalidasi dulu — mnemonic tidak valid ditolak INVALID_MNEMONIC.
func Bip39Seed(input []byte, opts map[string]string) ([]byte, error) {
	mnemonic := strings.TrimSpace(string(input))
	words := splitMnemonic(mnemonic)
	if len(words) == 0 {
		return nil, validationFailed("Mnemonic kosong — buat atau tempel mnemonic dulu.")
	}
	_, wrongWord, wrongIdx, checksumOk := mnemonicToEntropy(words)
	if wrongWord != "" {
		return nil, codedError("INVALID_MNEMONIC", "Kata ke-"+strconv.Itoa(wrongIdx+1)+" (\""+wrongWord+"\") tidak ada di wordlist BIP39 Inggris.")
	}
	if !checksumOk {
		return nil, codedError("INVALID_MNEMONIC", "Checksum mnemonic tidak cocok — ada kata yang salah atau urutannya tertukar.")
	}
	passphrase := optString(opts, "passphrase", "")
	seed, err := pbkdf2.Key(sha512.New, mnemonic, []byte("mnemonic"+passphrase), 2048, 64)
	if err != nil {
		return nil, internalError("Gagal menurunkan seed BIP39.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"bip39-mnemonic-generator","seedHex":`)
	sb.WriteString(quoteJSON(hex.EncodeToString(seed)))
	sb.WriteString(`,"wordCount":`)
	sb.WriteString(strconv.Itoa(len(words)))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
