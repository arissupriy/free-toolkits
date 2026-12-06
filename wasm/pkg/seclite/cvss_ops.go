// Kalkulator CVSS v4.0 & v3.1 (#167) — memakai pandatix/go-cvss v0.6.4
// (Jebakan 9: rumus TIDAK ditulis ulang; skor, nomenklatur, dan rating
// berasal dari pustaka resmi yang terdaftar di FIRST CVSS resources).
// Tanpa encoding/json dan tanpa fmt — output lewat secmodel (JSON manual).
package seclite

import (
	"strconv"
	"strings"

	gocvss31 "github.com/pandatix/go-cvss/31"
	gocvss40 "github.com/pandatix/go-cvss/40"

	"fee-toolkits/wasm/pkg/secmodel"
)

// formatScore1: skor CVSS dengan tepat 1 desimal ("9.8", "10.0").
func formatScore1(score float64) string {
	return strconv.FormatFloat(score, 'f', 1, 64)
}

// ratingSeverity memetakan rating FIRST ke severity temuan.
func ratingSeverity(rating string) secmodel.SecSeverity {
	switch rating {
	case "CRITICAL":
		return secmodel.SevCritical
	case "HIGH":
		return secmodel.SevHigh
	case "MEDIUM":
		return secmodel.SevMedium
	case "LOW":
		return secmodel.SevLow
	default: // NONE
		return secmodel.SevPass
	}
}

// ratingGrade memetakan rating CVSS ke nilai huruf ScoreCard (semakin
// parah kerentanan, semakin "buruk" nilainya): NONE→A+, LOW→B,
// MEDIUM→C, HIGH→D, CRITICAL→F. Skor 0-100 di laporan = skor CVSS×10
// (dihitung terpisah di CalcCVSS).
func ratingGrade(rating string) string {
	switch rating {
	case "CRITICAL":
		return "F"
	case "HIGH":
		return "D"
	case "MEDIUM":
		return "C"
	case "LOW":
		return "B"
	default:
		return "A+"
	}
}

func remediationFor(rating string) string {
	switch rating {
	case "CRITICAL":
		return "Prioritaskan perbaikan segera: batasi eksposur (network segmentation, WAF, autentikasi), lalu tambal kerentanan. Tinjau ulang apakah sistem yang terdampak dapat dijangkau dari internet."
	case "HIGH":
		return "Jadwalkan perbaikan pada sprint berikutnya; sementara itu kurangi eksposur (batasi akses jaringan, perketat autentikasi) dan pantau eksploitasi."
	case "MEDIUM":
		return "Masukkan ke backlog perbaikan; perkuat kontrol kompensasi (monitoring, least privilege) sampai tambalan tersedia."
	case "LOW":
		return "Perbaiki saat ada kesempatan; dokumentasikan risiko yang diterima bila ditunda."
	default:
		return "Tidak ada dampak keamanan dari vektor ini — skor 0.0 berarti tidak ada kerentanan yang dapat dieksploitasi pada metrik yang dipilih."
	}
}

// CalcCVSS menghitung skor dari string vektor CVSS.
// Input: string vektor ("CVSS:4.0/..." atau "CVSS:3.1/...").
// Opsi: {"version": "40"|"31"} memaksa versi bila prefix tidak dikenali.
func CalcCVSS(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	vector := strings.TrimSpace(string(input))
	if vector == "" {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau bangun string vektor CVSS, contoh: CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H")
	}
	version := opts["version"]
	if version == "" {
		switch {
		case strings.HasPrefix(vector, "CVSS:4.0"):
			version = "40"
		case strings.HasPrefix(vector, "CVSS:3.1"), strings.HasPrefix(vector, "CVSS:3.0"):
			version = "31"
		default:
			return secmodel.SecAuditReport{}, validationFailed("Vektor harus diawali CVSS:4.0 atau CVSS:3.1")
		}
	}

	var score float64
	var rating, nomenclature, normVector, versionLabel string
	var extra []secmodel.SecurityFinding
	switch version {
	case "40":
		c, err := gocvss40.ParseVector(vector)
		if err != nil {
			return secmodel.SecAuditReport{}, validationFailed("Vektor CVSS v4.0 tidak valid: " + err.Error())
		}
		score = c.Score()
		nomenclature = c.Nomenclature()
		rating, _ = gocvss40.Rating(score)
		normVector = c.Vector()
		versionLabel = "4.0"
	case "31":
		c, err := gocvss31.ParseVector(vector)
		if err != nil {
			return secmodel.SecAuditReport{}, validationFailed("Vektor CVSS v3.1 tidak valid: " + err.Error())
		}
		score = c.BaseScore()
		rating, _ = gocvss31.Rating(score)
		normVector = c.Vector()
		versionLabel = "3.1"
		extra = append(extra, secmodel.SecurityFinding{
			ID:          "CVSS31-SCORES",
			Title:       "Skor temporal & lingkungan v3.1",
			Severity:    secmodel.SevInfo,
			StandardRef: "FIRST CVSS v3.1",
			Description: "Skor temporal " + formatScore1(c.TemporalScore()) + ", skor lingkungan " + formatScore1(c.EnvironmentalScore()) + ". Skor dasar di atas adalah skor utama; temporal/lingkungan menyesuaikan bila metriknya diisi pada vektor.",
		})
	default:
		return secmodel.SecAuditReport{}, validationFailed("Versi CVSS tidak dikenal: " + version + " (pakai 40 atau 31)")
	}

	scoreStr := formatScore1(score)
	sev := ratingSeverity(rating)
	grade := ratingGrade(rating)
	// Skor laporan 0-100 diskalakan dari skor CVSS.
	reportScore := int(score*10 + 0.5)

	nomText := ""
	if nomenclature != "" {
		nomText = " Nomenklatur " + nomenclature + " (B=Base, T=Threat, E=Environmental — menandai kelompok metrik yang terisi)."
	}
	findings := []secmodel.SecurityFinding{
		{
			ID:             "CVSS-SCORE",
			Title:          "Skor CVSS v" + versionLabel + ": " + scoreStr + " — " + rating,
			Severity:       sev,
			StandardRef:    "FIRST CVSS v" + versionLabel,
			EvidenceMasked: normVector,
			Description:    "Skor dihitung oleh pustaka resmi pandatix/go-cvss v0.6.4 dari vektor yang Anda berikan (rumus tidak ditulis ulang)." + nomText,
			Remediation:    remediationFor(rating),
		},
	}
	findings = append(findings, extra...)

	meta := map[string]any{
		"version":   versionLabel,
		"score":     scoreStr,
		"rating":    rating,
		"vector":    normVector,
		"nomenclature": nomenclature,
	}
	if version == "31" {
		// Skor temporal/lingkungan sudah dijelaskan di temuan info; simpan
		// juga sebagai metadata agar ringkasan Markdown di UI lengkap.
		meta["scoreNote"] = "Skor utama = skor dasar (Base). Lihat temuan info untuk temporal & lingkungan."
	}

	report := secmodel.SecAuditReport{
		Tool:     "cvss-calc",
		Grade:    grade,
		Score:    reportScore,
		Findings: findings,
		Metadata: meta,
	}
	report.Summary = secmodel.Summarize(findings)
	return report, nil
}
