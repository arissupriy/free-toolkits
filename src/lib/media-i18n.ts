// Penerjemah string mesin kategori Audio, Video & Media Lokal
// (English Part 4 chunk G+H): lib audio-pipeline / media-pipeline /
// tambahan-pipeline video(-engine) dan worker MediaInfo tetap
// menghasilkan pesan Bahasa Indonesia (dikunci tes unit); komponen
// locale en menerjemahkannya di sisi klien lewat peta eksak +
// templat regex di sini — pola yang sama dengan file-i18n.ts.
// String yang tidak dikenal diteruskan apa adanya (mis. pesan
// parser/encoder pihak ketiga yang memang berbahasa Inggris, atau
// nama file pengguna). Angka desimal koma pada tangkapan regex
// diubah menjadi titik untuk tampilan Inggris.

const EXACT: Record<string, string> = {
  // --- umum ---
  'Dibatalkan pengguna.': 'Cancelled by the user.',
  'tidak dikenali': 'not recognized',
  'Ukuran berkas tidak valid — berkas tidak dapat diperiksa terhadap batas tool ini.':
    'Invalid file size — the file cannot be checked against this tool’s limits.',
  // --- audio-pipeline caps/decode/render/export/wav/tone ---
  'Rentang segmen kosong — akhir harus setelah awal.':
    'Empty segment range — the end must be after the start.',
  'Gagal memuat encoder MP3 (lamejs).': 'Failed to load the MP3 encoder (lamejs).',
  'lamejs Mp3Encoder tidak tersedia sesudah memuat lame.all.js.':
    'lamejs Mp3Encoder is not available after loading lame.all.js.',
  'AudioEncoder tidak tersedia di browser ini.':
    'AudioEncoder is not available in this browser.',
  'Muxer tidak menghasilkan berkas.': 'The muxer produced no file.',
  'encodeWav: minimal satu channel.': 'encodeWav: at least one channel.',
  'encodeWav: semua channel harus sama panjang.':
    'encodeWav: all channels must have the same length.',
  // --- media-pipeline frame/subtitle ---
  'Canvas 2D tidak tersedia di browser ini.':
    'Canvas 2D is not available in this browser.',
  'Dua jangkar waktu sekarang tidak boleh sama — skala drift tidak terdefinisi. Pilih dua titik waktu yang berbeda.':
    'The two current-time anchors must not be equal — the drift scale is undefined. Pick two different time points.',
  // --- tambahan-pipeline video-engine ---
  'Berkas ini tidak punya trek video yang dikenali. Untuk berkas audio saja, pakai Audio Trimmer.':
    'This file has no recognized video track. For audio-only files, use the Audio Trimmer.',
  'Berkas ini tidak punya trek video yang dikenali.':
    'This file has no recognized video track.',
  'Konversi tidak valid untuk berkas ini.': 'This conversion is not valid for this file.',
  'Konversi tidak menghasilkan berkas.': 'The conversion produced no file.',
  'Ekstraksi tidak menghasilkan berkas.': 'The extraction produced no file.',
  'Transformasi tidak menghasilkan berkas.': 'The transform produced no file.',
  'Tidak ada bingkai yang berhasil diambil dari rentang ini.':
    'No frames could be taken from this range.',
  'Berkas ini tidak punya trek audio yang dikenali — tidak ada suara yang bisa diambil. Periksa berkasnya, atau pakai Inspektur Metadata Media untuk melihat isi treknya.':
    'This file has no recognized audio track — there is no sound to extract. Check the file, or use the Media Metadata Inspector to see its tracks.',
  'Transformasi tidak valid untuk berkas ini (codec sumber mungkin tak terdecode browser ini).':
    'This transform is not valid for this file (the source codec may not be decodable by this browser).',
  'jadi bingkai GIF tidak bisa diambil. Coba browser lain di perangkat yang sama, atau konversi dulu codec videonya.':
    'so GIF frames cannot be taken. Try another browser on the same device, or convert the video codec first.',
  // Alasan trek dibuang (ALASAN_BUANG) — potongan sesudah "dibuang: ".
  'codec sumber tidak dikenali': 'source codec not recognized',
  'browser ini tidak dapat mendecode codec sumber':
    'this browser cannot decode the source codec',
  'browser ini tidak dapat meng-encode codec target':
    'this browser cannot encode the target codec',
  'paket tidak dapat disalin apa adanya untuk rentang/format ini':
    'packets cannot be copied as-is for this range/format',
  'format keluaran tidak menampung trek ini':
    'the output format does not hold this track',
  'format keluaran kehabisan ruang trek': 'the output format ran out of track slots',
  'jumlah paket tidak dapat diperkirakan': 'the packet count cannot be estimated',
  // --- chunk H: audio-joiner / audio-inspector / gif worker ---
  'joinClips: minimal satu klip.': 'joinClips: at least one clip.',
  'Panjang FFT harus pangkat dua.': 'FFT length must be a power of two.',
  'tidak dikenal': 'unknown',
};

const dot = (s: string) => s.replace(/,/g, '.');

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  // caps.ts: berkas di atas 100 MB.
  [/^Berkas ([\d.,]+ MB) melebihi batas ([\d.,]+ MB) untuk tool audio ini\. Audio terdecode menjadi PCM float32 di memori \(stereo 48 kHz ≈ 384 KB per detik; durasi maksimum (\d+) menit ≈ ([\d.,]+ MB) PCM\) — berkas yang lebih besar berisiko menghabiskan memori tab, terutama di HP\. Potong berkasnya terlebih dahulu di perangkatmu\.$/,
    (a, b, c, d) => `The ${dot(a)} file exceeds this audio tool’s ${dot(b)} limit. Decoded audio becomes float32 PCM in memory (48 kHz stereo ≈ 384 KB per second; maximum duration ${c} minutes ≈ ${dot(d)} PCM) — larger files risk exhausting tab memory, especially on phones. Trim the file on your device first.`],
  // decode.ts: durasi terdecode di atas 20 menit.
  [/^Durasi audio ([\d.,]+) menit melebihi batas (\d+) menit untuk tool ini\. Audio terdecode menjadi PCM float32 di memori \(≈ ([\d.,]+) MB\) — potong berkasnya terlebih dahulu\.$/,
    (a, b, c) => `The audio duration of ${dot(a)} minutes exceeds this tool’s ${b}-minute limit. Decoded audio becomes float32 PCM in memory (≈ ${dot(c)} MB) — trim the file first.`],
  // render.ts: rentang speed/pitch kebijakan.
  [/^Kecepatan (.+)× di luar rentang yang ditawarkan\. Rentang 0,25×–4× dan ±12 semitone adalah kebijakan tool ini — di luar rentang ini artefak time-stretch JavaScript mendominasi hasil\.$/,
    (a) => `Speed ${a}× is outside the offered range. The 0.25×–4× and ±12 semitone range is this tool’s policy — beyond it, JavaScript time-stretch artifacts dominate the result.`],
  [/^Pitch (.+) semitone di luar rentang yang ditawarkan\. Rentang 0,25×–4× dan ±12 semitone adalah kebijakan tool ini — di luar rentang ini artefak time-stretch JavaScript mendominasi hasil\.$/,
    (a) => `Pitch ${a} semitones is outside the offered range. The 0.25×–4× and ±12 semitone range is this tool’s policy — beyond it, JavaScript time-stretch artifacts dominate the result.`],
  // export.ts / tone.ts / frame.ts.
  [/^Ekspor WebCodecs gagal: ([\s\S]+)$/, (a) => `WebCodecs export failed: ${translateMediaMsg(a)}`],
  [/^noteToFreq: nama nada tidak dikenal: (.+)$/, (a) => `noteToFreq: unknown note name: ${a}`],
  [/^Browser gagal mengenkode frame sebagai (.+)\.$/,
    (a) => `The browser failed to encode the frame as ${a}.`],
  // subtitle.ts caps.
  [/^Berkas ([\d.,]+) MB melebihi batas 5 MB untuk tool subtitle ini\. Subtitle adalah teks murni — berkas di atas 5 MB hampir pasti bukan subtitle, dan editor cue di halaman ini dijaga tetap responsif\. Periksa kembali berkasnya\.$/,
    (a) => `The ${dot(a)} MB file exceeds this subtitle tool’s 5 MB limit. Subtitles are plain text — a file over 5 MB is almost certainly not a subtitle, and this page’s cue editor is kept responsive. Check the file again.`],
  [/^Subtitle berisi ([\d.]+) cue, melebihi batas 10\.000 cue untuk tool ini\. Batas ini kebijakan editor: di atas 10\.000 baris cue yang dapat disunting, halaman menjadi tidak responsif terutama di HP\. Potong berkasnya menjadi bagian yang lebih kecil\.$/,
    (a) => `The subtitle contains ${a.replace(/\./g, ',')} cues, exceeding this tool’s 10,000-cue limit. This limit is editor policy: beyond 10,000 editable cue rows the page becomes unresponsive, especially on phones. Split the file into smaller parts.`],
  // video-engine: trek dibuang + saran mode + kegagalan konversi.
  [/^Trek (video|audio) dibuang: ([\s\S]+)\.$/,
    (kind, reason) => `${kind === 'video' ? 'Video' : 'Audio'} track discarded: ${EXACT[reason] ?? reason}.`],
  [/^([\s\S]+) Coba mode re-encode presisi\.$/,
    (a) => `${translateMediaMsg(a)} Try precise re-encode mode.`],
  [/^(Konversi|Ekstraksi|Transformasi) gagal: ([\s\S]+)$/,
    (kind, a) => `${kind === 'Konversi' ? 'Conversion' : kind === 'Ekstraksi' ? 'Extraction' : 'Transform'} failed: ${translateMediaMsg(a)}`],
  [/^Berkas ini tidak punya trek audio yang dikenali — ([\s\S]+)$/,
    (a) => `This file has no recognized audio track — ${translateMediaMsg(a)}`],
  [/^Codec video (.+) tidak dapat didecode browser ini, ([\s\S]+)$/,
    (a, b) => `This browser cannot decode the ${a} video codec, ${translateMediaMsg(b)}`],
  [/^Bingkai pada ([\d.]+) detik gagal didecode\.$/,
    (a) => `The frame at ${a} seconds failed to decode.`],
  // chunk H: validasiGifVideo (video.ts) + gif-engine/worker + joiner.
  [/^Rentang ([\d.,]+) detik melebihi batas berlabel (\d+) detik untuk GIF — persempit rentangnya, atau tetap video lewat Potong Video\.$/,
    (a, b) => `The ${dot(a)}-second range exceeds the labelled ${b}-second limit for GIFs — narrow the range, or keep it as video via Trim Video.`],
  [/^(\d+) bingkai melebihi batas berlabel (\d+) bingkai — turunkan fps atau persempit rentang\.$/,
    (a, b) => `${a} frames exceeds the labelled ${b}-frame limit — lower the fps or narrow the range.`],
  [/^Total (\d+) bingkai (\d+)×(\d+) melewati anggaran memori tab — turunkan lebar atau fps\.$/,
    (a, b, c) => `A total of ${a} frames at ${b}×${c} exceeds the tab memory budget — lower the width or fps.`],
  [/^Encode GIF gagal: ([\s\S]+)$/, (a) => `GIF encode failed: ${translateMediaMsg(a)}`],
  [/^Worker GIF gagal: ([\s\S]+)$/, (a) => `GIF worker failed: ${translateMediaMsg(a)}`],
  [/^Maksimal (\d+) klip sekali gabung\.$/,
    (a) => `At most ${a} clips per join.`],
];

export function translateMediaMsg(message: string): string {
  if (!message) return message;
  const exact = EXACT[message];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = message.match(re);
    if (m) return fn(...m.slice(1));
  }
  return message;
}
