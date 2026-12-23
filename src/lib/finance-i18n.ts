// Penerjemah string mesin kategori Keuangan, Bisnis & Produktivitas
// (English Part 5 chunk B): lib finance-pipeline, dokumen-bisnis,
// kalkulator-bisnis/hidup, dan tambahan-pipeline/qris tetap
// menghasilkan pesan Bahasa Indonesia (dikunci tes unit); komponen
// locale en menerjemahkannya di sisi klien lewat peta eksak +
// templat regex di sini — pola yang sama dengan math-i18n.ts.
// Data khas Indonesia (PPN/PMK, QRIS, terbilang, rupiah, nama
// merchant/dokumen pengguna) tetap data persis; UI/penjelasan
// Inggris menyebutnya jujur. Angka tidak diubah oleh terjemahan.

const EXACT: Record<string, string> = {
  // --- barcode ---
  'Check digit cocok — nomor lengkap valid secara format.':
    'Check digit matches — the full number is format-valid.',
  'ITF memerlukan minimal 2 digit (satu pasangan).':
    'ITF needs at least 2 digits (one pair).',
  'ITF polos tanpa check digit — nomor dirender apa adanya.':
    'Plain ITF without a check digit — the number is rendered as-is.',
  'Untuk opsi check digit, ITF memerlukan minimal 3 digit (2 badan + 1 check).':
    'With the check-digit option, ITF needs at least 3 digits (2 body + 1 check).',
  'Check digit cocok — nomor ITF lengkap valid secara format.':
    'Check digit matches — the full ITF number is format-valid.',
  'Code 128 memerlukan minimal 1 karakter.': 'Code 128 needs at least 1 character.',
  'Semua digit dan genap: code set C memadatkan tiap pasangan digit menjadi satu simbol — barcode lebih pendek.':
    'All digits, even count: code set C packs each digit pair into one symbol — a shorter barcode.',
  'Semua digit: code set C memadatkan pasangan digit; satu digit sisa memakai set B.':
    'All digits: code set C packs digit pairs; one leftover digit uses set B.',
  'Teks ASCII tercetak: code set B (dengan set C otomatis pada deretan digit panjang).':
    'Printable ASCII text: code set B (with automatic set C on long digit runs).',
  'Mengandung karakter kontrol: code set A dilibatkan oleh encoder secara otomatis.':
    'Contains control characters: the encoder brings in code set A automatically.',

  // --- invoice / dokumen ---
  'Invoice ini adalah dokumen komersial, bukan faktur pajak. Faktur pajak yang sah diterbitkan melalui e-Faktur DJP.':
    'This invoice is a commercial document, not an Indonesian tax invoice (faktur pajak). A valid tax invoice is issued through the DJP e-Faktur system.',
  'PPN efektif 11% (DPP nilai lain, PMK 131/2024 — non-mewah)':
    'Indonesian VAT (PPN) effective 11% (other-value tax base/DPP, PMK 131/2024 — non-luxury)',
  'PPN 12% (barang mewah)': 'Indonesian VAT (PPN) 12% (luxury goods)',
  '0% / non-PKP': '0% / non-PKP (not VAT-registered)',
  'Terbilang hanya menerima bilangan finite.': 'Amount-in-words only accepts finite numbers.',
  'Terbilang hanya mengeja bilangan bulat (total rupiah dibulatkan roundIDR lebih dulu).':
    'Amount-in-words only spells integers (the rupiah total is rounded with roundIDR first).',
  'Nilai di luar rentang terbilang (< 10^15); ejaan tidak ditebak.':
    'Value outside the amount-in-words range (< 10^15); the spelling is not guessed.',

  // --- dokumen bisnis: meta jenis ---
  'Penawaran': 'Quotation',
  'Surat Jalan': 'Delivery Note',
  'Dari': 'From',
  'Kepada': 'To',
  'Pemesan': 'Ordered by',
  'Kepada pemasok': 'To supplier',
  'Pengirim': 'Sender',
  'Penerima': 'Recipient',
  'Diajukan oleh': 'Submitted by',
  'Untuk': 'For',
  'Quotation harga untuk calon pelanggan, lengkap masa berlaku.':
    'A price quotation for a prospective customer, complete with a validity period.',
  'Pesanan pembelian resmi ke pemasok/supplier.': 'A formal purchase order to a supplier.',
  'Packing slip pengiriman barang; harga disembunyikan secara default.':
    'A packing slip for a goods shipment; prices are hidden by default.',
  'Rekap pengeluaran operasional untuk penggantian/persetujuan.':
    'A recap of operating expenses for reimbursement/approval.',
  'Nota kredit: pengurang tagihan (retur, koreksi, potongan susulan).':
    'A credit note: a reduction of a bill (returns, corrections, later deductions).',

  // --- scratchpad ---
  'Catatan tanpa judul': 'Untitled note',
  'Penyimpanan perangkat penuh — catatan terakhir belum tersimpan. Ekspor catatan sebagai .md lalu hapus sebagian.':
    'Device storage is full — the latest note was not saved. Export notes as .md, then delete some.',
  'Gagal menyimpan ke perangkat ini — perubahan terakhir belum tersimpan.':
    'Could not save on this device — the latest change was not saved.',

  // --- qris: nama tag + penjelasan + peringatan ---
  'Format payload': 'Payload format',
  'Penanda format EMVCo. Nilai "01" berarti payload mengikuti spesifikasi EMV QR Code.':
    'EMVCo format indicator. The value "01" means the payload follows the EMV QR Code specification.',
  'Metode inisiasi': 'Initiation method',
  '"11" = QR statis (satu kode untuk banyak pembayaran, nominal diisi pembayar). "12" = QR dinamis (dibuat per transaksi, nominal biasanya tertanam).':
    '"11" = static QR (one code for many payments, amount entered by the payer). "12" = dynamic QR (made per transaction, amount usually embedded).',
  'Kategori merchant (MCC)': 'Merchant category (MCC)',
  'Kode kategori usaha 4 digit (Merchant Category Code), mis. 5411 untuk toko kelontong.':
    'A 4-digit business category code (Merchant Category Code), e.g. 5411 for grocery stores.',
  'Mata uang': 'Currency',
  'Kode mata uang ISO 4217 numerik. 360 = Rupiah (IDR).': 'Numeric ISO 4217 currency code. 360 = Rupiah (IDR).',
  'Nominal transaksi': 'Transaction amount',
  'Nominal yang sudah tertanam di QR. Bila ada, aplikasi pembayaran biasanya mengunci nominal ini — periksa sebelum membayar.':
    'The amount already embedded in the QR. When present, payment apps usually lock this amount — check it before paying.',
  'Indikator tip': 'Tip indicator',
  'Cara tip/biaya tambahan diminta: tetap, persen, atau diisi pembayar.':
    'How a tip/extra fee is requested: fixed, percent, or entered by the payer.',
  'Tip tetap': 'Fixed tip',
  'Nilai tip tetap yang tertanam.': 'The embedded fixed tip value.',
  'Tip persen': 'Percent tip',
  'Persen tip yang tertanam.': 'The embedded tip percent.',
  'Negara': 'Country',
  'Kode negara merchant. QRIS Indonesia memakai "ID".': 'Merchant country code. Indonesian QRIS uses "ID".',
  'Nama merchant': 'Merchant name',
  'Nama merchant yang akan tampil di aplikasi pembayaranmu. Cocokkan dengan nama toko/usaha yang kamu tuju.':
    'The merchant name that will appear in your payment app. Match it against the shop/business you intend to pay.',
  'Kota merchant': 'Merchant city',
  'Kota merchant terdaftar. Kota yang jauh dari lokasi toko patut ditanyakan.':
    'The registered merchant city. A city far from the shop’s location is worth questioning.',
  'Kode pos': 'Postal code',
  'Kode pos merchant terdaftar.': 'The registered merchant postal code.',
  'Data tambahan': 'Additional data',
  'Template data tambahan: nomor tagihan, label toko, terminal, dan sejenisnya.':
    'Additional data template: bill number, store label, terminal, and similar.',
  'Checksum CRC16-CCITT atas seluruh payload. Cocok = payload tidak berubah sejak dibuat; bukan bukti merchant resmi.':
    'CRC16-CCITT checksum over the whole payload. A match = the payload is unchanged since creation; not proof of an official merchant.',
  'Info bahasa merchant': 'Merchant language info',
  'Nama merchant dalam bahasa/aksara alternatif.': 'Merchant name in an alternative language/script.',
  'Identitas skema pembayaran. QRIS memakai "ID.CO.QRIS.WWW".':
    'Payment scheme identity. QRIS uses "ID.CO.QRIS.WWW".',
  'ID acquirer/MPAN': 'Acquirer ID / MPAN',
  'Nomor identifikasi acquirer/penyelenggara yang menerbitkan QR ini.':
    'Identification number of the acquirer/provider that issued this QR.',
  'ID merchant': 'Merchant ID',
  'Nomor identifikasi merchant di penyelenggara.': 'The merchant’s identification number at the provider.',
  'Kriteria merchant': 'Merchant criteria',
  'Kriteria usaha (mis. UMI/UKM) menurut skema QRIS.':
    'Business criteria (e.g. UMI/UKM micro/small business) under the QRIS scheme.',
  'Nomor tagihan': 'Bill number',
  'Referensi tagihan yang ikut tercatat.': 'The bill reference recorded with the transaction.',
  'Nomor ponsel': 'Mobile number',
  'Nomor ponsel terkait transaksi.': 'The mobile number tied to the transaction.',
  'Label toko': 'Store label',
  'Label cabang/toko.': 'Branch/store label.',
  'Nomor loyalitas': 'Loyalty number',
  'Nomor program loyalitas.': 'Loyalty program number.',
  'Referensi': 'Reference',
  'Referensi transaksi.': 'Transaction reference.',
  'ID konsumen': 'Consumer ID',
  'Identifikasi konsumen.': 'Consumer identification.',
  'ID terminal': 'Terminal ID',
  'Identifikasi terminal/kasir.': 'Terminal/cashier identification.',
  'Tujuan transaksi': 'Purpose of transaction',
  'Tujuan pembayaran yang dicatat.': 'The recorded payment purpose.',
  'Sub-tag khusus penyelenggara di dalam template merchant.':
    'A provider-specific sub-tag inside the merchant template.',
  'Sub-tag data tambahan dari penyelenggara.': 'A provider additional-data sub-tag.',
  'Akun merchant': 'Merchant account',
  'Template akun merchant: skema (GUI), acquirer, dan ID merchant. Ketuk sub-segmennya untuk rincian.':
    'Merchant account template: scheme (GUI), acquirer, and merchant ID. Tap its sub-segments for detail.',
  'Tag EMVCo khusus penyelenggara/negara yang tidak kami beri label khusus. Nilainya ditampilkan apa adanya.':
    'A provider/country-specific EMVCo tag we do not label specially. Its value is shown as-is.',
  'CRC tidak cocok — payload rusak atau diubah setelah dibuat. Jangan bayar sebelum memastikan ke merchant.':
    'CRC mismatch — the payload is damaged or was altered after creation. Do not pay before confirming with the merchant.',
  'Payload tanpa CRC yang terbaca — tidak dapat diverifikasi keutuhannya.':
    'Payload with no readable CRC — its integrity cannot be verified.',
  'QR statis tetapi nominal sudah tertanam — tidak lazim; pastikan nominalnya memang yang kamu sepakati.':
    'Static QR but an amount is already embedded — unusual; make sure the amount is really what you agreed.',
  'QR dinamis tanpa nominal tertanam — nominal akan kamu isi sendiri; periksa kembali sebelum konfirmasi.':
    'Dynamic QR with no embedded amount — you will enter the amount yourself; double-check before confirming.',
  'Nama merchant sangat pendek — cocokkan dengan nama usaha yang kamu tuju.':
    'The merchant name is very short — match it against the business you intend to pay.',
  'Nama merchant menyerupai nama skema/dompet — modus QRIS palsu sering memakai nama yang mengecoh. Cocokkan dengan nama toko sebenarnya.':
    'The merchant name resembles a scheme/wallet name — fake-QRIS scams often use deceptive names. Match it against the real shop name.',
  'Kota merchant tidak tercantum di payload.': 'The merchant city is not listed in the payload.',
  'Laporan Pembaca Payload QRIS (free-toolkits)': 'QRIS Payload Reader Report (free-toolkits)',
  'CRC valid hanya berarti payload utuh — bukan bukti merchant resmi.':
    'A valid CRC only means the payload is intact — not proof of an official merchant.',
  'Tanda yang patut diperiksa:': 'Flags worth inspecting:',
  'Segmen payload:': 'Payload segments:',
  'statis': 'static',
  'dinamis': 'dynamic',

  // --- kalkulator hidup: kategori BMI ---
  'Kurus': 'Underweight',
  'Gemuk': 'Overweight',
  'Obesitas': 'Obese',
};

const TEMPLATES: Array<[RegExp, (...g: string[]) => string]> = [
  // barcode
  [/^Karakter "(.+)" pada posisi (\d+) bukan digit — simbologi ini hanya menerima angka 0–9\.$/,
    (c, i) => `Character "${c}" at position ${i} is not a digit — this symbology only accepts digits 0–9.`],
  [/^Check digit (\d) dihitung dari (\d+) digit badan dan ditambahkan — nomor lengkapnya (.+)\.$/,
    (check, body, full) => `Check digit ${check} was computed from the ${body}-digit body and appended — the full number is ${full}.`],
  [/^Check digit tidak cocok: digit terakhir yang kamu berikan (\d), yang benar menurut perhitungan GS1 adalah (\d)\. Barcode tidak digambar agar nomor yang salah tidak beredar\.$/,
    (given, expected) => `Check digit mismatch: the last digit you gave is ${given}, but the GS1 calculation says ${expected}. The barcode is not drawn, so a wrong number does not circulate.`],
  [/^Check digit tidak cocok: digit terakhir yang kamu berikan (\d), yang benar menurut perhitungan GS1 adalah (\d)\.$/,
    (given, expected) => `Check digit mismatch: the last digit you gave is ${given}, but the GS1 calculation says ${expected}.`],
  [/^(.+) menerima (\d+) digit \(check digit dihitung tool\) atau (\d+) digit lengkap — kamu memasukkan (\d+) digit\.$/,
    (name, body, full, got) => `${name} takes ${body} digits (the tool computes the check digit) or the full ${full} digits — you entered ${got} digits.`],
  [/^ITF mengkode digit berpasangan — panjang harus genap, kamu memasukkan (\d+) digit\. Tambahkan satu digit, atau nyalakan opsi check digit agar digit terakhir dihitung tool\.$/,
    (n) => `ITF encodes digits in pairs — the length must be even, and you entered ${n} digits. Add one digit, or turn on the check-digit option so the tool computes the last digit.`],
  [/^Check digit GS1 (\d) dihitung dan ditambahkan agar total panjang genap \((\d+) digit\)\.$/,
    (check, total) => `GS1 check digit ${check} was computed and appended to make the total length even (${total} digits).`],
  [/^Karakter "(.+)" pada posisi (\d+) berada di luar ASCII — Code 128 hanya mengkode karakter ASCII \(0–127\)\. Ganti dengan padanan ASCII-nya\.$/,
    (c, i) => `Character "${c}" at position ${i} is outside ASCII — Code 128 only encodes ASCII characters (0–127). Replace it with its ASCII equivalent.`],
  // qris
  [/^GUI "(.+)" bukan ID\.CO\.QRIS\.WWW — ini payload EMVCo, tetapi bukan QRIS Indonesia\.$/,
    (gui) => `GUI "${gui === '(kosong)' ? '(empty)' : gui}" is not ID.CO.QRIS.WWW — this is an EMVCo payload, but not Indonesian QRIS.`],
  [/^Negara merchant "(.+)", bukan ID\.$/, (c) => `Merchant country "${c}", not ID.`],
  [/^Mata uang kode (.+), bukan 360 \(Rupiah\)\.$/, (c) => `Currency code ${c}, not 360 (Rupiah).`],
  [/^(.+): sisa "(.+)" terlalu pendek untuk tag\+panjang di posisi (\d+)\.$/,
    (ctx, rest, i) => `${ctx.replace('Template merchant', 'Merchant template')}: remainder "${rest}" is too short for tag+length at position ${i}.`],
  [/^(.+): tag\/panjang tidak numerik di posisi (\d+) \("(.+)"\)\.$/,
    (ctx, i, v) => `${ctx.replace('Template merchant', 'Merchant template')}: non-numeric tag/length at position ${i} ("${v}").`],
  [/^(.+): tag (\d+) menjanjikan (\d+) karakter tetapi hanya (\d+) tersedia\.$/,
    (ctx, tag, want, got) => `${ctx.replace('Template merchant', 'Merchant template')}: tag ${tag} promises ${want} characters but only ${got} are available.`],
  [/^Sub-tag (\d+)$/, (t) => `Sub-tag ${t}`],
  [/^Jenis: (.+)$/, (v) => `Type: ${v === 'QRIS' ? 'QRIS' : v === 'EMVCo bukan QRIS' ? 'EMVCo, not QRIS' : 'not EMVCo/QRIS'}`],
  [/^Merchant: (.+)$/, (v) => `Merchant: ${v === '(tidak tercantum)' ? '(not listed)' : v}`],
  [/^Kota: (.+) · Negara: (.+)$/, (k, n) => `City: ${k === '(tidak tercantum)' ? '(not listed)' : k} · Country: ${n}`],
  [/^Nominal: (.+) · QR (.+)$/, (v, j) => `Amount: ${v === 'diisi pembayar' ? 'entered by payer' : v} · ${j === 'tak dikenal' ? 'unknown' : EXACT[j] ?? j} QR`],
  [/^CRC16: (.+) \(tertulis (.+), terhitung (.+)\)$/,
    (v, w, c) => `CRC16: ${v === 'valid' ? 'valid' : 'NOT valid'} (written ${w}, computed ${c})`],
  [/^Payload mentah: (.+)$/, (v) => `Raw payload: ${v}`],
  [/^(\s*)\[([\d.]+)\] (.+): (.*)$/, (sp, tag, nama, nilai) => `${sp}[${tag}] ${EXACT[nama] ?? nama}: ${nilai}`],
];

/** Terjemahkan satu string mesin keuangan ke Inggris (locale en saja). */
export function translateFinance(text: string): string {
  if (!text) return text;
  if (text.includes('\n')) return text.split('\n').map((line) => translateFinance(line)).join('\n');
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  return text;
}

const MONTHS_ID_EN: Record<string, string> = {
  Januari: 'January', Februari: 'February', Maret: 'March', April: 'April',
  Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August',
  September: 'September', Oktober: 'October', November: 'November', Desember: 'December',
};

// Label dokumen cetak (invoice/kwitansi + dokumen bisnis UMKM) yang
// dibangun lib sebagai HTML Bahasa Indonesia. Penggantian berjangkar
// konteks tag/prefiks agar isi pengguna (nama, deskripsi, catatan)
// tidak ikut berubah; terbilang tetap ejaan Bahasa Indonesia dan
// hanya labelnya yang menjelaskan dalam Inggris.
const HTML_REPLACEMENTS: Array<[string, string]> = [
  ['<html lang="id">', '<html lang="en">'],
  ['<title>Kwitansi ', '<title>Receipt '],
  ['>BELUM LUNAS<', '>UNPAID<'],
  ['>KWITANSI<', '>RECEIPT<'],
  ['>SURAT PENAWARAN<', '>QUOTATION<'],
  ['>SURAT JALAN<', '>DELIVERY NOTE<'],
  ['>LAPORAN PENGELUARAN<', '>EXPENSE REPORT<'],
  ['<p class="inv-number">Nomor: ', '<p class="inv-number">Number: '],
  ['<p class="db-number">Nomor: ', '<p class="db-number">Number: '],
  ['<h3>Diterima dari</h3>', '<h3>Received from</h3>'],
  ['<h3>Ditagihkan kepada</h3>', '<h3>Billed to</h3>'],
  ['<h3>Pembayaran</h3><p>Tanggal: ', '<h3>Payment</h3><p>Date: '],
  ['<h3>Tanggal</h3><p>Terbit: ', '<h3>Dates</h3><p>Issued: '],
  ['\nJatuh tempo: ', '\nDue: '],
  ['\nMetode: ', '\nMethod: '],
  ['<p>Untuk pembayaran: ', '<p>For payment of: '],
  ['<h3>Catatan</h3>', '<h3>Notes</h3>'],
  ['<h3>Info pembayaran</h3>', '<h3>Payment information</h3>'],
  ['<h3>Syarat &amp; ketentuan</h3>', '<h3>Terms &amp; conditions</h3>'],
  ['>Deskripsi<', '>Description<'],
  ['>Harga satuan<', '>Unit price<'],
  ['>Jumlah<', '>Amount<'],
  ['<td>Diskon</td>', '<td>Discount</td>'],
  ['<td>DPP (Dasar Pengenaan Pajak)</td>', '<td>Tax base (DPP)</td>'],
  ['<td>Subtotal</td>', '<td>Subtotal</td>'],
  ['<td>Ongkos kirim</td>', '<td>Shipping</td>'],
  ['<td>Total kredit</td>', '<td>Total credit</td>'],
  ['>Terbilang: # ', '>Amount in words (Indonesian terbilang): # '],
  ['>Terbilang: (total di luar rentang ejaan terbilang)<',
    '>Amount in words: (total outside the terbilang spelling range)<'],
  ['(di luar rentang terbilang) #', '(outside the terbilang range) #'],
  ['<p><strong>Total kuantitas: ', '<p><strong>Total quantity: '],
  [' — harga sengaja tidak ditampilkan pada dokumen ini.</p>',
    ' — prices are deliberately not shown on this document.</p>'],
  ['(nama &amp; tanda tangan)', '(name &amp; signature)'],
  ['(nama & tanda tangan)', '(name & signature)'],
  [' · Referensi: ', ' · Reference: '],
  ['<h3>Kepada pemasok</h3>', '<h3>To supplier</h3>'],
  ['<h3>Penerima</h3>', '<h3>Recipient</h3>'],
  ['<h3>Kepada</h3>', '<h3>To</h3>'],
  ['<h3>Untuk</h3>', '<h3>For</h3>'],
  ['<div><h3>Tanggal</h3><p>Terbit: ', '<div><h3>Dates</h3><p>Issued: '],
  ['\nBerlaku hingga: ', '\nValid until: '],
  ['\nKirim diminta: ', '\nRequested delivery: '],
  ['\nPeriode: ', '\nPeriod: '],
  ['\nTanggal kirim: ', '\nDelivery date: '],
  ['\nTanggal kredit: ', '\nCredit date: '],
  ['<td>DPP</td>', '<td>Tax base (DPP)</td>'],
  ['>Hormat kami,<', '>Sincerely,<'],
  ['>Disetujui pelanggan,<', '>Approved by customer,<'],
  ['>Pemesan,<', '>Ordered by,<'],
  ['>Dikonfirmasi pemasok,<', '>Confirmed by supplier,<'],
  ['>Pengirim,<', '>Sender,<'],
  ['>Penerima,<', '>Recipient,<'],
  ['>Diajukan oleh,<', '>Submitted by,<'],
  ['>Pengaju,<', '>Submitted by,<'],
  ['>Disetujui,<', '>Approved,<'],
  ['>Diterima pelanggan,<', '>Received by customer,<'],
  ['Dokumen komersial yang dibuat lokal di perangkat pengguna — bukan faktur pajak. PPN adalah tarif yang diisi pengguna; ongkos kirim ditambahkan setelah PPN dan bukan bagian DPP dalam model dokumen ini.',
    'A commercial document made locally on the user’s device — not an Indonesian tax invoice (faktur pajak). Indonesian VAT (PPN) is a rate entered by the user; shipping is added after VAT and is not part of the tax base (DPP) in this document model.'],
  ['<title>SURAT PENAWARAN ', '<title>QUOTATION '],
  ['<title>SURAT JALAN ', '<title>DELIVERY NOTE '],
  ['<title>LAPORAN PENGELUARAN ', '<title>EXPENSE REPORT '],
];

/** Terjemahkan label dokumen cetak keuangan ke Inggris (locale en). */
export function translateFinanceHtml(html: string): string {
  let out = html;
  for (const [id, en] of HTML_REPLACEMENTS) out = out.split(id).join(en);
  // Pernyataan bukan-faktur-pajak + label preset PPN (string mesin persis).
  for (const key of Object.keys(EXACT)) {
    if (key.length > 24 && out.includes(key)) out = out.split(key).join(EXACT[key]);
  }
  out = out
    .replace(/Diskon ([\d.,]+)%/g, 'Discount $1%')
    .replace(/<td>PPN ([\d.,]+)%<\/td>/g, '<td>Indonesian VAT (PPN) $1%</td>')
    .replace(/ dkk\. \((\d+) item\)/g, ' etc. ($1 items)')
    .replace(/<p class="inv-seller">Penjual<\/p>/g, '<p class="inv-seller">Seller</p>')
    .replace(
      /\b(\d{1,2}) (Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember) (\d{4})\b/g,
      (_m, d: string, mon: string, y: string) => `${MONTHS_ID_EN[mon]} ${d}, ${y}`,
    );
  return out;
}
