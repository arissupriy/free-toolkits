// Logika murni tes-webcam (PER-6, spec §2.4): preset permintaan
// resolusi vs yang diberikan, readout track.getSettings() aktual
// (kosong = tidak dilaporkan browser), fps dari cap frame tampil
// berlabel metode (rVFC probe / fallback rAF, U2), luminansi
// perkiraan berlabel, ringkasan angka saja. Kartu hasil tidak pernah
// memuat gambar wajah; tidak ada tombol foto/rekam v1 (delta D-3.4).

export interface PresetResolusi {
  id: string;
  label: string;
  lebar: number | null; // null = maksimal (tanpa constraint ukuran)
  tinggi: number | null;
}

export const PRESET_RESOLUSI: PresetResolusi[] = [
  { id: '480p', label: '480p', lebar: 854, tinggi: 480 },
  { id: '720p', label: '720p', lebar: 1280, tinggi: 720 },
  { id: '1080p', label: '1080p', lebar: 1920, tinggi: 1080 },
  { id: 'maksimal', label: 'Maksimal', lebar: null, tinggi: null },
];

export function presetDariId(id: string): PresetResolusi {
  return PRESET_RESOLUSI.find((p) => p.id === id) ?? PRESET_RESOLUSI[1];
}

export type ArahKamera = 'user' | 'environment';

/** Constraint video: ideal (bukan exact) agar negosiasi terlihat. */
export function constraintVideo(s: {
  preset: PresetResolusi;
  deviceId?: string;
  facingMode?: ArahKamera;
}): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  if (s.preset.lebar && s.preset.tinggi) {
    c.width = { ideal: s.preset.lebar };
    c.height = { ideal: s.preset.tinggi };
  }
  if (s.deviceId) c.deviceId = { exact: s.deviceId };
  else if (s.facingMode) c.facingMode = { ideal: s.facingMode };
  return c;
}

export interface PengaturanVideo {
  width?: number;
  height?: number;
  frameRate?: number;
  facingMode?: string;
  aspectRatio?: number;
}

export function formatResolusi(s: PengaturanVideo): string {
  return s.width && s.height
    ? `${s.width}×${s.height}`
    : 'tidak dilaporkan browser';
}

/** Readout dari nilai aktual getSettings(); kosong dinyatakan. */
export function readoutVideo(
  s: PengaturanVideo, namaPerangkat: string,
): { label: string; nilai: string }[] {
  return [
    { label: 'Resolusi aktual', nilai: formatResolusi(s) },
    {
      label: 'Frame rate trek',
      nilai: s.frameRate
        ? `${Math.round(s.frameRate * 10) / 10} fps (dilaporkan browser)`
        : 'tidak dilaporkan browser',
    },
    {
      label: 'Arah kamera',
      nilai: s.facingMode === 'user' ? 'depan (user)'
        : s.facingMode === 'environment' ? 'belakang (environment)'
        : s.facingMode || 'tidak dilaporkan browser',
    },
    {
      label: 'Perangkat',
      nilai: namaPerangkat.trim() || 'nama tidak diekspos browser',
    },
  ];
}

/** Diminta vs diberikan — selisihnya adalah diagnosisnya (spec §2.4). */
export function bandingResolusi(
  preset: PresetResolusi, s: PengaturanVideo,
): string {
  if (!preset.lebar || !preset.tinggi) {
    return `Diminta: maksimal · Diberikan: ${formatResolusi(s)} — ` +
      'ini batas yang dinegosiasikan browser/perangkat tanpa constraint ukuran.';
  }
  const diminta = `${preset.lebar}×${preset.tinggi}`;
  if (!s.width || !s.height) {
    return `Diminta: ${diminta} · Diberikan: tidak dilaporkan browser, ` +
      'jadi kesesuaiannya tidak dapat dinilai dari halaman ini.';
  }
  if (s.width >= preset.lebar && s.height >= preset.tinggi) {
    return `Diminta: ${diminta} · Diberikan: ${s.width}×${s.height} — sesuai permintaan.`;
  }
  return `Diminta: ${diminta} · Diberikan: ${s.width}×${s.height} — ` +
    'lebih rendah dari permintaan; penyebab lazim: batas sensor/driver, ' +
    'cahaya rendah, atau negosiasi browser. Inilah resolusi yang benar-benar sampai ke halaman.';
}

/**
 * Fps dari cap waktu frame yang benar-benar tampil (ms monoton).
 * Median interval; <10 cap atau interval tak masuk akal -> null.
 */
export function fpsDariCap(capMs: number[]): number | null {
  const valid = capMs.filter((t) => Number.isFinite(t)).sort((a, b) => a - b);
  if (valid.length < 10) return null;
  const interval: number[] = [];
  for (let i = 1; i < valid.length; i++) {
    const d = valid[i] - valid[i - 1];
    if (d > 0 && d < 1000) interval.push(d);
  }
  if (interval.length < 9) return null;
  interval.sort((a, b) => a - b);
  const median = interval[Math.floor(interval.length / 2)];
  return median > 0 ? 1000 / median : null;
}

export type MetodeFps = 'requestVideoFrameCallback' | 'requestAnimationFrame';

export function labelMetodeFps(m: MetodeFps): string {
  return m === 'requestVideoFrameCallback'
    ? 'fps terukur dari frame video yang tampil (requestVideoFrameCallback)'
    : 'fps terukur dari frame yang tampil (fallback requestAnimationFrame — browser ini tidak menyediakan requestVideoFrameCallback)';
}

/** Luminansi rata-rata 0..1 dari data RGBA tercuplik. */
export function rataLuminansi(rgba: ArrayLike<number>): number | null {
  if (rgba.length < 4) return null;
  let jumlah = 0;
  let n = 0;
  for (let i = 0; i + 2 < rgba.length; i += 4) {
    jumlah += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    n++;
  }
  return n ? jumlah / n / 255 : null;
}

export interface LabelCahaya { label: string; saran: string }

/** Ambang heuristik berlabel perkiraan/panduan (bukan pengukuran lux). */
export function labelCahaya(lum: number | null): LabelCahaya {
  if (lum === null || !Number.isFinite(lum)) {
    return {
      label: 'Cahaya: belum terukur',
      saran: 'Indikator terang/gelap adalah perkiraan dari luminansi frame pratinjau, bukan pengukuran lux.',
    };
  }
  if (lum < 0.18) {
    return {
      label: 'Cahaya: cenderung gelap (perkiraan)',
      saran: 'Hadapkan wajah ke sumber cahaya (jendela/lampu di depan, bukan di belakang) agar wajah tidak siluet dan fps kamera tidak turun.',
    };
  }
  if (lum > 0.82) {
    return {
      label: 'Cahaya: cenderung sangat terang (perkiraan)',
      saran: 'Kurangi cahaya langsung ke lensa atau geser posisi agar wajah tidak silau/putih terbakar.',
    };
  }
  return {
    label: 'Cahaya: cukup (perkiraan)',
    saran: 'Luminansi frame berada di rentang nyaman panduan. Pertahankan cahaya dari depan wajah.',
  };
}

export interface HasilWebcam {
  resolusi: string;
  fpsTerukur: number | null;
  presetLabel: string;
}

/** Ringkasan riwayat/kartu: angka saja, tanpa gambar wajah. */
export function ringkasanHasilWebcam(h: HasilWebcam): string {
  const fps = h.fpsTerukur === null
    ? 'fps belum terukur'
    : `${Math.round(h.fpsTerukur)} fps terukur`;
  return `${h.resolusi} · ${fps} · diminta ${h.presetLabel}`;
}

export function detailHasilWebcam(): string {
  return 'angka ringkasan saja · tanpa gambar wajah, video tidak disimpan';
}
