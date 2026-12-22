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

// Label/hint EN (i18n bertahap): kamus kunci = string Indonesia sumber;
// nama metrik resmi FIRST sudah Inggris, hanya sufiks Indonesia diterjemahkan.
const LABEL_EN: Record<string, string> = {
  'Tidak ditentukan': 'Not Defined',
  'Tinggi': 'High', 'Rendah': 'Low', 'Sedang': 'Medium',
  'Tidak ada': 'None', 'Ada': 'Present',
  'Jaringan': 'Network', 'Lokal': 'Local', 'Fisik': 'Physical',
  'Pasif': 'Passive', 'Aktif': 'Active',
  'Serangan aktif': 'Attacked', 'PoC tersedia': 'Proof-of-Concept',
  'Tidak dilaporkan': 'Unreported', 'Keselamatan': 'Safety',
  'Tidak': 'No', 'Ya': 'Yes', 'Otomatis': 'Automatic',
  'Butuh pengguna': 'User', 'Tidak dapat dipulihkan': 'Irrecoverable',
  'Tersebar': 'Diffuse', 'Terkonsentrasi': 'Concentrated',
  'Hijau': 'Green', 'Kuning': 'Amber', 'Merah': 'Red',
  'Diperlukan': 'Required', 'Tidak berubah': 'Unchanged', 'Berubah': 'Changed',
  'Tidak terbukti': 'Unproven', 'Fungsional': 'Functional',
  'Solusi resmi': 'Official Fix', 'Solusi sementara': 'Temporary Fix',
  'Tidak tersedia': 'Unavailable', 'Tidak diketahui': 'Unknown',
  'Masuk akal': 'Reasonable', 'Terkonfirmasi': 'Confirmed',
};
const HINT_EN: Record<string, string> = {
  'Metrik ini tidak dinilai (dihilangkan dari vektor).': 'This metric is not assessed (omitted from the vector).',
  'Dampak total pada kerahasiaan/integritas/ketersediaan.': 'Total impact on confidentiality/integrity/availability.',
  'Dampak sebagian.': 'Partial impact.',
  'Tidak ada dampak.': 'No impact.',
  'Persyaratan keamanan tinggi untuk aset ini.': 'High security requirement for this asset.',
  'Persyaratan keamanan sedang.': 'Medium security requirement.',
  'Persyaratan keamanan rendah.': 'Low security requirement.',
  'Dapat dieksploitasi dari jaringan (internet).': 'Exploitable over the network (internet).',
  'Perlu akses ke jaringan lokal yang sama.': 'Needs access to the same local network.',
  'Perlu akses lokal ke sistem.': 'Needs local access to the system.',
  'Perlu akses fisik ke perangkat.': 'Needs physical access to the device.',
  'Serangan dapat diulang tanpa kondisi khusus.': 'The attack can be repeated with no special conditions.',
  'Perlu kondisi khusus di luar kendali penyerang.': 'Needs special conditions beyond the attacker\'s control.',
  'Tidak ada prasyarat tambahan.': 'No additional prerequisites.',
  'Ada prasyarat (mis. konfigurasi tertentu).': 'Prerequisites exist (e.g. a specific configuration).',
  'Tidak perlu hak akses.': 'No privileges needed.',
  'Perlu hak akses dasar.': 'Needs basic privileges.',
  'Perlu hak akses administratif.': 'Needs administrative privileges.',
  'Tidak perlu interaksi korban.': 'No victim interaction needed.',
  'Korban perlu membuka/melihat sesuatu.': 'The victim must open/view something.',
  'Korban perlu melakukan tindakan aktif.': 'The victim must take an active action.',
  'Sudah ada serangan di lapangan.': 'Attacks are already happening in the wild.',
  'Kode proof-of-concept tersedia.': 'Proof-of-concept code is available.',
  'Belum ada exploit yang diketahui.': 'No known exploit yet.',
  'Dampak keselamatan manusia (safety).': 'Human safety impact.',
  'Tidak ada dampak keselamatan.': 'No safety impact.',
  'Berdampak pada keselamatan manusia.': 'Impacts human safety.',
  'Tidak dapat diotomatisasi.': 'Cannot be automated.',
  'Serangan dapat diotomatisasi.': 'The attack can be automated.',
  'Sistem pulih otomatis.': 'The system recovers automatically.',
  'Pemulihan perlu campur tangan pengguna.': 'Recovery needs user intervention.',
  'Kerusakan tidak dapat dipulihkan.': 'Damage cannot be recovered.',
  'Nilai tersebar di banyak target.': 'Value is spread across many targets.',
  'Nilai terkonsentrasi pada satu target.': 'Value is concentrated on one target.',
  'Upaya respons rendah.': 'Low response effort.',
  'Upaya respons sedang.': 'Medium response effort.',
  'Upaya respons tinggi.': 'High response effort.',
  'Vendor menilai tidak mendesak.': 'The vendor rates it not urgent.',
  'Vendor: jadwal normal.': 'Vendor: normal schedule.',
  'Vendor: segera dijadwalkan.': 'Vendor: schedule soon.',
  'Vendor: tangani segera.': 'Vendor: handle immediately.',
  'Korban perlu melakukan suatu tindakan.': 'The victim must perform some action.',
  'Dampak terbatas pada komponen rentan.': 'Impact is limited to the vulnerable component.',
  'Dampak meluas ke komponen lain.': 'Impact extends to other components.',
  'Kode PoC tersedia.': 'PoC code is available.',
  'Exploit fungsional tersedia.': 'A functional exploit is available.',
  'Exploit matang dan tersebar luas.': 'A mature, widely spread exploit.',
  'Tambalan resmi tersedia.': 'An official patch is available.',
  'Perbaikan sementara tersedia.': 'A temporary fix is available.',
  'Hanya ada cara mitigasi tidak resmi.': 'Only unofficial mitigation exists.',
  'Belum ada perbaikan.': 'No fix yet.',
  'Sumber belum dapat dipastikan.': 'The source cannot be confirmed yet.',
  'Laporan cukup meyakinkan.': 'The report is fairly convincing.',
  'Kerentanan terkonfirmasi vendor/peneliti.': 'Confirmed by the vendor/researcher.',
};
const NAME_EN: Record<string, string> = {
  'Confidentiality (sistem rentan)': 'Confidentiality (vulnerable system)',
  'Integrity (sistem rentan)': 'Integrity (vulnerable system)',
  'Availability (sistem rentan)': 'Availability (vulnerable system)',
  'Confidentiality (sistem berikutnya)': 'Confidentiality (subsequent system)',
  'Integrity (sistem berikutnya)': 'Integrity (subsequent system)',
  'Availability (sistem berikutnya)': 'Availability (subsequent system)',
  'Modified Confidentiality (rentan)': 'Modified Confidentiality (vulnerable)',
  'Modified Integrity (rentan)': 'Modified Integrity (vulnerable)',
  'Modified Availability (rentan)': 'Modified Availability (vulnerable)',
  'Modified Confidentiality (berikutnya)': 'Modified Confidentiality (subsequent)',
  'Modified Integrity (berikutnya)': 'Modified Integrity (subsequent)',
  'Modified Availability (berikutnya)': 'Modified Availability (subsequent)',
};

export function metricsFor(version: '40' | '31', locale: 'id' | 'en' = 'id'): CvssMetric[] {
  const base = version === '40' ? CVSS40_METRICS : CVSS31_METRICS;
  if (locale !== 'en') return base;
  return base.map((m) => ({
    ...m,
    name: NAME_EN[m.name] ?? m.name,
    options: m.options.map((o) => ({
      ...o,
      label: LABEL_EN[o.label] ?? o.label,
      hint: HINT_EN[o.hint] ?? o.hint,
    })),
  }));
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

export const GROUP_LABEL_EN: Record<CvssMetric['group'], string> = {
  base: 'Base Metrics',
  threat: 'Threat Metrics',
  temporal: 'Temporal Metrics',
  environmental: 'Environmental Metrics',
  supplemental: 'Supplemental Metrics',
};

export function groupLabel(group: CvssMetric['group'], locale: 'id' | 'en' = 'id'): string {
  return (locale === 'en' ? GROUP_LABEL_EN : GROUP_LABEL)[group];
}
