/// <reference lib="webworker" />
// CSP Worker (Tier 3, JS): menjalankan Google csp_evaluator 1.1.8 di worker
// terpisah — 0 KB di halaman lain (worker ini hanya dibuat saat tool #152
// dibuka). API diverifikasi dari sumber terpasang (dist/*.d.ts):
//   new CspParser(str).csp → Csp { directives, policyHasScriptNonces(),
//     policyHasScriptHashes(), policyHasStrictDynamic() }
//   new CspEvaluator(parsed).evaluate([checks]) → Finding[] { type,
//     description, severity (10/20/30/40/45/50/60/100), directive, value? }
import { CspEvaluator, STRICTCSP_CHECKS } from 'csp_evaluator/dist/evaluator.js';
import { CspParser } from 'csp_evaluator/dist/parser.js';
import { Severity, Type } from 'csp_evaluator/dist/finding.js';
import type { SecAuditReport, SecSeverity, SecurityFinding } from '../lib/sec-pipeline/types';
import { scoreFromFindings, summarize } from '../lib/sec-pipeline/types';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; csp: string; strict?: boolean; locale?: 'id' | 'en' }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

function mapSeverity(sev: number): SecSeverity {
  switch (sev) {
    case Severity.HIGH: return 'critical';
    case Severity.SYNTAX:
    case Severity.MEDIUM: return 'high';
    case Severity.HIGH_MAYBE:
    case Severity.STRICT_CSP: return 'medium';
    case Severity.MEDIUM_MAYBE: return 'low';
    case Severity.INFO: return 'info';
    default: return 'pass';
  }
}

const REMEDIATION: Record<string, string> = {
  MISSING_DIRECTIVES: 'Tambahkan direktif yang hilang (minimal object-src \'none\' dan base-uri). Direktif yang tidak diatur mengikuti default-src — atau tidak dibatasi sama sekali.',
  SCRIPT_UNSAFE_INLINE: 'Hapus \'unsafe-inline\' dari script-src. Pindahkan skrip inline ke file eksternal, atau pakai nonce/hash. Untuk migrasi bertahap, gabungkan nonce + \'strict-dynamic\'.',
  SCRIPT_UNSAFE_EVAL: 'Hapus \'unsafe-eval\'. Ganti eval()/Function() dengan JSON.parse atau pemetaan fungsi biasa.',
  STYLE_UNSAFE_INLINE: 'Hapus \'unsafe-inline\' dari style-src. Pakai file CSS eksternal atau nonce.',
  PLAIN_URL_SCHEMES: 'Ganti skema polos (http:/https:) dengan host eksplisit atau \'self\'. Skema polos mengizinkan sumber dari origin mana pun.',
  PLAIN_WILDCARD: 'Hapus wildcard \'*\'. Sebutkan origin yang diizinkan secara eksplisit.',
  WILDCARD_URL: 'Wildcard pada URL mengizinkan subdomain mana pun — batasi ke host yang benar-benar dipakai.',
  SCRIPT_ALLOWLIST_BYPASS: 'Allowlist ini bisa dilewati (JSONP, AngularJS, atau file upload). Ganti allowlist dengan nonce + \'strict-dynamic\', atau hapus endpoint yang bisa dilewati.',
  OBJECT_ALLOWLIST_BYPASS: 'object-src mengizinkan sumber yang bisa dilewati. Pakai object-src \'none\' bila tidak memakai plugin.',
  NONCE_LENGTH: 'Nonce terlalu pendek. Pakai nonce acak minimal 128 bit (16 byte) yang dibuat per respons.',
  NONCE_CHARSET: 'Nonce mengandung karakter di luar base64. Pakai nonce base64 acak per respons.',
  STATIC_NONCE: 'Nonce statis (sama di setiap respons) sama saja dengan tidak memakai nonce. Buat nonce acak baru untuk setiap respons.',
  IP_SOURCE: 'Alamat IP sebagai sumber rapuh (IP bisa berubah). Pakai nama host.',
  DEPRECATED_DIRECTIVE: 'Direktif ini deprecated dan diabaikan browser modern. Hapus dari kebijakan.',
  SRC_HTTP: 'Sumber http: bisa disadap/diganti. Ganti dengan https: atau hapus.',
  SRC_NO_PROTOCOL: 'Sumber tanpa protokol mengikuti protokol halaman — bisa jatuh ke http:. Tulis https: eksplisit.',
  STRICT_DYNAMIC: 'Kebijakan memakai \'strict-dynamic\' — bagus. Pastikan nonce/hash menyertainya.',
  STRICT_DYNAMIC_NOT_STANDALONE: '\'strict-dynamic\' tanpa nonce/hash tidak berpengaruh. Tambahkan nonce acak per respons.',
  NONCE_HASH: 'Kombinasi nonce/hash terdeteksi. Pastikan nonce dibuat acak per respons.',
  UNSAFE_INLINE_FALLBACK: '\'unsafe-inline\' dipakai sebagai fallback untuk browser lama — pertimbangkan menghapusnya bila browser target sudah mendukung nonce.',
  ALLOWLIST_FALLBACK: 'Allowlist dipakai sebagai fallback — pastikan tidak ada endpoint yang bisa dilewati di dalamnya.',
  IGNORED: 'Direktif ini diabaikan karena tertimpa direktif lain. Hapus untuk kejelasan.',
  REQUIRE_TRUSTED_TYPES_FOR_SCRIPTS: 'Aktifkan Trusted Types untuk mencegah injeksi DOM XSS: require-trusted-types-for \'script\'.',
  REPORTING_DESTINATION_MISSING: 'Tambahkan report-to/report-uri agar pelanggaran CSP terlapor dan bisa dipantau.',
  REPORT_TO_ONLY: 'report-to saja tanpa report-uri/direktif pelaporan lain — pastikan endpoint pelaporan benar-benar ada.',
  MISSING_SEMICOLON: 'Tambahkan titik koma antar direktif agar parser tidak menggabungkan dua direktif.',
  UNKNOWN_DIRECTIVE: 'Direktif tidak dikenal — periksa ejaan (typo) atau hapus.',
  INVALID_KEYWORD: 'Keyword tidak valid — periksa ejaan dan tanda kutip.',
  SCRIPT_UNSAFE_HASHES: '\'unsafe-hashes\' mengizinkan handler inline — hapus bila memungkinkan.',
  X_FRAME_OPTIONS_OBSOLETED: 'X-Frame-Options sudah digantikan frame-ancestors di CSP. Pakai frame-ancestors \'none\' atau \'self\'.',
};

// Remediasi EN (i18n bertahap): kunci sama dengan REMEDIATION.
const REMEDIATION_EN: Record<string, string> = {
  MISSING_DIRECTIVES: "Add the missing directives (at minimum object-src 'none' and base-uri). Directives that are not set follow default-src — or are not restricted at all.",
  SCRIPT_UNSAFE_INLINE: "Remove 'unsafe-inline' from script-src. Move inline scripts to external files, or use a nonce/hash. For gradual migration, combine a nonce + 'strict-dynamic'.",
  SCRIPT_UNSAFE_EVAL: "Remove 'unsafe-eval'. Replace eval()/Function() with JSON.parse or plain function mapping.",
  STYLE_UNSAFE_INLINE: "Remove 'unsafe-inline' from style-src. Use external CSS files or a nonce.",
  PLAIN_URL_SCHEMES: "Replace plain schemes (http:/https:) with explicit hosts or 'self'. A plain scheme allows sources from any origin.",
  PLAIN_WILDCARD: "Remove the '*' wildcard. Name the allowed origins explicitly.",
  WILDCARD_URL: 'A wildcard in a URL allows any subdomain — limit it to hosts you actually use.',
  SCRIPT_ALLOWLIST_BYPASS: "This allowlist can be bypassed (JSONP, AngularJS, or file upload). Replace the allowlist with a nonce + 'strict-dynamic', or remove the bypassable endpoint.",
  OBJECT_ALLOWLIST_BYPASS: "object-src allows a bypassable source. Use object-src 'none' if you do not use plugins.",
  NONCE_LENGTH: 'Nonce too short. Use a random nonce of at least 128 bits (16 bytes) generated per response.',
  NONCE_CHARSET: 'The nonce contains characters outside base64. Use a random base64 nonce per response.',
  STATIC_NONCE: 'A static nonce (the same on every response) is as good as no nonce. Generate a new random nonce for every response.',
  IP_SOURCE: 'An IP address as a source is fragile (IPs can change). Use a host name.',
  DEPRECATED_DIRECTIVE: 'This directive is deprecated and ignored by modern browsers. Remove it from the policy.',
  SRC_HTTP: 'http: sources can be intercepted/replaced. Switch to https: or remove them.',
  SRC_NO_PROTOCOL: 'A source without a protocol follows the page protocol — it can fall back to http:. Write https: explicitly.',
  STRICT_DYNAMIC: "The policy uses 'strict-dynamic' — good. Make sure a nonce/hash accompanies it.",
  STRICT_DYNAMIC_NOT_STANDALONE: "'strict-dynamic' without a nonce/hash has no effect. Add a random per-response nonce.",
  NONCE_HASH: 'A nonce/hash combination was detected. Make sure the nonce is generated randomly per response.',
  UNSAFE_INLINE_FALLBACK: "'unsafe-inline' is used as a fallback for old browsers — consider removing it if your target browsers support nonces.",
  ALLOWLIST_FALLBACK: 'An allowlist is used as a fallback — make sure it contains no bypassable endpoint.',
  IGNORED: 'This directive is ignored because another directive overrides it. Remove it for clarity.',
  REQUIRE_TRUSTED_TYPES_FOR_SCRIPTS: "Enable Trusted Types to prevent DOM XSS injection: require-trusted-types-for 'script'.",
  REPORTING_DESTINATION_MISSING: 'Add report-to/report-uri so CSP violations are reported and can be monitored.',
  REPORT_TO_ONLY: 'report-to alone without report-uri/other reporting directives — make sure the reporting endpoint really exists.',
  MISSING_SEMICOLON: 'Add semicolons between directives so the parser does not merge two directives.',
  UNKNOWN_DIRECTIVE: 'Unknown directive — check the spelling (typo) or remove it.',
  INVALID_KEYWORD: 'Invalid keyword — check the spelling and quotes.',
  SCRIPT_UNSAFE_HASHES: "'unsafe-hashes' allows inline handlers — remove it where possible.",
  X_FRAME_OPTIONS_OBSOLETED: "X-Frame-Options has been replaced by frame-ancestors in CSP. Use frame-ancestors 'none' or 'self'.",
};

function makeNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

scope.onmessage = (event) => {
  const { id, csp: cspText, strict, locale } = event.data;
  const en = locale === 'en';
  const started = Date.now();
  try {
    if (!cspText || !cspText.trim()) {
      throw new Error(en ? 'Paste a Content-Security-Policy first (one line, without the header name).' : 'Tempel Content-Security-Policy terlebih dahulu (satu baris, tanpa nama header).');
    }
    const parsed = new CspParser(cspText.trim()).csp;
    const evaluator = new CspEvaluator(parsed);
    const raw = strict ? evaluator.evaluate(STRICTCSP_CHECKS) : evaluator.evaluate();
    const findings: SecurityFinding[] = raw.map((f) => {
      const typeName = (Type as unknown as Record<number, string>)[f.type] ?? `UNKNOWN_${f.type}`;
      const sev = mapSeverity(f.severity);
      return {
        id: `CSP-${typeName}`,
        title: f.description,
        severity: sev,
        standardRef: 'Google CSP Evaluator',
        location: f.directive ? { field: f.directive } : undefined,
        evidenceMasked: f.value ?? f.directive ?? '',
        description: f.description,
        remediation: (en ? REMEDIATION_EN : REMEDIATION)[typeName] ?? (en ? 'Review this directive and tighten it as needed. Re-test after changing it.' : 'Tinjau direktif ini dan perketat sesuai kebutuhan. Uji ulang setelah perubahan.'),
        fixSnippet: '',
      };
    });
    if (findings.length === 0) {
      findings.push({
        id: 'CSP-OK',
        title: en ? 'CSP looks good — no findings from the evaluator' : 'CSP dinilai baik — tidak ada temuan dari evaluator',
        severity: 'pass',
        standardRef: 'Google CSP Evaluator',
        description: en ? 'csp_evaluator found no dangerous patterns in this policy.' : 'csp_evaluator tidak menemukan pola berbahaya pada kebijakan ini.',
        remediation: en ? 'No action needed. Re-test whenever the policy changes.' : 'Tidak ada tindakan. Uji ulang setiap kali kebijakan berubah.',
      });
    }
    const { score, grade } = scoreFromFindings(findings);
    const nonce = makeNonce();
    const directives: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed.directives)) {
      if (v) directives[k] = v;
    }
    const report: SecAuditReport = {
      tool: 'csp-evaluator',
      grade,
      score,
      summary: summarize(findings),
      findings,
      metadata: {
        directives,
        hasNonces: parsed.policyHasScriptNonces(),
        hasHashes: parsed.policyHasScriptHashes(),
        hasStrictDynamic: parsed.policyHasStrictDynamic(),
        evaluatedWith: strict ? 'strict' : 'default',
        suggestedStrict: `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
      },
    };
    const bytes = new TextEncoder().encode(JSON.stringify(report));
    scope.postMessage({ id, ok: true, data: bytes.buffer, elapsedMs: Date.now() - started }, [bytes.buffer]);
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err), elapsedMs: Date.now() - started });
  }
};
