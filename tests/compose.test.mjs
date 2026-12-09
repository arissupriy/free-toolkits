// Tes #122: src/lib/devops-pipeline/compose.ts di atas yaml 2.9.1.
// Aturan yang dikunci (konsep §2 #122 + delta 08-08):
// - Field terjemahkan menghasilkan flag yang diharapkan, termasuk
//   QUOTING nilai berspasi/bertanda kutip (tidak pecah jadi argumen).
// - Field tak berpadanan (depends_on, build, secrets, configs,
//   top-level networks/volumes, deploy, profiles, …) MUNCUL di
//   panel "Tidak diterjemahkan" dengan alasan — tidak pernah absen
//   diam-diam (Jebakan 4). Field tak dikenal juga dilaporkan.
// - version: dilaporkan obsolete; banner "setara penuh"
//   (fullyEquivalent) ABSEN bila kelompok ketiga tak kosong.
// - Secrets TIDAK diubah menjadi -e/bind volume; peringatan
//   keamanan besar menyertainya.
// - grep impor dev-pipeline pada compose.ts = 0 (Jebakan 5).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  convertCompose, shellQuote, splitShellWords, parseDurationSeconds,
  COMPOSE_PARSER_VERSION,
} from '../src/lib/devops-pipeline/compose.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const svc = (c, name) => c.services.find((s) => s.name === name);
const untranslatedFields = (s) => s.untranslated.map((u) => u.field);

describe('compose (#122) — util shell & durasi', () => {
  it('shellQuote: token aman apa adanya; berspasi/bertanda kutip dikutip tunggal', () => {
    assert.equal(shellQuote('nginx:1.27'), 'nginx:1.27');
    assert.equal(shellQuote('hello world'), "'hello world'");
    assert.equal(shellQuote("it's"), "'it'\\''s'");
    assert.equal(shellQuote(''), "''");
    assert.equal(shellQuote('a;b'), "'a;b'");
  });
  it('splitShellWords menghormati kutip', () => {
    assert.deepEqual(splitShellWords('echo "halo dunia" \'x y\''), ['echo', 'halo dunia', 'x y']);
    assert.deepEqual(splitShellWords('sleep 5'), ['sleep', '5']);
  });
  it('parseDurationSeconds: satuan tunggal & gabungan', () => {
    assert.equal(parseDurationSeconds('30s'), 30);
    assert.equal(parseDurationSeconds('1m30s'), 90);
    assert.equal(parseDurationSeconds('2h'), 7200);
    assert.equal(parseDurationSeconds('500ms'), 0.5);
    assert.equal(parseDurationSeconds('abc'), null);
  });
  it('versi parser modul = pin package.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(COMPOSE_PARSER_VERSION, pkg.dependencies.yaml);
  });
  it('compose.ts TIDAK mengimpor dev-pipeline/dev-schema (Jebakan 5)', () => {
    const src = readFileSync(path.join(root, 'src', 'lib', 'devops-pipeline', 'compose.ts'), 'utf8');
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    assert.ok(imports.length > 0);
    assert.ok(imports.every((i) => !i.includes('dev-pipeline') && !i.includes('dev-schema')), `impor bermasalah: ${imports}`);
  });
});

describe('compose (#122) — mapping field terjemahkan', () => {
  const yamlText = `
services:
  web:
    image: nginx:1.27
    container_name: webku
    ports:
      - "8080:80"
      - "127.0.0.1:8443:443"
    environment:
      - MODE=production
      - PESAN=halo dunia
    volumes:
      - ./data:/data:ro
    restart: unless-stopped
    command: nginx -g 'daemon off;'
    labels:
      app: web
`;
  const c = convertCompose(yamlText);
  const web = svc(c, 'web');
  it('perintah memuat flag inti dengan quoting yang aman', () => {
    assert.equal(c.status, 'ok');
    assert.ok(web.command.startsWith('docker run -d'));
    assert.ok(web.command.includes('--name webku'));
    assert.ok(web.command.includes('-p 8080:80'));
    assert.ok(web.command.includes('-p 127.0.0.1:8443:443'));
    assert.ok(web.command.includes('-e MODE=production'));
    assert.ok(web.command.includes("-e 'PESAN=halo dunia'"));
    assert.ok(web.command.includes('-v ./data:/data:ro'));
    assert.ok(web.command.includes('--restart unless-stopped'));
    assert.ok(web.command.includes('--label app=web'));
    assert.ok(web.command.trimEnd().endsWith("nginx -g 'daemon off;'"));
  });
  it('semua field di atas terjemahkan; fullyEquivalent true', () => {
    assert.equal(web.untranslated.length, 0);
    assert.equal(c.fullyEquivalent, true);
  });
  it('grup token per field tersedia untuk penyorotan mapping', () => {
    const ports = web.groups.find((g) => g.field === 'ports');
    assert.ok(ports && ports.tokens.includes('8080:80'));
    const cmd = web.groups.find((g) => g.field === 'command');
    assert.ok(cmd && cmd.tokens.includes("'daemon off;'"));
  });
});

describe('compose (#122) — kejujuran cakupan (Jebakan 4)', () => {
  const yamlText = `
version: "3.8"
services:
  web:
    build:
      context: .
    image: myapp:1.0
    depends_on:
      - db
    profiles:
      - debug
    deploy:
      replicas: 2
    pull_policy: always
    field_ngawur: sesuatu
  db:
    image: postgres:16
    secrets:
      - db_password
    configs:
      - db_conf
networks:
  frontend:
secrets:
  db_password:
    file: ./pw.txt
configs:
  db_conf:
    file: ./db.conf
`;
  const c = convertCompose(yamlText);
  const web = svc(c, 'web');
  const db = svc(c, 'db');
  it('field tak berpadanan MUNCUL di panel dengan alasan', () => {
    for (const f of ['build', 'depends_on', 'profiles', 'deploy', 'pull_policy', 'field_ngawur']) {
      assert.ok(untranslatedFields(web).includes(f), `${f} harus dilaporkan`);
      const note = web.untranslated.find((u) => u.field === f);
      assert.ok(note.reason.length > 10, `${f} harus beralasan`);
    }
    assert.ok(untranslatedFields(db).includes('secrets'));
    assert.ok(untranslatedFields(db).includes('configs'));
  });
  it('secrets TIDAK menjadi -e/bind; peringatan keamanan besar ada', () => {
    assert.ok(!db.command.includes('db_password'));
    assert.ok(db.warnings.some((w) => /secret/i.test(w) && /risiko|keamanan/i.test(w)));
  });
  it('version: obsolete di tingkat atas; fullyEquivalent FALSE', () => {
    assert.ok(c.topLevel.some((t) => t.field === 'version' && /obsolete/i.test(t.reason)));
    assert.equal(c.fullyEquivalent, false);
  });
  it('build TIDAK menebak image dari nama service', () => {
    const buildOnly = convertCompose('services:\n  api:\n    build: .\n');
    const api = svc(buildOnly, 'api');
    assert.equal(api.command, null);
    assert.ok(untranslatedFields(api).includes('build'));
  });
  it('field tak dikenal dilaporkan sebagai tidak dikenal, bukan diabaikan', () => {
    const note = web.untranslated.find((u) => u.field === 'field_ngawur');
    assert.match(note.reason, /tidak dikenal/i);
  });
});

describe('compose (#122) — bentuk panjang, jaringan, healthcheck, error', () => {
  it('ports & volumes bentuk panjang', () => {
    const c = convertCompose(`
services:
  app:
    image: app:1
    ports:
      - target: 80
        published: 8080
        host_ip: 127.0.0.1
        protocol: udp
    volumes:
      - type: bind
        source: /srv/data
        target: /data
        read_only: true
      - type: volume
        source: datavol
        target: /vol
volumes:
  datavol:
`);
    const app = svc(c, 'app');
    assert.ok(app.command.includes('-p 127.0.0.1:8080:80/udp'));
    assert.ok(app.command.includes('--mount type=bind,source=/srv/data,target=/data,readonly'));
    assert.ok(app.prerequisites.includes('docker volume create datavol'));
  });
  it('networks: prasyarat create + connect untuk jaringan kedua', () => {
    const c = convertCompose(`
services:
  app:
    image: app:1
    networks:
      - frontend
      - backend
networks:
  frontend:
  backend:
`);
    const app = svc(c, 'app');
    assert.ok(app.command.includes('--network frontend'));
    assert.ok(app.prerequisites.includes('docker network create frontend'));
    assert.ok(app.prerequisites.includes('docker network connect backend app'));
    assert.ok(app.partial.some((p) => p.field === 'networks'));
  });
  it('healthcheck CMD/CMD-SHELL + stop_grace_period ke detik', () => {
    const c = convertCompose(`
services:
  app:
    image: app:1
    stop_grace_period: 1m30s
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/health"]
      interval: 30s
      retries: 3
`);
    const app = svc(c, 'app');
    assert.ok(app.command.includes('--stop-timeout 90'));
    assert.ok(app.command.includes("--health-cmd 'curl -f http://localhost/health'"));
    assert.ok(app.command.includes('--health-interval 30s'));
    assert.ok(app.command.includes('--health-retries 3'));
  });
  it('YAML tidak sah → status error dengan baris/kolom', () => {
    const bad = readFileSync(path.join(root, 'tests', 'fixtures', 'yaml-bakeoff', 'invalid.yaml'), 'utf8');
    const c = convertCompose(bad);
    assert.equal(c.status, 'error');
    assert.ok(Number.isFinite(c.error.line) && Number.isFinite(c.error.column));
  });
  it('multi-dokumen & tanpa services → error jujur', () => {
    const multi = readFileSync(path.join(root, 'tests', 'fixtures', 'yaml-bakeoff', 'multi-doc.yaml'), 'utf8');
    assert.equal(convertCompose(multi).status, 'error');
    assert.equal(convertCompose('foo: bar\n').status, 'error');
    assert.equal(convertCompose('').status, 'error');
  });
  it('merge key Compose (x-*) bekerja end-to-end; ekstensi dicatat, bukan diterjemahkan', () => {
    const c = convertCompose(`
x-logging: &log
  driver: json-file
services:
  web:
    image: nginx:1.27
    logging: *log
`);
    const web = svc(c, 'web');
    assert.ok(web.command.includes('--log-driver json-file'));
    assert.ok(c.notes.some((n) => n.includes('x-logging')));
  });
});

it('tanpa container_name: --name memakai nama service + dinyatakan di cakupan', () => {
  const r = convertCompose('services:\n  api:\n    image: node:22\n');
  assert.equal(r.status, 'ok');
  assert.match(r.services[0].command, /docker run -d --name api node:22/);
  const note = r.services[0].translated.find((t) => t.field === 'container_name');
  assert.ok(note && /nama service dipakai/.test(note.reason), 'alasan fallback harus dinyatakan');
});
