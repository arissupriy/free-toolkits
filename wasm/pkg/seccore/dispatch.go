// Dispatcher seccore: merutekan aksi tool ke handler murni.
// Output selalu JSON SecAuditReport (kontrak konsep §6).
package seccore

import (
	"strconv"

	"fee-toolkits/wasm/pkg/secmodel"
)

// Dispatch menjalankan satu aksi dan mengembalikan (output JSON, meta JSON, error).
func Dispatch(action string, input []byte, optionsJSON string) ([]byte, string, error) {
	opts := parseOptions(optionsJSON)
	var report secmodel.SecAuditReport
	var err error
	switch action {
	case "har-audit":
		report, err = AuditHAR(input, opts)
	case "sbom-audit":
		report, err = AuditSBOM(input, opts)
	case "lockfile-audit":
		report, err = AuditLockfile(input, opts)
	case "x509-audit":
		report, err = AuditX509(input, opts)
	case "saml-inspect":
		report, err = InspectSAML(input, opts)
	default:
		return nil, "", errUnknownAction(action)
	}
	if err != nil {
		return nil, "", err
	}
	meta := `{"tool":` + quoteJSON(action) + `,"inputBytes":` + strconv.Itoa(len(input)) + `}`
	return secmodel.MarshalReport(report), meta, nil
}
