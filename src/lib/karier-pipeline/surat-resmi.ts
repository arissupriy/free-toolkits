// Model data + logika murni generator-surat-resmi (Sprint KAR-4,
// spec §2.4): 7 jenis surat resmi berbahasa Indonesia baku sebagai
// data terstruktur, formulir adaptif per jenis, blok A4 fondasi
// KAR-1 (pratinjau = PDF teks asli). Template adalah format umum,
// BUKAN nasihat hukum; keabsahan tergantung tanda tangan/meterai
// dan syarat instansi tujuan.
//
// Isi surat tidak pernah diunggah. Draf lokal per jenis ditangani
// komponen (localStorage free.generator-surat-resmi.v1, dapat
// dihapus); gambar tanda tangan TIDAK ikut draf (memori sesi saja).

import { layoutA4, approxMeasure, indonesianDate, type A4Block, type A4Page } from './a4.ts';
import { terbilang, kapitalAwal } from '../finance-pipeline/terbilang.ts';

export { indonesianDate };

export interface SuratField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'number';
  placeholder?: string;
  required?: boolean;
  rows?: number;
  hint?: string;
}

export interface SuratCommon {
  kop: boolean;
  instansi: string;
  alamatInstansi: string;
  kontakInstansi: string;
  nomor: string;
  lampiran: string;
  perihal: string;
  kota: string;
  tanggalISO: string; // yyyy-mm-dd dari pemilih tanggal
  tujuan: string; // "Kepada Yth. ..." (gaya surat)
  pembuka: string;
  penutup: string;
  salamPenutup: string;
  namaPenanda: string;
  jabatanPenanda: string;
  meterai: boolean;
}

export interface SuratSignature {
  src: string; // data-URL PNG untuk pratinjau
  png: Uint8Array; // bytes untuk PDF
  width: number; // pt di lembar
  height: number;
}

type Getter = (key: string) => string;

export interface SuratTemplate {
  id: string;
  label: string;
  short: string;
  /** 'surat' = kop/kepada/perihal; 'judul' = judul tengah (kuasa dll). */
  style: 'surat' | 'judul';
  title: string;
  perihalDefault: string;
  salamDefault: string;
  meteraiDefault: boolean;
  fields: SuratField[];
  example: Record<string, string>;
  exampleCommon: Partial<SuratCommon>;
  body: (v: Getter) => string[];
}

export const FRASA_PEMBUKA = [
  'Dengan hormat,',
  "Assalamu'alaikum warahmatullahi wabarakatuh,",
  'Salam sejahtera,',
];

export const FRASA_PENUTUP = [
  'Demikian surat ini saya buat dengan sebenarnya. Atas perhatian dan kebijaksanaan Bapak/Ibu, saya mengucapkan terima kasih.',
  'Demikian surat ini dibuat untuk dapat dipergunakan sebagaimana mestinya.',
  'Atas perhatian serta kerja sama yang baik, saya mengucapkan terima kasih.',
];

const f = (key: string, label: string, extra: Partial<SuratField> = {}): SuratField =>
  ({ key, label, type: 'text', required: true, ...extra });

const identitas = (rows: [string, string][]): string =>
  rows.map(([label, value]) => `${label} : ${value}`).join('\n');

export const SURAT_TEMPLATES: SuratTemplate[] = [
  {
    id: 'izin-kerja', label: 'Surat Izin Kerja', short: 'Izin tidak masuk kerja',
    style: 'surat', title: 'SURAT IZIN KERJA', perihalDefault: 'Permohonan Izin Tidak Masuk Kerja',
    salamDefault: 'Hormat saya,', meteraiDefault: false,
    fields: [
      f('nama', 'Nama lengkap', { placeholder: 'mis. Budi Santoso' }),
      f('jabatan', 'Jabatan / posisi', { placeholder: 'mis. Staf Administrasi' }),
      f('perusahaan', 'Nama perusahaan', { placeholder: 'mis. PT Contoh Sejahtera' }),
      f('mulai', 'Izin mulai tanggal', { type: 'date' }),
      f('selesai', 'Sampai tanggal', { type: 'date' }),
      f('alasan', 'Alasan izin', { type: 'textarea', rows: 3, placeholder: 'mis. menghadiri acara keluarga di luar kota' }),
      f('pengganti', 'Pekerjaan dialihkan ke (opsional)', { required: false, placeholder: 'mis. rekan satu tim, Sari' }),
    ],
    example: {
      nama: 'Budi Contoh Santoso', jabatan: 'Staf Administrasi', perusahaan: 'PT Contoh Sejahtera',
      mulai: '', selesai: '', alasan: 'menghadiri acara keluarga di luar kota yang tidak dapat ditinggalkan',
      pengganti: 'rekan satu tim saya',
    },
    exampleCommon: { tujuan: 'Pimpinan PT Contoh Sejahtera\ndi tempat', namaPenanda: 'Budi Contoh Santoso', jabatanPenanda: 'Staf Administrasi', kota: 'Jakarta' },
    body: (v) => [
      'Yang bertanda tangan di bawah ini:',
      identitas([['Nama', v('nama')], ['Jabatan', v('jabatan')], ['Perusahaan', v('perusahaan')]]),
      `Dengan ini mengajukan permohonan izin tidak masuk kerja pada tanggal ${v('mulai')} sampai dengan ${v('selesai')} dikarenakan ${v('alasan')}.`,
      v('pengganti') && !v('pengganti').startsWith('[')
        ? `Selama saya izin, pekerjaan yang menjadi tanggung jawab saya akan dialihkan sementara kepada ${v('pengganti')}, dan saya akan menyelesaikan pekerjaan yang tertunda setelah kembali masuk kerja.`
        : 'Saya akan menyelesaikan pekerjaan yang tertunda setelah kembali masuk kerja.',
    ],
  },
  {
    id: 'izin-sekolah', label: 'Surat Izin Sekolah', short: 'Orang tua untuk anak',
    style: 'surat', title: 'SURAT IZIN SEKOLAH', perihalDefault: 'Permohonan Izin Tidak Masuk Sekolah',
    salamDefault: 'Hormat saya,', meteraiDefault: false,
    fields: [
      f('namaOrangTua', 'Nama orang tua / wali', { placeholder: 'mis. Sari Wulandari' }),
      f('namaAnak', 'Nama siswa', { placeholder: 'mis. Andi Pratama' }),
      f('kelas', 'Kelas', { placeholder: 'mis. 5B' }),
      f('sekolah', 'Nama sekolah', { placeholder: 'mis. SDN Contoh 01' }),
      f('tanggalIzin', 'Tanggal izin', { type: 'date' }),
      f('alasan', 'Alasan izin', { type: 'textarea', rows: 3, placeholder: 'mis. sedang sakit demam dan perlu beristirahat di rumah' }),
    ],
    example: {
      namaOrangTua: 'Sari Contoh Wulandari', namaAnak: 'Andi Contoh Pratama', kelas: '5B',
      sekolah: 'SDN Contoh 01', tanggalIzin: '',
      alasan: 'sedang sakit demam dan perlu beristirahat di rumah',
    },
    exampleCommon: { tujuan: 'Bapak/Ibu Wali Kelas 5B\nSDN Contoh 01\ndi tempat', namaPenanda: 'Sari Contoh Wulandari', jabatanPenanda: 'Orang tua/wali siswa', kota: 'Yogyakarta' },
    body: (v) => [
      'Yang bertanda tangan di bawah ini:',
      identitas([['Nama', v('namaOrangTua')], ['Orang tua/wali dari', v('namaAnak')], ['Kelas', v('kelas')], ['Sekolah', v('sekolah')]]),
      `Dengan ini memberitahukan bahwa anak saya tersebut di atas tidak dapat mengikuti kegiatan belajar mengajar pada tanggal ${v('tanggalIzin')} dikarenakan ${v('alasan')}.`,
      'Saya mohon Bapak/Ibu berkenan memberikan izin. Atas perhatian dan pengertian Bapak/Ibu, saya mengucapkan terima kasih.',
    ],
  },
  {
    id: 'kuasa', label: 'Surat Kuasa', short: 'Memberi kuasa ke orang lain',
    style: 'judul', title: 'SURAT KUASA', perihalDefault: 'Surat Kuasa',
    salamDefault: 'Yang memberi kuasa,', meteraiDefault: true,
    fields: [
      f('pemberiNama', 'Nama pemberi kuasa'),
      f('pemberiAlamat', 'Alamat pemberi kuasa', { type: 'textarea', rows: 2 }),
      f('penerimaNama', 'Nama penerima kuasa'),
      f('penerimaAlamat', 'Alamat penerima kuasa', { type: 'textarea', rows: 2 }),
      f('keperluan', 'Keperluan kuasa', { type: 'textarea', rows: 3, placeholder: 'mis. mengambil dokumen kependudukan di kantor kelurahan' }),
      f('nominal', 'Nominal terkait (Rp, opsional)', { type: 'number', required: false, hint: 'Terbilang ditulis otomatis di surat.' }),
      f('berlaku', 'Berlaku sampai (opsional)', { required: false, placeholder: 'mis. keperluan selesai dilaksanakan' }),
    ],
    example: {
      pemberiNama: 'Budi Contoh Santoso', pemberiAlamat: 'Jl. Contoh No. 1, Jakarta',
      penerimaNama: 'Sari Contoh Wulandari', penerimaAlamat: 'Jl. Contoh No. 2, Jakarta',
      keperluan: 'mengambil dokumen kependudukan atas nama saya di kantor kelurahan',
      nominal: '', berlaku: 'keperluan tersebut selesai dilaksanakan',
    },
    exampleCommon: { namaPenanda: 'Budi Contoh Santoso', jabatanPenanda: '', kota: 'Jakarta', meterai: true },
    body: (v) => {
      const nominal = v('nominal');
      const nominalText = nominal && !nominal.startsWith('[')
        ? ` Kuasa ini berkaitan dengan dana sebesar ${nominal}.`
        : '';
      const berlaku = v('berlaku');
      return [
        'Yang bertanda tangan di bawah ini:',
        identitas([['Nama', v('pemberiNama')], ['Alamat', v('pemberiAlamat')]]),
        'Selanjutnya disebut sebagai Pemberi Kuasa, dengan ini memberikan kuasa kepada:',
        identitas([['Nama', v('penerimaNama')], ['Alamat', v('penerimaAlamat')]]),
        `Selanjutnya disebut sebagai Penerima Kuasa, untuk dan atas nama Pemberi Kuasa melakukan keperluan berikut: ${v('keperluan')}.${nominalText}`,
        berlaku && !berlaku.startsWith('[')
          ? `Surat kuasa ini berlaku sejak tanggal ditandatangani sampai dengan ${berlaku}. Segala akibat yang timbul dari pelaksanaan kuasa ini menjadi tanggung jawab Pemberi Kuasa.`
          : 'Segala akibat yang timbul dari pelaksanaan kuasa ini menjadi tanggung jawab Pemberi Kuasa.',
      ];
    },
  },
  {
    id: 'resign', label: 'Surat Resign', short: 'Pengunduran diri karyawan',
    style: 'surat', title: 'SURAT PENGUNDURAN DIRI', perihalDefault: 'Permohonan Pengunduran Diri',
    salamDefault: 'Hormat saya,', meteraiDefault: false,
    fields: [
      f('nama', 'Nama lengkap'),
      f('jabatan', 'Jabatan / posisi'),
      f('perusahaan', 'Nama perusahaan'),
      f('mulaiKerja', 'Bekerja sejak (opsional)', { required: false, placeholder: 'mis. Januari 2022' }),
      f('tanggalEfektif', 'Tanggal efektif resign', { type: 'date' }),
      f('alasan', 'Alasan (opsional, singkat)', { type: 'textarea', rows: 2, required: false, placeholder: 'mis. ingin fokus pada urusan keluarga' }),
    ],
    example: {
      nama: 'Budi Contoh Santoso', jabatan: 'Staf Administrasi', perusahaan: 'PT Contoh Sejahtera',
      mulaiKerja: 'Januari 2022', tanggalEfektif: '', alasan: 'ingin fokus mengurus keluarga',
    },
    exampleCommon: { tujuan: 'Pimpinan PT Contoh Sejahtera\ndi tempat', namaPenanda: 'Budi Contoh Santoso', jabatanPenanda: 'Staf Administrasi', kota: 'Jakarta' },
    body: (v) => {
      const mulai = v('mulaiKerja');
      const alasan = v('alasan');
      return [
        'Yang bertanda tangan di bawah ini:',
        identitas([['Nama', v('nama')], ['Jabatan', v('jabatan')], ['Perusahaan', v('perusahaan')]]),
        `Dengan ini mengajukan permohonan pengunduran diri dari jabatan saya sebagai ${v('jabatan')} di ${v('perusahaan')}${mulai && !mulai.startsWith('[') ? `, tempat saya bekerja sejak ${mulai}` : ''}, terhitung efektif pada tanggal ${v('tanggalEfektif')}.${alasan && !alasan.startsWith('[') ? ` Keputusan ini saya ambil karena ${alasan}.` : ''}`,
        'Saya mengucapkan terima kasih yang sebesar-besarnya atas kesempatan, bimbingan, dan pengalaman berharga yang telah diberikan selama saya bekerja. Saya mohon maaf atas segala kekurangan selama menjalankan tugas, dan saya siap membantu proses serah terima pekerjaan hingga tanggal efektif tersebut.',
      ];
    },
  },
  {
    id: 'cuti', label: 'Surat Cuti', short: 'Permohonan cuti karyawan',
    style: 'surat', title: 'SURAT PERMOHONAN CUTI', perihalDefault: 'Permohonan Cuti',
    salamDefault: 'Hormat saya,', meteraiDefault: false,
    fields: [
      f('nama', 'Nama lengkap'),
      f('jabatan', 'Jabatan / posisi'),
      f('perusahaan', 'Nama perusahaan'),
      f('jenisCuti', 'Jenis cuti', { placeholder: 'mis. cuti tahunan' }),
      f('mulai', 'Cuti mulai tanggal', { type: 'date' }),
      f('selesai', 'Sampai tanggal', { type: 'date' }),
      f('keperluan', 'Keperluan cuti', { type: 'textarea', rows: 2, placeholder: 'mis. pulang kampung dan berkumpul dengan keluarga' }),
      f('pengganti', 'Pekerjaan dialihkan ke (opsional)', { required: false }),
    ],
    example: {
      nama: 'Budi Contoh Santoso', jabatan: 'Staf Administrasi', perusahaan: 'PT Contoh Sejahtera',
      jenisCuti: 'cuti tahunan', mulai: '', selesai: '',
      keperluan: 'pulang kampung dan berkumpul dengan keluarga', pengganti: 'rekan satu tim saya',
    },
    exampleCommon: { tujuan: 'Pimpinan PT Contoh Sejahtera\ndi tempat', namaPenanda: 'Budi Contoh Santoso', jabatanPenanda: 'Staf Administrasi', kota: 'Jakarta' },
    body: (v) => [
      'Yang bertanda tangan di bawah ini:',
      identitas([['Nama', v('nama')], ['Jabatan', v('jabatan')], ['Perusahaan', v('perusahaan')]]),
      `Dengan ini mengajukan permohonan ${v('jenisCuti')} pada tanggal ${v('mulai')} sampai dengan ${v('selesai')} untuk keperluan ${v('keperluan')}.`,
      v('pengganti') && !v('pengganti').startsWith('[')
        ? `Selama cuti, pekerjaan yang menjadi tanggung jawab saya akan dialihkan sementara kepada ${v('pengganti')}. Saya akan kembali masuk kerja seperti biasa setelah masa cuti berakhir.`
        : 'Saya akan kembali masuk kerja seperti biasa setelah masa cuti berakhir.',
    ],
  },
  {
    id: 'keterangan', label: 'Surat Keterangan', short: 'Domisili / usaha / lainnya',
    style: 'judul', title: 'SURAT KETERANGAN', perihalDefault: 'Surat Keterangan',
    salamDefault: 'Yang menerangkan,', meteraiDefault: false,
    fields: [
      f('nama', 'Nama yang diterangkan'),
      f('tempatTanggalLahir', 'Tempat, tanggal lahir (opsional)', { required: false, placeholder: 'mis. Jakarta, 1 Januari 1995' }),
      f('alamat', 'Alamat', { type: 'textarea', rows: 2 }),
      f('isiKeterangan', 'Isi keterangan', { type: 'textarea', rows: 3, placeholder: 'mis. benar berdomisili di alamat tersebut di atas sejak tahun 2020' }),
      f('keperluan', 'Keperluan surat', { placeholder: 'mis. melengkapi berkas administrasi kependudukan' }),
    ],
    example: {
      nama: 'Budi Contoh Santoso', tempatTanggalLahir: 'Jakarta, 1 Januari 1995',
      alamat: 'Jl. Contoh No. 1, RT 001/RW 002, Jakarta',
      isiKeterangan: 'benar berdomisili di alamat tersebut di atas sejak tahun 2020 dan berkelakuan baik selama tinggal di lingkungan kami',
      keperluan: 'melengkapi berkas administrasi kependudukan',
    },
    exampleCommon: {
      kop: true, instansi: 'RT 001 / RW 002 Kelurahan Contoh', alamatInstansi: 'Jl. Contoh Raya, Jakarta',
      namaPenanda: 'H. Contoh Ketua', jabatanPenanda: 'Ketua RT 001', kota: 'Jakarta',
    },
    body: (v) => {
      const ttl = v('tempatTanggalLahir');
      const rows: [string, string][] = [['Nama', v('nama')]];
      if (ttl && !ttl.startsWith('[')) rows.push(['Tempat, tanggal lahir', ttl]);
      rows.push(['Alamat', v('alamat')]);
      return [
        'Yang bertanda tangan di bawah ini menerangkan bahwa:',
        identitas(rows),
        `Adalah benar bahwa yang bersangkutan ${v('isiKeterangan')}.`,
        `Surat keterangan ini dibuat untuk keperluan ${v('keperluan')}, agar dapat dipergunakan sebagaimana mestinya.`,
      ];
    },
  },
  {
    id: 'pernyataan', label: 'Surat Pernyataan', short: 'Pernyataan bermeterai',
    style: 'judul', title: 'SURAT PERNYATAAN', perihalDefault: 'Surat Pernyataan',
    salamDefault: 'Yang membuat pernyataan,', meteraiDefault: true,
    fields: [
      f('nama', 'Nama lengkap'),
      f('alamat', 'Alamat', { type: 'textarea', rows: 2 }),
      f('isiPernyataan', 'Isi pernyataan', { type: 'textarea', rows: 4, placeholder: 'mis. bersedia mematuhi seluruh ketentuan yang berlaku dan menerima sanksi apabila melanggar' }),
      f('nominal', 'Nominal terkait (Rp, opsional)', { type: 'number', required: false, hint: 'Terbilang ditulis otomatis di surat.' }),
      f('saksi', 'Nama saksi (opsional)', { required: false }),
    ],
    example: {
      nama: 'Budi Contoh Santoso', alamat: 'Jl. Contoh No. 1, Jakarta',
      isiPernyataan: 'bersedia mematuhi seluruh ketentuan yang berlaku dan menerima sanksi sesuai peraturan apabila di kemudian hari terbukti melanggar pernyataan ini',
      nominal: '', saksi: '',
    },
    exampleCommon: { namaPenanda: 'Budi Contoh Santoso', jabatanPenanda: '', kota: 'Jakarta', meterai: true },
    body: (v) => {
      const nominal = v('nominal');
      const saksi = v('saksi');
      const paras = [
        'Yang bertanda tangan di bawah ini:',
        identitas([['Nama', v('nama')], ['Alamat', v('alamat')]]),
        `Dengan ini menyatakan dengan sebenarnya bahwa saya ${v('isiPernyataan')}.${nominal && !nominal.startsWith('[') ? ` Pernyataan ini berkaitan dengan dana sebesar ${nominal}.` : ''}`,
        'Demikian surat pernyataan ini saya buat dengan penuh kesadaran dan tanpa paksaan dari pihak mana pun, untuk dapat dipergunakan sebagaimana mestinya.',
      ];
      if (saksi && !saksi.startsWith('[')) paras.push(`Disaksikan oleh: ${saksi}.`);
      return paras;
    },
  },
];

export function templateSurat(id: string): SuratTemplate {
  return SURAT_TEMPLATES.find((t) => t.id === id) ?? SURAT_TEMPLATES[0];
}

export function emptyCommon(t: SuratTemplate): SuratCommon {
  return {
    kop: false, instansi: '', alamatInstansi: '', kontakInstansi: '',
    nomor: '', lampiran: '', perihal: t.perihalDefault,
    kota: '', tanggalISO: '', tujuan: '',
    pembuka: FRASA_PEMBUKA[0], penutup: FRASA_PENUTUP[0],
    salamPenutup: t.salamDefault, namaPenanda: '', jabatanPenanda: '',
    meterai: t.meteraiDefault,
  };
}

export function exampleSurat(t: SuratTemplate): { values: Record<string, string>; common: SuratCommon } {
  const values = { ...t.example };
  // Tanggal contoh = hari ini / besok agar lembar mini galeri hidup.
  const today = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  for (const field of t.fields) {
    if (field.type === 'date' && !values[field.key]) {
      const d = new Date(today);
      d.setDate(d.getDate() + (field.key === 'selesai' ? 3 : 1));
      values[field.key] = iso(d);
    }
  }
  const common = { ...emptyCommon(t), ...t.exampleCommon, tanggalISO: iso(today) };
  return { values, common };
}

/** Format nominal rupiah + terbilang: "Rp10.000.000 (sepuluh juta rupiah)". */
export function formatNominal(raw: string): string {
  const n = Number(String(raw).replace(/[^\d]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return '';
  const grouped = n.toLocaleString('id-ID');
  try {
    return `Rp${grouped} (${terbilang(n)} rupiah)`;
  } catch {
    return `Rp${grouped}`;
  }
}

export interface SuratBuilt {
  blocks: A4Block[];
  plainText: string;
  /** Label field wajib yang masih kosong (disorot lembut, tidak memblokir). */
  missing: string[];
}

export function buildSurat(
  t: SuratTemplate,
  values: Record<string, string>,
  common: SuratCommon,
  signature?: SuratSignature | null,
): SuratBuilt {
  const missing: string[] = [];
  const fieldByKey = new Map(t.fields.map((x) => [x.key, x]));
  const v: Getter = (key) => {
    const field = fieldByKey.get(key);
    const raw = (values[key] ?? '').trim();
    if (!raw) {
      if (field?.required && !missing.includes(field.label)) missing.push(field.label);
      return `[${field?.label ?? key}]`;
    }
    if (field?.type === 'date') {
      const d = new Date(`${raw}T00:00:00`);
      return Number.isNaN(d.getTime()) ? raw : indonesianDate(d);
    }
    if (field?.type === 'number') return formatNominal(raw) || `[${field.label}]`;
    return raw;
  };
  const need = (value: string, label: string) => {
    const raw = value.trim();
    if (!raw) { if (!missing.includes(label)) missing.push(label); return `[${label}]`; }
    return raw;
  };

  const tanggal = common.tanggalISO
    ? indonesianDate(new Date(`${common.tanggalISO}T00:00:00`))
    : indonesianDate(new Date());
  const tempatTanggal = `${need(common.kota, 'Kota')}, ${tanggal}`;

  const blocks: A4Block[] = [];
  const P = (text: string, extra: Partial<Extract<A4Block, { kind: 'paragraph' }>> = {}): A4Block =>
    ({ kind: 'paragraph', text, size: 11.5, spaceAfter: 8, ...extra });

  if (common.kop && (common.instansi.trim() || common.alamatInstansi.trim())) {
    if (common.instansi.trim()) {
      blocks.push({ kind: 'heading', text: common.instansi.trim().toUpperCase(), size: 15, align: 'center', spaceBefore: 0, spaceAfter: 2 });
    }
    const sub = [common.alamatInstansi.trim(), common.kontakInstansi.trim()].filter(Boolean).join(' · ');
    if (sub) blocks.push(P(sub, { size: 9.5, align: 'center', spaceAfter: 2 }));
    blocks.push({ kind: 'rule', spaceBefore: 4, spaceAfter: 12 });
  }

  if (t.style === 'judul') {
    blocks.push({ kind: 'heading', text: t.title, size: 14, align: 'center', spaceBefore: 0, spaceAfter: 2 });
    if (common.nomor.trim()) blocks.push(P(`Nomor: ${common.nomor.trim()}`, { size: 10.5, align: 'center', spaceAfter: 10 }));
    else blocks.push({ kind: 'spacer', height: 6 });
  } else {
    blocks.push(P(tempatTanggal, { align: 'right', spaceAfter: 10 }));
    const meta: string[] = [];
    if (common.nomor.trim()) meta.push(`Nomor : ${common.nomor.trim()}`);
    if (common.lampiran.trim()) meta.push(`Lampiran : ${common.lampiran.trim()}`);
    meta.push(`Perihal : ${need(common.perihal, 'Perihal')}`);
    blocks.push(P(meta.join('\n'), { spaceAfter: 10 }));
    blocks.push(P(`Kepada Yth.\n${need(common.tujuan, 'Tujuan surat')}`, { spaceAfter: 10 }));
    blocks.push(P(common.pembuka, { spaceAfter: 8 }));
  }

  for (const para of t.body(v)) {
    const isIdentitas = para.includes('\n') && para.includes(' : ');
    blocks.push(P(para, isIdentitas
      ? { indent: 18, spaceAfter: 8 }
      : { align: 'justify', spaceAfter: 8 }));
  }

  if (t.style === 'surat') blocks.push(P(common.penutup, { align: 'justify', spaceAfter: 14 }));
  else blocks.push({ kind: 'spacer', height: 8 });

  // Blok penanda tangan rata kanan: tempat-tanggal (gaya judul),
  // salam, gambar tanda tangan / kotak meterai, nama terang.
  if (t.style === 'judul') blocks.push(P(tempatTanggal, { align: 'right', spaceAfter: 2 }));
  blocks.push(P(common.salamPenutup, { align: 'right', spaceAfter: 4 }));
  if (signature) {
    blocks.push({
      kind: 'image', width: signature.width, height: signature.height, align: 'right',
      src: signature.src, png: signature.png, spaceAfter: 2,
      ...(common.meterai ? { sideBoxLabel: 'Meterai\nRp10.000' } : {}),
    });
  } else if (common.meterai) {
    blocks.push({ kind: 'box', width: 86, height: 64, align: 'right', label: 'Meterai\nRp10.000', spaceAfter: 2 });
  } else {
    blocks.push({ kind: 'spacer', height: 52 });
  }
  const nama = need(common.namaPenanda, 'Nama penanda tangan');
  blocks.push(P(`(${nama})`, { align: 'right', bold: true, spaceAfter: 0 }));
  if (common.jabatanPenanda.trim()) {
    blocks.push(P(common.jabatanPenanda.trim(), { align: 'right', size: 10.5, spaceAfter: 0 }));
  }

  const plainText = blocks
    .map((b) => ('text' in b ? b.text : b.kind === 'box' ? `[${b.label.replace('\n', ' ')}]` : ''))
    .filter(Boolean)
    .join('\n\n');
  return { blocks, plainText, missing };
}

/** Layout pratinjau surat (model sama dengan PDF). */
export function previewSurat(blocks: A4Block[]): A4Page[] {
  return layoutA4(blocks, { measure: approxMeasure, lineHeight: 1.5 });
}

export { kapitalAwal };
