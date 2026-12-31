// Katalog skema agent (WebMCP Fase 0) — dibangkitkan dari registry yang
// sama dengan sitemap/llms, sebelum astro build. Jujur soal status:
// hanya pilot yang executable lewat WebMCP; sisanya katalog-saja atau
// tidak diekspos (Lab solver, kamera/perangkat, kripto berrahasia, PII).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const defs = JSON.parse(readFileSync(join(root, 'src/lib/agent-tools.json'), 'utf8'));
export const PILOT_DEFS = defs.pilot;
export const PILOT_SLUGS = PILOT_DEFS.map((d) => d.slug);
const pilotBySlug = new Map(PILOT_DEFS.map((d) => [d.slug, d]));

// Tidak pernah diekspos ke agent: rahasia/kunci/password, PII terstruktur,
// solver Lab, dan apa pun yang butuh izin perangkat/gestur pengguna.
const NOT_EXPOSED_SLUGS = new Set([
  'aes-gcm-encryptor', 'bip39-mnemonic-generator', 'hmac-generator',
  'jwt-signer', 'key-pair-generator', 'passphrase-diceware-indonesia',
  'password-generator', 'password-hash-generator', 'post-quantum-key-generator',
  'secret-random-generator', 'secret-scan', 'shamir-secret', 'totp-generator',
  'pii-redact', 'pembaca-nik', 'format-npwp-kk', 'cv-ats', 'slip-gaji',
  'generator-surat-resmi', 'label-pengiriman', 'scratchpad-notes',
  'site-reachability-checker',
]);

const CLASS_SCHEMA = {
  teks: {
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Input text.', maxLength: 20000 } }, required: ['text'], additionalProperties: false },
    outputSchema: { type: 'object', properties: { result: { type: 'string', description: 'Result summary, capped.', maxLength: 1500 } }, required: ['result'] },
  },
  formulir: {
    inputSchema: { type: 'object', properties: {}, additionalProperties: true },
    outputSchema: { type: 'object', properties: { result: { description: 'Calculated result summary.' } }, required: ['result'] },
  },
  file: {
    inputSchema: {
      type: 'object',
      properties: {
        fileName: { type: 'string', description: 'File name with extension.', maxLength: 255 },
        mimeType: { type: 'string', description: 'MIME type of the file.', maxLength: 128 },
        dataBase64: { type: 'string', description: 'Base64 file content, decoded size capped.' },
      },
      required: ['fileName', 'dataBase64'], additionalProperties: false,
    },
    outputSchema: { type: 'object', properties: { summary: { type: 'string', description: 'Metadata/result summary; binary stays in the page for download.', maxLength: 1500 } }, required: ['summary'] },
  },
};

// Arena AI mendaftarkan enam fungsi WebMCP sendiri di halamannya
// (arena_new_attempt/get_state/list_moves/make_move/finish/get_result) lewat adapter.
export const ARENA_ACTIONS = ['arena_new_attempt', 'arena_get_state', 'arena_list_moves', 'arena_make_move', 'arena_finish', 'arena_get_result'];

export function classifyAgentTool(tool) {
  if (tool.slug === 'arena-ai') return { status: 'webmcp-pilot', executableViaWebMcp: true };
  if (pilotBySlug.has(tool.slug)) return { status: 'webmcp-pilot', executableViaWebMcp: true };
  if (tool.input === 'simulasi') return { status: 'not-exposed', executableViaWebMcp: false, reason: 'lab-no-solver' };
  if (tool.input === 'kamera' || tool.input === 'perangkat') return { status: 'not-exposed', executableViaWebMcp: false, reason: 'device-permission' };
  if (NOT_EXPOSED_SLUGS.has(tool.slug)) return { status: 'not-exposed', executableViaWebMcp: false, reason: 'secret-or-personal-data' };
  return { status: 'catalog-only', executableViaWebMcp: false, reason: 'not-yet-implemented' };
}

const trunc = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

export function buildAgentCatalog({ site, tools, locale = 'id', enOverlay = {} }) {
  const en = locale === 'en';
  const entries = tools.map((tool) => {
    const overlay = en ? enOverlay[tool.slug] : null;
    const title = overlay?.title ?? tool.title;
    const description = overlay?.description ?? tool.description;
    const cls = classifyAgentTool(tool);
    const pilot = pilotBySlug.get(tool.slug);
    const classSchema = CLASS_SCHEMA[tool.input] ?? null;
    const agent = tool.slug === 'arena-ai'
      ? {
          status: cls.status, executableViaWebMcp: true, schemaLevel: 'precise',
          action: 'arena_make_move', actions: ARENA_ACTIONS,
          description: en
            ? '3x3 cube AI benchmark arena. Call arena_new_attempt, arena_get_state, arena_list_moves, arena_make_move, arena_finish, arena_get_result via WebMCP in the page.'
            : 'Arena benchmark AI kubus 3x3. Panggil arena_new_attempt, arena_get_state, arena_list_moves, arena_make_move, arena_finish, arena_get_result lewat WebMCP di halaman.',
          inputSchema: { type: 'object', properties: { move: { type: 'string', maxLength: 3 }, moves: { type: 'array', items: { type: 'string', maxLength: 3 }, maxItems: 200 } }, additionalProperties: false },
          outputSchema: { type: 'object', additionalProperties: true },
          annotations: { readOnlyHint: false, untrustedContentHint: false, consequentialHint: true },
          safetyClass: 'public-computation', limits: { maxOutputChars: 1500 },
        }
      : pilot
      ? {
          status: cls.status, executableViaWebMcp: true, schemaLevel: 'precise',
          action: pilot.action, description: pilot.description[locale],
          inputSchema: pilot.inputSchema, outputSchema: pilot.outputSchema,
          annotations: pilot.annotations, safetyClass: pilot.safetyClass, limits: pilot.limits,
        }
      : {
          status: cls.status, executableViaWebMcp: false,
          schemaLevel: cls.status === 'not-exposed' ? 'none' : 'class',
          action: null, description: trunc(description, 500),
          inputSchema: cls.status === 'not-exposed' ? null : classSchema?.inputSchema ?? null,
          outputSchema: cls.status === 'not-exposed' ? null : classSchema?.outputSchema ?? null,
          annotations: { readOnlyHint: true, untrustedContentHint: true, consequentialHint: false },
          safetyClass: cls.status === 'not-exposed' ? 'not-exposed' : 'public-computation',
          limits: tool.input === 'file'
            ? { maxFileBytes: 1_000_000, maxOutputChars: 1500 }
            : { maxInputChars: 20000, maxOutputChars: 1500 },
          reason: cls.reason,
        };
    return {
      slug: tool.slug, title, description, category: tool.category,
      inputClass: tool.input,
      url: `${site}${en ? '/en' : ''}/tools/${tool.slug}/`,
      agent,
    };
  });
  const count = (status) => entries.filter((t) => t.agent.status === status).length;
  return {
    schemaVersion: 1,
    locale,
    site,
    note: en
      ? 'Agent tool catalog generated from the free-toolkits registry. This is not an MCP server: executable tools run via WebMCP in the visitor browser, locally, with no uploads. Catalog-only entries describe planned class-level schemas and are not callable yet.'
      : 'Katalog tool agent dibangkitkan dari registry free-toolkits. Ini bukan MCP server: tool yang executable berjalan lewat WebMCP di browser pengunjung, lokal, tanpa unggah. Entri katalog-saja menjelaskan skema rencana per kelas dan belum bisa dipanggil.',
    counts: {
      tools: entries.length,
      pilot: count('webmcp-pilot'),
      catalogOnly: count('catalog-only'),
      notExposed: count('not-exposed'),
    },
    limits: { maxDescriptionChars: 500, maxActionNameChars: 30, maxOutputChars: 1500, maxFileBytes: 1_000_000 },
    tools: entries,
  };
}

function main() {
  const site = readFileSync(join(root, 'src/lib/site.ts'), 'utf8')
    .match(/export const SITE = '([^']+)'/)?.[1];
  if (!site) throw new Error('SITE tidak ditemukan di src/lib/site.ts');
  const slugs = readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
  const tools = slugs.map((slug) => ({
    slug, ...JSON.parse(readFileSync(join(root, `src/content/tools/${slug}.json`), 'utf8')),
  }));
  const enOverlay = Object.fromEntries(slugs.map((slug) => [slug,
    JSON.parse(readFileSync(join(root, `src/content/tools-en/${slug}.json`), 'utf8'))]));
  const id = buildAgentCatalog({ site, tools, locale: 'id' });
  const en = buildAgentCatalog({ site, tools, locale: 'en', enOverlay });
  writeFileSync(join(root, 'public/agent-tools.json'), `${JSON.stringify(id, null, 2)}\n`);
  mkdirSync(join(root, 'public/en'), { recursive: true });
  writeFileSync(join(root, 'public/en/agent-tools.json'), `${JSON.stringify(en, null, 2)}\n`);
  console.log(`agent-tools.json ID+EN: ${id.counts.tools} tool, ${id.counts.pilot} pilot WebMCP, ${id.counts.catalogOnly} katalog-saja, ${id.counts.notExposed} tidak diekspos`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
