// Klaim privasi kondisional Game Nusantara (fondasi §8.4, keputusan
// D-2): tool tetap zero-upload selamanya; game local-first; hanya
// save game yang pemain pilih sinkronkan yang kelak meninggalkan
// perangkat. Sinkronisasi BELUM dibangun (GAM-3) — tidak ada game
// yang boleh mendeklarasikan 'cloud-opsional' sebelum itu live,
// dan copy di bawah tidak mengklaim sinkronisasi sudah ada untuk
// game 'lokal'/'tanpa'.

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
      // Hanya sah dipakai sesudah sinkronisasi GAM-3 live.
      return {
        pendek: 'Progres di perangkat ini · sinkronisasi opsional',
        badge: 'Progres tersimpan di perangkat ini — sinkronisasi ke akun hanya bila kamu memilih masuk',
        judul: 'Tanpa masuk, progres hanya ada di perangkat ini. Masuk bersifat opsional dan hanya menyinkronkan save game ini; tidak ada konten yang terkunci di balik login.',
      };
    default:
      return TOOL;
  }
}
