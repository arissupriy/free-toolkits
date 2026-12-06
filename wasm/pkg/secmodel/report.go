// Package secmodel adalah model laporan baku Kategori 12 (konsep §6):
// SecurityFinding + SecAuditReport. Tanpa encoding/json dan tanpa fmt —
// JSON ditulis manual (writer kecil di bawah) agar modul TinyGo tetap
// ramping, mengikuti pola img-lite. Semua nilai string di-escape sesuai
// RFC 8259 sehingga output selalu JSON valid.
package secmodel

import (
	"strconv"
	"strings"
)

// SecSeverity: tingkat keparahan temuan (konsep §6).
type SecSeverity string

const (
	SevCritical SecSeverity = "critical"
	SevHigh     SecSeverity = "high"
	SevMedium   SecSeverity = "medium"
	SevLow      SecSeverity = "low"
	SevInfo     SecSeverity = "info"
	SevPass     SecSeverity = "pass"
)

// FindingLocation: posisi temuan (baris/kolom 1-based, field = nama
// header/cookie/directive bila relevan).
type FindingLocation struct {
	File   string
	Line   int
	Column int
	Field  string
}

// SecurityFinding: satu temuan audit (konsep §6). EvidenceMasked WAJIB
// sudah tersamar bila berisi nilai rahasia — jangan pernah isi dengan
// nilai mentah token/kredensial.
type SecurityFinding struct {
	ID             string
	Title          string
	Severity       SecSeverity
	StandardRef    string
	Location       *FindingLocation
	EvidenceMasked string
	Description    string
	Remediation    string
	FixSnippet     string
}

// SecSummary: hitung temuan per severity.
type SecSummary struct {
	Critical int
	High     int
	Medium   int
	Low      int
	Info     int
	Pass     int
}

// SecAuditReport: laporan audit seragam untuk semua 20 tool (konsep §6).
// Score -1 berarti tool tidak memakai skor numerik; Grade kosong berarti
// tool tidak memakai nilai huruf. Metadata bernilai string/int/bool/
// []string/[]any/map[string]any (lihat writeValue).
type SecAuditReport struct {
	Tool     string
	Grade    string
	Score    int
	Summary  SecSummary
	Findings []SecurityFinding
	Metadata map[string]any
	Elapsed  int64 // ms; diisi worker, bukan handler
}

// Summarize menghitung ringkasan severity dari daftar temuan.
func Summarize(findings []SecurityFinding) SecSummary {
	var s SecSummary
	for _, f := range findings {
		switch f.Severity {
		case SevCritical:
			s.Critical++
		case SevHigh:
			s.High++
		case SevMedium:
			s.Medium++
		case SevLow:
			s.Low++
		case SevInfo:
			s.Info++
		case SevPass:
			s.Pass++
		}
	}
	return s
}

// ScoreFromFindings: skor 0-100 dari penalti per severity (kritis 25,
// high 15, medium 10, low 5, info/pass 0) + nilai huruf A+..F.
func ScoreFromFindings(findings []SecurityFinding) (score int, grade string) {
	score = 100
	for _, f := range findings {
		switch f.Severity {
		case SevCritical:
			score -= 25
		case SevHigh:
			score -= 15
		case SevMedium:
			score -= 10
		case SevLow:
			score -= 5
		}
	}
	if score < 0 {
		score = 0
	}
	switch {
	case score >= 95:
		grade = "A+"
	case score >= 90:
		grade = "A"
	case score >= 80:
		grade = "B"
	case score >= 70:
		grade = "C"
	case score >= 60:
		grade = "D"
	default:
		grade = "F"
	}
	return score, grade
}

// NewReport merangkai laporan lengkap dari daftar temuan: ringkasan +
// skor + nilai dihitung otomatis.
func NewReport(tool string, findings []SecurityFinding, metadata map[string]any) SecAuditReport {
	score, grade := ScoreFromFindings(findings)
	if findings == nil {
		findings = []SecurityFinding{}
	}
	return SecAuditReport{
		Tool:     tool,
		Grade:    grade,
		Score:    score,
		Summary:  Summarize(findings),
		Findings: findings,
		Metadata: metadata,
	}
}

// --- Penulis JSON manual (tanpa encoding/json) ---

// escapeJSONString benar untuk kontrol < 0x20 (dua digit hex, nol di depan).
func escapeJSON(s string) string {
	var sb strings.Builder
	sb.WriteByte('"')
	for _, r := range s {
		switch r {
		case '"':
			sb.WriteString("\\\"")
		case '\\':
			sb.WriteString("\\\\")
		case '\n':
			sb.WriteString("\\n")
		case '\r':
			sb.WriteString("\\r")
		case '\t':
			sb.WriteString("\\t")
		case '\b':
			sb.WriteString("\\b")
		case '\f':
			sb.WriteString("\\f")
		default:
			if r < 0x20 {
				const hex = "0123456789abcdef"
				sb.WriteString("\\u00")
				sb.WriteByte(hex[byte(r)>>4])
				sb.WriteByte(hex[byte(r)&0x0f])
			} else {
				sb.WriteRune(r)
			}
		}
	}
	sb.WriteByte('"')
	return sb.String()
}

func writeValue(sb *strings.Builder, v any) {
	switch t := v.(type) {
	case nil:
		sb.WriteString("null")
	case string:
		sb.WriteString(escapeJSON(t))
	case bool:
		if t {
			sb.WriteString("true")
		} else {
			sb.WriteString("false")
		}
	case int:
		sb.WriteString(strconv.Itoa(t))
	case int64:
		sb.WriteString(strconv.FormatInt(t, 10))
	case float64:
		sb.WriteString(strconv.FormatFloat(t, 'f', -1, 64))
	case []string:
		sb.WriteByte('[')
		for i, e := range t {
			if i > 0 {
				sb.WriteByte(',')
			}
			sb.WriteString(escapeJSON(e))
		}
		sb.WriteByte(']')
	case []any:
		sb.WriteByte('[')
		for i, e := range t {
			if i > 0 {
				sb.WriteByte(',')
			}
			writeValue(sb, e)
		}
		sb.WriteByte(']')
	case map[string]any:
		writeObject(sb, t)
	default:
		sb.WriteString("null")
	}
}

func writeObject(sb *strings.Builder, m map[string]any) {
	sb.WriteByte('{')
	// Urutan kunci tidak dijamin (map Go) — pemakaian metadata di UI
	// tidak bergantung pada urutan; tes memakai substring, bukan
	// perbandingan string penuh.
	first := true
	for k, v := range m {
		if !first {
			sb.WriteByte(',')
		}
		first = false
		sb.WriteString(escapeJSON(k))
		sb.WriteByte(':')
		writeValue(sb, v)
	}
	sb.WriteByte('}')
}

func writeFinding(sb *strings.Builder, f SecurityFinding) {
	sb.WriteString(`{"id":`)
	sb.WriteString(escapeJSON(f.ID))
	sb.WriteString(`,"title":`)
	sb.WriteString(escapeJSON(f.Title))
	sb.WriteString(`,"severity":`)
	sb.WriteString(escapeJSON(string(f.Severity)))
	if f.StandardRef != "" {
		sb.WriteString(`,"standardRef":`)
		sb.WriteString(escapeJSON(f.StandardRef))
	}
	if f.Location != nil {
		loc := f.Location
		sb.WriteString(`,"location":{`)
		first := true
		add := func(key, val string) {
			if !first {
				sb.WriteByte(',')
			}
			first = false
			sb.WriteString(escapeJSON(key))
			sb.WriteByte(':')
			sb.WriteString(val)
		}
		if loc.File != "" {
			add("file", escapeJSON(loc.File))
		}
		if loc.Line > 0 {
			add("line", strconv.Itoa(loc.Line))
		}
		if loc.Column > 0 {
			add("column", strconv.Itoa(loc.Column))
		}
		if loc.Field != "" {
			add("field", escapeJSON(loc.Field))
		}
		sb.WriteByte('}')
	}
	if f.EvidenceMasked != "" {
		sb.WriteString(`,"evidenceMasked":`)
		sb.WriteString(escapeJSON(f.EvidenceMasked))
	}
	sb.WriteString(`,"description":`)
	sb.WriteString(escapeJSON(f.Description))
	sb.WriteString(`,"remediation":`)
	sb.WriteString(escapeJSON(f.Remediation))
	if f.FixSnippet != "" {
		sb.WriteString(`,"fixSnippet":`)
		sb.WriteString(escapeJSON(f.FixSnippet))
	}
	sb.WriteByte('}')
}

// MarshalReport menulis SecAuditReport sebagai JSON (kontrak §6 TS).
func MarshalReport(r SecAuditReport) []byte {
	var sb strings.Builder
	sb.WriteString(`{"tool":`)
	sb.WriteString(escapeJSON(r.Tool))
	if r.Grade != "" {
		sb.WriteString(`,"grade":`)
		sb.WriteString(escapeJSON(r.Grade))
	}
	if r.Score >= 0 {
		sb.WriteString(`,"score":`)
		sb.WriteString(strconv.Itoa(r.Score))
	}
	s := r.Summary
	sb.WriteString(`,"summary":{"critical":`)
	sb.WriteString(strconv.Itoa(s.Critical))
	sb.WriteString(`,"high":`)
	sb.WriteString(strconv.Itoa(s.High))
	sb.WriteString(`,"medium":`)
	sb.WriteString(strconv.Itoa(s.Medium))
	sb.WriteString(`,"low":`)
	sb.WriteString(strconv.Itoa(s.Low))
	sb.WriteString(`,"info":`)
	sb.WriteString(strconv.Itoa(s.Info))
	sb.WriteString(`,"pass":`)
	sb.WriteString(strconv.Itoa(s.Pass))
	sb.WriteString(`},"findings":[`)
	for i, f := range r.Findings {
		if i > 0 {
			sb.WriteByte(',')
		}
		writeFinding(&sb, f)
	}
	sb.WriteString(`]`)
	if len(r.Metadata) > 0 {
		sb.WriteString(`,"metadata":`)
		writeObject(&sb, r.Metadata)
	}
	if r.Elapsed > 0 {
		sb.WriteString(`,"elapsedMs":`)
		sb.WriteString(strconv.FormatInt(r.Elapsed, 10))
	}
	sb.WriteByte('}')
	return []byte(sb.String())
}
