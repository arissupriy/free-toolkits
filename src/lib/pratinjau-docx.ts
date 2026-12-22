// Pratinjau DOCX setia-layout (Gelombang G chunk 4): logika murni —
// validasi isi DOCX, hitung kata, dan bagian OOXML dokumen contoh
// fiktif yang dibangkitkan lokal. Render-nya docx-preview 0.4.1 +
// jszip 3.10.2 (lazy, hanya di komponen); modul ini tidak mengimpor
// keduanya agar teruji di Node (tests/pratinjau-docx.test.mjs).

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** DOCX sah = arsip ZIP berisi word/document.xml (+ [Content_Types]). */
export function isDocxEntries(names: string[]): boolean {
  const set = new Set(names.map((n) => n.replace(/^\.\//, '')));
  return set.has('word/document.xml') && set.has('[Content_Types].xml');
}

/** Perkiraan jumlah kata dari teks hasil render. */
export function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function p(text: string, opts: { style?: string; bold?: boolean; size?: number; align?: string } = {}): string {
  const pPr = [
    opts.style ? `<w:pStyle w:val="${opts.style}"/>` : '',
    opts.align ? `<w:jc w:val="${opts.align}"/>` : '',
  ].join('');
  const rPr = [
    opts.bold ? '<w:b/>' : '',
    opts.size ? `<w:sz w:val="${opts.size * 2}"/>` : '',
  ].join('');
  return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}` +
    `<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function cell(text: string, bold = false, shade?: string, width = 2600): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shade ? `<w:shd w:fill="${shade}"/>` : ''}</w:tcPr>${p(text, { bold })}</w:tc>`;
}

/**
 * Bagian-bagian DOCX contoh fiktif (surat + tabel + header/footer)
 * sebagai peta path -> XML; komponen men-zip-nya dengan JSZip lalu
 * merender seperti berkas pengguna. Isi fiktif, dinyatakan di UI.
 */
export function sampleDocxParts(locale: 'id' | 'en' = 'id'): Record<string, string> {
  const en = locale === 'en';
  const L = en ? {
    alamat: 'Jl. Merdeka No. 10, Yogyakarta — fictional sample document',
    judul: 'Price Quotation Letter', tanggal: 'Yogyakarta, 19 December 2026',
    kepada: 'Dear Sir/Madam,',
    pembuka: 'With respect, we hereby submit a price quotation for your office needs. This sample document is made locally in the browser to show the layout-faithful preview: headings, justified paragraphs, a ruled table with a colored head, and page header and footer.',
    barang: 'Item', jumlah: 'Quantity', harga: 'Unit price',
    kertas: 'A4 paper 80 gsm', kertasQty: '20 reams', kertasHarga: '$52.00',
    tinta: 'Black printer ink', tintaQty: '5 bottles', tintaHarga: '$68.50',
    map: 'Plastic folder', mapQty: '50 pcs', mapHarga: '$4.25',
    penutup: 'The prices above exclude shipping and are valid for 14 days from issuance. Payment can be made by bank transfer no later than 7 days after the goods are received.',
    hormat: 'Sincerely,', bagian: 'Sales Department',
    header: 'PT Arunika Nusantara — fictional sample document',
    footer: 'Local preview at arc.ai.id — files are not uploaded',
  } : {
    alamat: 'Jl. Merdeka No. 10, Yogyakarta — contoh dokumen fiktif',
    judul: 'Surat Penawaran Harga', tanggal: 'Yogyakarta, 19 Desember 2026',
    kepada: 'Kepada Yth. Bapak/Ibu Pimpinan,',
    pembuka: 'Dengan hormat, berikut kami sampaikan penawaran harga untuk kebutuhan kantor Anda. Dokumen contoh ini dibuat lokal di browser untuk menunjukkan pratinjau setia-layout: judul, paragraf rata kiri-kanan, tabel bergaris dengan kepala berwarna, serta header dan footer halaman.',
    barang: 'Barang', jumlah: 'Jumlah', harga: 'Harga satuan',
    kertas: 'Kertas A4 80 gsm', kertasQty: '20 rim', kertasHarga: 'Rp52.000',
    tinta: 'Tinta printer hitam', tintaQty: '5 botol', tintaHarga: 'Rp68.500',
    map: 'Map folder plastik', mapQty: '50 pcs', mapHarga: 'Rp4.250',
    penutup: 'Harga di atas belum termasuk ongkos kirim dan berlaku 14 hari sejak surat ini diterbitkan. Pembayaran dapat dilakukan melalui transfer bank paling lambat 7 hari setelah barang diterima.',
    hormat: 'Hormat kami,', bagian: 'Bagian Penjualan',
    header: 'PT Arunika Nusantara — dokumen contoh fiktif',
    footer: 'Pratinjau lokal di arc.ai.id — berkas tidak diunggah',
  };
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W}" xmlns:r="${R}"><w:body>
${p('PT Arunika Nusantara', { bold: true, size: 16, align: 'center' })}
${p(L.alamat, { align: 'center' })}
${p(L.judul, { style: 'Heading1' })}
${p(L.tanggal)}
${p(L.kepada)}
${p(L.pembuka)}
<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="3400"/><w:gridCol w:w="1700"/><w:gridCol w:w="2600"/></w:tblGrid>
<w:tr>${cell(L.barang, true, 'D9E2F3', 3400)}${cell(L.jumlah, true, 'D9E2F3', 1700)}${cell(L.harga, true, 'D9E2F3', 2600)}</w:tr>
<w:tr>${cell(L.kertas, false, undefined, 3400)}${cell(L.kertasQty, false, undefined, 1700)}${cell(L.kertasHarga)}</w:tr>
<w:tr>${cell(L.tinta, false, undefined, 3400)}${cell(L.tintaQty, false, undefined, 1700)}${cell(L.tintaHarga)}</w:tr>
<w:tr>${cell(L.map, false, undefined, 3400)}${cell(L.mapQty, false, undefined, 1700)}${cell(L.mapHarga)}</w:tr>
</w:tbl>
${p(L.penutup)}
${p(L.hormat, {})}
${p('Sari Wulandari', { bold: true })}
${p(L.bagian)}
<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:footerReference w:type="default" r:id="rId2"/>
<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>
</w:body></w:document>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W}">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>
<w:pPr><w:jc w:val="both"/><w:spacing w:after="160" w:line="300" w:lineRule="auto"/></w:pPr>
<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/>
<w:pPr><w:spacing w:before="360" w:after="160"/><w:outlineLvl w:val="0"/></w:pPr>
<w:rPr><w:b/><w:color w:val="1F4E79"/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/>
<w:tblPr><w:tblBorders>
<w:top w:val="single" w:sz="6" w:color="8EA9DB"/><w:left w:val="single" w:sz="6" w:color="8EA9DB"/>
<w:bottom w:val="single" w:sz="6" w:color="8EA9DB"/><w:right w:val="single" w:sz="6" w:color="8EA9DB"/>
<w:insideH w:val="single" w:sz="6" w:color="8EA9DB"/><w:insideV w:val="single" w:sz="6" w:color="8EA9DB"/>
</w:tblBorders></w:tblPr></w:style>
</w:styles>`;

  const header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="${W}">${p(L.header, { size: 9, align: 'right' })}</w:hdr>`;
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="${W}">${p(L.footer, { size: 9, align: 'center' })}</w:ftr>`;

  return {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    'word/document.xml': document,
    'word/styles.xml': styles,
    'word/header1.xml': header,
    'word/footer1.xml': footer,
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${R}/header" Target="header1.xml"/>
<Relationship Id="rId2" Type="${R}/footer" Target="footer1.xml"/>
<Relationship Id="rId3" Type="${R}/styles" Target="styles.xml"/>
</Relationships>`,
  };
}
