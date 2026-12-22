// RETRO-6 (R-13): model murni presentasi temuan — filter keparahan,
// lipat-ke-judul, dan matriks cakupan headers-audit. Mengonsumsi HANYA
// field laporan yang sudah ada (severity, location.field,
// metadata.present); tidak mengubah laporan, ekspor, atau nilai
// termasking (R-05/R-06: filter adalah tampilan, bukan data).
import type { SecAuditReport, SecSeverity, SecurityFinding } from './types.ts';
import { SEVERITY_ORDER } from './types.ts';

export function severityCounts(findings: SecurityFinding[]): Record<SecSeverity, number> {
  const counts: Record<SecSeverity, number> = {
    critical: 0, high: 0, medium: 0, low: 0, info: 0, pass: 0,
  };
  for (const f of findings) counts[f.severity]++;
  return counts;
}

export function sortFindings(findings: SecurityFinding[]): SecurityFinding[] {
  return [...findings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
}

// active kosong = tanpa filter (Semua). Tidak pernah memutasi masukan.
export function visibleFindings(
  findings: SecurityFinding[],
  active: ReadonlySet<SecSeverity>,
): SecurityFinding[] {
  const sorted = sortFindings(findings);
  if (active.size === 0) return sorted;
  return sorted.filter((f) => active.has(f.severity));
}

// Lipat-ke-judul: yang paling berat terbuka agar langsung terbaca,
// sisanya terlipat ke judul (ketuk membuka).
export function expandedByDefault(sev: SecSeverity): boolean {
  return sev === 'critical' || sev === 'high';
}

export function filterNotice(
  active: ReadonlySet<SecSeverity>,
  shown: number,
  total: number,
  locale: 'id' | 'en' = 'id',
): string | null {
  if (active.size === 0) return null;
  if (locale === 'en') {
    return `Filter active: showing ${shown} of ${total} findings. ` +
      `JSON/Markdown/CSV exports still contain all ${total} findings.`;
  }
  return `Filter aktif: menampilkan ${shown} dari ${total} temuan. ` +
    `Ekspor JSON/Markdown/CSV tetap berisi seluruh ${total} temuan.`;
}

// --- Matriks cakupan headers-audit ---
// 12 header yang dinilai AuditHeaders (wasm/pkg/seclite/headers_audit.go),
// urutan sama dengan urutan pemeriksaannya.
export const SECURITY_HEADERS: Array<{ field: string; name: string }> = [
  { field: 'content-security-policy', name: 'Content-Security-Policy' },
  { field: 'strict-transport-security', name: 'Strict-Transport-Security' },
  { field: 'x-content-type-options', name: 'X-Content-Type-Options' },
  { field: 'x-frame-options', name: 'X-Frame-Options' },
  { field: 'referrer-policy', name: 'Referrer-Policy' },
  { field: 'permissions-policy', name: 'Permissions-Policy' },
  { field: 'cross-origin-opener-policy', name: 'Cross-Origin-Opener-Policy' },
  { field: 'cross-origin-embedder-policy', name: 'Cross-Origin-Embedder-Policy' },
  { field: 'cross-origin-resource-policy', name: 'Cross-Origin-Resource-Policy' },
  { field: 'x-xss-protection', name: 'X-XSS-Protection' },
  { field: 'server', name: 'Server' },
  { field: 'x-powered-by', name: 'X-Powered-By' },
];

export type HeaderStatus = 'ada-kuat' | 'ada-lemah' | 'hilang' | 'absen-benar';

export interface HeaderCoverageRow {
  field: string;
  name: string;
  present: boolean;
  status: HeaderStatus;
  worst: SecSeverity | null;
  worstTitle: string;
  count: number;
}

export function headerCoverage(report: SecAuditReport): HeaderCoverageRow[] {
  const presentRaw = report.metadata?.present;
  const present = new Set(
    Array.isArray(presentRaw) ? presentRaw.filter((x): x is string => typeof x === 'string') : [],
  );
  return SECURITY_HEADERS.map(({ field, name }) => {
    const own = sortFindings(report.findings.filter((f) => f.location?.field === field));
    const worst = own[0]?.severity ?? null;
    const isPresent = present.has(field);
    // Lemah = ada temuan di atas info. Absen + hanya lolos (mis.
    // X-XSS-Protection tidak dikirim, XFO diganti CSP frame-ancestors)
    // adalah konfigurasi benar, bukan kekurangan.
    const weak = worst !== null && worst !== 'info' && worst !== 'pass';
    const status: HeaderStatus = isPresent
      ? (weak ? 'ada-lemah' : 'ada-kuat')
      : (weak || worst === 'info' ? 'hilang' : 'absen-benar');
    return {
      field, name, present: isPresent, status, worst,
      worstTitle: own[0]?.title ?? '—', count: own.length,
    };
  });
}
