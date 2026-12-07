// Dispatcher cryptolite: merutekan aksi tool ke handler murni.
// Output selalu JSON (kontrak src/lib/crypto-pipeline/types.ts).
package cryptolite

import (
	"strconv"
)

// Dispatch menjalankan satu aksi dan mengembalikan (output JSON, meta JSON, error).
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseFlatOptions(optionsJSON)
	var out []byte
	var err error
	switch action {
	case "hash-all":
		out, err = HashAll(input, opts)
	case "hash-stream-init":
		out, err = HashStreamInit()
	case "hash-stream-update":
		out, err = HashStreamUpdate(input, opts)
	case "hash-stream-final":
		out, err = HashStreamFinal(opts)
	case "hmac":
		out, err = HMAC(input, opts)
	case "hmac-random-key":
		out, err = HMACRandomKey()
	case "base-codec":
		out, err = BaseCodec(input, opts)
	case "uuid-bulk":
		out, err = UUIDBulk(opts)
	case "aes-encrypt":
		out, err = AESEncrypt(input, opts)
	case "aes-decrypt":
		out, err = AESDecrypt(input, opts)
	case "keygen":
		out, err = Keygen(opts)
	case "password-hash":
		out, err = PasswordHash(input, opts)
	case "password-verify":
		out, err = PasswordVerify(input, opts)
	case "bip39-generate":
		out, err = Bip39Generate(opts)
	case "bip39-validate":
		out, err = Bip39Validate(input)
	case "bip39-seed":
		out, err = Bip39Seed(input, opts)
	case "totp-enroll":
		out, err = TotpEnroll(opts)
	case "totp-code":
		out, err = TotpCode(opts)
	case "totp-verify":
		out, err = TotpVerify(opts)
	case "hotp-code":
		out, err = HotpCode(opts)
	case "hotp-verify":
		out, err = HotpVerify(opts)
	case "totp-parse":
		out, err = TotpParse(input)
	default:
		return nil, "", internalError("Aksi tidak dikenal: " + action)
	}
	if err != nil {
		return nil, "", err
	}
	meta := `{"tool":` + quoteJSON(action) + `,"inputBytes":` + strconv.Itoa(len(input)) + `}`
	return out, meta, nil
}
