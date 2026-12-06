package seccore

import (
	"strings"
	"testing"
)

const lockNPMFixture = `{"name":"app","lockfileVersion":3,"packages":{
"":{"name":"app","version":"1.0.0"},
"node_modules/lodash":{"version":"4.17.21","resolved":"https://registry.npmjs.org/lodash/-/lodash-4.17.21.tgz","integrity":"sha512-abc"},
"node_modules/leftpad":{"version":"1.3.0","resolved":"http://mirror.contoh.com/leftpad.tgz","integrity":"sha512-def"},
"node_modules/nohash":{"version":"2.0.0","resolved":"https://registry.npmjs.org/nohash/-/nohash-2.0.0.tgz"},
"node_modules/nested/node_modules/lodash":{"version":"4.17.20","resolved":"https://registry.npmjs.org/lodash/-/lodash-4.17.20.tgz","integrity":"sha512-ghi"},
"node_modules/gitdep":{"version":"1.0.0","resolved":"git+https://github.com/contoh/gitdep.git","integrity":"sha512-jkl"}
}}`

const lockYarnFixture = `# yarn lockfile v1

"lodash@^4.17.0":
  version "4.17.21"
  resolved "https://registry.yarnpkg.com/lodash/-/lodash-4.17.21.tgz#abc"
  integrity sha512-abc

"leftpad@^1.0.0":
  version "1.3.0"
  resolved "http://mirror.contoh.com/leftpad.tgz"
`

const lockPNPMFixture = `lockfileVersion: '9.0'
packages:
  /lodash@4.17.21:
    resolution: {integrity: sha512-abc}
  /leftpad@1.3.0:
    resolution: {tarball: 'http://mirror.contoh.com/leftpad.tgz'}
`

const lockGoSumFixture = `github.com/foo/bar v1.2.3 h1:abc123=
github.com/foo/bar v1.2.3/go.mod h1:def456=
github.com/foo/bar v1.2.4 h1:ghi789=
github.com/baz/qux v0.1.0/go.mod h1:jkl012=
`

const lockPipFixture = `requests==2.31.0
flask>=2.0
--index-url http://pypi.mirror-contoh.com/simple
django @ https://contoh.com/django-4.2.tar.gz
`

func TestAuditLockNPM(t *testing.T) {
	rep, err := AuditLockfile([]byte(lockNPMFixture), map[string]any{})
	if err != nil {
		t.Fatalf("AuditLockfile npm gagal: %v", err)
	}
	if rep.Metadata["total"] != 5 {
		t.Errorf("total = %v, mau 5", rep.Metadata["total"])
	}
	if rep.Metadata["kind"] != "npm" {
		t.Errorf("kind = %v, mau npm", rep.Metadata["kind"])
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	for _, want := range []string{"LOCK-HTTP-URL", "LOCK-NO-INTEGRITY", "LOCK-DUP-VERSION", "LOCK-GIT-NOSHA"} {
		if !ids[want] {
			t.Errorf("temuan %s tidak muncul", want)
		}
	}
}

func TestAuditLockYarn(t *testing.T) {
	rep, err := AuditLockfile([]byte(lockYarnFixture), map[string]any{"filename": "yarn.lock"})
	if err != nil {
		t.Fatalf("AuditLockfile yarn gagal: %v", err)
	}
	if rep.Metadata["total"] != 2 {
		t.Errorf("total = %v, mau 2", rep.Metadata["total"])
	}
	found := false
	for _, f := range rep.Findings {
		if f.ID == "LOCK-HTTP-URL" {
			found = true
		}
	}
	if !found {
		t.Error("resolved http:// di yarn.lock tidak terdeteksi")
	}
}

func TestAuditLockPNPM(t *testing.T) {
	rep, err := AuditLockfile([]byte(lockPNPMFixture), map[string]any{"filename": "pnpm-lock.yaml"})
	if err != nil {
		t.Fatalf("AuditLockfile pnpm gagal: %v", err)
	}
	if rep.Metadata["total"] != 2 {
		t.Errorf("total = %v, mau 2", rep.Metadata["total"])
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	if !ids["LOCK-HTTP-URL"] {
		t.Error("tarball http:// di pnpm-lock tidak terdeteksi")
	}
	if !ids["LOCK-NO-INTEGRITY"] {
		t.Error("paket tanpa integrity di pnpm-lock tidak terdeteksi")
	}
}

func TestAuditLockGoSum(t *testing.T) {
	rep, err := AuditLockfile([]byte(lockGoSumFixture), map[string]any{"filename": "go.sum"})
	if err != nil {
		t.Fatalf("AuditLockfile go.sum gagal: %v", err)
	}
	if rep.Metadata["total"] != 3 {
		t.Errorf("total = %v, mau 3", rep.Metadata["total"])
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	if !ids["LOCK-DUP-VERSION"] {
		t.Error("duplikasi versi modul go.sum tidak terdeteksi")
	}
	if !ids["LOCK-NO-INTEGRITY"] {
		t.Error("modul tanpa h1: di go.sum tidak terdeteksi")
	}
}

func TestAuditLockPip(t *testing.T) {
	rep, err := AuditLockfile([]byte(lockPipFixture), map[string]any{"filename": "requirements.txt"})
	if err != nil {
		t.Fatalf("AuditLockfile pip gagal: %v", err)
	}
	ids := map[string]bool{}
	for _, f := range rep.Findings {
		ids[f.ID] = true
	}
	for _, want := range []string{"LOCK-INDEX-HTTP", "LOCK-UNPINNED", "LOCK-DIRECT-NOHASH"} {
		if !ids[want] {
			t.Errorf("temuan %s tidak muncul", want)
		}
	}
	// requests==2.31.0 ter-pin — tidak boleh muncul sebagai unpinned.
	for _, f := range rep.Findings {
		if f.ID == "LOCK-UNPINNED" && strings.Contains(f.Title, "requests") {
			t.Error("requests==2.31.0 (ter-pin) salah ditandai unpinned")
		}
	}
}

func TestAuditLockInvalid(t *testing.T) {
	if _, err := AuditLockfile([]byte("halo dunia, bukan lockfile"), map[string]any{}); err == nil {
		t.Error("input bukan lockfile mestinya error")
	}
}
