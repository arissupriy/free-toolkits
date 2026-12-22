// Kontrak laporan audit Kategori 12 (konsep §6) — cerminan persis
// wasm/pkg/secmodel/report.go. Semua nilai dari pengguna (header, cookie,
// nilai evidence) dirender sebagai text node, TIDAK PERNAH innerHTML.
export type SecSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info' | 'pass';

export interface FindingLocation {
  file?: string;
  line?: number;
  column?: number;
  field?: string;
}

export interface SecurityFinding {
  id: string;
  title: string;
  severity: SecSeverity;
  standardRef?: string;
  location?: FindingLocation;
  evidenceMasked?: string;
  description: string;
  remediation: string;
  fixSnippet?: string;
}

export interface SecSummary {
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
  pass: number;
}

export interface SecAuditReport {
  tool: string;
  grade?: string;
  score?: number;
  summary: SecSummary;
  findings: SecurityFinding[];
  metadata?: Record<string, unknown>;
  elapsedMs?: number;
}

export type SecLiteAction = 'headers-audit' | 'cookie-audit' | 'cors-check' | 'sri-hash' | 'secret-scan' | 'pii-redact' | 'email-auth' | 'security-txt-validate' | 'webserver-audit' | 'dockerfile-audit' | 'cvss-calc';

// Aksi Tier-2 (sec-core.wasm, Go standar) — Kategori 12 Sprint SEC-3.
export type SecCoreAction = 'har-audit' | 'sbom-audit' | 'lockfile-audit' | 'x509-audit' | 'saml-inspect';

export interface SecJobResponse {
  jobId: string;
  ok: boolean;
  report?: SecAuditReport;
  code?: string;
  message?: string;
  elapsedMs?: number;
}

export const SEVERITY_ORDER: SecSeverity[] = ['critical', 'high', 'medium', 'low', 'info', 'pass'];

export const SEVERITY_LABEL: Record<SecSeverity, string> = {
  critical: 'Kritis',
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
  info: 'Info',
  pass: 'Lolos',
};

export const SEVERITY_LABEL_EN: Record<SecSeverity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
  pass: 'Pass',
};

export type SecLocale = 'id' | 'en';

export function severityLabel(sev: SecSeverity, locale: SecLocale = 'id'): string {
  return (locale === 'en' ? SEVERITY_LABEL_EN : SEVERITY_LABEL)[sev];
}

// Penalti skor (sama dengan secmodel.ScoreFromFindings).
export function scoreFromFindings(findings: SecurityFinding[]): { score: number; grade: string } {
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'critical') score -= 25;
    else if (f.severity === 'high') score -= 15;
    else if (f.severity === 'medium') score -= 10;
    else if (f.severity === 'low') score -= 5;
  }
  if (score < 0) score = 0;
  const grade = score >= 95 ? 'A+' : score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  return { score, grade };
}

export function summarize(findings: SecurityFinding[]): SecSummary {
  const s: SecSummary = { critical: 0, high: 0, medium: 0, low: 0, info: 0, pass: 0 };
  for (const f of findings) s[f.severity]++;
  return s;
}
