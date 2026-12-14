// Logika murni tes-layar (PER-5, spec §2.5): urutan 9 pola uji,
// penanda temuan perkiraan ketukan pengguna, dan ringkasan sesi
// untuk kartu/riwayat. Browser tidak dapat melihat piksel fisik
// layar — mata pengguna adalah sensornya, tool menyediakan
// kondisinya; posisi temuan selalu dilabeli perkiraan, bukan
// deteksi otomatis.

export interface PolaLayar {
  id: string;
  label: string;
  /** Warna/gradien CSS latar pola (papan catur & teks digambar komponen). */
  latar: string;
  /** Satu baris "yang dicari di pola ini" (spec §2.5). */
  cari: string;
}

export const POLA_LAYAR: PolaLayar[] = [
  { id: 'putih', label: 'Putih', latar: '#ffffff',
    cari: 'Dead pixel gelap, noda, dan bercak kuning/kotor di panel.' },
  { id: 'hitam', label: 'Hitam', latar: '#000000',
    cari: 'Stuck pixel terang yang menyala sendiri dan bleeding cahaya di tepi layar.' },
  { id: 'merah', label: 'Merah', latar: '#ff0000',
    cari: 'Subpiksel merah yang mati atau menyala terus (titik menyimpang dari merah penuh).' },
  { id: 'hijau', label: 'Hijau', latar: '#00ff00',
    cari: 'Subpiksel hijau yang mati atau menyala terus (titik menyimpang dari hijau penuh).' },
  { id: 'biru', label: 'Biru', latar: '#0000ff',
    cari: 'Subpiksel biru yang mati atau menyala terus (titik menyimpang dari biru penuh).' },
  { id: 'abu', label: 'Abu 50%', latar: '#808080',
    cari: 'Ketidakrataan cahaya (dirty screen effect) dan bercak terang/gelap samar.' },
  { id: 'gradien', label: 'Gradien halus',
    latar: 'linear-gradient(90deg, #000000, #ffffff)',
    cari: 'Banding: pita-pita tegas pada gradien yang seharusnya mulus.' },
  { id: 'catur', label: 'Papan catur halus', latar: '#ffffff',
    cari: 'Ketajaman dan pola moiré/berdenyut pada detail halus hitam-putih.' },
  { id: 'teks', label: 'Garis teks kecil', latar: '#ffffff',
    cari: 'Keterbacaan teks kecil dan ketajaman tepi huruf di seluruh layar.' },
];

export const JUMLAH_POLA = POLA_LAYAR.length;

/** Indeks pola berikutnya, memutar sesudah pola terakhir. */
export function polaBerikutnya(i: number): number {
  return ((i + 1) % JUMLAH_POLA + JUMLAH_POLA) % JUMLAH_POLA;
}

/** Indeks pola sebelumnya, memutar sebelum pola pertama. */
export function polaSebelumnya(i: number): number {
  return ((i - 1) % JUMLAH_POLA + JUMLAH_POLA) % JUMLAH_POLA;
}

export function polaValid(id: unknown): id is string {
  return typeof id === 'string' && POLA_LAYAR.some((p) => p.id === id);
}

/** Daftar pola terperiksa yang bersih: unik, hanya id dikenal, urut spec. */
export function normalisasiTerperiksa(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const set = new Set(ids.filter(polaValid));
  return POLA_LAYAR.map((p) => p.id).filter((id) => set.has(id));
}

export interface Temuan {
  x: number; // 0..1 dari kiri
  y: number; // 0..1 dari atas
}

export const MAKS_TEMUAN = 20;

const jepit01 = (v: number) => Math.min(1, Math.max(0, v));

/** Temuan dari ketukan denah; null bila koordinat tidak masuk akal. */
export function buatTemuan(x: number, y: number): Temuan | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: jepit01(x), y: jepit01(y) };
}

export function normalisasiTemuan(raw: unknown): Temuan[] {
  if (!Array.isArray(raw)) return [];
  const out: Temuan[] = [];
  for (const t of raw) {
    if (!t || typeof t !== 'object') continue;
    const { x, y } = t as Record<string, unknown>;
    if (typeof x !== 'number' || typeof y !== 'number') continue;
    const valid = buatTemuan(x, y);
    if (valid) out.push(valid);
    if (out.length >= MAKS_TEMUAN) break;
  }
  return out;
}

/** Label posisi kasar 3×3, mis. "kanan atas", "tengah". */
export function labelPosisi(t: Temuan): string {
  const kolom = t.x < 1 / 3 ? 'kiri' : t.x > 2 / 3 ? 'kanan' : 'tengah';
  const baris = t.y < 1 / 3 ? 'atas' : t.y > 2 / 3 ? 'bawah' : 'tengah';
  if (kolom === 'tengah' && baris === 'tengah') return 'tengah layar';
  if (baris === 'tengah') return `${kolom} tengah`;
  if (kolom === 'tengah') return `tengah ${baris}`;
  return `${kolom} ${baris}`;
}

export interface HasilLayar {
  terperiksa: number; // jumlah pola yang sudah dilihat
  temuan: number; // jumlah penanda perkiraan
}

export function ringkasanHasilLayar(h: HasilLayar): string {
  const pola = `${h.terperiksa}/${JUMLAH_POLA} pola diperiksa`;
  return h.temuan === 0
    ? `${pola} · tanpa temuan ditandai`
    : `${pola} · ${h.temuan} temuan ditandai`;
}

export function detailHasilLayar(temuan: Temuan[]): string {
  if (temuan.length === 0) {
    return 'Posisi temuan adalah perkiraan ketukan, bukan deteksi otomatis';
  }
  const posisi = temuan.map(labelPosisi).join(', ');
  return `Perkiraan posisi: ${posisi} (ketukan pengguna, bukan deteksi otomatis)`;
}
