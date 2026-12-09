// Loader + logika murni dataset referensi HTTP #118 (delta 08-09).
// Dataset beku ada di src/data/http-reference.json (dibekukan dari
// snapshot registry IANA oleh scripts/freeze-http-reference.mjs).
// Modul ini TIDAK fetch apa pun — referensi statis murni (Jebakan 19);
// fungsi-fungsi di sini murni atas data yang dilewatkan pemanggil agar
// dapat diuji Node tanpa impor JSON.

export interface HttpStatusEntry {
  code: number;
  name: string;
  reference: string;
  kind: 'standard' | 'unused' | 'temporary' | 'obsoleted';
  summary: string;
  usage: string;
  registryNote?: string;
  alias?: string;
  cacheableByDefault?: boolean;
}

export interface HttpFieldCurated {
  direction: 'request' | 'response' | 'both';
  summary: string;
  example: string;
  pitfall: string;
}

export interface HttpFieldEntry {
  name: string;
  status: 'permanent' | 'provisional' | 'deprecated' | 'obsoleted';
  reference: string;
  curated?: HttpFieldCurated;
}

export interface HttpReferenceData {
  meta: {
    dataset: string;
    tool: string;
    retrieved: string;
    sources: Array<{
      id: string;
      name: string;
      url: string;
      snapshotFile: string;
      registryUpdated: string;
      sha256: string;
    }>;
    statusEntries: number;
    fieldEntries: number;
    curatedFields: number;
    recheck104: string;
    curationNote: string;
  };
  statusCodes: HttpStatusEntry[];
  fields: HttpFieldEntry[];
}

// Label kelas dari catatan registry IANA sendiri (artwork pada
// registry status code) + semantik RFC 9110 §15.
export const STATUS_CLASSES: Array<{ digit: number; label: string; title: string; desc: string }> = [
  { digit: 1, label: '1xx', title: 'Informational', desc: 'Permintaan diterima, proses berlanjut — respons interim, bukan hasil akhir.' },
  { digit: 2, label: '2xx', title: 'Successful', desc: 'Permintaan berhasil diterima, dipahami, dan diterima.' },
  { digit: 3, label: '3xx', title: 'Redirection', desc: 'Tindakan lanjutan harus diambil untuk menyelesaikan permintaan.' },
  { digit: 4, label: '4xx', title: 'Client Error', desc: 'Permintaan mengandung sintaks buruk atau tidak dapat dipenuhi — sisi klien.' },
  { digit: 5, label: '5xx', title: 'Server Error', desc: 'Server gagal memenuhi permintaan yang tampaknya sah — sisi server.' },
];

export function statusClassDigit(code: number): number {
  return Math.floor(code / 100);
}

export function findStatus(data: HttpReferenceData, code: number): HttpStatusEntry | undefined {
  return data.statusCodes.find((e) => e.code === code);
}

// Kode tak terdaftar diperlakukan menurut kelasnya (RFC 9110: penerima
// memahami kode tak dikenal sebagai anggota kelasnya, pola x00).
export function unknownCodeInfo(code: number): { digit: number; explanation: string } | null {
  if (!Number.isInteger(code) || code < 100 || code > 599) return null;
  const digit = statusClassDigit(code);
  const cls = STATUS_CLASSES.find((c) => c.digit === digit)!;
  return {
    digit,
    explanation:
      `Kode ${code} tidak terdaftar pada snapshot registry IANA yang dibekukan tool ini. ` +
      `Menurut RFC 9110, penerima memperlakukan kode tak dikenal sebagai anggota kelasnya: ` +
      `${cls.label} (${cls.title}) — setara semantik kode ${digit}00 untuk kelas itu. ` +
      'Kode di luar registry dapat berupa kode vendor/CDN atau kode pribadi — ia bukan kode IANA.',
  };
}

// Terima "404", "404 Not Found", "HTTP/1.1 404 Not Found", "HTTP/2 200".
export function parseStatusInput(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const line = t.match(/^HTTP\/\d+(?:\.\d+)?\s+(\d{3})(?:\s|$)/i);
  if (line) return Number(line[1]);
  const bare = t.match(/^(\d{3})(?:\s+\S.*)?$/);
  if (bare) return Number(bare[1]);
  return null;
}

export function searchStatuses(data: HttpReferenceData, query: string): HttpStatusEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return data.statusCodes;
  return data.statusCodes.filter((e) =>
    String(e.code).includes(q)
    || e.name.toLowerCase().includes(q)
    || (e.alias ?? '').toLowerCase().includes(q)
    || e.summary.toLowerCase().includes(q)
    || e.reference.toLowerCase().includes(q),
  );
}

// Kelompok perbandingan berdampingan yang ditetapkan konsep §2 #118.
export const RELATED_GROUPS: number[][] = [
  [401, 403],
  [301, 302, 307, 308],
  [404, 410],
];

export function relatedGroup(data: HttpReferenceData, code: number): HttpStatusEntry[] {
  const group = RELATED_GROUPS.find((g) => g.includes(code));
  if (!group) return [];
  return group
    .map((c) => findStatus(data, c))
    .filter((e): e is HttpStatusEntry => Boolean(e));
}

export type FieldStatusFilter = 'all' | 'permanent' | 'provisional' | 'deprecated' | 'obsoleted';
export type FieldDirectionFilter = 'all' | 'request' | 'response' | 'both';

export function searchFields(
  data: HttpReferenceData,
  query: string,
  status: FieldStatusFilter = 'all',
  direction: FieldDirectionFilter = 'all',
  curatedOnly = false,
): HttpFieldEntry[] {
  const q = query.trim().toLowerCase();
  return data.fields.filter((f) => {
    if (status !== 'all' && f.status !== status) return false;
    if (curatedOnly && !f.curated) return false;
    if (direction !== 'all') {
      if (!f.curated) return false;
      if (direction !== 'both' && f.curated.direction !== direction && f.curated.direction !== 'both') return false;
      if (direction === 'both' && f.curated.direction !== 'both') return false;
    }
    if (!q) return true;
    return f.name.toLowerCase().includes(q)
      || (f.curated?.summary.toLowerCase().includes(q) ?? false)
      || f.reference.toLowerCase().includes(q);
  });
}
