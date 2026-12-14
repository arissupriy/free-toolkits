// Probe kapabilitas + label privasi bersama Kategori 16
// (spec §4.A: probe, jangan tebak). Setipis kebutuhan nyata:
// keadaan izin/perangkat terdesain lahir di PER-6 saat mic/webcam
// membutuhkannya (ponytail), bukan di sini.

/** Label privasi kategori: tampil di workspace tiap tool. */
export const LABEL_LOKAL =
  'Berjalan 100% lokal di perangkatmu — tidak direkam, tidak dikirim, tanpa akun.';

export interface SinyalSentuh {
  coarse: boolean; // matchMedia('(pointer: coarse)')
  fine: boolean; // matchMedia('(pointer: fine)')
  maxTouchPoints: number;
}

/**
 * Sentuh-utama = pointer kasar tanpa pointer halus (HP/tablet).
 * Laptop layar sentuh punya keduanya -> bukan sentuh-utama,
 * jadi label desktop-first tidak menakut-nakuti pengguna desktop.
 */
export function sentuhUtama(s: SinyalSentuh): boolean {
  return s.coarse && !s.fine && s.maxTouchPoints > 0;
}

/** Baca sinyal sentuh dari browser saat ini (probe, bukan tebakan UA). */
export function sinyalSentuhBrowser(): SinyalSentuh {
  return {
    coarse: window.matchMedia('(pointer: coarse)').matches,
    fine: window.matchMedia('(pointer: fine)').matches,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  };
}
