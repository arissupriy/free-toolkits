// #68 TOTP / 2FA Code Generator & Tester (konsep §2, RFC 6238 + RFC 4226).
// Memakai github.com/pquerna/otp v1.5.0 — tanda tangan API dibaca dari
// source modul sebelum dipakai (delta 04-14):
//
//	totp.GenerateCodeCustom(secret string, t time.Time, totp.ValidateOpts)
//	totp.ValidateCustom(passcode, secret, t, opts) — Skew 1 = jendela ±1
//	totp.Generate(GenerateOpts{Issuer, AccountName, Period, Secret,
//	  Digits, Algorithm, Rand}) -> *otp.Key (URL otpauth)
//	hotp.GenerateCodeCustom(secret string, counter uint64, hotp.ValidateOpts)
//	otp.NewKeyFromURL(string) -> Key{Type, Issuer, AccountName, Secret,
//	  Period, Digits, Algorithm}
//
// Secret adalah Base32 (tanpa padding diterima). Waktu: opsi atUnix
// (detik epoch) untuk pengujian; default time.Now() di Wasm.
package cryptolite

import (
	"crypto/rand"
	"encoding/base32"
	"strconv"
	"strings"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/hotp"
	"github.com/pquerna/otp/totp"
)

var b32NoPad = base32.StdEncoding.WithPadding(base32.NoPadding)

// normalizeSecret membersihkan secret Base32 (spasi, huruf kecil, padding).
func normalizeSecret(s string) (string, error) {
	s = strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(s), " ", ""))
	s = strings.TrimRight(s, "=")
	if s == "" {
		return "", validationFailed("Secret kosong — tempel secret Base32 atau buat secret acak.")
	}
	if _, err := b32NoPad.DecodeString(s); err != nil {
		return "", validationFailed("Secret bukan Base32 yang valid (alfabet A–Z dan 2–7).")
	}
	return s, nil
}

func otpAlgorithm(name string) (otp.Algorithm, error) {
	switch strings.ToUpper(strings.TrimSpace(name)) {
	case "", "SHA1":
		return otp.AlgorithmSHA1, nil
	case "SHA256":
		return otp.AlgorithmSHA256, nil
	case "SHA512":
		return otp.AlgorithmSHA512, nil
	default:
		return 0, validationFailed("Algoritma OTP harus SHA1, SHA256, atau SHA512.")
	}
}

func otpDigits(n int) (otp.Digits, error) {
	switch n {
	case 6:
		return otp.DigitsSix, nil
	case 8:
		return otp.DigitsEight, nil
	default:
		return 0, validationFailed("Digit OTP harus 6 atau 8.")
	}
}

func otpTime(opts map[string]string) time.Time {
	if v := optString(opts, "atUnix", ""); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			return time.Unix(n, 0).UTC()
		}
	}
	return time.Now().UTC()
}

// TotpEnroll membuat secret + URL otpauth:// dari parameter enrolmen.
// opts: issuer (wajib), account (wajib), secret (opsional — kosong =
// buat acak 20 byte), algo, digits, period.
func TotpEnroll(opts map[string]string) ([]byte, error) {
	issuer := strings.TrimSpace(optString(opts, "issuer", ""))
	account := strings.TrimSpace(optString(opts, "account", ""))
	if issuer == "" || account == "" {
		return nil, validationFailed("Penerbit dan nama akun wajib diisi untuk membuat URI otpauth.")
	}
	algo, err := otpAlgorithm(optString(opts, "algo", "SHA1"))
	if err != nil {
		return nil, err
	}
	digits, err := otpDigits(optInt(opts, "digits", 6))
	if err != nil {
		return nil, err
	}
	period := optInt(opts, "period", 30)
	if period < 5 || period > 300 {
		return nil, validationFailed("Periode TOTP harus antara 5 dan 300 detik.")
	}
	genOpts := totp.GenerateOpts{
		Issuer:      issuer,
		AccountName: account,
		Period:      uint(period),
		Digits:      digits,
		Algorithm:   algo,
		Rand:        rand.Reader,
	}
	secretOpt := strings.TrimSpace(optString(opts, "secret", ""))
	if secretOpt != "" {
		norm, err := normalizeSecret(secretOpt)
		if err != nil {
			return nil, err
		}
		raw, err := b32NoPad.DecodeString(norm)
		if err != nil {
			return nil, validationFailed("Secret bukan Base32 yang valid.")
		}
		genOpts.Secret = raw
	}
	key, err := totp.Generate(genOpts)
	if err != nil {
		return nil, validationFailed("Gagal membuat URI otpauth: " + err.Error())
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","secret":`)
	sb.WriteString(quoteJSON(key.Secret()))
	sb.WriteString(`,"url":`)
	sb.WriteString(quoteJSON(key.URL()))
	sb.WriteString(`,"issuer":`)
	sb.WriteString(quoteJSON(key.Issuer()))
	sb.WriteString(`,"account":`)
	sb.WriteString(quoteJSON(key.AccountName()))
	sb.WriteString(`,"algo":`)
	sb.WriteString(quoteJSON(key.Algorithm().String()))
	sb.WriteString(`,"digits":`)
	sb.WriteString(strconv.Itoa(key.Digits().Length()))
	sb.WriteString(`,"period":`)
	sb.WriteString(strconv.Itoa(int(key.Period())))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// TotpCode menghitung kode TOTP saat ini + kode periode berikutnya +
// sisa detik periode berjalan. opts: secret, algo, digits, period, atUnix.
func TotpCode(opts map[string]string) ([]byte, error) {
	secret, err := normalizeSecret(optString(opts, "secret", ""))
	if err != nil {
		return nil, err
	}
	algo, err := otpAlgorithm(optString(opts, "algo", "SHA1"))
	if err != nil {
		return nil, err
	}
	digits, err := otpDigits(optInt(opts, "digits", 6))
	if err != nil {
		return nil, err
	}
	period := optInt(opts, "period", 30)
	if period < 5 || period > 300 {
		return nil, validationFailed("Periode TOTP harus antara 5 dan 300 detik.")
	}
	t := otpTime(opts)
	vOpts := totp.ValidateOpts{Period: uint(period), Skew: 1, Digits: digits, Algorithm: algo}
	code, err := totp.GenerateCodeCustom(secret, t, vOpts)
	if err != nil {
		return nil, validationFailed("Gagal menghitung kode TOTP — periksa secret Base32.")
	}
	next, err := totp.GenerateCodeCustom(secret, t.Add(time.Duration(period)*time.Second), vOpts)
	if err != nil {
		return nil, internalError("Gagal menghitung kode TOTP berikutnya.")
	}
	remaining := period - int(t.Unix()%int64(period))
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","code":`)
	sb.WriteString(quoteJSON(code))
	sb.WriteString(`,"nextCode":`)
	sb.WriteString(quoteJSON(next))
	sb.WriteString(`,"remaining":`)
	sb.WriteString(strconv.Itoa(remaining))
	sb.WriteString(`,"period":`)
	sb.WriteString(strconv.Itoa(period))
	sb.WriteString(`,"atUnix":`)
	sb.WriteString(strconv.FormatInt(t.Unix(), 10))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// TotpVerify memverifikasi kode dengan jendela ±1 langkah (Skew 1).
// opts: secret, code, algo, digits, period, atUnix.
func TotpVerify(opts map[string]string) ([]byte, error) {
	secret, err := normalizeSecret(optString(opts, "secret", ""))
	if err != nil {
		return nil, err
	}
	algo, err := otpAlgorithm(optString(opts, "algo", "SHA1"))
	if err != nil {
		return nil, err
	}
	digits, err := otpDigits(optInt(opts, "digits", 6))
	if err != nil {
		return nil, err
	}
	period := optInt(opts, "period", 30)
	if period < 5 || period > 300 {
		return nil, validationFailed("Periode TOTP harus antara 5 dan 300 detik.")
	}
	code := strings.TrimSpace(optString(opts, "code", ""))
	if code == "" {
		return nil, validationFailed("Kode kosong — tempel kode yang ingin diverifikasi.")
	}
	ok, err := totp.ValidateCustom(code, secret, otpTime(opts), totp.ValidateOpts{
		Period: uint(period), Skew: 1, Digits: digits, Algorithm: algo,
	})
	if err != nil {
		return nil, validationFailed("Kode atau secret tidak valid untuk diverifikasi.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","match":`)
	if ok {
		sb.WriteString("true")
	} else {
		sb.WriteString("false")
	}
	sb.WriteString(`,"window":1}`)
	return []byte(sb.String()), nil
}

// HotpCode menghitung kode HOTP untuk satu counter.
// opts: secret, counter, algo, digits.
func HotpCode(opts map[string]string) ([]byte, error) {
	secret, err := normalizeSecret(optString(opts, "secret", ""))
	if err != nil {
		return nil, err
	}
	algo, err := otpAlgorithm(optString(opts, "algo", "SHA1"))
	if err != nil {
		return nil, err
	}
	digits, err := otpDigits(optInt(opts, "digits", 6))
	if err != nil {
		return nil, err
	}
	counterN := optInt(opts, "counter", 0)
	if counterN < 0 {
		return nil, validationFailed("Counter HOTP tidak boleh negatif.")
	}
	counter := uint64(counterN)
	code, err := hotp.GenerateCodeCustom(secret, counter, hotp.ValidateOpts{Digits: digits, Algorithm: algo})
	if err != nil {
		return nil, validationFailed("Gagal menghitung kode HOTP — periksa secret Base32.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","code":`)
	sb.WriteString(quoteJSON(code))
	sb.WriteString(`,"counter":`)
	sb.WriteString(strconv.FormatUint(counter, 10))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// HotpVerify memverifikasi kode HOTP pada counter yang tepat.
// opts: secret, code, counter, algo, digits.
func HotpVerify(opts map[string]string) ([]byte, error) {
	secret, err := normalizeSecret(optString(opts, "secret", ""))
	if err != nil {
		return nil, err
	}
	algo, err := otpAlgorithm(optString(opts, "algo", "SHA1"))
	if err != nil {
		return nil, err
	}
	digits, err := otpDigits(optInt(opts, "digits", 6))
	if err != nil {
		return nil, err
	}
	counterN := optInt(opts, "counter", 0)
	if counterN < 0 {
		return nil, validationFailed("Counter HOTP tidak boleh negatif.")
	}
	counter := uint64(counterN)
	code := strings.TrimSpace(optString(opts, "code", ""))
	if code == "" {
		return nil, validationFailed("Kode kosong — tempel kode yang ingin diverifikasi.")
	}
	ok, err := hotp.ValidateCustom(code, counter, secret, hotp.ValidateOpts{Digits: digits, Algorithm: algo})
	if err != nil {
		return nil, validationFailed("Kode atau secret tidak valid untuk diverifikasi.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","match":`)
	if ok {
		sb.WriteString("true")
	} else {
		sb.WriteString("false")
	}
	sb.WriteString(`,"counter":`)
	sb.WriteString(strconv.FormatUint(counter, 10))
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}

// TotpParse mengurai URI otpauth:// menjadi field-fieldnya.
// Input bytes = URI.
func TotpParse(input []byte) ([]byte, error) {
	uri := strings.TrimSpace(string(input))
	if !strings.HasPrefix(uri, "otpauth://") {
		return nil, validationFailed("URI harus diawali otpauth:// — tempel URI enrolmen yang lengkap.")
	}
	key, err := otp.NewKeyFromURL(uri)
	if err != nil {
		return nil, validationFailed("URI otpauth tidak dapat diurai — periksa formatnya.")
	}
	var sb strings.Builder
	sb.WriteString(`{"tool":"totp-generator","type":`)
	sb.WriteString(quoteJSON(key.Type()))
	sb.WriteString(`,"issuer":`)
	sb.WriteString(quoteJSON(key.Issuer()))
	sb.WriteString(`,"account":`)
	sb.WriteString(quoteJSON(key.AccountName()))
	sb.WriteString(`,"secret":`)
	sb.WriteString(quoteJSON(key.Secret()))
	sb.WriteString(`,"algo":`)
	sb.WriteString(quoteJSON(key.Algorithm().String()))
	sb.WriteString(`,"digits":`)
	sb.WriteString(strconv.Itoa(key.Digits().Length()))
	if key.Type() == "totp" {
		sb.WriteString(`,"period":`)
		sb.WriteString(strconv.Itoa(int(key.Period())))
	}
	if key.Type() == "hotp" {
		// Key tidak mengekspos Counter() — baca parameter counter dari
		// query URI secara manual.
		counter := ""
		if i := strings.Index(uri, "counter="); i >= 0 {
			rest := uri[i+len("counter="):]
			j := 0
			for j < len(rest) && rest[j] >= '0' && rest[j] <= '9' {
				j++
			}
			counter = rest[:j]
		}
		if counter != "" {
			sb.WriteString(`,"counter":`)
			sb.WriteString(counter)
		}
	}
	sb.WriteByte('}')
	return []byte(sb.String()), nil
}
