// Tabel metrik CVSS v4.0 & v3.1 untuk Structured Metric Selector (#167).
// Nilai dan urutan kanonis disalin dari pandatix/go-cvss v0.6.4
// (40/values.go, 31/values.go + urutan Vector()): JANGAN ubah urutan —
// pustaka menolak vektor yang metriknya tidak berurutan kanonis.
// Label berbahasa Indonesia; nilai `X` = tidak ditentukan (dihilangkan
// dari string vektor saat dibangun).
export interface CvssMetricOption {
  value: string;
  label: string;
  hint: string;
}

export interface CvssMetric {
  abbr: string;
  name: string;
  group: 'base' | 'threat' | 'environmental' | 'supplemental' | 'temporal';
  required: boolean;
  options: CvssMetricOption[];
}

const X: CvssMetricOption = { value: 'X', label: 'Tidak ditentukan', hint: 'Metrik ini tidak dinilai (dihilangkan dari vektor).' };

const CIA_HIGH: CvssMetricOption[] = [
  { value: 'H', label: 'Tinggi', hint: 'Dampak total pada kerahasiaan/integritas/ketersediaan.' },
  { value: 'L', label: 'Rendah', hint: 'Dampak sebagian.' },
  { value: 'N', label: 'Tidak ada', hint: 'Tidak ada dampak.' },
];

const CIA_X: CvssMetricOption[] = [X, ...CIA_HIGH];

const CR_X: CvssMetricOption[] = [
  X,
  { value: 'H', label: 'Tinggi', hint: 'Persyaratan keamanan tinggi untuk aset ini.' },
  { value: 'M', label: 'Sedang', hint: 'Persyaratan keamanan sedang.' },
  { value: 'L', label: 'Rendah', hint: 'Persyaratan keamanan rendah.' },
];

export const CVSS40_METRICS: CvssMetric[] = [
  // --- Base (wajib) ---
  { abbr: 'AV', name: 'Attack Vector', group: 'base', required: true, options: [
    { value: 'N', label: 'Jaringan', hint: 'Dapat dieksploitasi dari jaringan (internet).' },
    { value: 'A', label: 'Adjacent', hint: 'Perlu akses ke jaringan lokal yang sama.' },
    { value: 'L', label: 'Lokal', hint: 'Perlu akses lokal ke sistem.' },
    { value: 'P', label: 'Fisik', hint: 'Perlu akses fisik ke perangkat.' },
  ] },
  { abbr: 'AC', name: 'Attack Complexity', group: 'base', required: true, options: [
    { value: 'L', label: 'Rendah', hint: 'Serangan dapat diulang tanpa kondisi khusus.' },
    { value: 'H', label: 'Tinggi', hint: 'Perlu kondisi khusus di luar kendali penyerang.' },
  ] },
  { abbr: 'AT', name: 'Attack Requirements', group: 'base', required: true, options: [
    { value: 'N', label: 'Tidak ada', hint: 'Tidak ada prasyarat tambahan.' },
    { value: 'P', label: 'Ada', hint: 'Ada prasyarat (mis. konfigurasi tertentu).' },
  ] },
  { abbr: 'PR', name: 'Privileges Required', group: 'base', required: true, options: [
    { value: 'N', label: 'Tidak ada', hint: 'Tidak perlu hak akses.' },
    { value: 'L', label: 'Rendah', hint: 'Perlu hak akses dasar.' },
    { value: 'H', label: 'Tinggi', hint: 'Perlu hak akses administratif.' },
  ] },
  { abbr: 'UI', name: 'User Interaction', group: 'base', required: true, options: [
    { value: 'N', label: 'Tidak ada', hint: 'Tidak perlu interaksi korban.' },
    { value: 'P', label: 'Pasif', hint: 'Korban perlu membuka/melihat sesuatu.' },
    { value: 'A', label: 'Aktif', hint: 'Korban perlu melakukan tindakan aktif.' },
  ] },
  { abbr: 'VC', name: 'Confidentiality (sistem rentan)', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'VI', name: 'Integrity (sistem rentan)', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'VA', name: 'Availability (sistem rentan)', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'SC', name: 'Confidentiality (sistem berikutnya)', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'SI', name: 'Integrity (sistem berikutnya)', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'SA', name: 'Availability (sistem berikutnya)', group: 'base', required: true, options: CIA_HIGH },
  // --- Threat ---
  { abbr: 'E', name: 'Exploit Maturity', group: 'threat', required: false, options: [
    X,
    { value: 'A', label: 'Serangan aktif', hint: 'Sudah ada serangan di lapangan.' },
    { value: 'P', label: 'PoC tersedia', hint: 'Kode proof-of-concept tersedia.' },
    { value: 'U', label: 'Tidak dilaporkan', hint: 'Belum ada exploit yang diketahui.' },
  ] },
  // --- Environmental ---
  { abbr: 'CR', name: 'Confidentiality Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'IR', name: 'Integrity Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'AR', name: 'Availability Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'MAV', name: 'Modified Attack Vector', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Jaringan', hint: '' },
    { value: 'A', label: 'Adjacent', hint: '' },
    { value: 'L', label: 'Lokal', hint: '' },
    { value: 'P', label: 'Fisik', hint: '' },
  ] },
  { abbr: 'MAC', name: 'Modified Attack Complexity', group: 'environmental', required: false, options: [
    X,
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'H', label: 'Tinggi', hint: '' },
  ] },
  { abbr: 'MAT', name: 'Modified Attack Requirements', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'P', label: 'Ada', hint: '' },
  ] },
  { abbr: 'MPR', name: 'Modified Privileges Required', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'H', label: 'Tinggi', hint: '' },
  ] },
  { abbr: 'MUI', name: 'Modified User Interaction', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'P', label: 'Pasif', hint: '' },
    { value: 'A', label: 'Aktif', hint: '' },
  ] },
  { abbr: 'MVC', name: 'Modified Confidentiality (rentan)', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MVI', name: 'Modified Integrity (rentan)', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MVA', name: 'Modified Availability (rentan)', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MSC', name: 'Modified Confidentiality (berikutnya)', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MSI', name: 'Modified Integrity (berikutnya)', group: 'environmental', required: false, options: [
    X,
    { value: 'H', label: 'Tinggi', hint: '' },
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'S', label: 'Keselamatan', hint: 'Dampak keselamatan manusia (safety).' },
  ] },
  { abbr: 'MSA', name: 'Modified Availability (berikutnya)', group: 'environmental', required: false, options: [
    X,
    { value: 'H', label: 'Tinggi', hint: '' },
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'S', label: 'Keselamatan', hint: 'Dampak keselamatan manusia (safety).' },
  ] },
  // --- Supplemental ---
  { abbr: 'S', name: 'Safety', group: 'supplemental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: 'Tidak ada dampak keselamatan.' },
    { value: 'P', label: 'Ada', hint: 'Berdampak pada keselamatan manusia.' },
  ] },
  { abbr: 'AU', name: 'Automatable', group: 'supplemental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak', hint: 'Tidak dapat diotomatisasi.' },
    { value: 'Y', label: 'Ya', hint: 'Serangan dapat diotomatisasi.' },
  ] },
  { abbr: 'R', name: 'Recovery', group: 'supplemental', required: false, options: [
    X,
    { value: 'A', label: 'Otomatis', hint: 'Sistem pulih otomatis.' },
    { value: 'U', label: 'Butuh pengguna', hint: 'Pemulihan perlu campur tangan pengguna.' },
    { value: 'I', label: 'Tidak dapat dipulihkan', hint: 'Kerusakan tidak dapat dipulihkan.' },
  ] },
  { abbr: 'V', name: 'Value Density', group: 'supplemental', required: false, options: [
    X,
    { value: 'D', label: 'Tersebar', hint: 'Nilai tersebar di banyak target.' },
    { value: 'C', label: 'Terkonsentrasi', hint: 'Nilai terkonsentrasi pada satu target.' },
  ] },
  { abbr: 'RE', name: 'Vulnerability Response Effort', group: 'supplemental', required: false, options: [
    X,
    { value: 'L', label: 'Rendah', hint: 'Upaya respons rendah.' },
    { value: 'M', label: 'Sedang', hint: 'Upaya respons sedang.' },
    { value: 'H', label: 'Tinggi', hint: 'Upaya respons tinggi.' },
  ] },
  { abbr: 'U', name: 'Provider Urgency', group: 'supplemental', required: false, options: [
    X,
    { value: 'Clear', label: 'Clear', hint: 'Vendor menilai tidak mendesak.' },
    { value: 'Green', label: 'Hijau', hint: 'Vendor: jadwal normal.' },
    { value: 'Amber', label: 'Kuning', hint: 'Vendor: segera dijadwalkan.' },
    { value: 'Red', label: 'Merah', hint: 'Vendor: tangani segera.' },
  ] },
];

export const CVSS31_METRICS: CvssMetric[] = [
  { abbr: 'AV', name: 'Attack Vector', group: 'base', required: true, options: [
    { value: 'N', label: 'Jaringan', hint: 'Dapat dieksploitasi dari jaringan (internet).' },
    { value: 'A', label: 'Adjacent', hint: 'Perlu akses ke jaringan lokal yang sama.' },
    { value: 'L', label: 'Lokal', hint: 'Perlu akses lokal ke sistem.' },
    { value: 'P', label: 'Fisik', hint: 'Perlu akses fisik ke perangkat.' },
  ] },
  { abbr: 'AC', name: 'Attack Complexity', group: 'base', required: true, options: [
    { value: 'L', label: 'Rendah', hint: 'Serangan dapat diulang tanpa kondisi khusus.' },
    { value: 'H', label: 'Tinggi', hint: 'Perlu kondisi khusus di luar kendali penyerang.' },
  ] },
  { abbr: 'PR', name: 'Privileges Required', group: 'base', required: true, options: [
    { value: 'N', label: 'Tidak ada', hint: 'Tidak perlu hak akses.' },
    { value: 'L', label: 'Rendah', hint: 'Perlu hak akses dasar.' },
    { value: 'H', label: 'Tinggi', hint: 'Perlu hak akses administratif.' },
  ] },
  { abbr: 'UI', name: 'User Interaction', group: 'base', required: true, options: [
    { value: 'N', label: 'Tidak ada', hint: 'Tidak perlu interaksi korban.' },
    { value: 'R', label: 'Diperlukan', hint: 'Korban perlu melakukan suatu tindakan.' },
  ] },
  { abbr: 'S', name: 'Scope', group: 'base', required: true, options: [
    { value: 'U', label: 'Tidak berubah', hint: 'Dampak terbatas pada komponen rentan.' },
    { value: 'C', label: 'Berubah', hint: 'Dampak meluas ke komponen lain.' },
  ] },
  { abbr: 'C', name: 'Confidentiality', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'I', name: 'Integrity', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'A', name: 'Availability', group: 'base', required: true, options: CIA_HIGH },
  { abbr: 'E', name: 'Exploit Code Maturity', group: 'temporal', required: false, options: [
    X,
    { value: 'U', label: 'Tidak terbukti', hint: 'Belum ada exploit yang diketahui.' },
    { value: 'P', label: 'Proof-of-Concept', hint: 'Kode PoC tersedia.' },
    { value: 'F', label: 'Fungsional', hint: 'Exploit fungsional tersedia.' },
    { value: 'H', label: 'Tinggi', hint: 'Exploit matang dan tersebar luas.' },
  ] },
  { abbr: 'RL', name: 'Remediation Level', group: 'temporal', required: false, options: [
    X,
    { value: 'O', label: 'Solusi resmi', hint: 'Tambalan resmi tersedia.' },
    { value: 'T', label: 'Solusi sementara', hint: 'Perbaikan sementara tersedia.' },
    { value: 'W', label: 'Workaround', hint: 'Hanya ada cara mitigasi tidak resmi.' },
    { value: 'U', label: 'Tidak tersedia', hint: 'Belum ada perbaikan.' },
  ] },
  { abbr: 'RC', name: 'Report Confidence', group: 'temporal', required: false, options: [
    X,
    { value: 'U', label: 'Tidak diketahui', hint: 'Sumber belum dapat dipastikan.' },
    { value: 'R', label: 'Masuk akal', hint: 'Laporan cukup meyakinkan.' },
    { value: 'C', label: 'Terkonfirmasi', hint: 'Kerentanan terkonfirmasi vendor/peneliti.' },
  ] },
  { abbr: 'CR', name: 'Confidentiality Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'IR', name: 'Integrity Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'AR', name: 'Availability Requirement', group: 'environmental', required: false, options: CR_X },
  { abbr: 'MAV', name: 'Modified Attack Vector', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Jaringan', hint: '' },
    { value: 'A', label: 'Adjacent', hint: '' },
    { value: 'L', label: 'Lokal', hint: '' },
    { value: 'P', label: 'Fisik', hint: '' },
  ] },
  { abbr: 'MAC', name: 'Modified Attack Complexity', group: 'environmental', required: false, options: [
    X,
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'H', label: 'Tinggi', hint: '' },
  ] },
  { abbr: 'MPR', name: 'Modified Privileges Required', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'L', label: 'Rendah', hint: '' },
    { value: 'H', label: 'Tinggi', hint: '' },
  ] },
  { abbr: 'MUI', name: 'Modified User Interaction', group: 'environmental', required: false, options: [
    X,
    { value: 'N', label: 'Tidak ada', hint: '' },
    { value: 'R', label: 'Diperlukan', hint: '' },
  ] },
  { abbr: 'MS', name: 'Modified Scope', group: 'environmental', required: false, options: [
    X,
    { value: 'U', label: 'Tidak berubah', hint: '' },
    { value: 'C', label: 'Berubah', hint: '' },
  ] },
  { abbr: 'MC', name: 'Modified Confidentiality', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MI', name: 'Modified Integrity', group: 'environmental', required: false, options: CIA_X },
  { abbr: 'MA', name: 'Modified Availability', group: 'environmental', required: false, options: CIA_X },
];

// Vektor contoh resmi FIRST (dipakai sebagai nilai awal + contoh).
export const CVSS40_DEFAULT_VECTOR = 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H';
export const CVSS31_DEFAULT_VECTOR = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H';

export function metricsFor(version: '40' | '31'): CvssMetric[] {
  return version === '40' ? CVSS40_METRICS : CVSS31_METRICS;
}

// Susun string vektor dari pilihan metrik, dalam urutan kanonis tabel.
// Metrik opsional bernilai X dihilangkan; metrik base selalu disertakan.
export function buildVector(version: '40' | '31', values: Record<string, string>): string {
  const header = version === '40' ? 'CVSS:4.0' : 'CVSS:3.1';
  const parts: string[] = [];
  for (const m of metricsFor(version)) {
    const v = values[m.abbr];
    if (v === undefined || v === '') continue;
    if (!m.required && v === 'X') continue;
    parts.push(`${m.abbr}:${v}`);
  }
  return `${header}/${parts.join('/')}`;
}

// Urai string vektor menjadi pilihan metrik (untuk mode tempel vektor).
// Mengembalikan null bila vektor tidak valid.
export function parseVectorToValues(version: '40' | '31', vector: string): Record<string, string> | null {
  const header = version === '40' ? 'CVSS:4.0/' : 'CVSS:3.1/';
  const v = vector.trim();
  if (!v.startsWith(header)) return null;
  const values: Record<string, string> = {};
  for (const m of metricsFor(version)) values[m.abbr] = m.required ? m.options[0].value : 'X';
  for (const part of v.slice(header.length).split('/')) {
    const idx = part.indexOf(':');
    if (idx <= 0) return null;
    const abbr = part.slice(0, idx);
    const val = part.slice(idx + 1);
    const metric = metricsFor(version).find((m) => m.abbr === abbr);
    if (!metric || !metric.options.some((o) => o.value === val)) return null;
    values[abbr] = val;
  }
  return values;
}

export const GROUP_LABEL: Record<CvssMetric['group'], string> = {
  base: 'Metrik Dasar (Base)',
  threat: 'Metrik Ancaman (Threat)',
  temporal: 'Metrik Temporal',
  environmental: 'Metrik Lingkungan (Environmental)',
  supplemental: 'Metrik Tambahan (Supplemental)',
};
