// Handler #83 Extract Emails, URLs, or IPs — pola dua tahap MENGIKAT
// (konsep §2 #83): regex kandidat longgar (RE2) → validator ketat per
// tipe. Email: struktur WHATWG (bukan grammar RFC 5322 penuh). IPv4/
// IPv6: net/netip (Jebakan 13 — dibuktikan tes perilaku Node; netip
// menolak leading zero seperti 010.0.0.1). IPv6 dilarang regex tangan
// penuh: kandidat longgar lalu netip.ParseAddr. Kandidat yang ditolak
// validator DILAPORKAN dengan alasannya — bukan error.
package textlite

import (
	"net/netip"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode"
)

var (
	emailCandRe = regexp.MustCompile(`[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z0-9.\-]+`)
	urlSchemeRe = regexp.MustCompile(`(?:https?|ftp)://[^\s<>"']+`)
	urlWwwRe    = regexp.MustCompile(`www\.[^\s<>"']+`)
	ipv4CandRe  = regexp.MustCompile(`\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b`)
	ipv6CandRe  = regexp.MustCompile(`(?:[0-9A-Fa-f]{0,4}:){2,7}(?:(?:[0-9]{1,3}\.){3}[0-9]{1,3}|[0-9A-Fa-f]{0,4})(?:%[0-9A-Za-z._\-]+)?`)
)

// Ekstensi berkas yang BUKAN TLD — domain email yang berakhiran ini
// hampir pasti nama berkas (mis. file@2x.png), bukan alamat email.
var fileExtTLDs = map[string]bool{
	"png": true, "jpg": true, "jpeg": true, "gif": true, "webp": true,
	"svg": true, "bmp": true, "ico": true, "mp4": true, "mp3": true,
	"wav": true, "avi": true, "mov": true, "pdf": true, "doc": true,
	"docx": true, "xls": true, "xlsx": true, "ppt": true, "pptx": true,
	"exe": true, "dll": true, "bin": true, "dat": true, "tar": true,
	"gz": true, "csv": true,
}

const (
	maxFindings = 5000
	maxRejected = 200
)

type foundItem struct {
	value       string
	occurrences int
	version     int    // hanya IP: 4 | 6
	unicodeHost string // hanya URL bila relevan
	punyHost    string // hanya URL bila relevan
}

type rejectedItem struct {
	value  string
	kind   string
	reason string
}

type collectResult struct {
	items     []foundItem
	rejected  []rejectedItem
	spans     [][2]int // span kandidat yang DITERIMA (untuk eksklusi tumpang tindih)
	truncated bool
}

// collect menjalankan tahap kandidat → validator. Kandidat yang
// span-nya berada penuh di dalam excludeSpans dilewati diam-diam
// (mis. email di dalam URL, IPv4 di ekor IPv6) — bukan temuan dan
// bukan penolakan. validate mengembalikan item + "" bila diterima,
// atau alasan penolakan.
func collect(text string, re *regexp.Regexp, kind string, excludeSpans [][2]int, validate func(string) (foundItem, string)) collectResult {
	res := collectResult{}
	seen := map[string]int{}
	seenRej := map[string]bool{}
	for _, loc := range re.FindAllStringIndex(text, -1) {
		if spanInside(excludeSpans, loc[0], loc[1]) {
			continue
		}
		raw := text[loc[0]:loc[1]]
		item, reason := validate(raw)
		if reason != "" {
			key := raw + "\x00" + reason
			if !seenRej[key] && len(res.rejected) < maxRejected {
				seenRej[key] = true
				res.rejected = append(res.rejected, rejectedItem{value: raw, kind: kind, reason: reason})
			}
			continue
		}
		res.spans = append(res.spans, [2]int{loc[0], loc[1]})
		if idx, ok := seen[item.value]; ok {
			res.items[idx].occurrences++
			continue
		}
		if len(res.items) >= maxFindings {
			res.truncated = true
			continue
		}
		seen[item.value] = len(res.items)
		item.occurrences = 1
		res.items = append(res.items, item)
	}
	return res
}

func spanInside(spans [][2]int, start, end int) bool {
	// Span berasal dari SATU lintasan FindAllStringIndex: tidak
	// bertumpuk dan terurut menaik menurut awal (dan akhir). Karena
	// itu hanya span terakhir dengan awal <= start yang bisa memuat
	// kandidat — pencarian biner, bukan pindai linear (pindai linear
	// membuat ekstraksi kuadratik pada teks besar: terukur 23 detik
	// untuk fixture 100k baris sebelum perbaikan ini).
	i := sort.Search(len(spans), func(k int) bool { return spans[k][0] > start }) - 1
	if i < 0 {
		return false
	}
	return spans[i][1] >= end
}

// Extract menjalankan ekstraksi dua tahap atas seluruh input.
// Opsi: urlNoScheme (bool, default false — sertakan kandidat www.),
// ipv6 (bool, default true).
func Extract(input []byte, opts map[string]string) ([]byte, error) {
	text := string(input)
	includeWww := optBool(opts, "urlNoScheme", false)
	includeIpv6 := optBool(opts, "ipv6", true)

	urls := collect(text, urlSchemeRe, "url", nil, func(raw string) (foundItem, string) {
		v := trimURLCandidate(raw)
		host, reason := validateURLHost(v, false)
		if reason != "" {
			return foundItem{}, reason
		}
		return urlItem(v, host), ""
	})
	if includeWww {
		www := collect(text, urlWwwRe, "url", urls.spans, func(raw string) (foundItem, string) {
			v := trimURLCandidate(raw)
			host, reason := validateURLHost(v, true)
			if reason != "" {
				return foundItem{}, reason
			}
			return urlItem(v, host), ""
		})
		urls.items = mergeFound(urls.items, www.items)
		urls.rejected = append(urls.rejected, www.rejected...)
		urls.truncated = urls.truncated || www.truncated
	}

	// Email di dalam URL yang diterima (https://user@host/…) bukan
	// temuan email tersendiri → span URL dieksklusi.
	emails := collect(text, emailCandRe, "email", urls.spans, func(raw string) (foundItem, string) {
		v, reason := validateEmail(raw)
		if reason != "" {
			return foundItem{}, reason
		}
		return foundItem{value: v}, ""
	})

	var ips []foundItem
	var ipRejected []rejectedItem
	ipTruncated := false
	var ip6Spans [][2]int
	if includeIpv6 {
		got := collect(text, ipv6CandRe, "ipv6", nil, func(raw string) (foundItem, string) {
			addr, err := netip.ParseAddr(raw)
			if err != nil {
				return foundItem{}, "bukan alamat IPv6 yang valid menurut parser netip"
			}
			if addr.Is4() {
				return foundItem{}, "alamat IPv4, bukan IPv6"
			}
			return foundItem{value: addr.String(), version: 6}, ""
		})
		ips = append(ips, got.items...)
		ipRejected = append(ipRejected, got.rejected...)
		ipTruncated = ipTruncated || got.truncated
		ip6Spans = got.spans
	}
	// IPv4 di ekor IPv4-mapped IPv6 yang diterima bukan temuan sendiri.
	ip4 := collect(text, ipv4CandRe, "ipv4", ip6Spans, func(raw string) (foundItem, string) {
		addr, err := netip.ParseAddr(raw)
		if err != nil {
			if hasLeadingZeroOctet(raw) {
				return foundItem{}, "oktet dengan angka nol di depan (leading zero) — ambigu dan ditolak netip"
			}
			return foundItem{}, "oktet di luar 0–255 atau format tidak valid menurut netip"
		}
		if !addr.Is4() {
			return foundItem{}, "bukan alamat IPv4"
		}
		return foundItem{value: addr.String(), version: 4}, ""
	})
	ips = append(ips, ip4.items...)
	ipRejected = append(ipRejected, ip4.rejected...)
	ipTruncated = ipTruncated || ip4.truncated

	rejected := []rejectedItem{}
	rejected = append(rejected, emails.rejected...)
	rejected = append(rejected, urls.rejected...)
	rejected = append(rejected, ipRejected...)
	if len(rejected) > maxRejected {
		rejected = rejected[:maxRejected]
	}

	var sb strings.Builder
	sb.WriteString(`{"tool":"extract","emails":`)
	writeFoundList(&sb, emails.items, false)
	sb.WriteString(`,"urls":`)
	writeFoundList(&sb, urls.items, true)
	sb.WriteString(`,"ips":`)
	writeIPList(&sb, ips)
	sb.WriteString(`,"rejected":`)
	writeRejectedList(&sb, rejected)
	sb.WriteString(`,"stats":{"inputBytes":`)
	sb.WriteString(strconv.Itoa(len(input)))
	sb.WriteString(`,"emailCount":`)
	sb.WriteString(strconv.Itoa(len(emails.items)))
	sb.WriteString(`,"urlCount":`)
	sb.WriteString(strconv.Itoa(len(urls.items)))
	sb.WriteString(`,"ipCount":`)
	sb.WriteString(strconv.Itoa(len(ips)))
	sb.WriteString(`,"rejectedCount":`)
	sb.WriteString(strconv.Itoa(len(rejected)))
	if emails.truncated || urls.truncated || ipTruncated {
		sb.WriteString(`,"truncated":true`)
	}
	sb.WriteString(`}}`)
	return []byte(sb.String()), nil
}

func mergeFound(a, b []foundItem) []foundItem {
	seen := map[string]int{}
	for i, it := range a {
		seen[it.value] = i
	}
	for _, it := range b {
		if idx, ok := seen[it.value]; ok {
			a[idx].occurrences += it.occurrences
			continue
		}
		seen[it.value] = len(a)
		a = append(a, it)
	}
	return a
}

// --- validator per tipe ---

// validateEmail: struktur WHATWG-style. Mengembalikan alamat
// ternormalisasi (domain tanpa titik penutup) atau alasan penolakan.
func validateEmail(cand string) (string, string) {
	at := strings.LastIndexByte(cand, '@')
	if at < 0 {
		return "", "tanpa tanda @"
	}
	local := cand[:at]
	domain := strings.TrimRight(cand[at+1:], ".")
	if len(local) == 0 {
		return "", "bagian lokal kosong"
	}
	if len(local) > 64 {
		return "", "bagian lokal melebihi 64 karakter (batas struktur email)"
	}
	if len(local)+1+len(domain) > 254 {
		return "", "alamat melebihi 254 karakter"
	}
	if strings.HasPrefix(local, ".") || strings.HasSuffix(local, ".") || strings.Contains(local, "..") {
		return "", "titik di awal, akhir, atau berurutan pada bagian lokal"
	}
	for i := 0; i < len(local); i++ {
		c := local[i]
		ok := c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' ||
			strings.IndexByte(".!#$%&'*+/=?^_`{|}~-", c) >= 0
		if !ok {
			return "", "karakter tidak sah pada bagian lokal"
		}
	}
	labels := strings.Split(domain, ".")
	if len(labels) < 2 {
		return "", "domain tanpa titik — bukan alamat email publik"
	}
	for _, lb := range labels {
		if !validDomainLabel(lb) {
			return "", "label domain tidak sah: " + lb
		}
	}
	tld := strings.ToLower(labels[len(labels)-1])
	if len(tld) < 2 || !allASCIILetters(tld) {
		return "", "label terakhir (TLD) tidak sah"
	}
	if fileExtTLDs[tld] {
		return "", "domain berakhiran ekstensi berkas ." + tld + " — kemungkinan nama berkas (mis. gambar), bukan alamat email"
	}
	return local + "@" + domain, ""
}

func allASCIILetters(s string) bool {
	if len(s) == 0 {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z') {
			return false
		}
	}
	return true
}

// validDomainLabel: 1–63 byte huruf/digit Unicode atau tanda hubung,
// tidak diawali/diakhiri tanda hubung.
func validDomainLabel(lb string) bool {
	if len(lb) == 0 || len(lb) > 63 {
		return false
	}
	if strings.HasPrefix(lb, "-") || strings.HasSuffix(lb, "-") {
		return false
	}
	for _, r := range lb {
		if r == '-' {
			continue
		}
		if !unicode.IsLetter(r) && !unicode.IsDigit(r) {
			return false
		}
	}
	return true
}

// validateURLHost mem-parse URL (atau kandidat www.) dan memvalidasi
// host-nya. Mengembalikan host atau alasan penolakan.
func validateURLHost(raw string, www bool) (string, string) {
	parseTarget := raw
	if www {
		parseTarget = "https://" + raw
	}
	u, err := url.Parse(parseTarget)
	if err != nil {
		return "", "URL tidak dapat di-parse"
	}
	host := u.Hostname()
	if host == "" {
		return "", "host kosong"
	}
	if strings.Contains(host, "_") {
		return "", "garis bawah (_) tidak sah pada nama host"
	}
	if _, err := netip.ParseAddr(host); err == nil {
		return host, ""
	}
	if strings.EqualFold(host, "localhost") {
		return host, ""
	}
	for _, lb := range strings.Split(host, ".") {
		if !validDomainLabel(lb) {
			return "", "label host tidak sah: " + lb
		}
	}
	return host, ""
}

// urlItem membangun foundItem URL + bentuk IDN alternatif bila host
// non-ASCII atau berlabel xn--.
func urlItem(value, host string) foundItem {
	it := foundItem{value: value}
	if hostHasNonASCII(host) {
		it.punyHost = hostToPunycode(host)
	} else if strings.Contains(strings.ToLower(host), "xn--") {
		if uni := hostToUnicode(host); uni != host {
			it.unicodeHost = uni
		}
	}
	return it
}

// trimURLCandidate memangkas tanda baca penutup kalimat yang ikut
// tertangkap, dengan aturan kurung seimbang.
func trimURLCandidate(s string) string {
	for len(s) > 0 {
		last := s[len(s)-1]
		switch {
		case strings.IndexByte(".,;:!?'\"", last) >= 0:
			s = s[:len(s)-1]
		case last == ')' && strings.Count(s, ")") > strings.Count(s, "("):
			s = s[:len(s)-1]
		case last == ']' && strings.Count(s, "]") > strings.Count(s, "["):
			s = s[:len(s)-1]
		case last == '}' && strings.Count(s, "}") > strings.Count(s, "{"):
			s = s[:len(s)-1]
		default:
			return s
		}
	}
	return s
}

func hasLeadingZeroOctet(s string) bool {
	for _, part := range strings.Split(s, ".") {
		if len(part) > 1 && part[0] == '0' {
			return true
		}
	}
	return false
}

// --- serialisasi ---

func writeFoundList(sb *strings.Builder, items []foundItem, urlFields bool) {
	sb.WriteByte('[')
	for i, it := range items {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(`{"value":`)
		sb.WriteString(quoteJSON(it.value))
		sb.WriteString(`,"occurrences":`)
		sb.WriteString(strconv.Itoa(it.occurrences))
		if urlFields && it.punyHost != "" {
			sb.WriteString(`,"punycodeHost":`)
			sb.WriteString(quoteJSON(it.punyHost))
		}
		if urlFields && it.unicodeHost != "" {
			sb.WriteString(`,"unicodeHost":`)
			sb.WriteString(quoteJSON(it.unicodeHost))
		}
		sb.WriteByte('}')
	}
	sb.WriteByte(']')
}

func writeIPList(sb *strings.Builder, items []foundItem) {
	sb.WriteByte('[')
	for i, it := range items {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(`{"value":`)
		sb.WriteString(quoteJSON(it.value))
		sb.WriteString(`,"version":`)
		sb.WriteString(strconv.Itoa(it.version))
		sb.WriteString(`,"occurrences":`)
		sb.WriteString(strconv.Itoa(it.occurrences))
		sb.WriteByte('}')
	}
	sb.WriteByte(']')
}

func writeRejectedList(sb *strings.Builder, items []rejectedItem) {
	sb.WriteByte('[')
	for i, it := range items {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(`{"value":`)
		sb.WriteString(quoteJSON(it.value))
		sb.WriteString(`,"kind":`)
		sb.WriteString(quoteJSON(it.kind))
		sb.WriteString(`,"reason":`)
		sb.WriteString(quoteJSON(it.reason))
		sb.WriteByte('}')
	}
	sb.WriteByte(']')
}
