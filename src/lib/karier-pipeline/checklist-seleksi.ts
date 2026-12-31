// Checklist Dokumen Seleksi (Sprint KAR-5, spec §2.9 + gerbang
// dataset U-6). Freeze 13 Des 2026 dari sumber resmi:
// - CPNS 2026: siaran resmi KemenPANRB + BKN 25 Nov 2026
//   (menpan.go.id, bkn.go.id) — penyederhanaan dokumen terverifikasi;
//   rincian per instansi TIDAK dibekukan (berbeda per instansi).
// - UTBK-SNBT 2027 (refresh 30 Des 2026): Jadwal Penting +
//   Informasi Umum resmi snpmb.id ketentuan 2027 sudah tayang
//   (pertama teramati 29 Des 2026, dicek ulang 30 Des 2026).
//   Satu inkonsistensi resmi tersisa: kalimat biaya masih
//   berlabel "UTBK-SNBT 2026 sebesar Rp200.000" — redaksi
//   menandainya (opsi A), tidak mengklaim nominal 2027 bersih.
//   validUntil 6 Apr 2027 = tutup pembayaran biaya UTBK;
//   sesudah itu butir dokumen pendaftaran tidak lagi
//   actionable dan pita kedaluwarsa memaksa cek ulang fase
//   unduh kartu/pengumuman.
// - SKCK WNI: skck.polri.go.id (+ bukti JKN dari standar pelayanan
//   Polres berdomain polri.go.id, Perpol 6/2023).
// - PPPK & LPDP: TIDAK ada satu dataset nasional resmi yang
//   terverifikasi saat freeze (PPPK per instansi; LPDP per program)
//   → tidak dimuat sebagai dataset; hanya daftar awal generik
//   berlabel jelas yang wajib disunting dari pengumuman resmi.
// Setiap butir dapat disunting/ditambah/dihapus pengguna —
// pengumuman resmi selalu menang atas daftar ini.

import type { A4Block } from './a4.ts';

export interface ChecklistAction { label: string; href: string }
export interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
  action?: ChecklistAction;
  /** Butir bersyarat (bila relevan) — tetap ikut progres, bisa dihapus. */
  conditional?: boolean;
}

export interface Selection {
  id: string;
  label: string;
  season: string;
  /** true = dibekukan dari pengumuman/sumber resmi; false = generik. */
  verified: boolean;
  sourceLabel: string;
  sourceUrl: string;
  checkedDate: string; // ISO
  /** Lewat tanggal ini pita kedaluwarsa tampil. */
  validUntil?: string; // ISO
  note: string;
  items: ChecklistItem[];
}

const act = {
  pasFoto: { label: 'Buat pas foto', href: '/tools/pas-foto/' },
  kompres: { label: 'Kompres ke target KB', href: '/tools/kompres-target-kb/' },
  cv: { label: 'Buat CV & surat lamaran', href: '/tools/cv-ats/' },
  surat: { label: 'Buat surat resmi', href: '/tools/generator-surat-resmi/' },
  ttd: { label: 'Buat tanda tangan', href: '/tools/tanda-tangan/' },
  gabung: { label: 'Gabungkan jadi satu PDF', href: '/tools/gabung-berkas-lamaran/' },
} satisfies Record<string, ChecklistAction>;

export const SELECTIONS: Selection[] = [
  {
    id: 'cpns',
    label: 'CPNS 2026',
    season: 'Seleksi CPNS 2026 (pendaftaran mulai 27 Nov 2026 via SSCASN)',
    verified: true,
    sourceLabel: 'Siaran resmi KemenPANRB & BKN, 25 Nov 2026',
    sourceUrl: 'https://www.menpan.go.id/posts/pendaftaran-cpns-2026-dibuka-27-november-syarat-dokumen-kini-lebih-sederhana',
    checkedDate: '2026-12-13',
    note: 'Penyederhanaan 2026 terverifikasi resmi: pas foto dan ijazah tidak lagi wajib diunggah, surat lamaran + pernyataan menjadi satu dokumen. Rincian format/ukuran tiap berkas mengikuti pengumuman instansi tujuanmu di SSCASN — tambahkan butirnya di bawah.',
    items: [
      { id: 'cpns-akun', title: 'Akun SSCASN', detail: 'Pendaftaran hanya lewat portal resmi sscasn.bkn.go.id. Siapkan data kependudukanmu persis seperti di KTP/KK.' },
      { id: 'cpns-transkrip', title: 'Transkrip nilai (dokumen akademik)', detail: 'Cukup transkrip nilai — ijazah tidak perlu diunggah pada CPNS 2026 karena transkrip memuat program studi dan nilai. Pindai yang jelas terbaca; format & batas ukuran mengikuti pengumuman instansi.', action: act.kompres },
      { id: 'cpns-surat', title: 'Surat lamaran + pernyataan (satu dokumen)', detail: 'Dua surat kini disatukan dalam satu dokumen yang diunggah, bermeterai kertas atau elektronik, tanda tangan basah atau elektronik sesuai ketentuan.', action: act.surat },
      { id: 'cpns-ttd', title: 'Tanda tangan di surat gabungan', detail: 'Tanda tangan basah di atas meterai, atau tanda tangan elektronik bila instansi mengizinkan. Gambar tanda tangan bukan TTE tersertifikasi.', action: act.ttd },
      { id: 'cpns-tambahan', title: 'Dokumen tambahan instansi/formasi', detail: 'Mis. sertifikat keahlian/STR/bahasa sesuai jabatan — hanya yang diminta pengumuman instansi tujuanmu. Sunting butir ini menjadi daftar persisnya.', conditional: true },
      { id: 'cpns-cek', title: 'Cek ulang sebelum submit', detail: 'Pas foto tidak wajib diunggah pada 2026 — bila instansimu tetap memintanya di pengumuman, pengumuman instansi yang menang. Periksa nama, NIK, dan kualifikasi pendidikan sebelum mengakhiri pendaftaran.' },
    ],
  },
  {
    id: 'pppk',
    label: 'PPPK',
    season: 'Belum dibekukan — PPPK dibuka per instansi',
    verified: false,
    sourceLabel: 'Belum terverifikasi dari satu pengumuman resmi nasional saat freeze 13 Des 2026',
    sourceUrl: 'https://sscasn.bkn.go.id',
    checkedDate: '2026-12-13',
    note: 'Daftar awal generik, BUKAN dataset resmi: seleksi PPPK dibuka per instansi dengan syarat berbeda. Sunting daftar ini persis mengikuti pengumuman instansi tujuanmu di SSCASN sebelum dipakai.',
    items: [
      { id: 'pppk-umum-1', title: 'KTP elektronik', detail: 'Pindai berwarna yang jelas; data harus cocok dengan akun SSCASN. (Generik — cek pengumuman instansi.)', action: act.kompres },
      { id: 'pppk-umum-2', title: 'Ijazah & transkrip nilai', detail: 'Sesuai kualifikasi jabatan yang dilamar. (Generik — cek pengumuman instansi.)', action: act.kompres },
      { id: 'pppk-umum-3', title: 'Pas foto formal', detail: 'Latar dan ukuran mengikuti pengumuman instansi. (Generik.)', action: act.pasFoto },
      { id: 'pppk-umum-4', title: 'Surat lamaran & pernyataan bermeterai', detail: 'Format mengikuti templat instansi. (Generik.)', action: act.surat },
      { id: 'pppk-umum-5', title: 'Dokumen khusus jabatan', detail: 'Mis. sertifikat pendidik, STR, atau surat pengalaman kerja — hanya bila diminta pengumuman. (Generik.)', conditional: true },
    ],
  },
  {
    id: 'snpmb',
    label: 'SNPMB / UTBK-SNBT',
    season: 'UTBK-SNBT 2027 (pendaftaran 29 Mar–5 Apr 2027, UTBK 20–29 Apr 2027)',
    verified: true,
    sourceLabel: 'Jadwal Penting + Informasi Umum resmi SNPMB (snpmb.id), dicek 30 Des 2026',
    sourceUrl: 'https://snpmb.id/utbk-snbt/informasi-umum',
    checkedDate: '2026-12-30',
    validUntil: '2027-04-06',
    note: 'Jadwal resmi 2027 tayang di snpmb.id: registrasi akun siswa 13 Jan–5 Apr 2027, pendaftaran 29 Mar–5 Apr 2027, pembayaran 29 Mar–6 Apr 2027, unduh kartu 11–14 Apr 2027, UTBK 20–29 Apr 2027, pengumuman SNBT 1 Jun 2027 (semua tahap mulai/berakhir 15.00 WIB). Ketentuan peserta 2027 sudah tayang resmi di snpmb.id (dicek 30 Des 2026): kelas terakhir/Paket C 2027 atau lulusan 2025–2026, umur maks 25 per 1 Jul 2027, WNI ber-NIK; lulus SNBP 2027/2026/2025 tidak dapat mengikuti SNBT 2027. Satu inkonsistensi resmi: kalimat biaya masih berlabel UTBK-SNBT 2026 — lihat butir Biaya UTBK.',
    items: [
      { id: 'snpmb-akun', title: 'Akun SNPMB Siswa', detail: 'Registrasi akun siswa UTBK-SNBT 2027 dibuka 13 Jan–5 Apr 2027 di Portal SNPMB (jadwal resmi). Peserta wajib WNI dan memiliki NIK (ketentuan resmi 2027). Eligible: kelas terakhir/Paket C 2027 atau lulusan 2025–2026, umur maks 25 per 1 Jul 2027.' },
      { id: 'snpmb-foto', title: 'Pas foto berwarna terbaru', detail: 'Diunggah saat melengkapi biodata pendaftaran UTBK-SNBT. Ketentuan teknis foto mengikuti panduan pendaftaran musim berjalan.', action: act.pasFoto },
      { id: 'snpmb-suket', title: 'Surat keterangan siswa kelas 12 (bila belum punya ijazah)', detail: 'Sekurang-kurangnya memuat identitas (nama, kelas, NISN, NPSN), pas foto terbaru berwarna, tanda tangan Kepala Sekolah/Madrasah, dan stempel sekolah di atas foto.', conditional: true },
      { id: 'snpmb-portofolio', title: 'Portofolio (prodi seni dan/atau olahraga)', detail: 'Wajib diunggah bagi peserta yang memilih program studi bidang seni dan/atau olahraga. Portofolio yang pernah diunggah saat pendaftaran SNBP 2027 dapat dipakai kembali.', conditional: true, action: act.gabung },
      { id: 'snpmb-tunanetra', title: 'Surat Pernyataan Tuna Netra (bila relevan)', detail: 'Bagi peserta tunanetra: pernyataan tunanetra dan/atau hambatan visual diunduh dan diunggah kembali saat melengkapi biodata pendaftaran.', conditional: true },
      { id: 'snpmb-penyetaraan', title: 'Ijazah penyetaraan (lulusan luar negeri)', detail: 'Lulusan SMA sederajat dari luar negeri harus memiliki ijazah yang sudah disetarakan.', conditional: true },
      { id: 'snpmb-biaya', title: 'Biaya UTBK', detail: 'Halaman resmi mencantumkan Rp200.000, tetapi kalimatnya masih berlabel UTBK-SNBT 2026 — verifikasi nominal final di snpmb.id/mitra bank saat pembayaran 29 Mar–6 Apr 2027.' },
    ],
  },
  {
    id: 'lpdp',
    label: 'LPDP',
    season: 'Belum dibekukan — syarat berbeda per program beasiswa',
    verified: false,
    sourceLabel: 'Belum terverifikasi sebagai satu daftar umum resmi saat freeze 13 Des 2026',
    sourceUrl: 'https://lpdp.kemenkeu.go.id',
    checkedDate: '2026-12-13',
    note: 'Daftar awal generik, BUKAN dataset resmi: LPDP punya banyak program dengan syarat dokumen berbeda-beda. Sunting daftar ini persis mengikuti pengumuman program yang kamu ikuti di lpdp.kemenkeu.go.id.',
    items: [
      { id: 'lpdp-umum-1', title: 'KTP', detail: 'Unggahan identitas pada aplikasi pendaftaran. (Generik — cek pengumuman program.)', action: act.kompres },
      { id: 'lpdp-umum-2', title: 'Ijazah & transkrip nilai', detail: 'Jenjang sebelumnya, asli atau legalisir sesuai pengumuman. (Generik.)', action: act.kompres },
      { id: 'lpdp-umum-3', title: 'Sertifikat bahasa / LoA (bila diminta program)', detail: 'Ketentuan skor dan masa berlaku per program. (Generik.)', conditional: true },
      { id: 'lpdp-umum-4', title: 'Esai / rencana studi', detail: 'Ditandatangani bila pengumuman mensyaratkan. (Generik.)', action: act.ttd },
      { id: 'lpdp-umum-5', title: 'Surat rekomendasi / usulan (bila diminta)', detail: 'Format terlampir pada pengumuman program. (Generik.)', conditional: true, action: act.surat },
    ],
  },
  {
    id: 'lamaran-umum',
    label: 'Lamaran Kerja Umum',
    season: 'Daftar generik lamaran kerja — sesuaikan lowongan',
    verified: false,
    sourceLabel: 'Daftar generik (bukan ketentuan instansi mana pun)',
    sourceUrl: '',
    checkedDate: '2026-12-13',
    note: 'Kebiasaan umum melamar kerja, bukan aturan perusahaan tertentu. Lowongan yang kamu ikuti selalu menang — hapus butir yang tidak diminta, tambah yang diminta.',
    items: [
      { id: 'umum-surat', title: 'Surat lamaran', detail: 'Ditujukan ke perusahaan/posisi yang dilamar, ditandatangani.', action: act.cv },
      { id: 'umum-cv', title: 'CV', detail: 'Satu-dua halaman, teks asli agar terbaca sistem penyaring (ATS).', action: act.cv },
      { id: 'umum-ijazah', title: 'Ijazah & transkrip nilai', detail: 'Pindai jelas; kompres bila lowongan membatasi ukuran berkas.', action: act.kompres },
      { id: 'umum-ktp', title: 'KTP', detail: 'Hanya bila diminta lowongan — jangan kirim dokumen identitas ke lowongan yang tidak jelas.', conditional: true },
      { id: 'umum-foto', title: 'Pas foto', detail: 'Ukuran dan latar mengikuti permintaan lowongan.', conditional: true, action: act.pasFoto },
      { id: 'umum-sertifikat', title: 'Sertifikat pendukung', detail: 'Hanya yang relevan dengan posisi.', conditional: true },
      { id: 'umum-gabung', title: 'Satukan jadi satu PDF (bila diminta)', detail: 'Banyak lowongan meminta satu berkas PDF berurutan rapi dengan batas ukuran.', conditional: true, action: act.gabung },
    ],
  },
  {
    id: 'skck',
    label: 'SKCK',
    season: 'Syarat pembuatan SKCK WNI',
    verified: true,
    sourceLabel: 'SKCK Online Polri (skck.polri.go.id)',
    sourceUrl: 'https://skck.polri.go.id',
    checkedDate: '2026-12-13',
    note: 'Syarat WNI menurut laman resmi SKCK Polri. Praktik loket bisa berbeda antar-Polres (mis. bukti JKN) — cek Polres/Polsek tujuanmu sebelum berangkat.',
    items: [
      { id: 'skck-ktp', title: 'Fotokopi KTP + KTP asli', detail: 'Tunjukkan KTP asli saat menyerahkan fotokopinya.' },
      { id: 'skck-kk', title: 'Fotokopi Kartu Keluarga (KK)', detail: 'Satu lembar fotokopi KK.' },
      { id: 'skck-akta', title: 'Fotokopi akta lahir / surat kenal lahir / ijazah / surat nikah', detail: 'Salah satu dokumen pendukung identitas tersebut.' },
      { id: 'skck-sidik', title: 'Dokumen sidik jari & rumus sidik jari', detail: 'Dari fungsi identifikasi kepolisian; pemohon baru biasanya diambil sidik jarinya di tempat.' },
      { id: 'skck-foto', title: 'Pas foto 4×6 latar merah, 6 lembar', detail: 'Berwarna, berpakaian sopan dan berkerah, tampak muka, tanpa aksesori wajah; pemohon berjilbab tampak muka utuh.', action: act.pasFoto },
      { id: 'skck-jkn', title: 'Bukti kepesertaan aktif JKN/BPJS Kesehatan', detail: 'Diminta pada standar pelayanan sejumlah Polres (Perpol 6/2023) — siapkan bila loket tujuanmu mensyaratkannya.', conditional: true },
    ],
  },
];

export function selectionById(id: string): Selection {
  return SELECTIONS.find((s) => s.id === id) ?? SELECTIONS[0];
}

export interface Progress { done: number; total: number; pct: number }
export function progress(items: ChecklistItem[], checked: ReadonlySet<string> | string[]): Progress {
  const set = checked instanceof Set ? checked : new Set(checked);
  const total = items.length;
  const done = items.filter((i) => set.has(i.id)).length;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** Pita kedaluwarsa: dataset terverifikasi lewat musimnya, atau
 *  daftar generik yang belum dibekukan dari pengumuman resmi. */
export function expiryState(sel: Selection, todayISO: string): 'ok' | 'expired' | 'unverified' {
  if (!sel.verified) return 'unverified';
  if (sel.validUntil && todayISO > sel.validUntil) return 'expired';
  return 'ok';
}

/** Selisih hari kalender ke tenggat (negatif = sudah lewat). */
export function daysUntil(deadlineISO: string, todayISO: string): number {
  const a = Date.parse(deadlineISO + 'T00:00:00Z');
  const b = Date.parse(todayISO + 'T00:00:00Z');
  return Math.round((a - b) / 86400000);
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Berkas .ics pengingat tenggat (sehari penuh, alarm H-1). */
export function buildIcs(opts: {
  title: string; deadlineISO: string; description: string; uid: string; nowISO: string;
  locale?: 'id' | 'en';
}): string {
  const day = opts.deadlineISO.replace(/-/g, '');
  const next = new Date(Date.parse(opts.deadlineISO + 'T00:00:00Z') + 86400000)
    .toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = opts.nowISO.replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//free-toolkits//checklist-dokumen-seleksi//ID',
    'BEGIN:VEVENT',
    `UID:${opts.uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${icsEscape(opts.title)}`,
    `DESCRIPTION:${icsEscape(opts.description)}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape((opts.locale === 'en' ? 'Deadline tomorrow: ' : 'Besok tenggat: ') + opts.title)}`,
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

/** Ekspor teks daftar (centang terbaca sebagai [x]/[ ]). */
export function checklistText(sel: Selection, items: ChecklistItem[], checked: ReadonlySet<string>, deadlineISO: string, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const p = progress(items, checked);
  const lines = [
    en ? `Checklist ${sel.label} — ${p.done}/${p.total} documents ready (${p.pct}%)` : `Checklist ${sel.label} — ${p.done}/${p.total} dokumen siap (${p.pct}%)`,
    sel.season,
    en ? `Source (official label): ${sel.sourceLabel}${sel.sourceUrl ? ' — ' + sel.sourceUrl : ''} (checked ${sel.checkedDate})` : `Sumber: ${sel.sourceLabel}${sel.sourceUrl ? ' — ' + sel.sourceUrl : ''} (dicek ${sel.checkedDate})`,
  ];
  if (deadlineISO) lines.push(en ? `Deadline: ${deadlineISO}` : `Tenggat: ${deadlineISO}`);
  lines.push('');
  for (const item of items) {
    lines.push(`${checked.has(item.id) ? '[x]' : '[ ]'} ${item.title}${item.conditional ? (en ? ' (if relevant)' : ' (bila relevan)') : ''}`);
    if (item.detail) lines.push(`    ${item.detail}`);
  }
  lines.push('', en ? 'An arranging aid only — the official announcement is always the main reference.' : 'Daftar bantu saja — pengumuman resmi selalu menjadi acuan utama.');
  return lines.join('\n');
}

/** Blok PDF ekspor checklist (fondasi A4). */
export function checklistBlocks(sel: Selection, items: ChecklistItem[], checked: ReadonlySet<string>, deadlineISO: string, locale: 'id' | 'en' = 'id'): A4Block[] {
  const en = locale === 'en';
  const p = progress(items, checked);
  const blocks: A4Block[] = [
    { kind: 'heading', text: en ? `Document Checklist — ${sel.label}` : `Checklist Dokumen — ${sel.label}`, size: 17, spaceAfter: 4 },
    { kind: 'paragraph', text: en ? `${sel.season} · ${p.done}/${p.total} ready (${p.pct}%)${deadlineISO ? ` · Deadline ${deadlineISO}` : ''}` : `${sel.season} · ${p.done}/${p.total} siap (${p.pct}%)${deadlineISO ? ` · Tenggat ${deadlineISO}` : ''}`, size: 10.5, spaceAfter: 2 },
    { kind: 'paragraph', text: en ? `Source (official label): ${sel.sourceLabel} (checked ${sel.checkedDate}). An arranging aid — the official announcement always wins.` : `Sumber: ${sel.sourceLabel} (dicek ${sel.checkedDate}). Daftar bantu — pengumuman resmi selalu menang.`, size: 9.5, spaceAfter: 8 },
    { kind: 'rule', spaceAfter: 10 },
  ];
  for (const item of items) {
    blocks.push({
      kind: 'paragraph',
      text: `${checked.has(item.id) ? '[x]' : '[ ]'}  ${item.title}${item.conditional ? (en ? ' (if relevant)' : ' (bila relevan)') : ''}`,
      size: 11.5, bold: checked.has(item.id), spaceAfter: 1,
    });
    if (item.detail) blocks.push({ kind: 'paragraph', text: item.detail, size: 10, indent: 22, spaceAfter: 7 });
  }
  return blocks;
}
