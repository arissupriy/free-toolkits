// qris-decoder (TAM-1, spec §5.9.3): parser payload EMVCo TLV +
// CRC16-CCITT tulisan tangan, nol dependensi. Pembaca, bukan
// pembuat: tidak ada fungsi membuat/menerbitkan payload QRIS di
// sini. CRC valid hanya membuktikan payload tidak berubah sejak
// dibuat — bukan bukti merchant resmi/terdaftar (tidak ada
// verifikasi ke database BI/PJSP, zero-backend).

export interface SegmenQris {
  /** Tag EMVCo dua digit, mis. "59". */
  tag: string;
  /** Nama manusiawi tag. */
  nama: string;
  /** Nilai mentah segmen. */
  nilai: string;
  /** Penjelasan satu-dua kalimat untuk ketuk segmen. */
  penjelasan: string;
  /** Kelompok warna segmen di UI. */
  kelompok: 'format' | 'merchant' | 'transaksi' | 'lokasi' | 'tambahan' | 'crc' | 'lain';
  /** Sub-segmen untuk template (26–51, 62, 64). */
  anak?: SegmenQris[];
}

export interface HasilQris {
  /** Payload terlihat seperti EMVCo (tag 00 = "01" dan TLV utuh). */
  emvco: boolean;
  /** GUI merchant account menyebut QRIS. */
  qris: boolean;
  segmen: SegmenQris[];
  /** Kesalahan struktur TLV (kosong = utuh). */
  galat: string[];
  crc: { ada: boolean; valid: boolean; tertulis: string; terhitung: string };
  merchant: string;
  kota: string;
  negara: string;
  mataUang: string;
  /** Nominal tertanam (tag 54), null = pembayar mengisi sendiri. */
  nominal: number | null;
  /** 'statis' (11) | 'dinamis' (12) | '' tak dikenal. */
  jenis: 'statis' | 'dinamis' | '';
  mcc: string;
  gui: string;
  /** Tanda yang patut diperiksa — bukan vonis palsu. */
  peringatan: string[];
}

const NAMA_TAG: Record<string, [string, SegmenQris['kelompok'], string]> = {
  '00': ['Format payload', 'format', 'Penanda format EMVCo. Nilai "01" berarti payload mengikuti spesifikasi EMV QR Code.'],
  '01': ['Metode inisiasi', 'format', '"11" = QR statis (satu kode untuk banyak pembayaran, nominal diisi pembayar). "12" = QR dinamis (dibuat per transaksi, nominal biasanya tertanam).'],
  '52': ['Kategori merchant (MCC)', 'merchant', 'Kode kategori usaha 4 digit (Merchant Category Code), mis. 5411 untuk toko kelontong.'],
  '53': ['Mata uang', 'transaksi', 'Kode mata uang ISO 4217 numerik. 360 = Rupiah (IDR).'],
  '54': ['Nominal transaksi', 'transaksi', 'Nominal yang sudah tertanam di QR. Bila ada, aplikasi pembayaran biasanya mengunci nominal ini — periksa sebelum membayar.'],
  '55': ['Indikator tip', 'transaksi', 'Cara tip/biaya tambahan diminta: tetap, persen, atau diisi pembayar.'],
  '56': ['Tip tetap', 'transaksi', 'Nilai tip tetap yang tertanam.'],
  '57': ['Tip persen', 'transaksi', 'Persen tip yang tertanam.'],
  '58': ['Negara', 'lokasi', 'Kode negara merchant. QRIS Indonesia memakai "ID".'],
  '59': ['Nama merchant', 'merchant', 'Nama merchant yang akan tampil di aplikasi pembayaranmu. Cocokkan dengan nama toko/usaha yang kamu tuju.'],
  '60': ['Kota merchant', 'lokasi', 'Kota merchant terdaftar. Kota yang jauh dari lokasi toko patut ditanyakan.'],
  '61': ['Kode pos', 'lokasi', 'Kode pos merchant terdaftar.'],
  '62': ['Data tambahan', 'tambahan', 'Template data tambahan: nomor tagihan, label toko, terminal, dan sejenisnya.'],
  '63': ['CRC16', 'crc', 'Checksum CRC16-CCITT atas seluruh payload. Cocok = payload tidak berubah sejak dibuat; bukan bukti merchant resmi.'],
  '64': ['Info bahasa merchant', 'merchant', 'Nama merchant dalam bahasa/aksara alternatif.'],
};

const NAMA_SUB_MERCHANT: Record<string, [string, string]> = {
  '00': ['Globally Unique Identifier', 'Identitas skema pembayaran. QRIS memakai "ID.CO.QRIS.WWW".'],
  '01': ['ID acquirer/MPAN', 'Nomor identifikasi acquirer/penyelenggara yang menerbitkan QR ini.'],
  '02': ['ID merchant', 'Nomor identifikasi merchant di penyelenggara.'],
  '03': ['Kriteria merchant', 'Kriteria usaha (mis. UMI/UKM) menurut skema QRIS.'],
};

const NAMA_SUB_TAMBAHAN: Record<string, [string, string]> = {
  '01': ['Nomor tagihan', 'Referensi tagihan yang ikut tercatat.'],
  '02': ['Nomor ponsel', 'Nomor ponsel terkait transaksi.'],
  '03': ['Label toko', 'Label cabang/toko.'],
  '04': ['Nomor loyalitas', 'Nomor program loyalitas.'],
  '05': ['Referensi', 'Referensi transaksi.'],
  '06': ['ID konsumen', 'Identifikasi konsumen.'],
  '07': ['ID terminal', 'Identifikasi terminal/kasir.'],
  '08': ['Tujuan transaksi', 'Tujuan pembayaran yang dicatat.'],
};

/** CRC16-CCITT (poly 0x1021, init 0xFFFF) — checksum EMVCo. */
export function crc16Ccitt(teks: string): string {
  let crc = 0xffff;
  for (let i = 0; i < teks.length; i++) {
    crc ^= teks.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

interface TlvMentah { tag: string; nilai: string; mulai: number }

function uraiTlv(teks: string, galat: string[], konteks: string): TlvMentah[] {
  const out: TlvMentah[] = [];
  let i = 0;
  while (i < teks.length) {
    if (i + 4 > teks.length) {
      galat.push(`${konteks}: sisa "${teks.slice(i)}" terlalu pendek untuk tag+panjang di posisi ${i}.`);
      break;
    }
    const tag = teks.slice(i, i + 2);
    const panjangStr = teks.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(panjangStr)) {
      galat.push(`${konteks}: tag/panjang tidak numerik di posisi ${i} ("${teks.slice(i, i + 4)}").`);
      break;
    }
    const panjang = Number(panjangStr);
    const nilai = teks.slice(i + 4, i + 4 + panjang);
    if (nilai.length < panjang) {
      galat.push(`${konteks}: tag ${tag} menjanjikan ${panjang} karakter tetapi hanya ${nilai.length} tersedia.`);
      break;
    }
    out.push({ tag, nilai, mulai: i });
    i += 4 + panjang;
  }
  return out;
}

function segmenDari(t: TlvMentah, galat: string[]): SegmenQris {
  const n = Number(t.tag);
  if (n >= 26 && n <= 51) {
    const anakGalat: string[] = [];
    const anak = uraiTlv(t.nilai, anakGalat, `Template merchant ${t.tag}`).map((a) => {
      const [nama, penjelasan] = NAMA_SUB_MERCHANT[a.tag]
        ?? [`Sub-tag ${a.tag}`, 'Sub-tag khusus penyelenggara di dalam template merchant.'];
      return { tag: a.tag, nama, nilai: a.nilai, penjelasan, kelompok: 'merchant' as const };
    });
    galat.push(...anakGalat);
    return {
      tag: t.tag, nama: 'Akun merchant', nilai: t.nilai, kelompok: 'merchant',
      penjelasan: 'Template akun merchant: skema (GUI), acquirer, dan ID merchant. Ketuk sub-segmennya untuk rincian.',
      anak,
    };
  }
  if (t.tag === '62' || t.tag === '64') {
    const anakGalat: string[] = [];
    const peta = t.tag === '62' ? NAMA_SUB_TAMBAHAN : {};
    const anak = uraiTlv(t.nilai, anakGalat, `Template ${t.tag}`).map((a) => {
      const [nama, penjelasan] = peta[a.tag]
        ?? [`Sub-tag ${a.tag}`, 'Sub-tag data tambahan dari penyelenggara.'];
      return { tag: a.tag, nama, nilai: a.nilai, penjelasan, kelompok: 'tambahan' as const };
    });
    galat.push(...anakGalat);
    const [nama, kelompok, penjelasan] = NAMA_TAG[t.tag];
    return { tag: t.tag, nama, nilai: t.nilai, penjelasan, kelompok, anak };
  }
  const info = NAMA_TAG[t.tag];
  if (info) return { tag: t.tag, nama: info[0], nilai: t.nilai, penjelasan: info[2], kelompok: info[1] };
  return {
    tag: t.tag, nama: `Tag ${t.tag}`, nilai: t.nilai, kelompok: 'lain',
    penjelasan: 'Tag EMVCo khusus penyelenggara/negara yang tidak kami beri label khusus. Nilainya ditampilkan apa adanya.',
  };
}

/** Urai payload QRIS/EMVCo. Tidak pernah melempar; galat dilaporkan. */
export function uraiQris(payloadMentah: string): HasilQris {
  const payload = payloadMentah.trim();
  const galat: string[] = [];
  const mentah = payload ? uraiTlv(payload, galat, 'Payload') : [];
  const segmen = mentah.map((t) => segmenDari(t, galat));
  const ambil = (tag: string) => mentah.find((t) => t.tag === tag)?.nilai ?? '';

  const emvco = ambil('00') === '01' && mentah.length >= 4 && galat.length === 0;
  let gui = '';
  for (const s of segmen) {
    const sub = s.anak?.find((a) => a.tag === '00');
    if (sub && s.kelompok === 'merchant') { gui = sub.nilai; break; }
  }
  const qris = /qris/i.test(gui);

  const crcTertulis = ambil('63');
  const idxCrc = payload.lastIndexOf('6304');
  const crcTerhitung = idxCrc >= 0 ? crc16Ccitt(payload.slice(0, idxCrc + 4)) : '';
  const crc = {
    ada: crcTertulis.length === 4,
    valid: crcTertulis.length === 4 && crcTertulis.toUpperCase() === crcTerhitung,
    tertulis: crcTertulis.toUpperCase(),
    terhitung: crcTerhitung,
  };

  const nominalStr = ambil('54');
  const nominal = nominalStr && /^\d+(\.\d+)?$/.test(nominalStr) ? Number(nominalStr) : null;
  const jenis = ambil('01') === '11' ? 'statis' : ambil('01') === '12' ? 'dinamis' : '';
  const merchant = ambil('59');
  const kota = ambil('60');
  const negara = ambil('58');
  const mataUang = ambil('53');

  const peringatan: string[] = [];
  if (emvco && !crc.valid) {
    peringatan.push(crc.ada
      ? 'CRC tidak cocok — payload rusak atau diubah setelah dibuat. Jangan bayar sebelum memastikan ke merchant.'
      : 'Payload tanpa CRC yang terbaca — tidak dapat diverifikasi keutuhannya.');
  }
  if (emvco && !qris) {
    peringatan.push(`GUI "${gui || '(kosong)'}" bukan ID.CO.QRIS.WWW — ini payload EMVCo, tetapi bukan QRIS Indonesia.`);
  }
  if (jenis === 'statis' && nominal !== null) {
    peringatan.push('QR statis tetapi nominal sudah tertanam — tidak lazim; pastikan nominalnya memang yang kamu sepakati.');
  }
  if (jenis === 'dinamis' && nominal === null) {
    peringatan.push('QR dinamis tanpa nominal tertanam — nominal akan kamu isi sendiri; periksa kembali sebelum konfirmasi.');
  }
  if (emvco && negara && negara !== 'ID') {
    peringatan.push(`Negara merchant "${negara}", bukan ID.`);
  }
  if (emvco && mataUang && mataUang !== '360') {
    peringatan.push(`Mata uang kode ${mataUang}, bukan 360 (Rupiah).`);
  }
  if (emvco && merchant && merchant.trim().length < 3) {
    peringatan.push('Nama merchant sangat pendek — cocokkan dengan nama usaha yang kamu tuju.');
  }
  if (emvco && /\b(qris|bank|dana|ovo|gopay|shopeepay)\b/i.test(merchant)
    && !/^(pt|cv|ud|toko|warung|kedai|resto|cafe|kafe)\b/i.test(merchant.trim())) {
    peringatan.push('Nama merchant menyerupai nama skema/dompet — modus QRIS palsu sering memakai nama yang mengecoh. Cocokkan dengan nama toko sebenarnya.');
  }
  if (emvco && !kota) peringatan.push('Kota merchant tidak tercantum di payload.');

  return {
    emvco, qris, segmen, galat, crc, merchant, kota, negara, mataUang,
    nominal, jenis, mcc: ambil('52'), gui, peringatan,
  };
}

/** Ringkasan teks untuk disalin/diunduh. */
export function ringkasanQris(h: HasilQris, payload: string): string {
  const rp = h.nominal === null ? 'diisi pembayar'
    : 'Rp' + h.nominal.toLocaleString('id-ID');
  const baris = [
    'Laporan Pembaca Payload QRIS (free-toolkits)',
    `Jenis: ${h.qris ? 'QRIS' : h.emvco ? 'EMVCo bukan QRIS' : 'bukan EMVCo/QRIS'}`,
    `Merchant: ${h.merchant || '(tidak tercantum)'}`,
    `Kota: ${h.kota || '(tidak tercantum)'} · Negara: ${h.negara || '-'}`,
    `Nominal: ${rp} · QR ${h.jenis || 'tak dikenal'}`,
    `CRC16: ${h.crc.valid ? 'valid' : 'TIDAK valid'} (tertulis ${h.crc.tertulis || '-'}, terhitung ${h.crc.terhitung || '-'})`,
    'CRC valid hanya berarti payload utuh — bukan bukti merchant resmi.',
  ];
  if (h.peringatan.length) {
    baris.push('Tanda yang patut diperiksa:', ...h.peringatan.map((p) => `- ${p}`));
  }
  baris.push('', 'Segmen payload:');
  for (const s of h.segmen) {
    baris.push(`[${s.tag}] ${s.nama}: ${s.nilai}`);
    for (const a of s.anak ?? []) baris.push(`  [${s.tag}.${a.tag}] ${a.nama}: ${a.nilai}`);
  }
  baris.push('', `Payload mentah: ${payload.trim()}`);
  return baris.join('\n');
}
