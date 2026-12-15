// video.ts — logika murni klaster video TAM-12/13 (spec
// §5.7.1–§5.7.5): cap berlabel, format/parse
// waktu mm:ss.ms, jepit rentang potong, perkiraan ukuran
// (selalu dilabeli perkiraan di UI), resolusi/bitrate
// target kompres, dan matematika GIF (urutan ping-pong,
// geser bingkai, rect isi/potong, perkiraan ukuran).
// Tanpa DOM/engine: mediabunny + gifenc hidup di
// video-engine.ts / gif-engine.ts (lazy per halaman).

/** Cap berlabel klaster video (delta D-14): ditegakkan
 *  sebelum kerja mahal, alasannya memori tab — hasil
 *  transcode ditampung utuh di RAM (BufferTarget). */
export const CAP_VIDEO_BYTES = 200 * 1024 * 1024;
export const CAP_VIDEO_DURASI_DTK = 30 * 60;
export const CAP_REENCODE_LEBAR = 3840;
export const CAP_REENCODE_TINGGI = 2160;

/** Cap berlabel buat-gif. */
export const CAP_GIF_BINGKAI = 60;
export const CAP_GIF_SISI = 800;
export const CAP_GIF_GAMBAR_BYTES = 25 * 1024 * 1024;
export const GIF_DELAY_MIN_MS = 20;
export const GIF_DELAY_MAKS_MS = 5000;

/** Durasi potongan minimum (detik). */
export const POTONG_MIN_DTK = 0.1;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Detik -> "mm:ss.ms" (atau "h:mm:ss.ms" >= 1 jam). */
export function formatWaktu(detik: number): string {
  const s = Math.max(0, detik);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  let total = Math.floor(s);
  let mss = ms;
  if (mss === 1000) { total += 1; mss = 0; }
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const d = total % 60;
  const inti = `${pad2(m)}:${pad2(d)}.${String(mss).padStart(3, '0')}`;
  return h > 0 ? `${h}:${inti}` : inti;
}

/** "mm:ss.ms" | "h:mm:ss.ms" | "ss.ms" | "ss" -> detik.
 *  Koma desimal Indonesia diterima. null bila tak terbaca. */
export function parseWaktu(teks: string): number | null {
  const t = teks.trim().replace(',', '.');
  if (!t) return null;
  const bagian = t.split(':');
  if (bagian.length > 3) return null;
  const angka = bagian.map((b) => Number(b));
  if (angka.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (bagian.length === 1) return angka[0];
  const [a, b, c] = angka;
  if (bagian.length === 2) {
    if (b >= 60) return null;
    return a * 60 + b;
  }
  if (b >= 60 || (c as number) >= 60) return null;
  return a * 3600 + b * 60 + (c as number);
}

/** Jepit rentang [awal, akhir] ke [0, durasi] dengan
 *  lebar minimum POTONG_MIN_DTK; akhir selalu > awal. */
export function jepitRentang(
  awal: number, akhir: number, durasi: number,
): { awal: number; akhir: number } {
  const d = Math.max(POTONG_MIN_DTK, durasi);
  let a = Math.min(Math.max(0, awal), d - POTONG_MIN_DTK);
  let b = Math.min(Math.max(POTONG_MIN_DTK, akhir), d);
  if (b - a < POTONG_MIN_DTK) {
    b = Math.min(d, a + POTONG_MIN_DTK);
    if (b - a < POTONG_MIN_DTK) a = b - POTONG_MIN_DTK;
  }
  return { awal: a, akhir: b };
}

/** Nama codec mediabunny -> label manusia Indonesia. */
export function labelCodec(codec: string | null | undefined): string {
  switch (codec) {
    case 'avc': return 'H.264 (AVC)';
    case 'hevc': return 'H.265 (HEVC)';
    case 'vp9': return 'VP9';
    case 'vp8': return 'VP8';
    case 'av1': return 'AV1';
    case 'prores': return 'ProRes';
    case 'aac': return 'AAC';
    case 'opus': return 'Opus';
    case 'mp3': return 'MP3';
    case 'vorbis': return 'Vorbis';
    case 'flac': return 'FLAC';
    case 'ac3': return 'Dolby Digital (AC-3)';
    case 'eac3': return 'Dolby Digital Plus (E-AC-3)';
    case 'dts': return 'DTS';
    case 'truehd': return 'Dolby TrueHD';
    case null:
    case undefined:
    case '': return 'tidak dikenali';
    default: return codec.toUpperCase();
  }
}

/** Perkiraan ukuran hasil potong (byte). Mode salin:
 *  proporsi bitrate rata-rata sumber; mode presisi:
 *  bitrate target x durasi. Perkiraan, bukan janji. */
export function perkiraanPotong(o: {
  ukuranSumber: number; durasiSumber: number; durasiPotong: number;
  mode: 'salin' | 'presisi'; bitrateTargetBps?: number;
}): number {
  if (o.mode === 'presisi' && o.bitrateTargetBps) {
    return Math.round((o.bitrateTargetBps * o.durasiPotong) / 8);
  }
  if (o.durasiSumber <= 0) return o.ukuranSumber;
  return Math.round(o.ukuranSumber * (o.durasiPotong / o.durasiSumber));
}

export type ChipResolusi = 'asli' | 720 | 480 | 360;

const genap = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Resolusi target dari chip: sisi pendek menuju chip
 *  (720p = tinggi 720 untuk lanskap), rasio dipertahankan,
 *  dimensi genap (syarat encoder), tidak pernah upscale. */
export function resolusiTarget(
  lebar: number, tinggi: number, chip: ChipResolusi,
): { lebar: number; tinggi: number } {
  if (chip === 'asli' || Math.min(lebar, tinggi) <= chip) {
    return { lebar: genap(lebar), tinggi: genap(tinggi) };
  }
  const skala = chip / Math.min(lebar, tinggi);
  return { lebar: genap(lebar * skala), tinggi: genap(tinggi * skala) };
}

/** Bitrate video (bps) dari slider kualitas 0..100:
 *  bits-per-pixel logaritmik 0,02..0,30 pada fps sumber.
 *  Heuristik perkiraan — hasil terukur yang dilabeli. */
export function bitrateDariKualitas(
  kualitas: number, lebar: number, tinggi: number, fps: number,
): number {
  const q = Math.min(100, Math.max(0, kualitas)) / 100;
  const bpp = 0.02 * Math.pow(0.3 / 0.02, q);
  const bps = lebar * tinggi * Math.max(1, fps) * bpp;
  return Math.round(Math.min(50_000_000, Math.max(50_000, bps)));
}

/** Bitrate video (bps) agar total mendekati target MB:
 *  (target - audio) / durasi, dijepit lantai 50 kbps. */
export function bitrateUntukTargetMb(
  targetMb: number, durasiDtk: number, bitrateAudioBps: number,
): number {
  if (durasiDtk <= 0) return 50_000;
  const totalBps = (targetMb * 1024 * 1024 * 8) / durasiDtk;
  return Math.round(Math.max(50_000, totalBps - bitrateAudioBps));
}

/** Perkiraan ukuran hasil kompres (byte) dari bitrate. */
export function perkiraanKompres(
  bitrateVideoBps: number, bitrateAudioBps: number, durasiDtk: number,
): number {
  return Math.round(((bitrateVideoBps + bitrateAudioBps) * durasiDtk) / 8);
}

/** Urutan indeks ping-pong: 0,1,..,n-1,n-2,..,1
 *  (ujung tidak diduplikasi). n<=2 kembali apa adanya. */
export function urutanPingPong(n: number): number[] {
  if (n <= 2) return Array.from({ length: Math.max(0, n) }, (_, i) => i);
  const maju = Array.from({ length: n }, (_, i) => i);
  const mundur = Array.from({ length: n - 2 }, (_, i) => n - 2 - i);
  return [...maju, ...mundur];
}

/** Geser elemen satu langkah; kembali array baru +
 *  indeks baru (atau indeks sama bila di ujung). */
export function geserBingkai<T>(
  arr: T[], indeks: number, arah: -1 | 1,
): { arr: T[]; indeks: number } {
  const tujuan = indeks + arah;
  if (indeks < 0 || indeks >= arr.length || tujuan < 0 || tujuan >= arr.length) {
    return { arr: [...arr], indeks };
  }
  const baru = [...arr];
  [baru[indeks], baru[tujuan]] = [baru[tujuan], baru[indeks]];
  return { arr: baru, indeks: tujuan };
}

/** Rect gambar sumber->kanvas: 'isi' = contain (seluruh
 *  gambar terlihat, sisa kanvas latar), 'potong' = cover
 *  (kanvas penuh, tepi gambar terpotong). */
export function rectIsiPotong(
  sumberLebar: number, sumberTinggi: number,
  kanvasLebar: number, kanvasTinggi: number,
  mode: 'isi' | 'potong',
): { x: number; y: number; lebar: number; tinggi: number } {
  const skala = mode === 'isi'
    ? Math.min(kanvasLebar / sumberLebar, kanvasTinggi / sumberTinggi)
    : Math.max(kanvasLebar / sumberLebar, kanvasTinggi / sumberTinggi);
  const lebar = sumberLebar * skala;
  const tinggi = sumberTinggi * skala;
  return {
    x: (kanvasLebar - lebar) / 2,
    y: (kanvasTinggi - tinggi) / 2,
    lebar, tinggi,
  };
}

/** Ukuran kanvas GIF dari chip lebar + rasio bingkai
 *  pertama, dijepit CAP_GIF_SISI kedua sisi. */
export function kanvasGif(
  chipLebar: number, rasioLebar: number, rasioTinggi: number,
): { lebar: number; tinggi: number } {
  let lebar = Math.min(chipLebar, CAP_GIF_SISI);
  let tinggi = Math.round((lebar * rasioTinggi) / Math.max(1, rasioLebar));
  if (tinggi > CAP_GIF_SISI) {
    tinggi = CAP_GIF_SISI;
    lebar = Math.round((tinggi * rasioLebar) / Math.max(1, rasioTinggi));
  }
  return { lebar: Math.max(2, lebar), tinggi: Math.max(2, tinggi) };
}

/** Perkiraan kasar ukuran GIF (byte): probe TAM-12
 *  gifenc 480x360x12 bingkai foto-noise = 1,10 MB
 *  (~0,53 B/piksel/bingkai); gambar datar jauh lebih
 *  kecil. UI wajib melabeli ini perkiraan kasar. */
export function perkiraanGif(bingkai: number, lebar: number, tinggi: number): number {
  return Math.round(bingkai * lebar * tinggi * 0.45);
}

/** Delay GIF (ms) dijepit rentang yang dihormati
 *  penampil: <20 ms sering diabaikan browser. */
export function jepitDelayGif(ms: number): number {
  return Math.min(GIF_DELAY_MAKS_MS, Math.max(GIF_DELAY_MIN_MS, Math.round(ms)));
}

/** Cap berlabel video-ke-gif (delta D-14): bingkai RGBA
 *  ditampung utuh sebelum encode worker, jadi anggaran
 *  piksel-bingkai yang mengikat, bukan hanya durasi. */
export const CAP_GIF_VIDEO_DURASI_DTK = 20;
export const CAP_GIF_VIDEO_BINGKAI = 240;
export const CAP_GIF_VIDEO_LEBAR = 640;
export const CAP_GIF_VIDEO_PIKSEL_BINGKAI = 45_000_000;
export const GIF_FPS_MIN = 5;
export const GIF_FPS_MAKS = 24;
/** Perkiraan di atas ini memicu peringatan + saran turun
 *  fps/lebar (spec §5.7.3), bukan penolakan. */
export const GIF_PERINGATAN_BYTES = 10 * 1024 * 1024;

/** Jumlah bingkai GIF dari durasi rentang x fps. */
export function jumlahBingkaiGif(durasiDtk: number, fps: number): number {
  return Math.max(2, Math.round(durasiDtk * fps));
}

/** Timestamp bingkai GIF: awal + i/fps, i < jumlah. */
export function waktuBingkaiGif(
  awal: number, durasiDtk: number, fps: number,
): number[] {
  const n = jumlahBingkaiGif(durasiDtk, fps);
  return Array.from({ length: n }, (_, i) => awal + i / fps);
}

/** Dimensi GIF dari chip lebar: rasio sumber dipertahankan,
 *  tidak pernah upscale melewati lebar sumber, cap 640. */
export function dimensiGifVideo(
  lebarSumber: number, tinggiSumber: number, chipLebar: number,
): { lebar: number; tinggi: number } {
  const lebar = Math.max(2, Math.min(chipLebar, lebarSumber, CAP_GIF_VIDEO_LEBAR));
  const tinggi = Math.max(2, Math.round((lebar * tinggiSumber) / Math.max(1, lebarSumber)));
  return { lebar, tinggi };
}

/** Validasi pilihan GIF video terhadap cap berlabel.
 *  `masalah` kosong = boleh ekspor; perkiraan selalu
 *  dihitung agar meter hidup walau melewati cap. */
export function validasiGifVideo(o: {
  durasiDtk: number; fps: number; lebar: number; tinggi: number;
}): { bingkai: number; perkiraan: number; masalah: string[] } {
  const bingkai = jumlahBingkaiGif(o.durasiDtk, o.fps);
  const masalah: string[] = [];
  if (o.durasiDtk > CAP_GIF_VIDEO_DURASI_DTK) {
    masalah.push(`Rentang ${o.durasiDtk.toFixed(1).replace('.', ',')} detik melebihi batas berlabel ${CAP_GIF_VIDEO_DURASI_DTK} detik untuk GIF — persempit rentangnya, atau tetap video lewat Potong Video.`);
  }
  if (bingkai > CAP_GIF_VIDEO_BINGKAI) {
    masalah.push(`${bingkai} bingkai melebihi batas berlabel ${CAP_GIF_VIDEO_BINGKAI} bingkai — turunkan fps atau persempit rentang.`);
  }
  if (bingkai * o.lebar * o.tinggi > CAP_GIF_VIDEO_PIKSEL_BINGKAI) {
    masalah.push(`Total ${bingkai} bingkai ${o.lebar}×${o.tinggi} melewati anggaran memori tab — turunkan lebar atau fps.`);
  }
  return { bingkai, perkiraan: perkiraanGif(bingkai, o.lebar, o.tinggi), masalah };
}

/** Pilihan bitrate jujur: angka kbps saja, tanpa klaim
 *  kualitas di luar bitrate (brief TAM-13). */
export const MP3_BITRATE_KBPS = [96, 128, 192, 320] as const;
export const OPUS_BITRATE_KBPS = [64, 96, 128, 192] as const;

export type FormatAudio = 'mp3' | 'wav' | 'opus';

/** Perkiraan ukuran hasil ekstrak audio (byte). WAV =
 *  PCM 16-bit tak terkompresi: sampleRate x kanal x 2. */
export function perkiraanAudio(o: {
  format: FormatAudio; bitrateKbps: number; durasiDtk: number;
  sampleRate: number; kanal: number;
}): number {
  if (o.format === 'wav') {
    return Math.round(o.sampleRate * Math.max(1, o.kanal) * 2 * o.durasiDtk);
  }
  return Math.round((o.bitrateKbps * 1000 * o.durasiDtk) / 8);
}

/** Salin trek apa adanya hanya masuk akal bila codec
 *  sumber memang codec kontainer tujuan. */
export function salinAudioCocok(
  codecSumber: string | null | undefined, format: FormatAudio,
): boolean {
  if (!codecSumber) return false;
  if (format === 'mp3') return codecSumber === 'mp3';
  if (format === 'opus') return codecSumber === 'opus';
  return codecSumber.startsWith('pcm-');
}

/** Akumulator peaks waveform streaming: buffer dekode
 *  datang berurutan, hanya nilai puncak per bucket yang
 *  disimpan (PCM utuh tidak ditampung). */
export function buatAkumulatorPeaks(durasiDtk: number, buckets: number) {
  const peaks = new Float32Array(Math.max(1, buckets));
  const perBucket = Math.max(0.001, durasiDtk) / peaks.length;
  return {
    tambah(waktuMulai: number, kanal: Float32Array[], sampleRate: number) {
      if (!kanal.length || sampleRate <= 0) return;
      const panjang = kanal[0].length;
      // Langkah sampling: peaks visual tidak butuh tiap
      // sampel; ~1 dari 16 cukup dan jauh lebih ringan.
      const langkah = Math.max(1, Math.floor(sampleRate / 4000));
      for (let i = 0; i < panjang; i += langkah) {
        const t = waktuMulai + i / sampleRate;
        const b = Math.min(peaks.length - 1, Math.max(0, Math.floor(t / perBucket)));
        for (const ch of kanal) {
          const v = Math.abs(ch[i]);
          if (v > peaks[b]) peaks[b] = v;
        }
      }
    },
    hasil(): number[] {
      return Array.from(peaks, (v) => Math.min(1, v));
    },
  };
}

/** Nama berkas hasil dari nama sumber. */
export function namaHasil(sumber: string, akhiran: string, ekstensi: string): string {
  const dasar = sumber.replace(/\.[^.]+$/, '').trim() || 'video';
  return `${dasar}-${akhiran}.${ekstensi}`;
}
