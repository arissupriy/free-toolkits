// Model data + logika murni cv-ats (Sprint KAR-3, spec §2.3): satu
// profil untuk CV + surat lamaran, 3 template ATS satu kolom + 1
// template visual berlabel bukan-ATS, cek format & kata kunci
// berlabel jujur (pencocokan teks sederhana, BUKAN skor lolos ATS).
//
// Blok A4 dihasilkan untuk fondasi KAR-1 (layoutA4 pratinjau HTML +
// renderA4Pdf ekspor) — satu model layout, pratinjau = PDF.
// Data pribadi tidak pernah meninggalkan perangkat; draf lokal
// ditangani komponen (localStorage free.cv-ats.v1, dapat dihapus).

import { layoutA4, approxMeasure, type A4Block, type A4Color, type A4Page } from './a4.ts';

export { approxMeasure, indonesianDate } from './a4.ts';

export interface CvExperience {
  id: string;
  role: string;
  company: string;
  city: string;
  period: string;
  points: string; // satu poin per baris
}

export interface CvEducation {
  id: string;
  school: string;
  major: string;
  period: string;
  note: string;
}

export interface CvData {
  name: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  link: string;
  summary: string;
  experience: CvExperience[];
  education: CvEducation[];
  skills: string; // dipisah koma
  extra: string; // sertifikasi/bahasa, satu per baris
  letter: {
    position: string;
    company: string;
    companyCity: string;
    source: string;
    date: string; // teks tanggal Indonesia, dapat disunting
    opening: string;
    body: string;
    closing: string;
  };
}

let seq = 0;
export const newId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;

export function emptyCv(): CvData {
  return {
    name: '', headline: '', email: '', phone: '', city: '', link: '', summary: '',
    experience: [{ id: newId(), role: '', company: '', city: '', period: '', points: '' }],
    education: [{ id: newId(), school: '', major: '', period: '', note: '' }],
    skills: '', extra: '',
    letter: { position: '', company: '', companyCity: '', source: '', date: '', opening: '', body: '', closing: '' },
  };
}

/** Contoh terisi yang jelas-jelas contoh (spec §2.3 state kosong). */
export function exampleCv(locale: 'id' | 'en' = 'id'): CvData {
  if (locale === 'en') return {
    name: 'Sari Example Wulandari',
    headline: 'Administration Staff',
    email: 'sari.example@email.com',
    phone: '0812-3456-7890',
    city: 'Yogyakarta',
    link: 'linkedin.com/in/sari-example',
    summary:
      'Administration staff with 3 years of experience managing archives, correspondence, and customer service. Used to daily targets, careful with document details, and quick to learn new systems.',
    experience: [
      {
        id: newId(), role: 'Administration Staff', company: 'PT Contoh Sejahtera', city: 'Yogyakarta',
        period: 'Jan 2023 – Present',
        points:
          'Managed archives of 1,200+ physical and digital documents with a tidy numbering system\n' +
          'Prepared weekly reports with Microsoft Excel (pivot tables and VLOOKUP)\n' +
          'Served 40+ customers per day and resolved complaints warmly',
      },
      {
        id: newId(), role: 'Online Shop Admin', company: 'Toko Contoh Mart', city: 'Sleman',
        period: 'Jun 2021 – Dec 2022',
        points:
          'Processed 60+ orders per day and updated marketplace stock\n' +
          'Replied to customer chats and kept the shop rating above 4.8',
      },
    ],
    education: [
      {
        id: newId(), school: 'SMK Contoh Negeri 1 Yogyakarta', major: 'Office Administration',
        period: '2018 – 2021', note: 'Graduated with an average score of 87; student-council secretary division head.',
      },
    ],
    skills: 'Microsoft Excel, Microsoft Word, Google Sheets, Filing, Customer Service, Office Administration, Basic English',
    extra: 'Office Computer Certificate (example, 2022)\nIndonesian (active), English (basic)',
    letter: {
      position: 'Administration Staff', company: 'PT Contoh Maju Bersama', companyCity: 'Yogyakarta',
      source: 'a job vacancy site', date: '', opening: '', body: '', closing: '',
    },
  };
  return {
    name: 'Sari Contoh Wulandari',
    headline: 'Staf Administrasi',
    email: 'sari.contoh@email.com',
    phone: '0812-3456-7890',
    city: 'Yogyakarta',
    link: 'linkedin.com/in/sari-contoh',
    summary:
      'Staf administrasi dengan pengalaman 3 tahun mengelola arsip, surat-menyurat, dan layanan pelanggan. Terbiasa bekerja dengan target harian, teliti pada detail dokumen, dan cepat mempelajari sistem baru.',
    experience: [
      {
        id: newId(), role: 'Staf Administrasi', company: 'PT Contoh Sejahtera', city: 'Yogyakarta',
        period: 'Jan 2023 – Sekarang',
        points:
          'Mengelola arsip 1.200+ dokumen fisik dan digital dengan sistem penomoran yang rapi\n' +
          'Menyusun laporan mingguan dengan Microsoft Excel (pivot table dan VLOOKUP)\n' +
          'Melayani 40+ pelanggan per hari dan menyelesaikan keluhan dengan ramah',
      },
      {
        id: newId(), role: 'Admin Toko Online', company: 'Toko Contoh Mart', city: 'Sleman',
        period: 'Jun 2021 – Des 2022',
        points:
          'Memproses 60+ pesanan per hari dan memperbarui stok di marketplace\n' +
          'Membalas chat pelanggan dan menjaga rating toko di atas 4,8',
      },
    ],
    education: [
      {
        id: newId(), school: 'SMK Contoh Negeri 1 Yogyakarta', major: 'Administrasi Perkantoran',
        period: '2018 – 2021', note: 'Lulus dengan nilai rata-rata 87; ketua OSIS bidang kesekretariatan.',
      },
    ],
    skills: 'Microsoft Excel, Microsoft Word, Google Sheets, Pengarsipan, Layanan Pelanggan, Administrasi Perkantoran, Bahasa Inggris dasar',
    extra: 'Sertifikat Komputer Perkantoran (contoh, 2022)\nBahasa Indonesia (aktif), Bahasa Inggris (dasar)',
    letter: {
      position: 'Staf Administrasi', company: 'PT Contoh Maju Bersama', companyCity: 'Yogyakarta',
      source: 'situs lowongan kerja', date: '', opening: '', body: '', closing: '',
    },
  };
}

export interface CvTemplate {
  id: string;
  label: string;
  ats: boolean;
  fontFamily: 'helvetica' | 'times';
  margin: number;
  nameSize: number;
  nameAlign: 'left' | 'center';
  sectionUpper: boolean;
  ruleAfterName: boolean;
  accent?: A4Color; // hanya template visual
  note: string;
}

export const CV_TEMPLATES: CvTemplate[] = [
  {
    id: 'klasik', label: 'Klasik', ats: true, fontFamily: 'helvetica', margin: 56.7,
    nameSize: 20, nameAlign: 'left', sectionUpper: true, ruleAfterName: true,
    note: 'Satu kolom, judul bagian kapital, garis pemisah.',
  },
  {
    id: 'ringkas', label: 'Ringkas', ats: true, fontFamily: 'helvetica', margin: 45.4,
    nameSize: 17, nameAlign: 'left', sectionUpper: false, ruleAfterName: false,
    note: 'Margin sempit untuk CV padat satu halaman.',
  },
  {
    id: 'formal', label: 'Formal', ats: true, fontFamily: 'times', margin: 56.7,
    nameSize: 19, nameAlign: 'center', sectionUpper: true, ruleAfterName: true,
    note: 'Serif Times, nama di tengah — gaya lamaran instansi.',
  },
  {
    id: 'visual', label: 'Visual', ats: false, fontFamily: 'helvetica', margin: 56.7,
    nameSize: 22, nameAlign: 'left', sectionUpper: true, ruleAfterName: true,
    accent: [0.012, 0.412, 0.631], // sky-700, sama keluarga gradien tool
    note: 'Aksen warna untuk lamaran kreatif. Bukan untuk ATS.',
  },
];

export const templateById = (id: string): CvTemplate =>
  CV_TEMPLATES.find((t) => t.id === id) ?? CV_TEMPLATES[0];

const clean = (s: string) => s.trim();
const lines = (s: string) => s.split('\n').map(clean).filter(Boolean);
export const skillList = (s: string) => s.split(/[,\n]/).map(clean).filter(Boolean);

function sectionTitle(t: CvTemplate, text: string): A4Block {
  return {
    kind: 'heading', text: t.sectionUpper ? text.toUpperCase() : text,
    size: 11.5, spaceBefore: 13, spaceAfter: 5, color: t.accent,
  };
}

/** Susun blok A4 CV dari data + template (urutan kartu = urutan tampil). */
export function cvToBlocks(data: CvData, t: CvTemplate, locale: 'id' | 'en' = 'id'): A4Block[] {
  const en = locale === 'en';
  const blocks: A4Block[] = [];
  blocks.push({
    kind: 'heading', text: clean(data.name) || (en ? 'Your Name' : 'Nama Kamu'), size: t.nameSize,
    align: t.nameAlign, spaceBefore: 0, spaceAfter: 2, color: t.accent,
  });
  if (clean(data.headline)) {
    blocks.push({ kind: 'paragraph', text: clean(data.headline), size: 11.5, bold: true, align: t.nameAlign, spaceAfter: 3 });
  }
  const contact = [data.city, data.phone, data.email, data.link].map(clean).filter(Boolean).join('  |  ');
  if (contact) blocks.push({ kind: 'paragraph', text: contact, size: 10, align: t.nameAlign, spaceAfter: 4 });
  if (t.ruleAfterName) blocks.push({ kind: 'rule', spaceBefore: 2, spaceAfter: 4, color: t.accent });

  if (clean(data.summary)) {
    blocks.push(sectionTitle(t, en ? 'Summary' : 'Ringkasan'));
    blocks.push({ kind: 'paragraph', text: clean(data.summary), size: 10.5, spaceAfter: 2 });
  }

  const exp = data.experience.filter((e) => clean(e.role) || clean(e.company) || lines(e.points).length);
  if (exp.length) {
    blocks.push(sectionTitle(t, en ? 'Work Experience' : 'Pengalaman Kerja'));
    for (const e of exp) {
      const head = [clean(e.role), clean(e.company)].filter(Boolean).join(' — ');
      if (head) blocks.push({ kind: 'paragraph', text: head, size: 10.5, bold: true, spaceBefore: 6, spaceAfter: 1 });
      const meta = [clean(e.city), clean(e.period)].filter(Boolean).join('  |  ');
      if (meta) blocks.push({ kind: 'paragraph', text: meta, size: 10, spaceAfter: 2 });
      for (const p of lines(e.points)) {
        blocks.push({ kind: 'paragraph', text: `• ${p}`, size: 10.5, indent: 12, spaceAfter: 1 });
      }
    }
  }

  const edu = data.education.filter((e) => clean(e.school) || clean(e.major));
  if (edu.length) {
    blocks.push(sectionTitle(t, en ? 'Education' : 'Pendidikan'));
    for (const e of edu) {
      const head = [clean(e.school), clean(e.major)].filter(Boolean).join(' — ');
      blocks.push({ kind: 'paragraph', text: head, size: 10.5, bold: true, spaceBefore: 6, spaceAfter: 1 });
      if (clean(e.period)) blocks.push({ kind: 'paragraph', text: clean(e.period), size: 10, spaceAfter: 2 });
      if (clean(e.note)) blocks.push({ kind: 'paragraph', text: clean(e.note), size: 10.5, spaceAfter: 1 });
    }
  }

  const skills = skillList(data.skills);
  if (skills.length) {
    blocks.push(sectionTitle(t, en ? 'Skills' : 'Keterampilan'));
    blocks.push({ kind: 'paragraph', text: skills.join('  •  '), size: 10.5, spaceAfter: 2 });
  }

  const extra = lines(data.extra);
  if (extra.length) {
    blocks.push(sectionTitle(t, en ? 'Certifications & Languages' : 'Sertifikasi & Bahasa'));
    for (const x of extra) blocks.push({ kind: 'paragraph', text: `• ${x}`, size: 10.5, indent: 12, spaceAfter: 1 });
  }
  return blocks;
}

/** Paragraf surat lamaran baku dari profil (dapat disunting sesudahnya). */
export function draftLetter(data: CvData, locale: 'id' | 'en' = 'id'): { opening: string; body: string; closing: string } {
  if (locale === 'en') {
    const L = data.letter;
    const pos = clean(L.position) || clean(data.headline) || 'the open position';
    const comp = clean(L.company) || 'your company';
    const src = clean(L.source) ? ` through ${clean(L.source)}` : '';
    const opening =
      `Dear Sir/Madam,\n` +
      `Based on the vacancy information${src}, I would like to apply for the ${pos} position at ${comp}. ` +
      `I am ${clean(data.name) || 'the undersigned'}${clean(data.city) ? `, domiciled in ${clean(data.city)}` : ''}, ` +
      `and through this letter I express my interest and readiness to join.`;
    const topExp = data.experience.find((e) => clean(e.role) && clean(e.company));
    const skills = skillList(data.skills).slice(0, 4).join(', ');
    const body =
      (topExp
        ? `My experience as ${clean(topExp.role)} at ${clean(topExp.company)}${clean(topExp.period) ? ` (${clean(topExp.period)})` : ''} equips me with abilities relevant to this position. `
        : '') +
      (clean(data.summary) ? `${clean(data.summary)} ` : '') +
      (skills ? `My main skills include ${skills}. ` : '') +
      `I am used to working carefully, neatly, and responsibly toward deadlines.`;
    const closing =
      `I sincerely hope to proceed to the next selection stage and explain my qualifications in person. ` +
      `Thank you for your attention.`;
    return { opening, body: body.trim(), closing };
  }
  const L = data.letter;
  const pos = clean(L.position) || clean(data.headline) || 'posisi yang dibuka';
  const comp = clean(L.company) || 'perusahaan Bapak/Ibu';
  const src = clean(L.source) ? ` melalui ${clean(L.source)}` : '';
  const opening =
    `Dengan hormat,\n` +
    `Berdasarkan informasi lowongan${src}, saya bermaksud melamar posisi ${pos} di ${comp}. ` +
    `Saya ${clean(data.name) || 'yang bertanda tangan di bawah ini'}${clean(data.city) ? `, berdomisili di ${clean(data.city)}` : ''}, ` +
    `dan melalui surat ini saya menyampaikan ketertarikan serta kesiapan saya untuk bergabung.`;
  const topExp = data.experience.find((e) => clean(e.role) && clean(e.company));
  const skills = skillList(data.skills).slice(0, 4).join(', ');
  const body =
    (topExp
      ? `Pengalaman saya sebagai ${clean(topExp.role)} di ${clean(topExp.company)}${clean(topExp.period) ? ` (${clean(topExp.period)})` : ''} membekali saya dengan kemampuan yang relevan untuk posisi ini. `
      : '') +
    (clean(data.summary) ? `${clean(data.summary)} ` : '') +
    (skills ? `Keterampilan utama saya meliputi ${skills}. ` : '') +
    `Saya terbiasa bekerja teliti, rapi, dan bertanggung jawab terhadap tenggat.`;
  const closing =
    `Besar harapan saya untuk dapat mengikuti tahap seleksi berikutnya dan menjelaskan kualifikasi saya secara langsung. ` +
    `Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.`;
  return { opening, body: body.trim(), closing };
}

/** Blok A4 surat lamaran; nama & kontak otomatis dari profil CV. */
export function letterToBlocks(data: CvData, t: CvTemplate, locale: 'id' | 'en' = 'id'): A4Block[] {
  const en = locale === 'en';
  const L = data.letter;
  const blocks: A4Block[] = [];
  const cityDate = [clean(data.city), clean(L.date)].filter(Boolean).join(', ');
  if (cityDate) blocks.push({ kind: 'paragraph', text: cityDate, size: 11, align: 'right', spaceAfter: 12 });
  blocks.push({ kind: 'paragraph', text: en ? 'To:' : 'Kepada Yth.', size: 11, spaceAfter: 1 });
  blocks.push({ kind: 'paragraph', text: en ? `Management of ${clean(L.company) || '[Company Name]'}` : `Bapak/Ibu Pimpinan ${clean(L.company) || '[Nama Perusahaan]'}`, size: 11, bold: true, spaceAfter: 1 });
  if (clean(L.companyCity)) blocks.push({ kind: 'paragraph', text: en ? `in ${clean(L.companyCity)}` : `di ${clean(L.companyCity)}`, size: 11, spaceAfter: 1 });
  blocks.push({ kind: 'paragraph', text: en ? `Subject: Job Application — ${clean(L.position) || clean(data.headline) || '[Position]'}` : `Perihal: Lamaran Pekerjaan — ${clean(L.position) || clean(data.headline) || '[Posisi]'}`, size: 11, bold: true, spaceBefore: 10, spaceAfter: 10 });
  const paras = [L.opening, L.body, L.closing].map(clean).filter(Boolean);
  for (const p of paras) blocks.push({ kind: 'paragraph', text: p, size: 11, spaceAfter: 8 });
  blocks.push({ kind: 'paragraph', text: en ? 'Sincerely,' : 'Hormat saya,', size: 11, spaceBefore: 8, spaceAfter: 42 });
  blocks.push({ kind: 'paragraph', text: clean(data.name) || (en ? 'Your Name' : 'Nama Kamu'), size: 11, bold: true, spaceAfter: 1 });
  const contact = [data.phone, data.email].map(clean).filter(Boolean).join('  |  ');
  if (contact) blocks.push({ kind: 'paragraph', text: contact, size: 10, spaceAfter: 0 });
  void t;
  return blocks;
}

/** Seluruh teks CV untuk pencocokan kata kunci. */
export function cvPlainText(data: CvData): string {
  const parts = [data.name, data.headline, data.summary, data.skills, data.extra];
  for (const e of data.experience) parts.push(e.role, e.company, e.points);
  for (const e of data.education) parts.push(e.school, e.major, e.note);
  return parts.join('\n');
}

// Kata henti Indonesia + Inggris umum lowongan — heuristik sederhana.
const STOPWORDS = new Set((
  'yang dan atau di ke dari untuk dengan pada adalah ini itu anda kami kita saya akan dapat memiliki ' +
  'sebagai dalam juga tidak ada telah lebih sangat bagi para oleh karena sehingga agar namun serta ' +
  'pengalaman kerja bekerja tahun minimal maksimal diutamakan mampu bersedia penempatan posisi ' +
  'kualifikasi persyaratan tanggung jawab deskripsi pekerjaan lowongan perusahaan kandidat pelamar ' +
  'the and or of to in for with on at is are you we our will be as an a this that have has from ' +
  'experience years year work working team ability strong good skills skill required requirements ' +
  'job description qualifications responsibilities candidate apply please send cv'
).split(/\s+/));

export interface KeywordMatch { term: string; present: boolean; count: number }

/**
 * Ambil kata kunci kandidat dari teks lowongan (kata isi tersering,
 * bukan kata henti) lalu tandai hadir/hilang di CV. Pencocokan teks
 * sederhana berlabel jujur — bukan penilaian kualitas/ATS mana pun.
 */
export function matchKeywords(jobText: string, cvText: string, limit = 24): KeywordMatch[] {
  const freq = new Map<string, number>();
  for (const raw of jobText.toLowerCase().split(/[^a-z0-9+#.]+/)) {
    const w = raw.replace(/^\.+|\.+$/g, '');
    if (w.length < 3 || STOPWORDS.has(w) || /^\d+$/.test(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const cv = ` ${cvText.toLowerCase()} `;
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([term, count]) => ({ term, count, present: cv.includes(term) }));
}

export interface CvCheck { id: string; label: string; ok: boolean; detail: string }

/** Cek format & kelengkapan — heuristik jujur, bukan skor lolos ATS. */
export function checkCv(data: CvData, t: CvTemplate, pages: number): CvCheck[] {
  const checks: CvCheck[] = [];
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(data.email));
  const phoneOk = clean(data.phone).replace(/\D/g, '').length >= 9;
  checks.push({
    id: 'kontak', label: 'Kontak lengkap (email + nomor HP)', ok: emailOk && phoneOk,
    detail: emailOk && phoneOk ? 'Email dan nomor HP terisi — perekrut bisa menghubungimu.'
      : `Belum lengkap: ${[!emailOk && 'email', !phoneOk && 'nomor HP'].filter(Boolean).join(' & ')} perlu diisi/diperbaiki.`,
  });
  checks.push({
    id: 'format', label: 'Format satu kolom tanpa tabel/gambar', ok: t.ats,
    detail: t.ats ? `Template ${t.label} satu kolom teks asli — mudah dibaca mesin penyaring.`
      : `Template ${t.label} beraksen visual, dilabeli bukan untuk ATS. Pilih Klasik/Ringkas/Formal untuk portal ATS.`,
  });
  const sumLen = clean(data.summary).length;
  checks.push({
    id: 'ringkasan', label: 'Ringkasan profil 1–4 kalimat', ok: sumLen >= 60 && sumLen <= 600,
    detail: sumLen === 0 ? 'Ringkasan kosong — tulis 2–3 kalimat kekuatan utamamu.'
      : sumLen < 60 ? `Ringkasan terlalu pendek (${sumLen} karakter).`
      : sumLen > 600 ? `Ringkasan kepanjangan (${sumLen} karakter) — pangkas ke inti.`
      : `Ringkasan ${sumLen} karakter, pas.`,
  });
  const exp = data.experience.filter((e) => clean(e.role) || clean(e.company));
  const withPoints = exp.filter((e) => lines(e.points).length >= 2).length;
  checks.push({
    id: 'pengalaman', label: 'Pengalaman berisi poin hasil kerja', ok: exp.length > 0 && withPoints === exp.length,
    detail: exp.length === 0 ? 'Belum ada pengalaman — fresh graduate bisa isi magang/organisasi.'
      : withPoints === exp.length ? `${exp.length} pengalaman, semua punya ≥2 poin. Sertakan angka hasil bila ada.`
      : `${exp.length - withPoints} pengalaman belum punya ≥2 poin hasil kerja.`,
  });
  const skills = skillList(data.skills);
  checks.push({
    id: 'keterampilan', label: 'Keterampilan terdaftar (≥4)', ok: skills.length >= 4,
    detail: skills.length >= 4 ? `${skills.length} keterampilan terdaftar.` : `Baru ${skills.length} keterampilan — tambahkan yang relevan dengan lowongan.`,
  });
  checks.push({
    id: 'halaman', label: 'Panjang CV', ok: pages <= 2,
    detail: pages === 1 ? 'Satu halaman — ideal untuk kebanyakan lamaran.'
      : pages === 2 ? 'Dua halaman — wajar untuk pengalaman panjang; satu halaman lebih ringkas untuk fresh graduate.'
      : `${pages} halaman — terlalu panjang, pangkas poin yang kurang relevan.`,
  });
  return checks;
}


/** Layout pratinjau dari model yang sama dengan PDF. */
export function previewPages(blocks: A4Block[], t: CvTemplate): A4Page[] {
  return layoutA4(blocks, { measure: approxMeasure, margin: t.margin, lineHeight: 1.42 });
}

