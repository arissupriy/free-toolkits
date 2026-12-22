// Engine pdf-lib TAM-11 (Fase 6): contoh fiktif kedua
// tool (tabel bergaris/tanpa garis; formulir AcroForm
// teks/centang/radio/pilihan + halaman rotasi), baca
// field AcroForm, dan terapkan edit overlay + isi
// formulir. Di-import DINAMIS oleh komponen — chunk
// pdf-lib hanya di halaman pemakai. Berjalan identik
// di browser dan Node (unit test bukti).
//
// DISIPLIN EDIT: dokumen asli dimuat dan disimpan
// kembali — anotasi, metadata (judul/penulis/dll.), dan
// field formulir asli DIPERTAHANKAN; elemen baru adalah
// lapisan overlay di atas isi lama. Teks lama tidak
// diubah/dihapus/di-reflow; menutup teks dengan kotak
// putih TIDAK menghapusnya (redaksi-pdf untuk itu).
// Tanda tangan adalah gambar tempel, bukan TTE PSrE.
import {
  PDFCheckBox, PDFDocument, PDFDropdown, PDFOptionList,
  LineCapStyle, PDFRadioGroup, PDFTextField, StandardFonts,
  degrees, rgb,
  type PDFFont, type PDFPage,
} from 'pdf-lib';
import { PdfJobError } from '../pdf-pipeline/types.ts';
import { saringWinAnsi } from './pdf-tam9.ts';
import {
  kotakFraksiDariRectUser, normalisasiRotasi, rectTampilDariFraksi,
  titikUserDariTampil, warnaRgb,
  type CropBox, type ElemenEdit, type FieldFormulir,
  type FontEdit, type NilaiFormulir,
} from './pdf-tam11.ts';

function isEncryptedError(e: unknown): boolean {
  const name = (e as { name?: string })?.name ?? '';
  const msg = e instanceof Error ? e.message : String(e);
  return /encrypt/i.test(name) || /encrypt/i.test(msg);
}

async function loadPdf(
  data: ArrayBuffer, label: string, locale: 'id' | 'en' = 'id',
): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(data.slice(0));
  } catch (e) {
    if (isEncryptedError(e)) {
      throw new PdfJobError('PASSWORD_REQUIRED', locale === 'en'
        ? `${label} is password-protected/encrypted. Open it first with the Unlock PDF tool, then try again here.`
        : `${label} dilindungi sandi/terenkripsi. Buka dulu dengan tool Unlock PDF, lalu coba lagi di sini.`);
    }
    throw new PdfJobError('INVALID_PDF', locale === 'en'
      ? `${label} is not a valid PDF or is damaged.`
      : `${label} bukan PDF yang valid atau rusak.`);
  }
}

const toBuffer = (u8: Uint8Array): ArrayBuffer =>
  u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

function cropDariHalaman(page: PDFPage): CropBox {
  const cb = page.getCropBox();
  return { x: cb.x, y: cb.y, lebar: cb.width, tinggi: cb.height };
}

// ---- Baca AcroForm ----

/**
 * Daftar field AcroForm + kotak widget fraksi tampilan
 * per halaman. PDF tanpa formulir -> array kosong
 * (dinyatakan apa adanya di UI, bukan error).
 */
export async function bacaFormulirPdf(
  data: ArrayBuffer, nama = 'PDF', locale: 'id' | 'en' = 'id',
): Promise<FieldFormulir[]> {
  const doc = await loadPdf(data, nama, locale);
  const halaman = doc.getPages();
  const indeksRef = new Map(halaman.map((p, i) => [String(p.ref), i + 1]));
  const hasil: FieldFormulir[] = [];
  for (const field of doc.getForm().getFields()) {
    let jenis: FieldFormulir['jenis'] = 'lain';
    let nilai: string | boolean = '';
    let opsi: string[] = [];
    if (field instanceof PDFTextField) {
      jenis = 'teks';
      nilai = field.getText() ?? '';
    } else if (field instanceof PDFCheckBox) {
      jenis = 'centang';
      nilai = field.isChecked();
    } else if (field instanceof PDFRadioGroup) {
      jenis = 'radio';
      opsi = field.getOptions();
      nilai = field.getSelected() ?? '';
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      jenis = 'pilihan';
      opsi = field.getOptions();
      nilai = field.getSelected()[0] ?? '';
    }
    const widget: FieldFormulir['widget'] = [];
    for (const w of field.acroField.getWidgets()) {
      const ref = w.P();
      const nomor = ref ? indeksRef.get(String(ref)) : undefined;
      if (!nomor) continue;
      const page = halaman[nomor - 1];
      widget.push({
        halaman: nomor,
        kotak: kotakFraksiDariRectUser(
          w.getRectangle(), cropDariHalaman(page),
          page.getRotation().angle),
      });
    }
    hasil.push({ nama: field.getName(), jenis, nilai, opsi, widget });
  }
  return hasil;
}

// ---- Terapkan edit ----

const FONT_STANDAR: Record<FontEdit, StandardFonts> = {
  helvetica: StandardFonts.Helvetica,
  'helvetica-bold': StandardFonts.HelveticaBold,
  times: StandardFonts.TimesRoman,
  courier: StandardFonts.Courier,
};

export interface HasilEdit {
  buffer: ArrayBuffer;
  halaman: number;
  elemen: number;
  fieldDiisi: number;
}

/**
 * Isi formulir + gambar elemen overlay ke salinan PDF.
 * `gambar` memetakan id elemen gambar -> bytes PNG/JPG.
 * `ratakan` true: field formulir diratakan jadi isi
 * statis (tidak bisa diisi ulang); bawaan false =
 * formulir tetap bisa diisi ulang di pembaca PDF.
 */
export async function terapkanEditPdf(
  data: ArrayBuffer, nama: string, elemen: ElemenEdit[],
  gambar: Map<number, Uint8Array>, nilaiForm: NilaiFormulir,
  ratakan = false, locale: 'id' | 'en' = 'id',
): Promise<HasilEdit> {
  const doc = await loadPdf(data, nama, locale);
  const halaman = doc.getPages();
  const form = doc.getForm();
  let fieldDiisi = 0;
  for (const field of form.getFields()) {
    const nilai = nilaiForm[field.getName()];
    if (nilai === undefined) continue;
    try {
      if (field instanceof PDFTextField && typeof nilai === 'string') {
        field.setText(saringWinAnsi(nilai));
        fieldDiisi++;
      } else if (field instanceof PDFCheckBox && typeof nilai === 'boolean') {
        if (nilai) field.check(); else field.uncheck();
        fieldDiisi++;
      } else if (field instanceof PDFRadioGroup
        && typeof nilai === 'string' && nilai) {
        field.select(nilai);
        fieldDiisi++;
      } else if ((field instanceof PDFDropdown
        || field instanceof PDFOptionList)
        && typeof nilai === 'string' && nilai) {
        field.select(nilai);
        fieldDiisi++;
      }
    } catch {
      // Field terkunci/format khusus: lewati satu field,
      // jangan gagalkan seluruh dokumen.
    }
  }
  if (fieldDiisi) {
    try {
      const fontForm = await doc.embedFont(StandardFonts.Helvetica);
      form.updateFieldAppearances(fontForm);
    } catch { /* penampilan lama dipertahankan */ }
  }
  if (ratakan && form.getFields().length) {
    try { form.flatten(); } catch { /* tetap interaktif */ }
  }

  const fontCache = new Map<FontEdit, PDFFont>();
  const fontUntuk = async (f: FontEdit): Promise<PDFFont> => {
    let font = fontCache.get(f);
    if (!font) {
      font = await doc.embedFont(FONT_STANDAR[f]);
      fontCache.set(f, font);
    }
    return font;
  };

  for (const e of elemen) {
    const page = halaman[e.halaman - 1];
    if (!page) continue;
    const crop = cropDariHalaman(page);
    const rotasi = normalisasiRotasi(page.getRotation().angle);
    const rect = rectTampilDariFraksi(e.kotak, crop, rotasi);
    const user = (dx: number, dy: number) =>
      titikUserDariTampil(dx, dy, crop, rotasi);
    if (e.jenis === 'teks') {
      const font = await fontUntuk(e.font);
      const c = warnaRgb(e.warna);
      const baris = e.teks.split('\n');
      baris.forEach((teksBaris, i) => {
        const bersih = saringWinAnsi(teksBaris);
        if (!bersih) return;
        const asal = user(rect.x, rect.y + e.ukuranPt * 0.88
          + i * e.ukuranPt * 1.28);
        page.drawText(bersih, {
          x: asal.x, y: asal.y, size: e.ukuranPt, font,
          color: rgb(c.r, c.g, c.b), rotate: degrees(rotasi),
        });
      });
    } else if (e.jenis === 'coret') {
      const c = warnaRgb(e.warna);
      for (let i = 1; i < e.titik.length; i++) {
        const a = user(
          e.titik[i - 1].x * (rotasi === 90 || rotasi === 270 ? crop.tinggi : crop.lebar),
          e.titik[i - 1].y * (rotasi === 90 || rotasi === 270 ? crop.lebar : crop.tinggi));
        const b = user(
          e.titik[i].x * (rotasi === 90 || rotasi === 270 ? crop.tinggi : crop.lebar),
          e.titik[i].y * (rotasi === 90 || rotasi === 270 ? crop.lebar : crop.tinggi));
        page.drawLine({
          start: a, end: b, thickness: e.tebalPt,
          color: rgb(c.r, c.g, c.b), lineCap: LineCapStyle.Round,
        });
      }
    } else if (e.jenis === 'bentuk') {
      const c = warnaRgb(e.warna);
      const warna = rgb(c.r, c.g, c.b);
      if (e.bentuk === 'garis') {
        page.drawLine({
          start: user(rect.x, rect.y),
          end: user(rect.x + rect.lebar, rect.y + rect.tinggi),
          thickness: e.tebalPt, color: warna, lineCap: LineCapStyle.Round,
        });
      } else if (e.bentuk === 'kotak') {
        const sudut = [
          user(rect.x, rect.y), user(rect.x + rect.lebar, rect.y),
          user(rect.x + rect.lebar, rect.y + rect.tinggi),
          user(rect.x, rect.y + rect.tinggi),
        ];
        const xs = sudut.map((s) => s.x);
        const ys = sudut.map((s) => s.y);
        page.drawRectangle({
          x: Math.min(...xs), y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
          borderWidth: e.tutup ? 0 : e.tebalPt, borderColor: warna,
          ...(e.tutup ? { color: warna, opacity: 1 }
            : e.isi ? { color: warna, opacity: 0.25 } : {}),
        });
      } else {
        const tengah = user(rect.x + rect.lebar / 2, rect.y + rect.tinggi / 2);
        const tukar = rotasi === 90 || rotasi === 270;
        page.drawEllipse({
          x: tengah.x, y: tengah.y,
          xScale: (tukar ? rect.tinggi : rect.lebar) / 2,
          yScale: (tukar ? rect.lebar : rect.tinggi) / 2,
          borderWidth: e.tebalPt, borderColor: warna,
          ...(e.isi ? { color: warna, opacity: 0.25 } : {}),
        });
      }
    } else if (e.jenis === 'gambar') {
      const bytes = gambar.get(e.id);
      if (!bytes?.length) continue;
      const png = bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50;
      const img = png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      // Asal = sudut kiri-bawah tampilan; rotasi elemen
      // mengikuti rotasi halaman agar gambar tegak tampil.
      const asal = user(rect.x, rect.y + rect.tinggi);
      page.drawImage(img, {
        x: asal.x, y: asal.y, width: rect.lebar, height: rect.tinggi,
        rotate: degrees(rotasi),
      });
    }
  }
  return {
    buffer: toBuffer(await doc.save()),
    halaman: halaman.length,
    elemen: elemen.length,
    fieldDiisi,
  };
}

// ---- Contoh fiktif ----

/** PDF contoh tabel: hal.1 bergaris, hal.2 tanpa garis. */
export async function contohPdfTabel(locale: 'id' | 'en' = 'id'): Promise<ArrayBuffer> {
  const en = locale === 'en';
  const doc = await PDFDocument.create();
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  const tulis = (
    page: PDFPage, teks: string, x: number, y: number,
    size = 11, bold = false,
  ) => page.drawText(teks, {
    x, y, size, font: bold ? tebal : biasa, color: rgb(0.1, 0.12, 0.18),
  });

  const p1 = doc.addPage([595.28, 841.89]);
  tulis(p1, en ? 'Sample Sales Report' : 'Laporan Penjualan Contoh', 56, 770, 20, true);
  tulis(p1, en ? 'Fictional document for trying PDF to Excel — ruled table below.' : 'Dokumen fiktif untuk mencoba PDF ke Excel — tabel bergaris di bawah.', 56, 742);
  const kolomX = [56, 240, 320, 440, 520];
  const barisY = [700, 676, 652, 628, 604, 580];
  const tabel1 = en ? [
    ['Product', 'Qty', 'Unit price', 'Total'],
    ['Arabica Coffee 1kg', '12', '185.000', '2.220.000'],
    ['Jasmine Tea 500g', '30', '42.000', '1.260.000'],
    ['Palm Sugar 1kg', '8', '38.000', '304.000'],
    ['Total sales this month', '', '', '3.784.000'],
  ] : [
    ['Produk', 'Qty', 'Harga satuan', 'Total'],
    ['Kopi Arabika 1kg', '12', '185.000', '2.220.000'],
    ['Teh Melati 500g', '30', '42.000', '1.260.000'],
    ['Gula Aren 1kg', '8', '38.000', '304.000'],
    ['Total penjualan bulan ini', '', '', '3.784.000'],
  ];
  for (const y of barisY) {
    p1.drawLine({
      start: { x: kolomX[0], y }, end: { x: kolomX[4], y },
      thickness: 0.8, color: rgb(0.35, 0.4, 0.5),
    });
  }
  for (const x of kolomX) {
    p1.drawLine({
      start: { x, y: barisY[0] }, end: { x, y: barisY[barisY.length - 1] },
      thickness: 0.8, color: rgb(0.35, 0.4, 0.5),
    });
  }
  tabel1.forEach((baris, ri) => {
    baris.forEach((sel, ci) => {
      if (sel) tulis(p1, sel, kolomX[ci] + 6, barisY[ri] - 17, 11, ri === 0);
    });
  });
  tulis(p1, en ? 'Numbers use Indonesian format: dot thousands, comma decimals.' : 'Angka memakai format Indonesia: ribuan titik, desimal koma.', 56, 540);

  const p2 = doc.addPage([595.28, 841.89]);
  tulis(p2, en ? 'Sample Warehouse Stock' : 'Stok Gudang Contoh', 56, 770, 20, true);
  tulis(p2, en ? 'Borderless table — columns guessed from text spacing.' : 'Tabel tanpa garis — kolom ditebak dari jarak antar teks.', 56, 742);
  const tabel2 = en ? [
    ['Code', 'Item', 'Stock (kg)', 'Price'],
    ['00123', 'Palm sugar', '3,5', '38.000'],
    ['00456', 'Cocoa powder', '12,25', '67.000'],
    ['00789', 'Robusta coffee', '120', '1.250.000'],
    ['01011', 'Jasmine tea', '45,75', '42.000'],
  ] : [
    ['Kode', 'Barang', 'Stok (kg)', 'Harga'],
    ['00123', 'Gula aren', '3,5', '38.000'],
    ['00456', 'Kakao bubuk', '12,25', '67.000'],
    ['00789', 'Kopi robusta', '120', '1.250.000'],
    ['01011', 'Teh melati', '45,75', '42.000'],
  ];
  const kolom2 = [56, 150, 330, 450];
  tabel2.forEach((baris, ri) => {
    baris.forEach((sel, ci) => {
      tulis(p2, sel, kolom2[ci], 700 - ri * 26, 11, ri === 0);
    });
  });
  tulis(p2, en ? 'Codes with leading zeros stay text and do not become numbers.' : 'Kode berawalan nol tetap teks dan tidak berubah jadi angka.', 56, 560);
  doc.setTitle(en ? 'Sample PDF to Excel tables' : 'Contoh tabel PDF ke Excel');
  return toBuffer(await doc.save());
}

/** PDF contoh formulir AcroForm + halaman rotasi 90. */
export async function contohPdfFormulir(
  locale: 'id' | 'en' = 'id',
): Promise<ArrayBuffer> {
  const en = locale === 'en';
  const L = en ? {
    judul: 'Sample Registration Form',
    sub: 'Fictional document — fill in its fields, add a signature, then download.',
    namaLabel: 'Full name', namaField: 'full-name',
    kotaLabel: 'City of residence', kotaField: 'city',
    jkLabel: 'Gender', jkField: 'gender', laki: 'Male', perempuan: 'Female',
    setujuField: 'agree', setuju: 'I agree to these sample terms.',
    tanda: 'Sign here:', tandaNote: '(the signature image is pasted above this line)',
    lampiran: 'Sample Attachment (page rotated 90 degrees)',
    lampiranSub: 'Elements added on this page stay upright when displayed.',
    paraf: 'Initial here:', penulis: 'free-toolkits sample',
  } : {
    judul: 'Formulir Pendaftaran Contoh',
    sub: 'Dokumen fiktif — isi field-nya, tambah tanda tangan, lalu unduh.',
    namaLabel: 'Nama lengkap', namaField: 'nama',
    kotaLabel: 'Kota domisili', kotaField: 'kota',
    jkLabel: 'Jenis kelamin', jkField: 'jenis-kelamin',
    laki: 'Laki-laki', perempuan: 'Perempuan',
    setujuField: 'setuju', setuju: 'Saya menyetujui ketentuan contoh ini.',
    tanda: 'Tanda tangan di sini:',
    tandaNote: '(gambar tanda tangan ditempel di atas garis ini)',
    lampiran: 'Lampiran Contoh (halaman rotasi 90 derajat)',
    lampiranSub: 'Elemen yang ditambah di halaman ini tetap tegak saat ditampilkan.',
    paraf: 'Paraf di sini:', penulis: 'free-toolkits contoh',
  };
  const doc = await PDFDocument.create();
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  const tulis = (
    page: PDFPage, teks: string, x: number, y: number,
    size = 11, bold = false,
  ) => page.drawText(teks, {
    x, y, size, font: bold ? tebal : biasa, color: rgb(0.1, 0.12, 0.18),
  });

  const p1 = doc.addPage([595.28, 841.89]);
  tulis(p1, L.judul, 56, 770, 20, true);
  tulis(p1, L.sub, 56, 742);
  const form = doc.getForm();
  tulis(p1, L.namaLabel, 56, 706, 11, true);
  const nama = form.createTextField(L.namaField);
  nama.addToPage(p1, { x: 56, y: 672, width: 300, height: 26, font: biasa });
  tulis(p1, 'Email', 56, 640, 11, true);
  const email = form.createTextField('email');
  email.addToPage(p1, { x: 56, y: 606, width: 300, height: 26, font: biasa });
  tulis(p1, L.kotaLabel, 56, 574, 11, true);
  const kota = form.createDropdown(L.kotaField);
  kota.addOptions(['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta']);
  kota.addToPage(p1, { x: 56, y: 540, width: 200, height: 26, font: biasa });
  tulis(p1, L.jkLabel, 56, 508, 11, true);
  const jk = form.createRadioGroup(L.jkField);
  jk.addOptionToPage(L.laki, p1, { x: 56, y: 474, width: 18, height: 18 });
  tulis(p1, L.laki, 82, 478);
  jk.addOptionToPage(L.perempuan, p1, { x: 180, y: 474, width: 18, height: 18 });
  tulis(p1, L.perempuan, 206, 478);
  const setuju = form.createCheckBox(L.setujuField);
  setuju.addToPage(p1, { x: 56, y: 430, width: 18, height: 18 });
  tulis(p1, L.setuju, 82, 434);
  tulis(p1, L.tanda, 56, 380, 11, true);
  p1.drawLine({
    start: { x: 56, y: 300 }, end: { x: 256, y: 300 },
    thickness: 0.8, color: rgb(0.35, 0.4, 0.5),
  });
  tulis(p1, L.tandaNote, 56, 282, 9);

  const p2 = doc.addPage([595.28, 841.89]);
  p2.setRotation(degrees(90));
  tulis(p2, L.lampiran, 56, 770, 16, true);
  tulis(p2, L.lampiranSub, 56, 736);
  tulis(p2, L.paraf, 56, 680, 11, true);
  p2.drawLine({
    start: { x: 56, y: 620 }, end: { x: 206, y: 620 },
    thickness: 0.8, color: rgb(0.35, 0.4, 0.5),
  });
  doc.setTitle(L.judul);
  doc.setAuthor(L.penulis);
  return toBuffer(await doc.save());
}
