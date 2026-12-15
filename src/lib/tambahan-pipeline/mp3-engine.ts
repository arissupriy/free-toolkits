// mp3-engine.ts — encoder MP3 LAME lewat
// @mediabunny/mp3-encoder 1.66.6 (paket MPL-2.0, LAME
// 3.100 di dalamnya LGPL-2.0-or-later; delta D-5/D-12).
// Modul ini SENGAJA terpisah dan hanya diimpor dinamis
// saat pengguna benar-benar mengekspor MP3 tanpa
// encoder native browser — chunk-nya (wasm LAME
// tertanam, worker blob:) tidak pernah dimuat halaman
// lain, pilihan WAV/Opus, atau mode salin trek.
// Notice: public/licenses/lame-LGPL-2.0-or-later.txt.

let terdaftar = false;

/** Daftarkan encoder LAME ke mediabunny (sekali saja).
 *  Panggil hanya sesudah probeAudioKeluaran membuktikan
 *  tidak ada encoder MP3 native, agar probe tidak
 *  terkontaminasi registrasi ini. */
export async function pastikanEncoderMp3(): Promise<void> {
  if (terdaftar) return;
  const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
  registerMp3Encoder();
  terdaftar = true;
}
