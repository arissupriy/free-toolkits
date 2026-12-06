// #163 SPF, DMARC (RFC 9989), DKIM & MTA-STS Auditor (sec-lite, TinyGo).
// Jebakan 1 (binding): versi record tetap v=DMARC1 — TIDAK PERNAH terima
// atau hasilkan v=DMARC2. Tag pct=/rf=/ri= sudah dihapus sejak Mei 2026
// (RFC 9989) dan dilaporkan sebagai deprecation warning; pct digantikan
// mode pengujian eksplisit t=y. Istilah RFC 9989 §3.2: Monitoring Mode
// (p=none) vs Enforcement (p=quarantine/reject).
package seclite

import (
	"encoding/base64"
	"strings"
	"time"

	"fee-toolkits/wasm/pkg/secmodel"
)

// AuditEmailAuth mendispatch berdasarkan kind (spf|dmarc|dkim|mta-sts)
// atau deteksi otomatis dari isi record.
func AuditEmailAuth(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	raw := strings.TrimSpace(string(input))
	if raw == "" {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	kind := strings.ToLower(strings.TrimSpace(opts["kind"]))
	if kind == "" || kind == "auto" {
		switch {
		case strings.HasPrefix(strings.ToLower(raw), "v=spf1"):
			kind = "spf"
		case strings.HasPrefix(strings.ToLower(raw), "v=dmarc"):
			kind = "dmarc"
		case strings.HasPrefix(strings.ToLower(raw), "v=dkim1"):
			kind = "dkim"
		case strings.Contains(strings.ToLower(raw), "version:") && strings.Contains(strings.ToLower(raw), "stsv1"):
			kind = "mta-sts"
		default:
			return secmodel.SecAuditReport{}, validationFailed("jenis record tidak dikenali — pilih SPF, DMARC, DKIM, atau MTA-STS")
		}
	}
	switch kind {
	case "spf":
		return auditSPF(raw)
	case "dmarc":
		return auditDMARC(raw)
	case "dkim":
		return auditDKIM(raw)
	case "mta-sts":
		return auditMTASTS(raw)
	default:
		return secmodel.SecAuditReport{}, validationFailed("jenis tidak dikenal: " + kind)
	}
}

// parseTagRecord memecah record "k=v; k=v" menjadi map tag->nilai
// (nama tag huruf kecil; nilai mentah dipertahankan).
func parseTagRecord(raw string) (map[string]string, []string) {
	tags := map[string]string{}
	var order []string
	for _, part := range strings.Split(raw, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		eq := strings.Index(part, "=")
		if eq < 0 {
			tags[strings.ToLower(part)] = ""
			order = append(order, strings.ToLower(part))
			continue
		}
		key := strings.ToLower(strings.TrimSpace(part[:eq]))
		tags[key] = strings.TrimSpace(part[eq+1:])
		order = append(order, key)
	}
	return tags, order
}

func find(sev secmodel.SecSeverity, id, title, desc, fix string) secmodel.SecurityFinding {
	return secmodel.SecurityFinding{ID: id, Severity: sev, Title: title, Description: desc, Remediation: fix}
}

// ---------- SPF (RFC 7208) ----------

func auditSPF(raw string) (secmodel.SecAuditReport, error) {
	tokens := strings.Fields(raw)
	if len(tokens) == 0 || !strings.EqualFold(tokens[0], "v=spf1") {
		return secmodel.SecAuditReport{}, validationFailed("record SPF harus diawali v=spf1")
	}
	var findings []secmodel.SecurityFinding
	lookups := 0
	hasAll := false
	allQualifier := byte(0)
	seen := map[string]bool{}
	for _, tok := range tokens[1:] {
		q := byte('+')
		rest := tok
		if len(rest) > 0 && (rest[0] == '+' || rest[0] == '-' || rest[0] == '~' || rest[0] == '?') {
			q = rest[0]
			rest = rest[1:]
		}
		mech := rest
		if idx := strings.Index(rest, ":"); idx >= 0 {
			mech = rest[:idx]
		}
		mech = strings.ToLower(mech)
		if seen[tok] {
			findings = append(findings, find(secmodel.SevLow, "SPF-DUPLICATE", "Mekanisme duplikat: "+tok,
				"Mekanisme yang sama muncul lebih dari sekali.", "Hapus duplikat dari record."))
			continue
		}
		seen[tok] = true
		switch mech {
		case "include", "a", "mx", "ptr", "exists":
			lookups++
		case "redirect":
			lookups++
		case "all":
			hasAll = true
			allQualifier = q
		case "ip4", "ip6":
			// Tidak menghitung lookup DNS.
		default:
			findings = append(findings, find(secmodel.SevMedium, "SPF-UNKNOWN-MECH", "Mekanisme tidak dikenal: "+mech,
				"Mekanisme "+mech+" bukan bagian dari RFC 7208.", "Hapus atau perbaiki mekanisme tersebut."))
		}
	}
	if lookups > 10 {
		findings = append(findings, find(secmodel.SevHigh, "SPF-TOO-MANY-LOOKUPS",
			"Terlalu banyak lookup DNS: "+itoa(lookups)+" (batas RFC 7208: 10)",
			"Record SPF melebihi batas 10 lookup DNS; penerima boleh menolak evaluasi (permerror) dan surat berisiko ditolak.",
			"Kurangi include/a/mx/ptr/exists/redirect hingga total ≤ 10, misalnya dengan flattening SPF."))
	} else {
		findings = append(findings, find(secmodel.SevInfo, "SPF-LOOKUPS-OK",
			"Jumlah lookup DNS: "+itoa(lookups)+"/10",
			"Total mekanisme yang memicu lookup DNS masih dalam batas RFC 7208.",
			"Pertahankan jumlah lookup ≤ 10 saat menambah penyedia baru."))
	}
	if !hasAll {
		findings = append(findings, find(secmodel.SevMedium, "SPF-ALL-MISSING", "Tidak ada mekanisme all",
			"Record tanpa all membuat kebijakan default ambigu bagi penerima.",
			"Tambahkan -all di akhir record (setelah menguji dengan ~all)."))
	} else {
		switch allQualifier {
		case '-':
			findings = append(findings, find(secmodel.SevPass, "SPF-ALL-HARDFAIL", "Kebijakan -all (hard fail)",
				"Pengirim yang tidak tercantum akan ditolak — kebijakan paling ketat.",
				"Pertahankan -all dan uji setiap perubahan pengirim."))
		case '~':
			findings = append(findings, find(secmodel.SevLow, "SPF-ALL-SOFTFAIL", "Kebijakan ~all (soft fail)",
				"Pengirim tak tercantum ditandai softfail, bukan ditolak.",
				"Pertimbangkan naik ke -all setelah masa pemantauan."))
		case '?':
			findings = append(findings, find(secmodel.SevLow, "SPF-ALL-NEUTRAL", "Kebijakan ?all (netral)",
				"Pengirim tak tercantum diperlakukan netral — hampir tanpa perlindungan.",
				"Naikkan ke ~all lalu -all."))
		case '+':
			findings = append(findings, find(secmodel.SevCritical, "SPF-ALL-PLUS", "Kebijakan +all — semua pengirim lolos",
				"+all berarti siapa pun boleh mengirim atas nama domain ini: SPF menjadi tidak berguna dan domain mudah dipalsukan.",
				"Ganti +all dengan -all (atau ~all selama pengujian)."))
		}
	}
	meta := map[string]any{"kind": "spf", "lookups": lookups, "record": raw}
	return secmodel.NewReport("email-auth", findings, meta), nil
}

// ---------- DMARC (RFC 9989) ----------

func auditDMARC(raw string) (secmodel.SecAuditReport, error) {
	tags, _ := parseTagRecord(raw)
	v, ok := tags["v"]
	if !ok {
		return secmodel.SecAuditReport{}, validationFailed("record DMARC harus diawali v=DMARC1")
	}
	if strings.EqualFold(v, "DMARC2") {
		return secmodel.SecAuditReport{}, validationFailed("v=DMARC2 tidak pernah diterima — versi record DMARC tetap v=DMARC1 (RFC 9989)")
	}
	if !strings.EqualFold(v, "DMARC1") {
		return secmodel.SecAuditReport{}, validationFailed("versi DMARC tidak dikenal: " + v)
	}
	var findings []secmodel.SecurityFinding

	p := strings.ToLower(tags["p"])
	switch p {
	case "":
		findings = append(findings, find(secmodel.SevHigh, "DMARC-P-MISSING", "Tag p= wajib tidak ada",
			"Kebijakan p= adalah tag wajib DMARC; tanpa itu penerima tidak tahu harus berbuat apa.",
			"Tambahkan p=none untuk memulai, lalu naikkan ke quarantine/reject."))
	case "none":
		findings = append(findings, find(secmodel.SevInfo, "DMARC-MONITORING", "Monitoring Mode (p=none)",
			"Domain dalam Monitoring Mode (RFC 9989 §3.2): laporan dikumpulkan, surat gagal tidak ditindak.",
			"Setelah memantau laporan agregat, naikkan ke p=quarantine lalu p=reject."))
	case "quarantine":
		findings = append(findings, find(secmodel.SevPass, "DMARC-ENFORCEMENT", "Enforcement (p=quarantine)",
			"Domain dalam Enforcement (RFC 9989 §3.2): surat gagal DMARC dikarantina.",
			"Naikkan ke p=reject bila laporan agregat sudah bersih."))
	case "reject":
		findings = append(findings, find(secmodel.SevPass, "DMARC-ENFORCEMENT", "Enforcement (p=reject)",
			"Domain dalam Enforcement (RFC 9989 §3.2): surat gagal DMARC ditolak.",
			"Pertahankan p=reject dan pantau laporan agregat."))
	default:
		findings = append(findings, find(secmodel.SevHigh, "DMARC-P-INVALID", "Nilai p= tidak valid: "+tags["p"],
			"Nilai p= yang valid: none, quarantine, reject.",
			"Perbaiki nilai p=."))
	}

	// Tag baru RFC 9989.
	if np, ok := tags["np"]; ok {
		switch strings.ToLower(np) {
		case "none", "quarantine", "reject":
			findings = append(findings, find(secmodel.SevInfo, "DMARC-NP-OK", "Kebijakan subdomain (np="+strings.ToLower(np)+")",
				"Tag np= (RFC 9989) mengatur kebijakan untuk subdomain non-eksisten.",
				"Pertahankan np=reject untuk perlindungan maksimal."))
		default:
			findings = append(findings, find(secmodel.SevHigh, "DMARC-NP-INVALID", "Nilai np= tidak valid: "+np,
				"Nilai np= yang valid: none, quarantine, reject.",
				"Perbaiki nilai np=."))
		}
	}
	if psd, ok := tags["psd"]; ok {
		switch strings.ToLower(psd) {
		case "y", "n", "u":
		default:
			findings = append(findings, find(secmodel.SevHigh, "DMARC-PSD-INVALID", "Nilai psd= tidak valid: "+psd,
				"Nilai psd= yang valid: y, n, u (RFC 9989, Public Suffix Domain).",
				"Perbaiki nilai psd=."))
		}
	}
	if tv, ok := tags["t"]; ok {
		switch strings.ToLower(tv) {
		case "y":
			findings = append(findings, find(secmodel.SevInfo, "DMARC-T-Y", "Mode pengujian eksplisit (t=y)",
				"Tag t=y (RFC 9989) menandai record dalam mode pengujian tanpa persen sampling.",
				"Hapus t=y saat kebijakan sudah diberlakukan penuh."))
		case "n":
		default:
			findings = append(findings, find(secmodel.SevHigh, "DMARC-T-INVALID", "Nilai t= tidak valid: "+tv,
				"Nilai t= yang valid: y, n.",
				"Perbaiki nilai t=."))
		}
	}

	// Tag yang dihapus sejak Mei 2026 (RFC 9989) — deprecation warning.
	for _, dep := range []struct{ tag, note string }{
		{"pct", "Tag pct= dihapus di RFC 9989 (Mei 2026). Gunakan mode pengujian eksplisit t=y sebagai pengganti sampling persen."},
		{"rf", "Tag rf= dihapus di RFC 9989 (Mei 2026). Format laporan forensik kini ditentukan penerima."},
		{"ri", "Tag ri= dihapus di RFC 9989 (Mei 2026). Interval laporan agregat kini ditentukan penerima."},
	} {
		if val, ok := tags[dep.tag]; ok {
			id := "DMARC-" + strings.ToUpper(dep.tag) + "-DEPRECATED"
			findings = append(findings, find(secmodel.SevMedium, id, "Tag "+dep.tag+"= sudah tidak berlaku (deprecated)",
				dep.note+" Nilai saat ini: "+dep.tag+"="+val+".",
				"Hapus "+dep.tag+"="+val+" dari record; untuk pengujian gunakan t=y."))
		}
	}

	// Validasi tag lain.
	if sp, ok := tags["sp"]; ok {
		switch strings.ToLower(sp) {
		case "none", "quarantine", "reject":
		default:
			findings = append(findings, find(secmodel.SevHigh, "DMARC-SP-INVALID", "Nilai sp= tidak valid: "+sp,
				"Nilai sp= yang valid: none, quarantine, reject.",
				"Perbaiki nilai sp=."))
		}
	}
	for _, align := range []string{"adkim", "aspf"} {
		if val, ok := tags[align]; ok {
			switch strings.ToLower(val) {
			case "r", "s":
			default:
				findings = append(findings, find(secmodel.SevMedium, "DMARC-"+strings.ToUpper(align)+"-INVALID", "Nilai "+align+"= tidak valid: "+val,
					"Nilai alignment yang valid: r (relaxed), s (strict).",
					"Perbaiki nilai "+align+"=."))
			}
		}
	}
	for _, rep := range []string{"rua", "ruf"} {
		if val, ok := tags[rep]; ok {
			if !strings.HasPrefix(strings.ToLower(val), "mailto:") && !strings.HasPrefix(strings.ToLower(val), "https:") {
				findings = append(findings, find(secmodel.SevMedium, "DMARC-"+strings.ToUpper(rep)+"-INVALID", "Alamat laporan "+rep+"= tidak valid",
					"Alamat laporan harus mailto: atau https: URI.",
					"Perbaiki alamat "+rep+"=."))
			}
		}
	}
	if _, ok := tags["rua"]; !ok {
		findings = append(findings, find(secmodel.SevLow, "DMARC-RUA-MISSING", "Tidak ada rua= (laporan agregat)",
			"Tanpa rua= Anda tidak menerima laporan agregat untuk memantau kebijakan.",
			"Tambahkan rua=mailto:dmarc@domain-anda."))
	}
	known := map[string]bool{"v": true, "p": true, "sp": true, "np": true, "psd": true, "t": true, "pct": true, "rf": true, "ri": true, "adkim": true, "aspf": true, "rua": true, "ruf": true, "fo": true}
	for tag := range tags {
		if !known[tag] {
			findings = append(findings, find(secmodel.SevLow, "DMARC-UNKNOWN-TAG", "Tag tidak dikenal: "+tag,
				"Tag "+tag+" bukan bagian dari RFC 9989; penerima akan mengabaikannya.",
				"Hapus tag "+tag+" dari record."))
		}
	}
	mode := "Monitoring Mode"
	if p == "quarantine" || p == "reject" {
		mode = "Enforcement"
	}
	meta := map[string]any{"kind": "dmarc", "mode": mode, "policy": p, "tags": tags, "record": raw}
	return secmodel.NewReport("email-auth", findings, meta), nil
}

// ---------- DKIM (RFC 6376) ----------

func auditDKIM(raw string) (secmodel.SecAuditReport, error) {
	tags, _ := parseTagRecord(raw)
	v, ok := tags["v"]
	if !ok || !strings.EqualFold(v, "DKIM1") {
		return secmodel.SecAuditReport{}, validationFailed("record DKIM harus diawali v=DKIM1")
	}
	var findings []secmodel.SecurityFinding
	k := strings.ToLower(tags["k"])
	if k == "" {
		k = "rsa"
	}
	p := tags["p"]
	if p == "" {
		findings = append(findings, find(secmodel.SevHigh, "DKIM-P-MISSING", "Kunci publik p= tidak ada",
			"Record DKIM tanpa p= tidak dapat memverifikasi tanda tangan.",
			"Tambahkan kunci publik p= (base64)."))
	} else {
		decoded, err := base64.StdEncoding.DecodeString(p)
		if err != nil {
			decoded, err = base64.RawStdEncoding.DecodeString(p)
		}
		if err != nil {
			findings = append(findings, find(secmodel.SevHigh, "DKIM-P-INVALID", "Nilai p= bukan base64 yang valid",
				"Kunci publik DKIM harus berupa base64 dari DER SubjectPublicKeyInfo.",
				"Perbaiki nilai p=."))
		} else {
			bits := len(decoded) * 8
			switch k {
			case "rsa":
				// DER SubjectPublicKeyInfo RSA: ~294 byte untuk 2048-bit,
				// ~162 byte untuk 1024-bit, ~550 byte untuk 4096-bit.
				switch {
				case len(decoded) >= 256:
					findings = append(findings, find(secmodel.SevPass, "DKIM-KEY-OK", "Kunci RSA ≥2048 bit (DER ~"+itoa(len(decoded))+" byte)",
						"Panjang kunci memenuhi panduan minimal RSA 2048 bit.",
						"Pertahankan kunci ≥2048 bit dan rotasi berkala."))
				case len(decoded) >= 140:
					findings = append(findings, find(secmodel.SevMedium, "DKIM-KEY-SHORT", "Kunci RSA ~1024 bit (DER ~"+itoa(len(decoded))+" byte)",
						"Kunci RSA 1024-bit sudah di bawah panduan minimal 2048 bit dan dapat difaktorkan dengan sumber daya modern.",
						"Buat kunci RSA 2048-bit (atau Ed25519) dan rotasi selector."))
				default:
					findings = append(findings, find(secmodel.SevHigh, "DKIM-KEY-SHORT", "Kunci RSA terlalu pendek (DER ~"+itoa(len(decoded))+" byte)",
						"Kunci di bawah 1024 bit tidak aman.",
						"Buat kunci RSA 2048-bit (atau Ed25519) dan rotasi selector."))
				}
				_ = bits
			case "ed25519":
				if len(decoded) >= 32 && len(decoded) <= 64 {
					findings = append(findings, find(secmodel.SevPass, "DKIM-KEY-OK", "Kunci Ed25519 valid",
						"Kunci Ed25519 memenuhi panduan (32 byte).",
						"Pertahankan dan rotasi berkala."))
				} else {
					findings = append(findings, find(secmodel.SevHigh, "DKIM-KEY-INVALID", "Kunci Ed25519 tidak valid",
						"Panjang kunci Ed25519 harus 32 byte (DER SubjectPublicKeyInfo 44 byte).",
						"Buat kunci Ed25519 baru."))
				}
			default:
				findings = append(findings, find(secmodel.SevHigh, "DKIM-K-UNKNOWN", "Algoritma kunci tidak dikenal: "+k,
					"Algoritma DKIM yang didukung: rsa, ed25519.",
					"Gunakan k=rsa atau k=ed25519."))
			}
		}
	}
	if t := strings.ToLower(tags["t"]); t == "y" {
		findings = append(findings, find(secmodel.SevMedium, "DKIM-TESTING", "Mode pengujian (t=y) aktif",
			"Domain dalam mode pengujian: penerima tidak boleh memperlakukan kegagalan verifikasi secara berbeda.",
			"Hapus t=y setelah pengujian selesai."))
	}
	if h, ok := tags["h"]; ok {
		if !strings.Contains(strings.ToLower(h), "from") {
			findings = append(findings, find(secmodel.SevMedium, "DKIM-H-NO-FROM", "Daftar header h= tidak mencakup from",
				"Header From harus selalu ditandatangani agar DKIM bermakna.",
				"Tambahkan from ke daftar h=."))
		}
	}
	meta := map[string]any{"kind": "dkim", "keyType": k, "tags": tags, "record": raw}
	return secmodel.NewReport("email-auth", findings, meta), nil
}

// ---------- MTA-STS (RFC 8461) ----------

func auditMTASTS(raw string) (secmodel.SecAuditReport, error) {
	fields := map[string]string{}
	for _, line := range strings.Split(raw, "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		idx := strings.Index(line, ":")
		if idx < 0 {
			continue
		}
		fields[strings.ToLower(strings.TrimSpace(line[:idx]))] = strings.TrimSpace(line[idx+1:])
	}
	var findings []secmodel.SecurityFinding
	if v, ok := fields["version"]; !ok || !strings.EqualFold(v, "STSv1") {
		findings = append(findings, find(secmodel.SevHigh, "MTASTS-VERSION", "Version harus STSv1",
			"Policy MTA-STS harus diawali version: STSv1.",
			"Perbaiki baris version menjadi STSv1."))
	}
	mode := strings.ToLower(fields["mode"])
	switch mode {
	case "enforce":
		findings = append(findings, find(secmodel.SevPass, "MTASTS-MODE-ENFORCE", "Mode enforce",
			"Server pengirim wajib memakai TLS dengan sertifikat valid untuk MX Anda.",
			"Pertahankan mode enforce."))
	case "testing":
		findings = append(findings, find(secmodel.SevInfo, "MTASTS-MODE-TESTING", "Mode testing",
			"Pelanggaran TLS hanya dilaporkan, tidak ditindak.",
			"Naikkan ke mode enforce setelah masa pemantauan."))
	case "none":
		findings = append(findings, find(secmodel.SevMedium, "MTASTS-MODE-NONE", "Mode none — policy tidak berlaku",
			"Mode none menonaktifkan MTA-STS; pengirim boleh memakai koneksi tanpa TLS.",
			"Ubah mode menjadi enforce (atau testing selama pemantauan)."))
	case "":
		findings = append(findings, find(secmodel.SevHigh, "MTASTS-MODE-MISSING", "Mode tidak ada",
			"Policy MTA-STS wajib memiliki mode.",
			"Tambahkan mode: enforce."))
	default:
		findings = append(findings, find(secmodel.SevHigh, "MTASTS-MODE-INVALID", "Mode tidak valid: "+mode,
			"Mode yang valid: enforce, testing, none.",
			"Perbaiki nilai mode."))
	}
	// Hitung entri mx: (bisa beberapa baris) — parse ulang per baris.
	mxCount := 0
	for _, line := range strings.Split(raw, "\n") {
		if strings.HasPrefix(strings.ToLower(strings.TrimSpace(line)), "mx:") {
			mxCount++
		}
	}
	if mxCount == 0 {
		findings = append(findings, find(secmodel.SevHigh, "MTASTS-MX-MISSING", "Tidak ada entri mx:",
			"Policy tanpa mx: tidak ada server yang dilindungi.",
			"Tambahkan mx: untuk setiap host MX Anda."))
	} else {
		findings = append(findings, find(secmodel.SevInfo, "MTASTS-MX-OK", itoa(mxCount)+" entri mx: ditemukan",
			"Setiap host MX tercantum dalam policy.",
			"Pastikan daftar mx: sama dengan record MX DNS Anda."))
	}
	maxAge := fields["max_age"]
	if maxAge == "" {
		findings = append(findings, find(secmodel.SevHigh, "MTASTS-MAXAGE-MISSING", "max_age tidak ada",
			"Policy tanpa max_age tidak di-cache penerima.",
			"Tambahkan max_age: 86400 (minimal) — disarankan 2592000 (30 hari)."))
	} else {
		secs := atoiSafe(maxAge)
		if secs < 86400 {
			findings = append(findings, find(secmodel.SevMedium, "MTASTS-MAXAGE-SHORT", "max_age terlalu pendek: "+maxAge+" detik",
				"max_age di bawah 86400 detik membuat policy sering kedaluwarsa dari cache.",
				"Naikkan max_age minimal 86400, disarankan 2592000."))
		}
	}
	meta := map[string]any{"kind": "mta-sts", "mode": mode, "mxCount": mxCount, "record": raw}
	return secmodel.NewReport("email-auth", findings, meta), nil
}

// nowFunc dapat diganti di tes untuk waktu yang deterministik.
var nowFunc = func() time.Time { return time.Now().UTC() }
