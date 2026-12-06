package seclite

import (
	"strings"
	"testing"

	"fee-toolkits/wasm/pkg/secmodel"
)

// ---------- #167 CVSS v4.0 & v3.1 ----------
//
// Vektor uji di bawah adalah CONTOH RESMI FIRST.org (dipublikasikan di
// spesifikasi CVSS v4.0 & v3.1 dan dipakai sebagai kasus uji referensi).
// Skor/nomenklatur yang diharapkan dicocokkan 100% dengan FIRST; pustaka
// pandatix/go-cvss v0.6.4 sendiri diuji differential-fuzz terhadap
// implementasi referensi FIRST, sehingga tes ini memverifikasi integrasi
// handler (parsing → skor → rating → nomenklatur) bukan rumus pustaka.

func TestCVSS40_FIRST_MaxVector_Score10(t *testing.T) {
	r, err := CalcCVSS([]byte("CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H"), nil)
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if got := r.Metadata["score"]; got != "10.0" {
		t.Errorf("skor harus 10.0, got %v", got)
	}
	if got := r.Metadata["rating"]; got != "CRITICAL" {
		t.Errorf("rating harus CRITICAL, got %v", got)
	}
	if got := r.Metadata["nomenclature"]; got != "CVSS-B" {
		t.Errorf("nomenklatur harus CVSS-B, got %v", got)
	}
	if r.Score != 100 || r.Grade != "F" {
		t.Errorf("laporan harus 100/F, got %d/%s", r.Score, r.Grade)
	}
}

func TestCVSS40_FIRST_Examples(t *testing.T) {
	cases := []struct {
		vector string
		score  string
		rating string
		nom    string
	}{
		// Contoh resmi FIRST: dampak penuh tanpa dampak sistem berikutnya.
		{"CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N", "9.3", "CRITICAL", "CVSS-B"},
		// Contoh resmi FIRST: tanpa dampak sistem rentan, dampak sistem berikutnya penuh.
		{"CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:N/VI:N/VA:N/SC:H/SI:H/SA:H", "7.9", "HIGH", "CVSS-B"},
		// Contoh resmi FIRST: metrik Threat terisi (E:U) → CVSS-BT.
		{"CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H/E:U", "9.1", "CRITICAL", "CVSS-BT"},
		// Contoh resmi FIRST: serangan fisik, kompleksitas tinggi.
		{"CVSS:4.0/AV:P/AC:H/AT:P/PR:H/UI:A/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N", "1.0", "LOW", "CVSS-B"},
		// Contoh resmi FIRST: skor menengah.
		{"CVSS:4.0/AV:L/AC:L/AT:N/PR:L/UI:P/VC:N/VI:H/VA:H/SC:N/SI:L/SA:L", "5.2", "MEDIUM", "CVSS-B"},
	}
	for _, tc := range cases {
		r, err := CalcCVSS([]byte(tc.vector), nil)
		if err != nil {
			t.Errorf("%s: err: %v", tc.vector, err)
			continue
		}
		if got := r.Metadata["score"]; got != tc.score {
			t.Errorf("%s: skor harus %s, got %v", tc.vector, tc.score, got)
		}
		if got := r.Metadata["rating"]; got != tc.rating {
			t.Errorf("%s: rating harus %s, got %v", tc.vector, tc.rating, got)
		}
		if got := r.Metadata["nomenclature"]; got != tc.nom {
			t.Errorf("%s: nomenklatur harus %s, got %v", tc.vector, tc.nom, got)
		}
	}
}

func TestCVSS31_FIRST_Examples(t *testing.T) {
	cases := []struct {
		vector string
		score  string
		rating string
	}{
		// Contoh resmi FIRST v3.1: skor maksimum (scope berubah).
		{"CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H", "10.0", "CRITICAL"},
		// Contoh resmi FIRST v3.1: skor maksimum (scope tidak berubah).
		{"CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", "9.8", "CRITICAL"},
		// Contoh resmi FIRST v3.1: privileges required tinggi.
		{"CVSS:3.1/AV:N/AC:L/PR:H/UI:N/S:U/C:H/I:H/A:H", "7.2", "HIGH"},
		// Contoh resmi FIRST v3.1: skor menengah, scope berubah.
		{"CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N", "5.4", "MEDIUM"},
	}
	for _, tc := range cases {
		r, err := CalcCVSS([]byte(tc.vector), nil)
		if err != nil {
			t.Errorf("%s: err: %v", tc.vector, err)
			continue
		}
		if got := r.Metadata["score"]; got != tc.score {
			t.Errorf("%s: skor harus %s, got %v", tc.vector, tc.score, got)
		}
		if got := r.Metadata["rating"]; got != tc.rating {
			t.Errorf("%s: rating harus %s, got %v", tc.vector, tc.rating, got)
		}
		if got := r.Metadata["version"]; got != "3.1" {
			t.Errorf("%s: version harus 3.1, got %v", tc.vector, got)
		}
	}
}

func TestCVSS_InvalidVector_Rejected(t *testing.T) {
	for _, v := range []string{
		"",
		"CVSS:4.0/AV:X/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H",
		"CVSS:4.0/AV:N/AC:L",
		"CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:X/I:H/A:H",
		"AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
	} {
		if _, err := CalcCVSS([]byte(v), nil); err == nil {
			t.Errorf("vektor %q harus ditolak", v)
		}
	}
}

func TestCVSS_NoImpact_NoneRating(t *testing.T) {
	r, err := CalcCVSS([]byte("CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:N/VI:N/VA:N/SC:N/SI:N/SA:N"), nil)
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	if got := r.Metadata["score"]; got != "0.0" {
		t.Errorf("skor harus 0.0, got %v", got)
	}
	if got := r.Metadata["rating"]; got != "NONE" {
		t.Errorf("rating harus NONE, got %v", got)
	}
	if r.Findings[0].Severity != secmodel.SevPass {
		t.Errorf("temuan utama harus pass, got %s", r.Findings[0].Severity)
	}
}

func TestCVSS_OutOfOrderVector_Rejected(t *testing.T) {
	// go-cvss menolak vektor yang metriknya tidak berurutan kanonis
	// (ErrInvalidMetricOrder) — benar per spesifikasi FIRST. UI builder
	// selalu menyusun vektor dalam urutan kanonis, jadi input pengguna
	// yang acak harus ditolak dengan pesan yang jelas, bukan ditebak.
	_, err := CalcCVSS([]byte("CVSS:4.0/SA:H/VC:H/AV:N/AC:L/AT:N/PR:N/UI:N/VI:H/VA:H/SC:H/SI:H"), nil)
	if err == nil {
		t.Fatalf("vektor berurutan acak harus ditolak")
	}
	if !strings.Contains(err.Error(), "invalid metric order") {
		t.Errorf("pesan error harus menyebut urutan metrik, got %v", err)
	}
}

func TestCVSS_VectorNormalizedInMetadata(t *testing.T) {
	// Vektor kanonis dipertahankan apa adanya pada metadata.
	r, err := CalcCVSS([]byte("CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H"), nil)
	if err != nil {
		t.Fatalf("err: %v", err)
	}
	got := r.Metadata["vector"].(string)
	if got != "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H" {
		t.Errorf("vektor harus dipertahankan kanonis, got %s", got)
	}
}
