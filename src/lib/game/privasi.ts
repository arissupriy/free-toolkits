// Klaim privasi kondisional Game Nusantara (fondasi §8.4, keputusan
// D-2): tool tetap zero-upload selamanya; game local-first; hanya
// save game yang pemain pilih sinkronkan yang kelak meninggalkan
// perangkat. Sinkronisasi dibangun GAM-3 (kode anonim, /api/*);
// game 'cloud-opsional' wajib terdaftar di GAME_IDS worker +
// blok CSP permukaan auth _headers + FULL_RELOAD_SLUGS.

export type SimpanGame = 'tanpa' | 'lokal' | 'cloud-opsional';

export interface KlaimPrivasi {
  /** Penanda pendek di kartu/badge halaman. */
  pendek: string;
  /** Kalimat badge privasi lengkap. */
  badge: string;
  /** Tooltip penjelasan jujur. */
  judul: string;
}

const TOOL: KlaimPrivasi = {
  pendek: '0 KB diunggah',
  badge: '100% lokal — file tidak pernah meninggalkan perangkatmu (terverifikasi CSP)',
  judul: "Kebijakan CSP situs ini (connect-src 'self' blob: data:) membuat browser memblokir semua unggahan. Cek di DevTools > Network.",
};

/** Klaim untuk entri registry: tanpa objek game = tool zero-upload. */
export function klaimPrivasi(simpan?: SimpanGame | null): KlaimPrivasi {
  switch (simpan) {
    case 'tanpa':
      return {
        pendek: 'Tanpa simpan',
        badge: 'Main langsung di perangkatmu — game ini tidak menyimpan progres',
        judul: 'Game berjalan sepenuhnya di browser dan tidak menyimpan progres apa pun.',
      };
    case 'lokal':
      return {
        pendek: 'Progres di perangkat ini',
        badge: 'Progres tersimpan di perangkat ini — tanpa akun, tanpa unggah',
        judul: 'Save game hanya ada di browser ini (IndexedDB). Menghapus data situs atau berganti perangkat menghilangkan progres; gunakan kode cadangan di dalam game untuk memindahkannya.',
      };
    case 'cloud-opsional':
      return {
        pendek: 'Progres di perangkat ini · sinkronisasi opsional',
        badge: 'Progres tersimpan di perangkat ini — sinkronisasi ke akun hanya bila kamu memilih masuk',
        judul: 'Tanpa masuk, progres hanya ada di perangkat ini. Masuk bersifat opsional dan hanya menyinkronkan save game ini; tidak ada konten yang terkunci di balik login.',
      };
    default:
      return TOOL;
  }
}
