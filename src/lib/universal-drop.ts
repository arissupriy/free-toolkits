// Universal drop beranda: deteksi jenis berkas dari magic bytes + ekstensi,
// lalu sarankan tool yang cocok. Berkas hanya dibaca beberapa byte pertama
// di perangkat pengguna untuk deteksi — tidak disimpan, tidak diunggah,
// dan tidak dibawa ke halaman tool (pengguna menjatuhkannya lagi di sana).

export interface DropSuggestion {
  slug: string;
  alasan: string;
}

export interface DropResult {
  kind: string;
  label: string;
  suggestions: DropSuggestion[];
}

const S = (slug: string, alasan: string): DropSuggestion => ({ slug, alasan });

const IMAGE_TOOLS: DropSuggestion[] = [
  S('image-compressor', 'Perkecil ukuran gambar'),
  S('photo-editor', 'Edit ber-layer: teks, bentuk, adjust'),
  S('image-cropper', 'Potong gambar'),
  S('image-format-converter', 'Konversi format gambar'),
  S('hapus-background', 'Hapus latar belakang'),
  S('exif-stripper', 'Hapus metadata lokasi/kamera'),
];

function ext(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b);
}

function ascii(bytes: Uint8Array, from: number, len: number): string {
  return String.fromCharCode(...bytes.slice(from, from + len));
}

/** Deteksi dari nama berkas + byte pertama (cukup 32 byte). */
export function detectDrop(name: string, bytes: Uint8Array, mime = ''): DropResult {
  const e = ext(name);
  const head = ascii(bytes, 0, Math.min(bytes.length, 64));

  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]) || startsWith(bytes, [0xff, 0xd8, 0xff]) ||
      ascii(bytes, 0, 4) === 'GIF8' || (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') ||
      ascii(bytes, 0, 2) === 'BM' || mime.startsWith('image/') && e !== 'svg') {
    if (e === 'heic' || e === 'heif' || ascii(bytes, 4, 4) === 'ftyp' && /heic|heif|mif1/.test(ascii(bytes, 8, 8))) {
      return { kind: 'heic', label: 'Foto HEIC', suggestions: [S('heic-ke-jpg', 'Konversi HEIC ke JPG'), ...IMAGE_TOOLS.slice(0, 3)] };
    }
    return { kind: 'image', label: 'Gambar', suggestions: IMAGE_TOOLS };
  }
  if (e === 'heic' || e === 'heif') {
    return { kind: 'heic', label: 'Foto HEIC', suggestions: [S('heic-ke-jpg', 'Konversi HEIC ke JPG'), ...IMAGE_TOOLS.slice(0, 3)] };
  }
  if (e === 'svg' || head.includes('<svg')) {
    return { kind: 'svg', label: 'Gambar SVG', suggestions: [S('svg-optimizer', 'Optimalkan SVG'), S('svg-format-converter', 'Konversi SVG ke PNG/format lain'), S('image-format-converter', 'Konversi format gambar')] };
  }
  if (head.startsWith('%PDF')) {
    return { kind: 'pdf', label: 'Dokumen PDF', suggestions: [
      S('merge-pdf', 'Gabung beberapa PDF'), S('compress-pdf', 'Perkecil ukuran PDF'),
      S('edit-pdf', 'Edit & anotasi PDF'), S('ocr-pdf', 'OCR teks dari PDF scan'),
      S('pdf-to-images', 'PDF menjadi gambar'), S('redaksi-pdf', 'Sensor bagian sensitif'),
    ] };
  }
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    if (e === 'xlsx' || e === 'xls') return { kind: 'excel', label: 'Spreadsheet Excel', suggestions: [S('editor-excel-xlsx', 'Edit XLSX multi-sheet'), S('excel-ke-json', 'Excel ke JSON/CSV'), S('csv-studio', 'Profil & bersihkan data tabel')] };
    if (e === 'docx') return { kind: 'docx', label: 'Dokumen Word', suggestions: [S('pratinjau-docx', 'Pratinjau DOCX setia-layout'), S('word-ke-pdf', 'Word ke PDF')] };
    if (e === 'epub') return { kind: 'epub', label: 'Buku EPUB', suggestions: [S('epub-reader', 'Baca EPUB di browser')] };
    return { kind: 'zip', label: 'Arsip ZIP', suggestions: [S('zip-creator-extractor', 'Buka/buat ZIP'), S('file-type-detector', 'Periksa isi & jenis berkas')] };
  }
  if (e === 'csv' || e === 'tsv' || mime === 'text/csv') {
    return { kind: 'csv', label: 'Data CSV', suggestions: [
      S('csv-studio', 'Profil kolom, bersihkan, grafik'), S('csv-viewer', 'Buka CSV besar hingga 200 MB'),
      S('json-csv', 'Konversi CSV ⇄ JSON'), S('csv-merger', 'Gabung beberapa CSV'),
    ] };
  }
  if (ascii(bytes, 0, 4) === 'glTF' || e === 'glb' || e === 'gltf' || e === 'stl' || e === 'obj') {
    return { kind: 'model-3d', label: 'Model 3D', suggestions: [
      S('studio-3d', 'Edit & render model di Studio 3D'),
      S('viewer-model-3d', 'Buka & periksa model GLB/glTF/STL/OBJ'),
      S('file-inspector', 'Periksa isi & jenis berkas'),
    ] };
  }
  if (e === 'json' || head.trimStart().startsWith('{') || head.trimStart().startsWith('[')) {
    return { kind: 'json', label: 'Data JSON', suggestions: [
      S('json-format', 'Format & validasi JSON'), S('json-csv', 'JSON ke CSV'),
      S('json-schema-validator', 'Validasi terhadap skema'), S('json-yaml', 'JSON ⇄ YAML'),
    ] };
  }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WAVE' || e === 'mp3' || e === 'wav' || e === 'ogg' || e === 'm4a' || mime.startsWith('audio/')) {
    return { kind: 'audio', label: 'Audio', suggestions: [
      S('audio-trimmer', 'Potong audio'), S('audio-volume-normalizer', 'Normalisasi volume'),
      S('audio-speed-pitch-changer', 'Ubah kecepatan/nada'),
    ] };
  }
  if (e === 'mp4' || e === 'webm' || e === 'mov' || e === 'mkv' || mime.startsWith('video/')) {
    return { kind: 'video', label: 'Video', suggestions: [
      S('potong-video', 'Potong video'), S('kompres-video', 'Kompres video'),
      S('video-ke-mp3', 'Ambil audionya (MP3)'), S('video-frame-extractor', 'Ambil frame jadi gambar'),
      S('buat-gif', 'Buat GIF dari video'),
    ] };
  }
  if (head.startsWith('SQLite format 3')) {
    return { kind: 'sqlite', label: 'Database SQLite', suggestions: [S('sqlite-viewer', 'Lihat tabel SQLite (read-only)')] };
  }
  if (e === 'md' || e === 'markdown') {
    return { kind: 'markdown', label: 'Markdown', suggestions: [S('markdown-editor', 'Editor + pratinjau Markdown'), S('markdown-to-pdf', 'Markdown ke PDF')] };
  }
  if (e === 'txt' || mime.startsWith('text/')) {
    return { kind: 'text', label: 'Teks', suggestions: [
      S('word-counter', 'Hitung kata & karakter'), S('diff-checker', 'Bandingkan dua teks'),
      S('find-and-replace', 'Cari & ganti teks'),
    ] };
  }
  return { kind: 'unknown', label: 'Berkas', suggestions: [
    S('file-type-detector', 'Deteksi jenis berkas dari isinya'),
    S('hex-viewer', 'Lihat isi biner (hex)'),
    S('file-checksum-verifier', 'Verifikasi checksum berkas'),
  ] };
}
