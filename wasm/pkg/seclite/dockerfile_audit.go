// #170 Dockerfile & Compose Hardening Auditor (sec-lite, TinyGo).
// Jebakan 5 (binding): TIDAK PERNAH impor moby/buildkit (containerd/
// protobuf/gRPC bloat). Lexer Dockerfile ditulis tangan (<250 baris):
// komentar #, kelanjutan baris \, direktif parser (# escape=...),
// multi-stage (FROM ... AS ...), instruksi USER/ENV/ARG/ADD/COPY/
// EXPOSE/RUN/HEALTHCHECK. Compose diperiksa dengan CIS Docker Bench.
package seclite

import (
	"strings"

	"fee-toolkits/wasm/pkg/secmodel"
)

type dockerInstruction struct {
	Name string
	Args string
	Line int
}

// AuditDockerfile mengaudit Dockerfile atau Compose (kind auto|dockerfile|compose).
func AuditDockerfile(input []byte, opts map[string]string) (secmodel.SecAuditReport, error) {
	raw := strings.TrimSpace(string(input))
	if raw == "" {
		return secmodel.SecAuditReport{}, validationFailed("masukan kosong")
	}
	kind := strings.ToLower(strings.TrimSpace(opts["kind"]))
	if kind == "" || kind == "auto" {
		kind = detectDockerKind(raw)
	}
	switch kind {
	case "dockerfile":
		return auditDockerfile(raw)
	case "compose":
		return auditCompose(raw)
	default:
		return secmodel.SecAuditReport{}, validationFailed("jenis tidak dikenal: " + kind)
	}
}

func detectDockerKind(raw string) string {
	low := strings.ToLower(raw)
	for _, line := range strings.Split(raw, "\n") {
		t := strings.TrimSpace(strings.ToLower(line))
		if strings.HasPrefix(t, "from ") || strings.HasPrefix(t, "from\t") {
			return "dockerfile"
		}
	}
	if strings.HasPrefix(low, "services:") || strings.Contains(low, "\nservices:") {
		return "compose"
	}
	return "dockerfile"
}

// lexDockerfile menggabungkan kelanjutan baris dan memecah instruksi.
// escapeChar dari direktif "# escape=" (default '\\').
func lexDockerfile(raw string) (instrs []dockerInstruction, escapeChar byte, warnings []secmodel.SecurityFinding) {
	escapeChar = '\\'
	lines := strings.Split(raw, "\n")
	var logical []struct {
		text string
		line int
	}
	var cur strings.Builder
	curLine := 0
	flush := func() {
		if cur.Len() > 0 || curLine > 0 {
			logical = append(logical, struct {
				text string
				line int
			}{strings.TrimSpace(cur.String()), curLine})
			cur.Reset()
			curLine = 0
		}
	}
	for i, line := range lines {
		trimmed := strings.TrimRight(line, " \t\r")
		// Direktif parser hanya sebelum instruksi pertama.
		if len(logical) == 0 && cur.Len() == 0 {
			t := strings.TrimSpace(line)
			if strings.HasPrefix(t, "#") {
				d := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(t, "#")))
				if strings.HasPrefix(d, "escape=") {
					val := strings.TrimSpace(d[len("escape="):])
					if len(val) == 1 && (val[0] == '\\' || val[0] == '`') {
						escapeChar = val[0]
					} else {
						warnings = append(warnings, secmodel.SecurityFinding{
							ID: "DOCKER-ESCAPE-INVALID", Severity: secmodel.SevLow,
							Title: "Direktif # escape tidak valid: " + val,
							Description: "Nilai escape yang didukung: \\ atau `.",
							Location: &secmodel.FindingLocation{Line: i + 1},
							Remediation: "Perbaiki direktif menjadi # escape=` (backtick) atau hapus.",
						})
					}
					continue
				}
				continue
			}
		}
		// Komentar baris penuh.
		if strings.HasPrefix(strings.TrimSpace(line), "#") {
			continue
		}
		if curLine == 0 {
			curLine = i + 1
		}
		// Kelanjutan baris: escapeChar di akhir baris.
		if strings.HasSuffix(trimmed, string(escapeChar)) {
			cur.WriteString(strings.TrimSuffix(trimmed, string(escapeChar)))
			cur.WriteString(" ")
			continue
		}
		cur.WriteString(trimmed)
		flush()
	}
	flush()

	for _, l := range logical {
		if l.text == "" {
			continue
		}
		fields := strings.Fields(l.text)
		if len(fields) == 0 {
			continue
		}
		name := strings.ToUpper(fields[0])
		args := ""
		if len(l.text) > len(fields[0]) {
			args = strings.TrimSpace(l.text[len(fields[0]):])
		}
		instrs = append(instrs, dockerInstruction{Name: name, Args: args, Line: l.line})
	}
	return instrs, escapeChar, warnings
}

func auditDockerfile(raw string) (secmodel.SecAuditReport, error) {
	instrs, _, warnings := lexDockerfile(raw)
	findings := append([]secmodel.SecurityFinding{}, warnings...)
	stages := 0
	hasUser := false
	hasHealthcheck := false
	hasWorkdir := false
	for _, ins := range instrs {
		loc := &secmodel.FindingLocation{Line: ins.Line, Field: ins.Name}
		switch ins.Name {
		case "FROM":
			stages++
			parts := strings.Fields(ins.Args)
			if len(parts) > 0 {
				image := parts[0]
				if image == "scratch" {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "DOCKER-SCRATCH", Severity: secmodel.SevInfo,
						Title: "Base image scratch (minimal)",
						Description: "Image scratch tidak membawa apa pun — permukaan serangan minimal.",
						Location: loc, Remediation: "Pertahankan base minimal bila memungkinkan.",
					})
				} else if strings.Contains(image, "@sha256:") {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "DOCKER-DIGEST", Severity: secmodel.SevPass,
						Title: "Base image dipin digest: " + image,
						Description: "Digest sha256 membuat build reproducible dan tahan terhadap tag yang berubah.",
						Location: loc, Remediation: "Pertahankan pin digest.",
					})
				} else if !strings.Contains(image, ":") || strings.HasSuffix(image, ":latest") {
					findings = append(findings, secmodel.SecurityFinding{
						ID: "DOCKER-LATEST-TAG", Severity: secmodel.SevMedium,
						Title: "Base image memakai tag :latest atau tanpa tag: " + image,
						Description: "Tag latest berubah tanpa pemberitahuan — build tidak reproducible dan dapat menarik image yang belum diaudit.",
						Location: loc,
						Remediation: "Pin versi spesifik, contoh node:20-alpine, atau lebih baik digest sha256.",
					})
				}
			}
			// Deteksi multi-stage: FROM ... AS <stage>.
			upper := strings.ToUpper(ins.Args)
			if strings.Contains(upper, " AS ") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-MULTISTAGE", Severity: secmodel.SevInfo,
					Title: "Multi-stage build: " + ins.Args,
					Description: "Build multi-stage memisahkan alat build dari image akhir — praktik yang baik.",
					Location: loc, Remediation: "Pastikan hanya artefak yang dibutuhkan yang disalin ke stage akhir.",
				})
			}
		case "USER":
			hasUser = true
			u := strings.ToLower(strings.TrimSpace(ins.Args))
			if u == "root" || u == "0" || u == "0:0" {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-USER-ROOT", Severity: secmodel.SevHigh,
					Title: "Container berjalan sebagai root (USER root)",
					Description: "Proses sebagai root memperbesar dampak bila container berhasil ditembus.",
					Location: loc,
					Remediation: "Buat user non-root dan pakai USER <nama> di akhir Dockerfile.",
				})
			}
		case "RUN":
			low := strings.ToLower(ins.Args)
			if strings.Contains(low, "apt-get update") && !strings.Contains(low, "rm -rf /var/lib/apt/lists") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-APT-NO-CLEANUP", Severity: secmodel.SevLow,
					Title: "apt-get update tanpa membersihkan cache",
					Description: "Cache apt memperbesar ukuran image.",
					Location: loc,
					Remediation: "Tambahkan && rm -rf /var/lib/apt/lists/* dalam instruksi RUN yang sama.",
				})
			}
			if (strings.Contains(low, "curl") || strings.Contains(low, "wget")) && strings.Contains(low, "| sh") || strings.Contains(low, "| bash") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-PIPE-TO-SHELL", Severity: secmodel.SevCritical,
					Title: "curl/wget di-pipe ke shell",
					Description: "Menjalankan skrip jarak jauh tanpa verifikasi berarti mengeksekusi kode yang tidak diaudit.",
					Location: loc,
					Remediation: "Unduh file, verifikasi checksum/signature, baru jalankan.",
				})
			}
			if strings.Contains(low, "chmod 777") || strings.Contains(low, "chmod -r 777") || strings.Contains(low, "chmod -r 777") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-CHMOD-777", Severity: secmodel.SevMedium,
					Title: "chmod 777 — izin terlalu longgar",
					Description: "Semua pengguna dapat menulis ke file/direktori tersebut.",
					Location: loc,
					Remediation: "Gunakan izin paling ketat yang masih berfungsi (misal 755/644).",
				})
			}
		case "ADD":
			low := strings.ToLower(ins.Args)
			if strings.HasPrefix(low, "http://") || strings.HasPrefix(low, "https://") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-ADD-URL", Severity: secmodel.SevHigh,
					Title: "ADD dari URL jarak jauh",
					Description: "ADD dengan URL mengunduh tanpa verifikasi dan membuat layer tidak reproducible — gunakan COPY + curl terverifikasi.",
					Location: loc,
					Remediation: "Ganti ADD <url> dengan COPY (file lokal) atau unduh + verifikasi checksum dalam RUN.",
				})
			} else if strings.HasSuffix(low, ".tar") || strings.Contains(low, ".tar.gz") || strings.Contains(low, ".tgz") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-ADD-TAR", Severity: secmodel.SevLow,
					Title: "ADD mengekstrak arsip secara otomatis",
					Description: "ADD mengekstrak tar secara implisit — perilaku yang mengejutkan dan berisiko.",
					Location: loc,
					Remediation: "Gunakan COPY kecuali ekstraksi otomatis memang diinginkan.",
				})
			}
		case "ENV", "ARG":
			checkDockerSecret(ins, &findings)
		case "EXPOSE":
			for _, p := range strings.Fields(ins.Args) {
				port := strings.Split(p, "/")[0]
				switch port {
				case "22":
					findings = append(findings, secmodel.SecurityFinding{
						ID: "DOCKER-EXPOSE-SSH", Severity: secmodel.SevMedium,
						Title: "Port SSH (22) di-EXPOSE",
						Description: "SSH di dalam container jarang dibutuhkan dan memperluas permukaan serangan.",
						Location: loc, Remediation: "Hapus EXPOSE 22; kelola container via docker exec.",
					})
				case "2375", "2376":
					findings = append(findings, secmodel.SecurityFinding{
						ID: "DOCKER-EXPOSE-DAEMON", Severity: secmodel.SevHigh,
						Title: "Port daemon Docker (" + port + ") di-EXPOSE",
						Description: "API Docker yang terbuka sama dengan root di host.",
						Location: loc, Remediation: "Jangan pernah mengekspos 2375/2376.",
					})
				}
			}
		case "HEALTHCHECK":
			hasHealthcheck = true
			if strings.HasPrefix(strings.ToUpper(ins.Args), "NONE") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-HEALTHCHECK-NONE", Severity: secmodel.SevLow,
					Title: "HEALTHCHECK dinonaktifkan",
					Description: "Orkestrator tidak dapat mendeteksi container yang tidak sehat.",
					Location: loc, Remediation: "Definisikan HEALTHCHECK yang memeriksa endpoint aplikasi.",
				})
			}
		case "WORKDIR":
			hasWorkdir = true
		case "CMD", "ENTRYPOINT":
			if !strings.HasPrefix(strings.TrimSpace(ins.Args), "[") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "DOCKER-SHELL-FORM", Severity: secmodel.SevInfo,
					Title: ins.Name + " memakai shell form",
					Description: "Shell form menjalankan perintah lewat /bin/sh -c; sinyal (misal SIGTERM) tidak diteruskan langsung ke proses.",
					Location: loc,
					Remediation: "Gunakan exec form: " + ins.Name + ` ["executable", "arg1"]` + ".",
				})
			}
		}
	}
	if stages == 0 {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "DOCKER-NO-FROM", Severity: secmodel.SevHigh,
			Title: "Tidak ada instruksi FROM",
			Description: "Dockerfile tanpa FROM tidak dapat di-build.",
			Remediation: "Tambahkan FROM <image>:<tag> di baris pertama.",
		})
	}
	if !hasUser {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "DOCKER-NO-USER", Severity: secmodel.SevMedium,
			Title: "Tidak ada instruksi USER — container berjalan sebagai root",
			Description: "Tanpa USER, proses container berjalan sebagai root secara default.",
			Location: &secmodel.FindingLocation{Line: 1},
			Remediation: "Tambahkan USER <non-root> sebelum CMD/ENTRYPOINT.",
		})
	}
	if !hasHealthcheck {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "DOCKER-NO-HEALTHCHECK", Severity: secmodel.SevInfo,
			Title: "Tidak ada HEALTHCHECK",
			Description: "Tanpa healthcheck, orkestrator tidak dapat mendeteksi container yang tidak sehat.",
			Remediation: "Tambahkan HEALTHCHECK CMD curl -f http://localhost/ || exit 1.",
		})
	}
	if !hasWorkdir {
		findings = append(findings, secmodel.SecurityFinding{
			ID: "DOCKER-NO-WORKDIR", Severity: secmodel.SevInfo,
			Title: "Tidak ada WORKDIR",
			Description: "Tanpa WORKDIR, path relatif dalam RUN/COPY bergantung pada direktori default image.",
			Remediation: "Tambahkan WORKDIR /app (atau direktori aplikasi Anda).",
		})
	}
	meta := map[string]any{"kind": "dockerfile", "stages": stages, "instructions": len(instrs)}
	return secmodel.NewReport("dockerfile-audit", findings, meta), nil
}

// checkDockerSecret memeriksa ENV/ARG dengan nama sensitif + nilai
// berkadar entropi tinggi yang bukan placeholder.
func checkDockerSecret(ins dockerInstruction, findings *[]secmodel.SecurityFinding) {
	parts := strings.Fields(ins.Args)
	// ENV bisa berbentuk "K=V" atau "K V".
	var name, value string
	if len(parts) == 0 {
		return
	}
	if eq := strings.Index(parts[0], "="); eq > 0 {
		name = parts[0][:eq]
		value = parts[0][eq+1:]
		if len(parts) > 1 {
			value = strings.Join(parts, " ")
		}
	} else if len(parts) >= 2 {
		name = parts[0]
		value = strings.Join(parts[1:], " ")
	} else {
		return
	}
	up := strings.ToUpper(name)
	isSecretName := false
	for _, w := range []string{"PASSWORD", "PASSWD", "SECRET", "TOKEN", "API_KEY", "APIKEY", "PRIVATE_KEY"} {
		if strings.Contains(up, w) {
			isSecretName = true
			break
		}
	}
	if !isSecretName {
		return
	}
	value = strings.Trim(value, `"'`)
	if isAllowlisted(value) || len(value) < 6 {
		return
	}
	if shannonEntropy(value) < 3.0 {
		return
	}
	*findings = append(*findings, secmodel.SecurityFinding{
		ID: "DOCKER-ENV-SECRET", Severity: secmodel.SevCritical,
		Title: "Secret di " + ins.Name + " " + name + " (tersimpan di layer image)",
		Description: "Nilai " + ins.Name + " " + name + " tersimpan permanen di layer image dan dapat dibaca siapa pun yang memiliki image — secret di ENV/ARG bukan rahasia.",
		Location: &secmodel.FindingLocation{Line: ins.Line, Field: ins.Name},
		EvidenceMasked: name + "=" + maskSecret(value),
		Remediation: "Suntikkan secret saat runtime (docker secret, --env-file, atau secret manager), jangan di Dockerfile.",
	})
}

// ---------- Compose (CIS Docker Bench, berbasis indentasi) ----------

type composeService struct {
	name       string
	line       int
	image      string
	user       string
	privileged bool
	volumes    []string
	ports      []string
	env        []string
	networkMode string
	capAdd     []string
	readOnly   bool
}

func auditCompose(raw string) (secmodel.SecAuditReport, error) {
	lines := strings.Split(raw, "\n")
	var services []composeService
	var cur *composeService
	inServices := false
	section := "" // volumes|ports|environment|cap_add|"" 
	for i, rawLine := range lines {
		line := strings.TrimRight(rawLine, " \t\r")
		if strings.TrimSpace(line) == "" || strings.HasPrefix(strings.TrimSpace(line), "#") {
			continue
		}
		indent := len(line) - len(strings.TrimLeft(line, " "))
		trim := strings.TrimSpace(line)
		ln := i + 1
		if indent == 0 {
			if trim == "services:" {
				inServices = true
			} else {
				inServices = false
			}
			section = ""
			continue
		}
		if !inServices {
			continue
		}
		// Nama service: indent 2, "nama:".
		if indent == 2 && strings.HasSuffix(trim, ":") {
			services = append(services, composeService{name: strings.TrimSuffix(trim, ":"), line: ln})
			cur = &services[len(services)-1]
			section = ""
			continue
		}
		if cur == nil {
			continue
		}
		// Kunci service: indent 4.
		if indent == 4 {
			section = ""
			key, val := splitKV(trim)
			switch key {
			case "image":
				cur.image = val
			case "user":
				cur.user = val
			case "privileged":
				cur.privileged = strings.ToLower(val) == "true"
			case "network_mode":
				cur.networkMode = strings.ToLower(val)
			case "read_only":
				cur.readOnly = strings.ToLower(val) == "true"
			case "volumes", "ports", "environment", "cap_add":
				section = key
			}
			continue
		}
		// Item daftar: indent >= 6, diawali "- ".
		if indent >= 6 && strings.HasPrefix(trim, "- ") {
			item := strings.TrimSpace(strings.TrimPrefix(trim, "- "))
			item = strings.Trim(item, `"'`)
			switch section {
			case "volumes":
				cur.volumes = append(cur.volumes, item)
			case "ports":
				cur.ports = append(cur.ports, item)
			case "environment":
				cur.env = append(cur.env, item)
			case "cap_add":
				cur.capAdd = append(cur.capAdd, item)
			}
			continue
		}
		// environment gaya map: indent 6, "K: V".
		if indent >= 6 && section == "environment" {
			if k, v := splitKV(trim); k != "" {
				cur.env = append(cur.env, k+"="+v)
			}
		}
	}
	if len(services) == 0 {
		return secmodel.SecAuditReport{}, validationFailed("tidak ada service yang dikenali di Compose")
	}
	var findings []secmodel.SecurityFinding
	for _, s := range services {
		loc := &secmodel.FindingLocation{Line: s.line, Field: s.name}
		if s.privileged {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "COMPOSE-PRIVILEGED", Severity: secmodel.SevCritical,
				Title: "Service " + s.name + " memakai privileged: true",
				Description: "Container privileged hampir setara root di host — semua device dan capability tersedia.",
				Location: loc, Remediation: "Hapus privileged: true; tambahkan capability spesifik via cap_add bila perlu.",
			})
		}
		if s.image != "" {
			if !strings.Contains(s.image, ":") || strings.HasSuffix(s.image, ":latest") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-LATEST-TAG", Severity: secmodel.SevMedium,
					Title: "Service " + s.name + " memakai image :latest atau tanpa tag: " + s.image,
					Description: "Tag latest berubah tanpa pemberitahuan — deployment tidak reproducible.",
					Location: loc, Remediation: "Pin versi spesifik atau digest sha256.",
				})
			}
		}
		if s.user == "" {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "COMPOSE-NO-USER", Severity: secmodel.SevMedium,
				Title: "Service " + s.name + " tanpa user: — berjalan sebagai root",
				Description: "Tanpa user:, container berjalan sebagai root secara default.",
				Location: loc, Remediation: "Tambahkan user: \"1000:1000\" (atau user non-root image).",
			})
		} else if s.user == "root" || s.user == "0" || s.user == "\"root\"" {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "COMPOSE-USER-ROOT", Severity: secmodel.SevHigh,
				Title: "Service " + s.name + " berjalan sebagai root (user: root)",
				Description: "Proses sebagai root memperbesar dampak bila container ditembus.",
				Location: loc, Remediation: "Ganti user: dengan user non-root.",
			})
		}
		for _, v := range s.volumes {
			if strings.Contains(v, "/var/run/docker.sock") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-DOCKER-SOCK", Severity: secmodel.SevCritical,
					Title: "Service " + s.name + " mem-mount docker.sock",
					Description: "Akses docker.sock sama dengan root di host — container dapat membuat container privileged lain.",
					Location: loc, Remediation: "Hapus mount docker.sock; gunakan Docker API proxy dengan izin terbatas bila perlu.",
				})
			}
			if strings.HasPrefix(v, "/:") || strings.HasPrefix(v, "/:/") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-ROOT-MOUNT", Severity: secmodel.SevCritical,
					Title: "Service " + s.name + " mem-mount root host (/)",
					Description: "Mount / host memberi akses penuh ke filesystem host.",
					Location: loc, Remediation: "Mount hanya direktori yang dibutuhkan, read-only bila memungkinkan.",
				})
			}
		}
		for _, p := range s.ports {
			host := strings.Split(p, ":")[0]
			if host == "22" || strings.HasSuffix(p, ":22") {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-PORT-SSH", Severity: secmodel.SevHigh,
					Title: "Service " + s.name + " mengekspos port SSH (22) ke host",
					Description: "Port 22 yang terbuka memperluas permukaan serangan.",
					Location: loc, Remediation: "Hapus mapping port 22; kelola container via docker exec.",
				})
			}
			if host == "2375" || host == "2376" {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-PORT-DAEMON", Severity: secmodel.SevHigh,
					Title: "Service " + s.name + " mengekspos port daemon Docker (" + host + ")",
					Description: "API Docker yang terbuka sama dengan root di host.",
					Location: loc, Remediation: "Hapus mapping port daemon Docker.",
				})
			}
		}
		for _, e := range s.env {
			eq := strings.Index(e, "=")
			if eq <= 0 {
				continue
			}
			name, value := e[:eq], strings.Trim(e[eq+1:], `"'`)
			up := strings.ToUpper(name)
			secretName := false
			for _, w := range []string{"PASSWORD", "PASSWD", "SECRET", "TOKEN", "API_KEY", "APIKEY", "PRIVATE_KEY"} {
				if strings.Contains(up, w) {
					secretName = true
					break
				}
			}
			if secretName && len(value) >= 6 && !isAllowlisted(value) && shannonEntropy(value) >= 3.0 {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-ENV-SECRET", Severity: secmodel.SevCritical,
					Title: "Secret di environment service " + s.name + ": " + name,
					Description: "Secret yang ditulis langsung di Compose tersimpan di file dan riwayat git — gunakan docker secret atau file .env yang tidak di-commit.",
					Location: loc, EvidenceMasked: name + "=" + maskSecret(value),
					Remediation: "Pindahkan ke docker secret atau variabel lingkungan runtime.",
				})
			}
		}
		if s.networkMode == "host" {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "COMPOSE-HOST-NETWORK", Severity: secmodel.SevMedium,
				Title: "Service " + s.name + " memakai network_mode: host",
				Description: "Mode host menonaktifkan isolasi jaringan container.",
				Location: loc, Remediation: "Gunakan jaringan bridge dengan port mapping eksplisit.",
			})
		}
		for _, c := range s.capAdd {
			if strings.ToUpper(c) == "ALL" || strings.ToUpper(c) == "SYS_ADMIN" {
				findings = append(findings, secmodel.SecurityFinding{
					ID: "COMPOSE-CAP-ALL", Severity: secmodel.SevHigh,
					Title: "Service " + s.name + " menambahkan capability " + c,
					Description: "Capability " + c + " hampir setara dengan privileged.",
					Location: loc, Remediation: "Hapus capability ini; tambahkan hanya capability spesifik yang dibutuhkan.",
				})
			}
		}
		if !s.readOnly {
			findings = append(findings, secmodel.SecurityFinding{
				ID: "COMPOSE-WRITABLE-FS", Severity: secmodel.SevInfo,
				Title: "Service " + s.name + " tanpa read_only: true",
				Description: "Filesystem container dapat ditulis — pertimbangkan read_only dengan tmpfs untuk direktori yang butuh tulis.",
				Location: loc, Remediation: "Tambahkan read_only: true dan tmpfs bila memungkinkan.",
			})
		}
	}
	meta := map[string]any{"kind": "compose", "services": len(services)}
	return secmodel.NewReport("dockerfile-audit", findings, meta), nil
}

func splitKV(s string) (string, string) {
	idx := strings.Index(s, ":")
	if idx < 0 {
		return strings.TrimSpace(s), ""
	}
	return strings.TrimSpace(s[:idx]), strings.TrimSpace(s[idx+1:])
}
