// Dispatcher seclite: merutekan aksi tool ke handler murni.
// Output selalu JSON SecAuditReport (kontrak konsep §6).
package seclite

import (
	"strconv"

	"fee-toolkits/wasm/pkg/secmodel"
)

// Dispatch menjalankan satu aksi dan mengembalikan (output JSON, meta JSON, error).
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseFlatOptions(optionsJSON)
	var report secmodel.SecAuditReport
	var err error
	switch action {
	case "headers-audit":
		report, err = AuditHeaders(input)
	case "cookie-audit":
		report, err = AuditCookies(input)
	case "cors-check":
		report, err = CheckCORS(input, opts)
	case "sri-hash":
		report, err = SRIHash(input, opts)
	case "secret-scan":
		report, err = ScanSecrets(input, opts)
	case "pii-redact":
		report, err = RedactPII(input, opts)
	case "email-auth":
		report, err = AuditEmailAuth(input, opts)
	case "security-txt-validate":
		report, err = ValidateSecurityTxt(input, opts)
	case "webserver-audit":
		report, err = AuditWebserver(input, opts)
	case "dockerfile-audit":
		report, err = AuditDockerfile(input, opts)
	case "cvss-calc":
		report, err = CalcCVSS(input, opts)
	default:
		return nil, "", internalError("Aksi tidak dikenal: " + action)
	}
	if err != nil {
		return nil, "", err
	}
	meta := `{"tool":` + quoteJSON(action) + `,"inputBytes":` + strconv.Itoa(len(input)) + `}`
	return secmodel.MarshalReport(report), meta, nil
}
