// #166 security.txt (RFC 9116) Generator & Validator (sec-lite, TinyGo).
package seclite

import (
	"strings"
	"time"

	"fee-toolkits/wasm/pkg/secmodel"
)

// ValidateSecurityTxt memvalidasi dokumen security.txt.
// Opt "now" (RFC 3339) dipakai untuk menguji Expires secara deterministik.
func ValidateSecurityTxt(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	raw := strings.TrimSpace(string(input))
	if raw == "" {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	now := nowFunc()
	if nowStr, ok := opts["now"]; ok && strings.TrimSpace(nowStr) != "" {
		if t, err := time.Parse(time.RFC3339, strings.TrimSpace(nowStr)); err == nil {
			now = t
		}
	}

	lines := strings.Split(raw, "\n")
	signed := false
	var contentLines []string
	inSignature := false
	for i, line := range lines {
		trim := strings.TrimSpace(line)
		if i == 0 && trim == "-----BEGIN PGP SIGNED MESSAGE-----" {
			signed = true
			continue
		}
		if strings.HasPrefix(trim, "-----BEGIN PGP SIGNATURE-----") {
			inSignature = true
			continue
		}
		if strings.HasPrefix(trim, "-----END PGP SIGNATURE-----") {
			inSignature = false
			continue
		}
		if inSignature {
			continue
		}
		if signed && strings.HasPrefix(trim, "Hash:") {
			continue
		}
		contentLines = append(contentLines, line)
	}

	fields := map[string][]string{}
	fieldLines := map[string]int{}
	for i, line := range contentLines {
		trim := strings.TrimSpace(line)
		if trim == "" || strings.HasPrefix(trim, "#") {
			continue
		}
		idx := strings.Index(trim, ":")
		if idx <= 0 {
			continue
		}
		key := trim[:idx]
		val := strings.TrimSpace(trim[idx+1:])
		fields[key] = append(fields[key], val)
		if _, ok := fieldLines[key]; !ok {
			fieldLines[key] = i + 1
		}
	}

	var findings []secmodel.SecurityFinding
	loc := func(key string) *secmodel.FindingLocation {
		if ln, ok := fieldLines[key]; ok {
			return &secmodel.FindingLocation{Line: ln, Field: key}
		}
		return nil
	}

	if signed {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SECTXT-PGP-SIGNED", Severity: secmodel.SevInfo,
			Title: "Dokumen ditandatangani PGP (RFC 9116 §4.3)",
			Description: "Tanda tangan PGP terdeteksi. Catatan: tanda tangan membuktikan keaslian, tetapi verifikasi kriptografis kunci tidak dilakukan di sini — periksa sidik jari kunci terhadap kanal tepercaya.",
			Remediation: "Verifikasi tanda tangan dengan kunci publik yang dipublikasikan di kanal resmi Anda.",
		})
	}

	// Contact — wajib (RFC 9116 §3.4.1).
	contacts, ok := fields["Contact"]
	if !ok || len(contacts) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SECTXT-CONTACT-MISSING", Severity: secmodel.SevCritical,
			Title: "Field Contact wajib tidak ada",
			Description: "RFC 9116 mewajibkan setidaknya satu field Contact agar peneliti keamanan dapat menghubungi Anda.",
			Remediation: "Tambahkan Contact: mailto:security@domain-anda (atau URL https:// formulir laporan).",
		})
	} else {
		for _, c := range contacts {
			low := strings.ToLower(c)
			if !strings.HasPrefix(low, "mailto:") && !strings.HasPrefix(low, "https://") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "SECTXT-CONTACT-INVALID", Severity: secmodel.SevMedium,
					Title: "Nilai Contact tidak valid: " + c,
					Description: "Contact harus berupa mailto: atau URL https:// (RFC 9116).",
					Location: loc("Contact"),
					Remediation: "Ganti dengan Contact: mailto:security@domain-anda.",
				})
			}
		}
	}

	// Expires — wajib (RFC 9116 §3.4.2), RFC 3339, maks <1 tahun ke depan.
	expiresDays := -1
	exps, ok := fields["Expires"]
	if !ok || len(exps) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SECTXT-EXPIRES-MISSING", Severity: secmodel.SevHigh,
			Title: "Field Expires wajib tidak ada",
			Description: "RFC 9116 mewajibkan Expires agar peneliti tahu kapan informasi ini kedaluwarsa.",
			Remediation: "Tambahkan Expires: <tanggal RFC 3339, maksimal 1 tahun ke depan>.",
		})
	} else {
		expStr := exps[0]
		t, err := time.Parse(time.RFC3339, expStr)
		if err != nil {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SECTXT-EXPIRES-INVALID", Severity: secmodel.SevHigh,
				Title: "Nilai Expires bukan RFC 3339: " + expStr,
				Description: "Expires harus berupa tanggal-waktu RFC 3339, contoh 2027-06-01T00:00:00Z.",
				Location: loc("Expires"),
				Remediation: "Perbaiki format Expires ke RFC 3339.",
			})
		} else if t.Before(now) {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SECTXT-EXPIRES-PAST", Severity: secmodel.SevHigh,
				Title: "Expires sudah lewat: " + expStr,
				Description: "Dokumen security.txt ini sudah kedaluwarsa — peneliti akan mengabaikannya.",
				Location: loc("Expires"),
				Remediation: "Perbarui Expires ke tanggal dalam 1 tahun ke depan.",
			})
		} else {
			expiresDays = int(t.Sub(now).Hours() / 24)
			switch {
			case expiresDays > 365:
				findings = append(findings, secmodel.SecurityFinding{
					ID: "SECTXT-EXPIRES-TOO-FAR", Severity: secmodel.SevHigh,
					Title: "Expires lebih dari 1 tahun ke depan (" + itoa(expiresDays) + " hari)",
					Description: "RFC 9116 §3.4.2: nilai Expires TIDAK BOLEH lebih dari satu tahun sejak tanggal publikasi.",
					Location: loc("Expires"),
					Remediation: "Atur Expires maksimal 1 tahun ke depan.",
				})
			case expiresDays < 30:
				findings = append(findings, secmodel.SecurityFinding{
					ID: "SECTXT-EXPIRES-SOON", Severity: secmodel.SevMedium,
					Title: "Expires kurang dari 30 hari lagi (" + itoa(expiresDays) + " hari)",
					Description: "Dokumen segera kedaluwarsa — jadwalkan pembaruan.",
					Location: loc("Expires"),
					Remediation: "Perbarui Expires sebelum tanggal tersebut.",
				})
			}
		}
	}

	// Canonical — harus URL https://.
	if cans, ok := fields["Canonical"]; ok {
		for _, c := range cans {
			if !strings.HasPrefix(strings.ToLower(c), "https://") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "SECTXT-CANONICAL-INVALID", Severity: secmodel.SevMedium,
					Title: "Nilai Canonical harus URL https://: " + c,
					Description: "Canonical menunjuk lokasi kanonis dokumen; harus memakai https.",
					Location: loc("Canonical"),
					Remediation: "Ganti dengan URL https:// lengkap ke /.well-known/security.txt.",
				})
			}
		}
	}

	// Preferred-Languages — tag bahasa BCP 47 sederhana.
	if langs, ok := fields["Preferred-Languages"]; ok {
		for _, l := range langs {
			for _, tag := range strings.Split(l, ",") {
				tag = strings.TrimSpace(tag)
				if !validLangTag(tag) {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "SECTXT-LANG-INVALID", Severity: secmodel.SevLow,
						Title: "Tag bahasa tidak valid: " + tag,
						Description: "Preferred-Languages berisi tag bahasa BCP 47, contoh en, id, en-US.",
						Location: loc("Preferred-Languages"),
						Remediation: "Perbaiki tag bahasa ke format BCP 47.",
					})
				}
			}
		}
	}

	// Field tak dikenal.
	knownFields := map[string]bool{
		"Acknowledgments": true, "Canonical": true, "Contact": true,
		"Encryption": true, "Expires": true, "Hiring": true,
		"Policy": true, "Preferred-Languages": true,
	}
	var fieldNames []string
	for k := range fields {
		fieldNames = append(fieldNames, k)
		if !knownFields[k] {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "SECTXT-UNKNOWN-FIELD", Severity: secmodel.SevLow,
				Title: "Field tidak dikenal: " + k,
				Description: "Field " + k + " bukan bagian dari RFC 9116; parser standar akan mengabaikannya.",
				Location: loc(k),
				Remediation: "Hapus field " + k + " atau pindahkan ke dokumen lain.",
			})
		}
	}
	// Urutan field: Contact dan Expires sebaiknya di awal (saran, bukan aturan).
	if len(findings) == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "SECTXT-VALID", Severity: secmodel.SevPass,
			Title: "Dokumen security.txt valid (RFC 9116)",
			Description: "Field wajib Contact dan Expires ada dan valid.",
			Remediation: "Publikasikan di /.well-known/security.txt dan perbarui Expires sebelum kedaluwarsa.",
		})
	}

	meta := map[string]any{
		"signed": signed, "fields": fieldNames, "expiresDays": expiresDays,
		"contactCount": len(contacts),
	}
	return secmodel.NewReport("security-txt-validate", findings, meta), nil
}

// validLangTag memeriksa tag bahasa BCP 47 sederhana: xx atau xx-YY.
func validLangTag(tag string) bool {
	if len(tag) < 2 || len(tag) > 5 {
		return false
	}
	for i := 0; i < len(tag); i++ {
		c := tag[i]
		if c == '-' {
			if i < 2 || i > 3 {
				return false
			}
			continue
		}
		if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')) {
			return false
		}
	}
	return true
}
