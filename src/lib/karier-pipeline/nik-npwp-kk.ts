// Pembaca struktur NIK + format NPWP/KK (Sprint KAR-6, spec §2.7–2.8).
// FORMAT SAJA: tidak ada cek Dukcapil/DJP, tidak membuktikan nomor
// terdaftar/aktif. Nomor pengguna hanya hidup di memori halaman ini —
// modul ini murni, tanpa penyimpanan, tanpa jaringan, tanpa log.
// Dataset wilayah: src/data/kode-wilayah.json (beku 2026-12-13,
// Kepmendagri 300.2.2-2138/2025; lihat scripts/freeze-kode-wilayah.mjs).
// Format NPWP 16 digit terverifikasi pajak.go.id: PMK 136/2023 +
// PER-06/PJ/2024 — orang pribadi penduduk = NIK 16 digit; badan /
// nonpenduduk / instansi = NPWP 15 digit lama diawali angka 0.
// Digit pemeriksa NPWP TIDAK divalidasi (rumus resmi tak terverifikasi).
import data from '../../data/kode-wilayah.json' with { type: 'json' };

export const WILAYAH_META = data.meta;
const PROV = new Map(data.provinsi as [string, string][]);
const KAB = new Map(data.kabkota as [string, string][]);
const KEC = new Map(data.kecamatan as [string, string][]);

export const digitsOnly = (s: string) => s.replace(/\D/g, '');
export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export interface Segment {
  id: string; label: string; digits: string; state: 'waiting' | 'ok' | 'bad';
  title: string; detail: string;
}
const seg = (id: string, label: string, digits: string, state: Segment['state'],
  title: string, detail: string): Segment => ({ id, label, digits, state, title, detail });

function regionSegments(d: string): Segment[] {
  const out: Segment[] = [];
  const defs: [string, string, string, Map<string, string>, string][] = [
    ['provinsi', 'Provinsi', d.slice(0, 2), PROV, 'Kode provinsi 2 digit pertama'],
    ['kabkota', 'Kabupaten/Kota', d.slice(0, 4), KAB, 'Kode kab/kota digit 1–4'],
    ['kecamatan', 'Kecamatan', d.slice(0, 6), KEC, 'Kode kecamatan digit 1–6'],
  ];
  for (const [id, label, code, map, hint] of defs) {
    if (code.length < (id === 'provinsi' ? 2 : id === 'kabkota' ? 4 : 6)) {
      out.push(seg(id, label, code, 'waiting', label, `${hint} — menunggu digit.`));
    } else if (map.has(code)) {
      out.push(seg(id, label, code, 'ok', map.get(code)!, `${hint}: ${code} dikenal di dataset Kepmendagri 2025.`));
    } else {
      out.push(seg(id, label, code, 'bad', `${label} tidak dikenal`,
        `Kode ${code} tidak ada di dataset wilayah beku 13 Des 2026. Bisa salah ketik, atau kode hasil pemekaran sesudah dataset dibekukan.`));
    }
  }
  return out;
}

function daysInMonth(month: number, yy: number): number {
  if (month === 2) return yy % 4 === 0 ? 29 : 28; // abad tak tertulis; 29 Feb yy kelipatan 4 diterima
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export interface NikResult {
  digits: string; complete: boolean; valid: boolean; segments: Segment[];
  birth: { day: number; month: number; year2: string; female: boolean } | null;
  summary: string;
}

export function parseNik(raw: string): NikResult {
  const d = digitsOnly(raw).slice(0, 16);
  const segments = regionSegments(d);
  const dd = d.slice(6, 8), mm = d.slice(8, 10), yy = d.slice(10, 12), urut = d.slice(12, 16);
  let birth: NikResult['birth'] = null;
  // Tanggal lahir (aturan +40 perempuan)
  if (dd.length < 2) segments.push(seg('tanggal', 'Tanggal lahir', dd, 'waiting', 'Tanggal lahir', 'Digit 7–8: tanggal; perempuan ditambah 40 (41–71).'));
  else {
    const n = Number(dd);
    const female = n >= 41 && n <= 71;
    const day = female ? n - 40 : n;
    if (n >= 1 && n <= 31) segments.push(seg('tanggal', 'Tanggal lahir', dd, 'ok', `Tanggal ${day} · laki-laki`, `Digit tanggal ${dd} tanpa tambahan 40 berarti laki-laki.`));
    else if (female) segments.push(seg('tanggal', 'Tanggal lahir', dd, 'ok', `Tanggal ${day} · perempuan`, `Digit tanggal ${dd} = ${day} + 40, aturan penanda perempuan pada NIK.`));
    else segments.push(seg('tanggal', 'Tanggal lahir', dd, 'bad', `Digit tanggal ${dd} tidak masuk akal`, 'Tanggal NIK hanya 01–31 (laki-laki) atau 41–71 (perempuan, tanggal + 40). Nilai 00, 32–40, dan 72–99 tidak dipakai.'));
    if ((n >= 1 && n <= 31) || female) birth = { day, month: 0, year2: yy, female };
  }
  if (mm.length < 2) segments.push(seg('bulan', 'Bulan lahir', mm, 'waiting', 'Bulan lahir', 'Digit 9–10: bulan 01–12.'));
  else {
    const m = Number(mm);
    if (m >= 1 && m <= 12) {
      segments.push(seg('bulan', 'Bulan lahir', mm, 'ok', MONTHS_ID[m - 1], `Bulan ${mm} = ${MONTHS_ID[m - 1]}.`));
      if (birth) birth.month = m;
    } else segments.push(seg('bulan', 'Bulan lahir', mm, 'bad', `Bulan ${mm} tidak ada`, 'Bulan hanya 01–12; periksa digit 9–10, mungkin tertukar dengan tanggal.'));
  }
  if (yy.length < 2) segments.push(seg('tahun', 'Tahun lahir', yy, 'waiting', 'Tahun lahir', 'Digit 11–12: dua digit terakhir tahun.'));
  else segments.push(seg('tahun', 'Tahun lahir', yy, 'ok', `Tahun ..${yy}`,
    `NIK hanya menulis dua digit tahun (..${yy}); abadnya tidak tertulis, jadi umur persis tidak bisa dipastikan dari NIK saja.`));
  // Konsistensi tanggal-bulan (mis. 31 Februari)
  if (birth && birth.month && birth.day > daysInMonth(birth.month, Number(yy || '1'))) {
    const t = segments.find((s) => s.id === 'tanggal')!;
    t.state = 'bad'; t.title = `Tanggal ${birth.day} ${MONTHS_ID[birth.month - 1]} tidak ada`;
    t.detail = `${MONTHS_ID[birth.month - 1]} tidak punya tanggal ${birth.day}; periksa digit tanggal/bulan.`;
    birth = null;
  }
  if (urut.length < 4) segments.push(seg('urut', 'Nomor urut', urut, 'waiting', 'Nomor urut', 'Digit 13–16: nomor urut pendaftaran di kecamatan pada tanggal lahir yang sama.'));
  else if (urut === '0000') segments.push(seg('urut', 'Nomor urut', urut, 'bad', 'Nomor urut 0000 janggal', 'Nomor urut dimulai dari 0001; 0000 menandakan kemungkinan salah ketik.'));
  else segments.push(seg('urut', 'Nomor urut', urut, 'ok', `Urut ke-${Number(urut)}`, 'Nomor urut pendaftaran kelahiran di kecamatan tersebut pada tanggal yang sama.'));
  const complete = d.length === 16;
  const valid = complete && segments.every((s) => s.state === 'ok');
  const summary = !complete ? `${d.length} dari 16 digit — segmen yang lengkap terurai di bawah.`
    : valid ? 'Format konsisten: semua segmen masuk akal. Ini bukan bukti NIK terdaftar di Dukcapil.'
    : 'Ada segmen yang janggal — kartu merah menunjuk digit persisnya.';
  return { digits: d, complete, valid, segments, birth: birth && birth.month ? birth : null, summary };
}

export function nikSummaryText(r: NikResult): string {
  const lines = ['Uraian struktur NIK (format saja, bukan cek Dukcapil):'];
  for (const s of r.segments) lines.push(`- ${s.label} (${s.digits || '…'}): ${s.title}`);
  if (r.birth) lines.push(`- Tanggal lahir terbaca: ${r.birth.day} ${MONTHS_ID[r.birth.month - 1]} ..${r.birth.year2} (${r.birth.female ? 'perempuan' : 'laki-laki'})`);
  lines.push(r.summary);
  return lines.join('\n');
}

export function compareNik(a: NikResult, b: NikResult): string {
  if (!a.birth || !b.birth) return 'Isi kedua NIK sampai tanggal lahirnya terbaca untuk membandingkan.';
  const sameDate = a.birth.day === b.birth.day && a.birth.month === b.birth.month && a.birth.year2 === b.birth.year2;
  const sameRegion = a.digits.slice(0, 6) === b.digits.slice(0, 6);
  return `${sameDate ? 'Tanggal lahir kedua NIK sama persis' : 'Tanggal lahir kedua NIK berbeda'}; ` +
    `${sameRegion ? 'kode kecamatan sama' : 'kode kecamatan berbeda'} ` +
    '(kode wilayah adalah tempat pendaftaran awal, bukan alamat sekarang).';
}

// ---- NPWP ----
export function formatNpwp15(d: string): string {
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 9), d.slice(9, 12), d.slice(12, 15)];
  let out = p[0];
  if (p[1]) out += '.' + p[1];
  if (p[2]) out += '.' + p[2];
  if (p[3]) out += '.' + p[3];
  if (p[4]) out += '-' + p[4];
  if (p[5]) out += '.' + p[5];
  return out;
}
export const group4444 = (d: string) => d.replace(/(\d{4})(?=\d)/g, '$1 ');

export interface NpwpResult {
  digits: string; kind: 'kosong' | 'parsial' | '15' | '16-nik' | '16-nol' | 'lebih';
  display: string; note: string; copies: { label: string; value: string }[];
}
export function parseNpwp(raw: string): NpwpResult {
  const d = digitsOnly(raw);
  if (!d) return { digits: d, kind: 'kosong', display: '', note: 'Ketik digit NPWP — tanda pisah muncul sendiri di tempatnya.', copies: [] };
  if (d.length < 15) return { digits: d, kind: 'parsial', display: formatNpwp15(d),
    note: `${d.length} digit — NPWP lama 15 digit, NPWP sekarang 16 digit. Terus ketik.`, copies: [] };
  if (d.length === 15) {
    const f = formatNpwp15(d);
    return { digits: d, kind: '15', display: f,
      note: 'Format lama 15 digit (XX.XXX.XXX.X-XXX.XXX). Sejak 1 Juli 2024 layanan DJP memakai 16 digit: badan/nonpenduduk/instansi = 15 digit ini diawali angka 0; orang pribadi penduduk memakai NIK-nya.',
      copies: [
        { label: 'Berformat 15 digit', value: f },
        { label: '16 digit (diawali 0, untuk badan/nonpenduduk/instansi)', value: '0' + d },
        { label: 'Digit polos 15', value: d },
      ] };
  }
  if (d.length === 16) {
    const nol = d.startsWith('0');
    return { digits: d, kind: nol ? '16-nol' : '16-nik', display: group4444(d),
      note: nol
        ? '16 digit diawali 0: bentuk NPWP badan / orang pribadi nonpenduduk / instansi pemerintah (NPWP lama 15 digit + 0 di depan, PMK 136/2023). Kelompok 4-4-4-4 hanya bantuan baca, bukan format resmi DJP.'
        : '16 digit tanpa awalan 0: untuk orang pribadi penduduk, NPWP sekarang adalah NIK KTP itu sendiri (PMK 136/2023, berlaku penuh 1 Juli 2024). Kelompok 4-4-4-4 hanya bantuan baca — formulir resmi meminta 16 digit polos. Urai strukturnya di Pembaca Struktur NIK.',
      copies: [
        { label: '16 digit polos (siap formulir resmi)', value: d },
        { label: 'Kelompok 4-4-4-4 (bantuan baca)', value: group4444(d) },
        ...(nol ? [{ label: 'Format lama 15 digit bertanda pisah', value: formatNpwp15(d.slice(1)) }] : []),
      ] };
  }
  return { digits: d, kind: 'lebih', display: group4444(d.slice(0, 16)),
    note: `${d.length} digit — kelebihan ${d.length - 16} digit dari NPWP 16 digit. Periksa apakah ikut tertempel nomor lain (NITKU cabang memang 22 digit dan bukan NPWP).`, copies: [] };
}

// ---- KK ----
export interface KkResult {
  digits: string; complete: boolean; valid: boolean; display: string;
  segments: Segment[]; summary: string;
}
export function parseKk(raw: string): KkResult {
  const d = digitsOnly(raw).slice(0, 16);
  const segments = regionSegments(d);
  const dd = d.slice(6, 8), mm = d.slice(8, 10), yy = d.slice(10, 12), urut = d.slice(12, 16);
  if (dd.length < 2 || mm.length < 2 || yy.length < 2) {
    segments.push(seg('terbit', 'Tanggal penerbitan', d.slice(6, 12), 'waiting', 'Tanggal penerbitan', 'Digit 7–12: tanggal KK diterbitkan (DDMMYY), tanpa aturan +40.'));
  } else {
    const day = Number(dd), m = Number(mm);
    if (day >= 1 && day <= 31 && m >= 1 && m <= 12 && day <= daysInMonth(m, Number(yy))) {
      segments.push(seg('terbit', 'Tanggal penerbitan', d.slice(6, 12), 'ok',
        `${day} ${MONTHS_ID[m - 1]} ..${yy}`, 'Tanggal penerbitan KK terbaca dari digit 7–12 (abad tidak tertulis).'));
    } else {
      segments.push(seg('terbit', 'Tanggal penerbitan', d.slice(6, 12), 'bad',
        `Tanggal ${dd}/${mm}/${yy} tidak masuk akal`, 'Digit 7–12 harus tanggal penerbitan yang nyata (DDMMYY).'));
    }
  }
  if (urut.length < 4) segments.push(seg('urut', 'Nomor urut', urut, 'waiting', 'Nomor urut', 'Digit 13–16: nomor urut penerbitan.'));
  else if (urut === '0000') segments.push(seg('urut', 'Nomor urut', urut, 'bad', 'Nomor urut 0000 janggal', 'Nomor urut dimulai dari 0001; 0000 menandakan kemungkinan salah ketik.'));
  else segments.push(seg('urut', 'Nomor urut', urut, 'ok', `Urut ke-${Number(urut)}`, 'Nomor urut penerbitan KK di kecamatan tersebut pada tanggal itu.'));
  const complete = d.length === 16;
  const valid = complete && segments.every((s) => s.state === 'ok');
  return { digits: d, complete, valid, display: group4444(d), segments,
    summary: !complete ? `${d.length} dari 16 digit nomor KK.`
      : valid ? 'Format konsisten: wilayah, tanggal penerbitan, dan nomor urut masuk akal. Bukan bukti KK aktif di Dukcapil.'
      : 'Ada segmen yang janggal — kartu merah menunjuk digit persisnya.' };
}
