// #65 UUID (v4, v7) / ULID / NanoID Bulk Generator (konsep §2, RFC 9562).
// UUID via github.com/google/uuid v1.6.0 — JANGAN pakai stdlib uuid Go 1.27
// untuk Version()/Time() (Jebakan 12; stdlib tidak punya API itu).
// Monotonisitas UUID v7 dijamin google/uuid dalam satu proses/batch
// (lastV7time + mutex, RFC 9562 §6.2 metode 2). ULID via oklog/ulid/v2
// v2.1.2 (entropi monotonik); NanoID via go-nanoid/v2 v2.1.0.
package cryptolite

import (
	"crypto/rand"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	nanoid "github.com/matoous/go-nanoid/v2"
	"github.com/oklog/ulid/v2"
)

const defaultNanoAlphabet = "_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

// UUIDBulk membuat count ID sekaligus (1..10.000) + hitung duplikat.
// opts: kind (uuid4|uuid7|ulid|nanoid), count, nanoidLength,
// nanoidAlphabet.
func UUIDBulk(opts map[string]string) ([]byte, error) {
	kind := strings.ToLower(optString(opts, "kind", "uuid4"))
	count := optInt(opts, "count", 1)
	if count < 1 || count > 10000 {
		return nil, validationFailed("Jumlah harus 1–10.000.")
	}
	ids := make([]string, 0, count)
	seen := map[string]bool{}
	duplicates := 0
	switch kind {
	case "uuid4":
		for i := 0; i < count; i++ {
			id := uuid.New().String()
			if seen[id] {
				duplicates++
			}
			seen[id] = true
			ids = append(ids, id)
		}
	case "uuid7":
		for i := 0; i < count; i++ {
			id, err := uuid.NewV7()
			if err != nil {
				return nil, internalError("Gagal membuat UUID v7.")
			}
			s := id.String()
			if seen[s] {
				duplicates++
			}
			seen[s] = true
			ids = append(ids, s)
		}
	case "ulid":
		entropy := ulid.Monotonic(rand.Reader, 0)
		for i := 0; i < count; i++ {
			id, err := ulid.New(ulid.Timestamp(time.Now()), entropy)
			if err != nil {
				return nil, internalError("Gagal membuat ULID.")
			}
			s := id.String()
			if seen[s] {
				duplicates++
			}
			seen[s] = true
			ids = append(ids, s)
		}
	case "nanoid":
		length := optInt(opts, "nanoidLength", 21)
		if length < 1 || length > 128 {
			return nil, validationFailed("Panjang NanoID harus 1–128.")
		}
		alphabet := optString(opts, "nanoidAlphabet", defaultNanoAlphabet)
		if len(alphabet) == 0 || len(alphabet) > 255 {
			return nil, validationFailed("Alfabet NanoID harus 1–255 karakter.")
		}
		for i := 0; i < count; i++ {
			id, err := nanoid.Generate(alphabet, length)
			if err != nil {
				return nil, validationFailed("Tidak bisa membuat NanoID: " + err.Error())
			}
			if seen[id] {
				duplicates++
			}
			seen[id] = true
			ids = append(ids, id)
		}
	default:
		return nil, validationFailed("Jenis ID tidak dikenal: " + kind + " — pakai uuid4, uuid7, ulid, atau nanoid.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"uuid-ulid-nanoid-generator","kind":`)
	sb.WriteString(quoteJSON(kind))
	sb.WriteString(`,"count":`)
	sb.WriteString(strconv.Itoa(count))
	sb.WriteString(`,"duplicates":`)
	sb.WriteString(strconv.Itoa(duplicates))
	sb.WriteString(`,"ids":[`)
	for i, id := range ids {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(quoteJSON(id))
	}
	sb.WriteString(`]}`)
	return []byte(sb.String()), nil
}
