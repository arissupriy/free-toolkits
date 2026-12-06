// Tes devopenapi — logika murni validator OpenAPI/Swagger #55 (go test -race).
// Kasus mengikat dari konsep §7 Sprint DEV-4 + plan-dev.md.
package devopenapi

import (
	"encoding/json/v2"
	"strings"
	"testing"
)

func mustOK(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

// mustErr mengambil error dari hasil Dispatch (output + meta diabaikan).
func mustErr(_ []byte, _ string, err error) error { return err }

func marshalStringMap(m map[string]string) (string, error) {
	b, err := json.Marshal(m)
	return string(b), err
}

func mustCoded(t *testing.T, err error, code string) *CodedError {
	t.Helper()
	if err == nil {
		t.Fatalf("expected error with code %s, got nil", code)
	}
	ce, ok := err.(*CodedError)
	if !ok {
		t.Fatalf("expected *CodedError, got %T (%v)", err, err)
	}
	if ce.Code != code {
		t.Fatalf("expected code %s, got %s (%s)", code, ce.Code, ce.Message)
	}
	return ce
}

// --- #38 YAML ---

// --- #55 OpenAPI ---

const openAPI30 = `
openapi: 3.0.3
info:
  title: Demo API
  version: 1.0.0
paths:
  /pengguna:
    get:
      operationId: listPengguna
      summary: Daftar pengguna
      responses:
        '200':
          description: OK
  /pengguna/{id}:
    get:
      operationId: getPengguna
      responses:
        '200':
          description: OK
    delete:
      operationId: hapusPengguna
      responses:
        '204':
          description: Dihapus
`

const openAPI31 = `
openapi: 3.1.0
info:
  title: Demo API 3.1
  version: 2.0.0
paths:
  /item:
    post:
      operationId: buatItem
      responses:
        '201':
          description: Dibuat
`

const openAPI32 = `
openapi: 3.2.0
info:
  title: Demo API 3.2
  version: 3.0.0
paths:
  /item:
    get:
      operationId: ambilItem
      responses:
        '200':
          description: OK
`

const swagger20 = `
swagger: '2.0'
info:
  title: API Lama
  version: 1.0.0
paths:
  /lama:
    get:
      operationId: ambilLama
      responses:
        '200':
          description: OK
`

func TestOpenAPIValidVersions(t *testing.T) {
	for name, doc := range map[string]string{"3.0": openAPI30, "3.1": openAPI31, "3.2": openAPI32} {
		out, meta, err := Dispatch("openapi-validate", []byte(doc), "")
		mustOK(t, err)
		if !strings.Contains(meta, `"valid":true`) {
			t.Fatalf("%s: expected valid:true, meta=%s out=%s", name, meta, out)
		}
		if !strings.Contains(string(out), `"endpoints"`) {
			t.Fatalf("%s: output lacks endpoints: %s", name, out)
		}
	}
}

func TestOpenAPIEndpointTree(t *testing.T) {
	out, _, err := Dispatch("openapi-validate", []byte(openAPI30), "")
	mustOK(t, err)
	for _, want := range []string{`"/pengguna"`, `"get"`, `"listPengguna"`, `"hapusPengguna"`, `"delete"`} {
		if !strings.Contains(string(out), want) {
			t.Fatalf("endpoint tree missing %s: %s", want, out)
		}
	}
}

func TestOpenAPIExternalRefWarning(t *testing.T) {
	doc := strings.Replace(openAPI30, "description: OK", "description: OK\n      content:\n        application/json:\n          schema:\n            $ref: 'https://example.com/schemas/Pengguna.json'", 1)
	ce := mustCoded(t, mustErr(Dispatch("openapi-validate", []byte(doc), "")), "UNSUPPORTED_REMOTE_REF")
	found := false
	for _, d := range ce.Diagnostics {
		if d.Severity == "warning" && strings.Contains(d.Message, "https://example.com/schemas/Pengguna.json") {
			found = true
		}
	}
	if !found {
		t.Fatalf("expected external $ref warning, got %+v", ce.Diagnostics)
	}
}

func TestOpenAPIInvalidDoc(t *testing.T) {
	doc := `
openapi: 3.0.3
info:
  title: Rusak
paths:
  /x:
    get:
      responses:
        '200':
          description: OK
`
	// info.version hilang (wajib) -> validator/model harus melapor.
	ce := mustCoded(t, mustErr(Dispatch("openapi-validate", []byte(doc), "")), "VALIDATION_FAILED")
	if len(ce.Diagnostics) == 0 {
		t.Fatalf("expected diagnostics for missing info.version")
	}
}

func TestOpenAPISwagger20(t *testing.T) {
	out, meta, err := Dispatch("openapi-validate", []byte(swagger20), "")
	mustOK(t, err)
	if !strings.Contains(meta, `"valid":true`) {
		t.Fatalf("swagger 2.0 expected valid:true, meta=%s", meta)
	}
	if !strings.Contains(string(out), `"/lama"`) {
		t.Fatalf("swagger 2.0 endpoint tree missing /lama: %s", out)
	}
}

func TestOpenAPIAllOfYAMLPreconvert(t *testing.T) {
	doc := `
openapi: 3.0.3
info:
  title: Komposit
  version: 1.0.0
paths:
  /gabung:
    get:
      operationId: ambilGabung
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/A'
                  - $ref: '#/components/schemas/B'
components:
  schemas:
    A:
      type: object
      properties:
        a:
          type: string
    B:
      type: object
      properties:
        b:
          type: integer
`
	out, meta, err := Dispatch("openapi-validate", []byte(doc), "")
	mustOK(t, err)
	if !strings.Contains(meta, `"valid":true`) {
		t.Fatalf("allOf doc expected valid:true, meta=%s out=%s", meta, out)
	}
	if !strings.Contains(meta, `"preconverted":true`) {
		t.Fatalf("expected YAML->JSON preconversion for allOf doc, meta=%s", meta)
	}
}
