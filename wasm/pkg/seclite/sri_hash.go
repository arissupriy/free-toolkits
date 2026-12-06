// #156 SRI Hash Generator & Verifier (konsep §5, W3C SRI).
// Menghitung SHA-256/384/512 (base64) dari konten, membuat tag <script> /
// <link> dengan integrity + crossorigin="anonymous", dan memverifikasi
// nilai integrity tempelan terhadap konten.
package seclite

import (
	"crypto/sha256"
	"crypto/sha512"
	"encoding/base64"
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

func hashB64(algo string, input []byte) (string, bool) {
	switch algo {
	case "sha256":
		sum := sha256.Sum256(input)
		return base64.StdEncoding.EncodeToString(sum[:]), true
	case "sha384":
		sum := sha512.Sum384(input)
		return base64.StdEncoding.EncodeToString(sum[:]), true
	case "sha512":
		sum := sha512.Sum512(input)
		return base64.StdEncoding.EncodeToString(sum[:]), true
	}
	return "", false
}

// extractIntegrity menerima nilai integrity mentah ("sha384-...") atau
// tag HTML lengkap yang mengandung integrity="...".
func extractIntegrity(s string) string {
	s = strings.TrimSpace(s)
	if idx := strings.Index(s, `integrity="`); idx >= 0 {
		rest := s[idx+len(`integrity="`):]
		if end := strings.Index(rest, `"`); end >= 0 {
			return rest[:end]
		}
	}
	if idx := strings.Index(s, `integrity='`); idx >= 0 {
		rest := s[idx+len(`integrity='`):]
		if end := strings.Index(rest, `'`); end >= 0 {
			return rest[:end]
		}
	}
	return s
}

// SRIHash: mode "generate" (default) atau "verify".
// opts: algorithm ("sha256"|"sha384"|"sha512"|"all"), mode, url, integrity.
func SRIHash(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	if len(input) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("Tempel atau jatuhkan konten file yang ingin dihitung hash-nya.")
	}
	mode := optString(opts, "mode", "generate")
	algo := strings.ToLower(optString(opts, "algorithm", "all"))
	url := optString(opts, "url", "")

	if mode == "verify" {
		integrity := extractIntegrity(optString(opts, "integrity", ""))
		if integrity == "" {
			return secmodel.SecAuditReport{}, validationFailed("Tempel nilai integrity (mis. sha384-...) atau tag <script>/<link> lengkap untuk diverifikasi.")
		}
		dash := strings.Index(integrity, "-")
		if dash <= 0 {
			return secmodel.SecAuditReport{}, validationFailed("Format integrity tidak dikenali — harus diawali sha256-, sha384-, atau sha512-.")
		}
		alg := integrity[:dash]
		want := integrity[dash+1:]
		got, ok := hashB64(alg, input)
		if !ok {
			return secmodel.SecAuditReport{}, validationFailed("Algoritma tidak dikenali: " + alg + " — pakai sha256, sha384, atau sha512.")
		}
		metadata := map[string]any{
			"match": got == want, "algorithm": alg,
			"expected": integrity, "actual": alg + "-" + got,
		}
		if got == want {
			return secmodel.NewReport("sri-hash", []secmodel.SecurityFinding{
				f("SRI-VERIFY-MATCH", "Integrity cocok — konten tidak berubah", secmodel.SevPass,
					"W3C Subresource Integrity", "integrity: "+integrity,
					"Hash konten sama dengan nilai integrity — file yang dimuat sama dengan yang Anda periksa.",
					"Tidak ada tindakan. Pakai tag ini apa adanya.", ""),
			}, metadata), nil
		}
		return secmodel.NewReport("sri-hash", []secmodel.SecurityFinding{
			f("SRI-VERIFY-MISMATCH", "Integrity TIDAK COCOK — konten berubah / file salah", secmodel.SevCritical,
				"W3C Subresource Integrity", "diharapkan: "+integrity,
				"Hash konten berbeda dari nilai integrity — file sudah berubah sejak tag dibuat, atau Anda memeriksa file yang salah.",
				"JANGAN pakai tag ini. Buat ulang hash dari file yang benar, atau periksa apakah CDN/file disusupi.",
				""),
		}, metadata), nil
	}

	// Mode generate.
	algos := []string{"sha256", "sha384", "sha512"}
	if algo != "all" {
		if _, ok := hashB64(algo, input); !ok {
			return secmodel.SecAuditReport{}, validationFailed("Algoritma tidak dikenali: " + algo + " — pakai sha256, sha384, sha512, atau all.")
		}
		algos = []string{algo}
	}
	metadata := map[string]any{"algorithm": algo}
	tagAlgo := "sha384"
	tagHash := ""
	for _, a := range algos {
		b64, _ := hashB64(a, input)
		full := a + "-" + b64
		metadata[a] = full
		if a == tagAlgo {
			tagHash = full
		}
	}
	if tagHash == "" {
		tagHash, _ = metadata[algos[0]].(string)
		tagAlgo = algos[0]
	}
	var findings []secmodel.SecurityFinding
	findings = append(findings, f("SRI-GENERATED", "Hash SRI dibuat ("+strings.Join(algos, ", ")+")", secmodel.SevPass,
		"W3C Subresource Integrity", "algoritma: "+strings.Join(algos, ", "),
		"Hash Subresource Integrity berhasil dihitung dari konten. Salin tag di bawah ke HTML Anda.",
		"Pakai sha384 untuk keseimbangan keamanan dan panjang; tambahkan crossorigin=\"anonymous\" agar browser memverifikasi.",
		""))
	if url != "" {
		metadata["tagScript"] = `<script src="` + url + `" integrity="` + tagHash + `" crossorigin="anonymous"></script>`
		metadata["tagLink"] = `<link rel="stylesheet" href="` + url + `" integrity="` + tagHash + `" crossorigin="anonymous">`
	} else {
		findings = append(findings, f("SRI-NO-URL", "URL file belum diisi — tag belum bisa dibuat", secmodel.SevInfo,
			"W3C Subresource Integrity", "url kosong",
			"Hash sudah dihitung; isi URL file (src/href) untuk menghasilkan tag <script>/<link> siap salin.",
			"Isi kolom URL file, lalu salin tag yang dihasilkan.", ""))
	}
	return secmodel.NewReport("sri-hash", findings, metadata), nil
}
