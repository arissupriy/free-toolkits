// Model murni RETRO-12 (Gelombang 3 AppSec B): turunan presentasi saja
// dari laporan yang sudah ada — kontrak engine/Wasm beku (R-05), nilai
// termasking tidak pernah dibuka oleh filter/detail (R-06: hanya
// evidenceMasked + metadata yang sudah tersamar yang dikonsumsi).
import type { SecurityFinding } from './types.ts';

// ---------- CVSS: chip picker + gauge ----------

// Satu ketukan chip = satu penetapan nilai metrik, persis seperti
// <select> lama (values[abbr] = value). buildVector/parseVectorToValues
// tidak disentuh; tes membuktikan vektor identik untuk semua opsi.
export function applyChip(
  values: Record<string, string>,
  abbr: string,
  value: string,
): Record<string, string> {
  return { ...values, [abbr]: value };
}

export interface CvssBand {
  rating: string;
  label: string;
  from: number;
  to: number;
}

// Pita rating CVSS resmi pada skala 0–10 (lebar proporsional skala).
export const CVSS_BANDS: CvssBand[] = [
  { rating: 'NONE', label: 'Tidak ada', from: 0, to: 0 },
  { rating: 'LOW', label: 'Rendah', from: 0.1, to: 3.9 },
  { rating: 'MEDIUM', label: 'Sedang', from: 4.0, to: 6.9 },
  { rating: 'HIGH', label: 'Tinggi', from: 7.0, to: 8.9 },
  { rating: 'CRITICAL', label: 'Kritis', from: 9.0, to: 10 },
];

export function cvssGauge(score: number): { frac: number; pct: number } {
  const clamped = Number.isFinite(score) ? Math.min(10, Math.max(0, score)) : 0;
  return { frac: clamped / 10, pct: clamped * 10 };
}

// ---------- HAR: faset filter + temuan per entri ----------

export interface HarEntry {
  index?: number;
  method?: string;
  url?: string;
  host?: string;
  status?: number;
  size?: number;
  timeMs?: number;
  [k: string]: unknown;
}

export function harStatusClass(status: unknown): string {
  const s = typeof status === 'number' ? status : 0;
  if (s >= 200 && s < 300) return '2xx';
  if (s >= 300 && s < 400) return '3xx';
  if (s >= 400 && s < 500) return '4xx';
  if (s >= 500) return '5xx';
  return 'lainnya';
}

export function harIsHttp(e: HarEntry): boolean {
  return String(e.url ?? '').startsWith('http://');
}

export function harParty(e: HarEntry, firstParty: string): 'pertama' | 'ketiga' {
  return firstParty && String(e.host ?? '') !== firstParty ? 'ketiga' : 'pertama';
}

export interface HarFilter {
  method: string; // '' = semua
  statusClass: string;
  party: string; // '' | 'pertama' | 'ketiga'
  httpOnly: boolean;
}

export const HAR_FILTER_EMPTY: HarFilter = { method: '', statusClass: '', party: '', httpOnly: false };

export function harFacets(entries: HarEntry[], firstParty: string) {
  const methods = new Map<string, number>();
  const classes = new Map<string, number>();
  let first = 0;
  let third = 0;
  let http = 0;
  for (const e of entries) {
    const m = String(e.method ?? '—').toUpperCase() || '—';
    methods.set(m, (methods.get(m) ?? 0) + 1);
    const c = harStatusClass(e.status);
    classes.set(c, (classes.get(c) ?? 0) + 1);
    if (harParty(e, firstParty) === 'ketiga') third++;
    else first++;
    if (harIsHttp(e)) http++;
  }
  return {
    methods: [...methods.entries()].sort((a, b) => b[1] - a[1]),
    classes: ['2xx', '3xx', '4xx', '5xx', 'lainnya']
      .filter((c) => classes.has(c))
      .map((c) => [c, classes.get(c)!] as [string, number]),
    first,
    third,
    http,
  };
}

export function harFilterEntries(
  entries: HarEntry[],
  f: HarFilter,
  firstParty: string,
): HarEntry[] {
  return entries.filter((e) => {
    if (f.method && String(e.method ?? '').toUpperCase() !== f.method) return false;
    if (f.statusClass && harStatusClass(e.status) !== f.statusClass) return false;
    if (f.party && harParty(e, firstParty) !== f.party) return false;
    if (f.httpOnly && !harIsHttp(e)) return false;
    return true;
  });
}

// Temuan engine menandai lokasi "entri #N" / "entri #N · cookie nama".
export function harFindingsForEntry(findings: SecurityFinding[], index: number): SecurityFinding[] {
  // Field lokasi diterjemahkan ke 'entry #' pada locale en (engine-i18n).
  const prefixes = [`entri #${index}`, `entry #${index}`];
  return findings.filter((x) => {
    const field = x.location?.field ?? '';
    return prefixes.some((prefix) => field === prefix || field.startsWith(`${prefix} ·`));
  });
}

// ---------- SBOM: bendera komponen + filter/cari ----------

export interface SbomComponent {
  name?: string;
  version?: string;
  type?: string;
  licenses?: string;
  hashes?: string[];
  purl?: string;
  supplier?: string;
  [k: string]: unknown;
}

export type SbomFlag = 'tanpa-lisensi' | 'copyleft' | 'tanpa-hash' | 'hash-lemah' | 'duplikat';

export const SBOM_FLAG_LABEL: Record<SbomFlag, string> = {
  'tanpa-lisensi': 'Tanpa lisensi',
  copyleft: 'Copyleft',
  'tanpa-hash': 'Tanpa hash',
  'hash-lemah': 'Hash lemah',
  duplikat: 'Duplikat',
};

export const SBOM_FLAG_LABEL_EN: Record<SbomFlag, string> = {
  'tanpa-lisensi': 'No license',
  copyleft: 'Copyleft',
  'tanpa-hash': 'No hash',
  'hash-lemah': 'Weak hash',
  duplikat: 'Duplicate',
};

// Bendera diturunkan dari temuan engine (ID + location name@version),
// bukan menebak ulang aturan lisensi — copyleft persis vonis engine.
// Tanpa-lisensi/tanpa-hash/hash-lemah juga terbaca dari metadata
// komponen itu sendiri (konsisten bila temuan terpangkas).
export function sbomFlags(
  comp: SbomComponent,
  findings: SecurityFinding[],
  dupKeys: Set<string>,
): SbomFlag[] {
  const flags = new Set<SbomFlag>();
  const key = `${String(comp.name ?? '')}@${String(comp.version ?? '')}`;
  const lic = String(comp.licenses ?? '').trim();
  if (!lic || /^noassertion$/i.test(lic) || /^none$/i.test(lic)) flags.add('tanpa-lisensi');
  const hashes = Array.isArray(comp.hashes) ? comp.hashes : [];
  if (hashes.length === 0) flags.add('tanpa-hash');
  if (hashes.some((x) => /^(md5|sha-?1)[:]/i.test(String(x)))) flags.add('hash-lemah');
  if (dupKeys.has(key.toLowerCase())) flags.add('duplikat');
  for (const f of findings) {
    if ((f.location?.field ?? '') !== key) continue;
    if (f.id === 'SBOM-COPYLEFT') flags.add('copyleft');
    if (f.id === 'SBOM-NO-LICENSE') flags.add('tanpa-lisensi');
    if (f.id === 'SBOM-NO-HASH') flags.add('tanpa-hash');
    if (f.id === 'SBOM-WEAK-HASH') flags.add('hash-lemah');
  }
  return [...flags];
}

export function sbomDupKeys(comps: SbomComponent[]): Set<string> {
  const seen = new Map<string, number>();
  for (const c of comps) {
    const k = `${String(c.name ?? '')}@${String(c.version ?? '')}`.toLowerCase();
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k));
}

export function sbomFilter(
  comps: SbomComponent[],
  opts: { query: string; license: string; flag: string },
  findings: SecurityFinding[],
): SbomComponent[] {
  const q = opts.query.trim().toLowerCase();
  const dups = sbomDupKeys(comps);
  return comps.filter((c) => {
    if (opts.license) {
      const lic = String(c.licenses ?? '').trim();
      if (opts.license === '__none__') {
        if (lic && !/^noassertion$/i.test(lic) && !/^none$/i.test(lic)) return false;
      } else if (!lic.split(/\s+AND\s+/i).includes(opts.license)) return false;
    }
    if (opts.flag && !sbomFlags(c, findings, dups).includes(opts.flag as SbomFlag)) return false;
    if (q) {
      const hay = `${c.name ?? ''} ${c.version ?? ''} ${c.licenses ?? ''} ${c.purl ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sbomFindingsFor(
  findings: SecurityFinding[],
  comp: SbomComponent,
): SecurityFinding[] {
  const key = `${String(comp.name ?? '')}@${String(comp.version ?? '')}`;
  return findings.filter(
    (f) => (f.location?.field ?? '') === key || (f.location?.field ?? '') === key.toLowerCase(),
  );
}

// ---------- Lockfile: isu per paket + filter ----------

export interface LockPackage {
  name?: string;
  version?: string;
  resolved?: string;
  integrity?: string;
  dev?: boolean;
  [k: string]: unknown;
}

export type LockIssue =
  | 'http' | 'tanpa-integrity' | 'registri' | 'duplikat' | 'git-tanpa-sha' | 'tidak-di-pin';

export const LOCK_ISSUE_LABEL: Record<LockIssue, string> = {
  http: 'URL HTTP',
  'tanpa-integrity': 'Tanpa integrity',
  registri: 'Registri non-resmi',
  duplikat: 'Duplikat versi',
  'git-tanpa-sha': 'Git tanpa SHA',
  'tidak-di-pin': 'Tidak di-pin',
};

export const LOCK_ISSUE_LABEL_EN: Record<LockIssue, string> = {
  http: 'HTTP URL',
  'tanpa-integrity': 'No integrity',
  registri: 'Unofficial registry',
  duplikat: 'Duplicate versions',
  'git-tanpa-sha': 'Git without SHA',
  'tidak-di-pin': 'Unpinned',
};

// Isu diturunkan dari field paket yang sama dengan yang engine periksa
// (resolved/integrity/dev + versi ganda) agar chip tetap benar walau
// daftar temuan terpangkas 100 (capFindings engine).
export function lockIssues(pkg: LockPackage, dupNames: Set<string>): LockIssue[] {
  const issues: LockIssue[] = [];
  const resolved = String(pkg.resolved ?? '');
  if (resolved.startsWith('http://')) issues.push('http');
  if (/^(git\+|github:|gitlab:)/.test(resolved) && !resolved.includes('#')) {
    issues.push('git-tanpa-sha');
  }
  const hostMatch = resolved.match(/^[a-z+]+:\/\/([^/]+)/i);
  if (
    hostMatch &&
    hostMatch[1] !== 'registry.npmjs.org' &&
    hostMatch[1] !== 'registry.yarnpkg.com' &&
    !resolved.startsWith('git+')
  ) {
    issues.push('registri');
  }
  if (!String(pkg.integrity ?? '') && pkg.dev !== true) issues.push('tanpa-integrity');
  if (dupNames.has(String(pkg.name ?? ''))) issues.push('duplikat');
  return issues;
}

export function lockDupNames(pkgs: LockPackage[]): Set<string> {
  const vers = new Map<string, Set<string>>();
  for (const p of pkgs) {
    const name = String(p.name ?? '');
    if (!vers.has(name)) vers.set(name, new Set());
    vers.get(name)!.add(String(p.version ?? ''));
  }
  return new Set([...vers.entries()].filter(([, v]) => v.size > 1).map(([k]) => k));
}

export function lockFilter(
  pkgs: LockPackage[],
  issue: string,
): LockPackage[] {
  if (!issue) return pkgs;
  const dups = lockDupNames(pkgs);
  return pkgs.filter((p) => lockIssues(p, dups).includes(issue as LockIssue));
}

// Temuan terkait paket: location "name@version" atau "name" (duplikat/pip).
export function lockFindingsFor(
  findings: SecurityFinding[],
  pkg: LockPackage,
): SecurityFinding[] {
  const key = `${String(pkg.name ?? '')}@${String(pkg.version ?? '')}`;
  const name = String(pkg.name ?? '');
  return findings.filter((f) => {
    const field = f.location?.field ?? '';
    return field === key || field === name;
  });
}

// ---------- SAML: pipa hidup, vonis, sorot baris XML ----------

export type SamlStepState = 'ok' | 'warn' | 'bad' | 'idle';

export interface SamlStep {
  key: string;
  label: string;
  detail: string;
  state: SamlStepState;
}

function weakAlgo(method: string): boolean {
  return /sha1/i.test(method);
}

// Pipa dari metadata laporan (otoritatif, sesudah Periksa).
export function samlPipeline(meta: Record<string, unknown>, locale: 'id' | 'en' = 'id'): SamlStep[] {
  const en = locale === 'en';
  const enc = String(meta.encoding ?? '—');
  const issuer = String(meta.issuer ?? '');
  const hasSig = meta.hasSignature === true;
  const sigMethod = String(meta.sigMethod ?? '');
  const digest = String(meta.digestMethod ?? '');
  const notBefore = String(meta.notBefore ?? '');
  const notOnOrAfter = String(meta.notOnOrAfter ?? '');
  const audience = String(meta.audience ?? '');
  const encrypted = meta.encrypted === true;
  const status = String(meta.statusCode ?? '');
  return [
    { key: 'encoding', label: 'Encoding', detail: enc, state: 'ok' },
    {
      key: 'status', label: 'Status',
      detail: status ? status.split(':').pop()! : en ? 'not stated' : 'tidak dinyatakan',
      state: !status ? 'warn' : status.endsWith(':Success') ? 'ok' : 'bad',
    },
    {
      key: 'issuer', label: 'Issuer',
      detail: issuer || (en ? 'not found' : 'tidak ditemukan'),
      state: issuer ? 'ok' : 'bad',
    },
    {
      key: 'signature', label: en ? 'Signature' : 'Tanda tangan',
      detail: hasSig ? (sigMethod.split('#').pop() || (en ? 'present' : 'ada')) : en ? 'missing' : 'tidak ada',
      state: !hasSig ? 'bad' : weakAlgo(sigMethod) || weakAlgo(digest) ? 'warn' : 'ok',
    },
    {
      key: 'conditions', label: 'Conditions',
      detail: notBefore && notOnOrAfter ? (en ? 'time window present' : 'jendela waktu ada') : en ? 'no time bounds' : 'tanpa batas waktu',
      state: notBefore && notOnOrAfter ? 'ok' : 'warn',
    },
    {
      key: 'audience', label: 'Audience',
      detail: audience || (en ? 'not found' : 'tidak ditemukan'),
      state: audience ? 'ok' : 'warn',
    },
    {
      key: 'encryption', label: en ? 'Encryption' : 'Enkripsi',
      detail: encrypted ? (en ? 'assertion encrypted' : 'assertion terenkripsi') : 'plaintext',
      state: encrypted ? 'ok' : 'warn',
    },
  ];
}

export interface SamlVerdict {
  kind: 'signature' | 'encryption';
  title: string;
  state: SamlStepState;
  lines: string[];
}

export function samlVerdicts(meta: Record<string, unknown>, locale: 'id' | 'en' = 'id'): SamlVerdict[] {
  const en = locale === 'en';
  const hasSig = meta.hasSignature === true;
  const sigMethod = String(meta.sigMethod ?? '');
  const digest = String(meta.digestMethod ?? '');
  const encrypted = meta.encrypted === true;
  const weak = weakAlgo(sigMethod) || weakAlgo(digest);
  return [
    {
      kind: 'signature',
      title: hasSig ? (en ? 'Signature present' : 'Tanda tangan ada') : en ? 'No signature' : 'Tanpa tanda tangan',
      state: !hasSig ? 'bad' : weak ? 'warn' : 'ok',
      lines: hasSig
        ? [
            `SignatureMethod: ${sigMethod || '—'}`,
            `DigestMethod: ${digest || '—'}`,
            weak
              ? en ? 'SHA-1 algorithm detected — broken (collisions).' : 'Algoritme SHA-1 terdeteksi — sudah rusak (collision).'
              : en ? 'Presence checked; cryptographic verification remains your SP\'s job.' : 'Keberadaan diperiksa; verifikasi kriptografis tetap tugas SP Anda.',
          ]
        : [en ? 'No <ds:Signature> — response authenticity cannot be verified.' : 'Tidak ada <ds:Signature> — keaslian respons tidak dapat diverifikasi.'],
    },
    {
      kind: 'encryption',
      title: encrypted ? (en ? 'Assertion encrypted' : 'Assertion terenkripsi') : 'Assertion plaintext',
      state: encrypted ? 'ok' : 'warn',
      lines: encrypted
        ? [en ? '<EncryptedAssertion> found — contents unreadable without the SP key.' : '<EncryptedAssertion> ditemukan — isi tidak terbaca tanpa kunci SP.']
        : [en ? 'Signed only, not encrypted. Normal over TLS; sensitive attributes are readable by anyone who sees the response.' : 'Hanya ditandatangani, tidak dienkripsi. Wajar di atas TLS; atribut sensitif terbaca siapa pun yang melihat respons.'],
    },
  ];
}

// Probe hidup saat mengetik/menempel (sebelum Periksa): hanya nama elemen
// + tebakan encoding yang dibaca — nilai atribut/teks tidak ditampilkan.
export function samlLiveProbe(text: string, locale: 'id' | 'en' = 'id'): SamlStep[] {
  const en = locale === 'en';
  const t = text.trim();
  if (!t) return [];
  const isXml = t.startsWith('<');
  const isB64 = !isXml && /^[A-Za-z0-9+/=\s_-]+$/.test(t) && t.replace(/\s/g, '').length >= 40;
  const enc = isXml ? (en ? 'Raw XML' : 'XML mentah') : isB64 ? (en ? 'Base64 / deflate (detected on Inspect)' : 'Base64 / deflate (terdeteksi saat Periksa)') : en ? 'not recognized yet' : 'belum dikenali';
  const has = (tag: string) => new RegExp(`<([\\w.-]+:)?${tag}[\\s>]`).test(t);
  const step = (
    key: string, label: string, present: boolean | null, yes: string, no: string,
  ): SamlStep => ({
    key, label,
    detail: present === null ? (en ? 'awaiting Inspect' : 'menunggu Periksa') : present ? yes : no,
    state: present === null ? 'idle' : present ? 'ok' : 'warn',
  });
  if (!isXml) {
    return [
      { key: 'encoding', label: 'Encoding', detail: enc, state: isB64 ? 'ok' : 'warn' },
      step('signature', en ? 'Signature' : 'Tanda tangan', null, '', ''),
      step('encryption', en ? 'Encryption' : 'Enkripsi', null, '', ''),
    ];
  }
  return [
    { key: 'encoding', label: 'Encoding', detail: enc, state: 'ok' },
    step('issuer', 'Issuer', has('Issuer'), en ? 'element present' : 'elemen ada', en ? 'not visible' : 'tidak terlihat'),
    step('signature', en ? 'Signature' : 'Tanda tangan', has('Signature'), en ? 'element present' : 'elemen ada', en ? 'not visible' : 'tidak terlihat'),
    step('conditions', 'Conditions', has('Conditions'), en ? 'element present' : 'elemen ada', en ? 'not visible' : 'tidak terlihat'),
    step('audience', 'Audience', has('Audience'), en ? 'element present' : 'elemen ada', en ? 'not visible' : 'tidak terlihat'),
    step('encryption', en ? 'Encryption' : 'Enkripsi', has('EncryptedAssertion'), en ? 'encrypted' : 'terenkripsi', 'plaintext'),
  ];
}

// Baris XML terformat yang relevan untuk satu temuan (berdasarkan ID
// temuan engine). -1 bila elemennya memang tidak ada (mis. tanda tangan
// hilang) — UI menyatakan itu, bukan menyorot baris yang salah.
const SAML_FINDING_TAGS: Record<string, string[]> = {
  'SAML-NO-ISSUER': ['<Assertion', '<Response'],
  'SAML-STATUS': ['<StatusCode'],
  'SAML-NO-SIGNATURE': ['<Assertion', '<Response'],
  'SAML-WEAK-DIGEST': ['<DigestMethod'],
  'SAML-WEAK-SIG': ['<SignatureMethod'],
  'SAML-NO-CONDITIONS': ['<Assertion'],
  'SAML-EXPIRED': ['<Conditions'],
  'SAML-NO-AUDIENCE': ['<Conditions', '<Assertion'],
  'SAML-NO-ENCRYPTION': ['<Assertion'],
  'SAML-NAMEID-NOFORMAT': ['<NameID'],
  'SAML-CLEAN': ['<Signature'],
};

export function samlFindingLine(finding: SecurityFinding, prettyXml: string): number {
  const tags = SAML_FINDING_TAGS[finding.id];
  if (!tags || !prettyXml) return -1;
  const lines = prettyXml.split('\n');
  for (const tag of tags) {
    const idx = lines.findIndex((l) => l.includes(tag));
    if (idx >= 0) return idx;
  }
  return -1;
}

// Cuplikan XML tersamar (R-06): isi NameID + AttributeValue tidak pernah
// ditampilkan mentah di snippet/salin — ringkasan sudah tersamar, snippet
// kini konsisten. Nama elemen/atribut tetap terbaca untuk sorot baris.
export function maskSamlSnippet(prettyXml: string, locale: 'id' | 'en' = 'id'): string {
  const masked = locale === 'en' ? 'masked' : 'tersamar';
  return prettyXml
    .replace(/(<NameID(?:\s[^>]*)?>)[^<]*(<\/NameID>)/g, `$1••• ${masked} $2`)
    .replace(/(<AttributeValue(?:\s[^>]*)?>)[^<]*(<\/AttributeValue>)/g, `$1••• ${masked} $2`);
}
