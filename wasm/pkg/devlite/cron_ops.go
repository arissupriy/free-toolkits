// Cron Parser (konsep §4 #49, Jebakan 4): adhocore/gronx v1.20.14.
// Mendukung 5/6/7 segmen (L, W, #) + NextTick. Zona waktu TIDAK memakai
// time/tzdata (dilarang — +450 KB): Go menghitung dalam FixedZone dari
// offset menit yang dikirim JS (dihitung via Intl.DateTimeFormat), dan
// tampilan zona IANA diformat di browser. Offset tetap pada waktu
// referensi — pergeseran DST di tengah deretan next-runs bersifat
// aproksimasi (dicatat di UI).
package devlite

import (
	"encoding/json/v2"
	"time"

	"github.com/adhocore/gronx"
)

// CronParse memvalidasi ekspresi cron dan menghitung jadwal berikutnya.
// refUnixMs: epoch ms referensi (0 = sekarang). count: 1..50.
// tzOffsetMin: offset zona dari UTC dalam menit (dari Intl JS).
func CronParse(expr string, refUnixMs int64, count int, tzOffsetMin int) ([]byte, map[string]any, error) {
	if count < 1 {
		count = 10
	}
	if count > 50 {
		count = 50
	}
	trimmed := trimSpace(expr)
	if trimmed == "" {
		return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: "Ekspresi cron kosong — tulis ekspresi dulu."}
	}
	if !gronx.IsValid(trimmed) {
		return nil, nil, &CodedError{
			Code:    "VALIDATION_FAILED",
			Message: "Ekspresi cron tidak valid — periksa jumlah segmen (5–7) dan sintaks tiap segmen.",
		}
	}
	segs, err := gronx.Segments(trimmed)
	if err != nil {
		return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: err.Error()}
	}
	loc := time.FixedZone("", tzOffsetMin*60)
	var ref time.Time
	if refUnixMs == 0 {
		ref = time.Now().In(loc)
	} else {
		ref = time.UnixMilli(refUnixMs).In(loc)
	}
	next := make([]int64, 0, count)
	cursor := ref
	for i := 0; i < count; i++ {
		nxt, err := gronx.NextTickAfter(trimmed, cursor, false)
		if err != nil {
			// Sintaks valid tapi tidak ada jadwal berikutnya (mis. 31 Feb).
			return nil, nil, &CodedError{Code: "VALIDATION_FAILED", Message: "Tidak ada jadwal berikutnya untuk ekspresi ini — tanggal yang diminta tidak pernah terjadi (mis. 31 Februari)."}
		}
		next = append(next, nxt.UnixMilli())
		cursor = nxt
	}
	out, err := json.Marshal(map[string]any{
		"valid":    true,
		"segments": segs,
		"nextRuns": next,
		"refMs":    ref.UnixMilli(),
	})
	if err != nil {
		return nil, nil, &CodedError{Code: "INTERNAL_ERROR", Message: err.Error()}
	}
	return out, map[string]any{
		"segments": segs,
		"count":    len(next),
	}, nil
}

func trimSpace(s string) string {
	start := 0
	for start < len(s) && (s[start] == ' ' || s[start] == '\t' || s[start] == '\n' || s[start] == '\r') {
		start++
	}
	end := len(s)
	for end > start && (s[end-1] == ' ' || s[end-1] == '\t' || s[end-1] == '\n' || s[end-1] == '\r') {
		end--
	}
	return s[start:end]
}
