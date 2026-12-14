// Fondasi izin/perangkat bersama Kategori 16 (PER-6, spec §1.D.3-6,
// §3.B): lahir di sprint mic+webcam sesuai ponytail — keadaan
// terdesain (ditolak/tidak ada/sibuk/tidak didukung/gagal) dengan
// langkah pemulihan, label privasi pratinjau, label perangkat jujur
// sesudah izin, dan penghentian trek. Logika murni teruji Node;
// getUserMedia sendiri hanya dipanggil komponen dari gestur eksplisit.

/** Label privasi wajib selama pratinjau hidup (spec §1.D.4). */
export const LABEL_PRATINJAU =
  'Pratinjau lokal — tidak direkam, tidak dikirim.';

/** Perilaku tersembunyi yang dinyatakan persis di UI kedua tool. */
export const SEMBUNYI_MS = 5000;
export const LABEL_SEMBUNYI =
  'Pratinjau berhenti otomatis bila tab tersembunyi lebih dari 5 detik, ' +
  'saat kamu menekan Berhenti, atau saat meninggalkan halaman ini.';

export type JenisPerangkat = 'mikrofon' | 'kamera';

export type KeadaanIzin =
  | 'awal' // belum diminta — getUserMedia belum pernah dipanggil
  | 'meminta' // menunggu jawaban prompt browser
  | 'hidup' // trek aktif, pratinjau berjalan
  | 'ditolak'
  | 'tidak-ada'
  | 'sibuk'
  | 'tidak-didukung'
  | 'gagal';

export type PeristiwaIzin =
  | 'mulai' // klik tombol nyalakan (satu-satunya pemicu getUserMedia)
  | 'berhasil'
  | 'berhenti' // Berhenti / navigasi SPA / tab tersembunyi lama
  | 'galat-ditolak'
  | 'galat-tidak-ada'
  | 'galat-sibuk'
  | 'galat-tidak-didukung'
  | 'galat-lain';

/**
 * Mesin keadaan izin. Transisi tak sah dikembalikan apa adanya
 * (mis. 'berhasil' tanpa 'mulai' tidak menghidupkan apa pun) —
 * pratinjau hanya hidup lewat gestur eksplisit.
 */
export function transisiIzin(k: KeadaanIzin, p: PeristiwaIzin): KeadaanIzin {
  switch (p) {
    case 'mulai':
      return k === 'meminta' ? k : 'meminta';
    case 'berhasil':
      return k === 'meminta' ? 'hidup' : k;
    case 'berhenti':
      return k === 'hidup' || k === 'meminta' ? 'awal' : k;
    case 'galat-ditolak':
      return k === 'meminta' ? 'ditolak' : k;
    case 'galat-tidak-ada':
      return k === 'meminta' ? 'tidak-ada' : k;
    case 'galat-sibuk':
      return k === 'meminta' ? 'sibuk' : k;
    case 'galat-tidak-didukung':
      return 'tidak-didukung';
    case 'galat-lain':
      return k === 'meminta' ? 'gagal' : k;
  }
}

export function peristiwaGalat(namaGalat: string): PeristiwaIzin {
  switch (namaGalat) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'galat-ditolak';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'galat-tidak-ada';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'galat-sibuk';
    case 'NotSupportedError':
      return 'galat-tidak-didukung';
    default:
      return 'galat-lain';
  }
}

export interface TeksKeadaan {
  judul: string;
  penjelasan: string;
  langkah: string[];
}

/** Teks keadaan gagal terdesain + langkah pemulihan (spec §1.D.6). */
export function teksKeadaan(
  k: KeadaanIzin, jenis: JenisPerangkat,
): TeksKeadaan | null {
  const alat = jenis === 'mikrofon' ? 'mikrofon' : 'kamera';
  const Alat = jenis === 'mikrofon' ? 'Mikrofon' : 'Kamera';
  switch (k) {
    case 'ditolak':
      return {
        judul: `Izin ${alat} ditolak`,
        penjelasan:
          `Browser belum mengizinkan halaman ini memakai ${alat}mu, jadi ` +
          'tidak ada pratinjau yang berjalan. Itu keputusan yang aman — ' +
          'kamu bisa mengubahnya kapan pun.',
        langkah: [
          `Klik ikon gembok / pengaturan situs di bilah alamat browser, lalu izinkan ${Alat}.`,
          'Di Chrome/Edge: Pengaturan → Privasi dan keamanan → Pengaturan situs → ' +
            `${Alat} → izinkan situs ini. Di Firefox: ikon izin di bilah alamat. ` +
            'Di Safari: Pengaturan → Situs web → ' + Alat + '.',
          `Periksa juga izin ${alat} tingkat sistem operasi untuk browser ini.`,
          'Sesudah izin dibuka, tekan tombol nyalakan lagi di halaman ini.',
        ],
      };
    case 'tidak-ada':
      return {
        judul: `${Alat} tidak ditemukan`,
        penjelasan:
          `Browser tidak menemukan ${alat} yang dapat dipakai, atau ` +
          'pengaturan yang diminta tidak tersedia di perangkat ini.',
        langkah: [
          `Sambungkan ${alat} (USB/Bluetooth) dan tunggu beberapa detik sampai dikenali sistem.`,
          jenis === 'kamera'
            ? 'Periksa penutup privasi fisik / tombol mute kamera di laptop bila ada.'
            : 'Periksa tombol mute fisik di headset atau kabel bila ada.',
          `Pastikan ${alat} dipilih sebagai perangkat masukan bawaan di pengaturan suara sistem operasi.`,
          'Coba lagi; bila tetap tidak ada, coba browser lain untuk membedakan masalah perangkat dan browser.',
        ],
      };
    case 'sibuk':
      return {
        judul: `${Alat} sedang dipakai aplikasi lain`,
        penjelasan:
          `Perangkat ditemukan tetapi tidak dapat dibuka — biasanya karena ` +
          `aplikasi rapat, perekam, atau tab lain sedang memegang ${alat} ini.`,
        langkah: [
          `Tutup atau jeda aplikasi lain yang memakai ${alat} (Zoom, Meet, Teams, OBS, tab perekam).`,
          'Tunggu beberapa detik, lalu tekan tombol nyalakan lagi.',
          `Bila ada ${alat} kedua, sambungkan dan pilih dari daftar perangkat sesudah izin diberikan.`,
        ],
      };
    case 'tidak-didukung':
      return {
        judul: `Browser ini tidak menyediakan akses ${alat}`,
        penjelasan:
          'API perangkat (getUserMedia) tidak tersedia di browser atau ' +
          'konteks ini — misalnya halaman tidak aman (bukan HTTPS) atau ' +
          'browser lama. Tidak ada tombol rusak: memang tidak ada jalur ' +
          'yang dapat dibuka dari sini.',
        langkah: [
          'Buka halaman ini lewat HTTPS di browser modern (Chrome, Edge, Firefox, Safari terbaru).',
          `Periksa bahwa izin ${alat} untuk browser ini tidak diblokir sistem operasi.`,
        ],
      };
    case 'gagal':
      return {
        judul: `${Alat} gagal dinyalakan`,
        penjelasan:
          'Browser mengembalikan kesalahan yang tidak terklasifikasi. ' +
          'Nama teknisnya tampil kecil di bawah untuk keperluan diagnosis.',
        langkah: [
          'Tekan tombol nyalakan sekali lagi.',
          `Cabut dan sambungkan ulang ${alat}, atau tutup aplikasi lain yang mungkin memegangnya.`,
          'Bila berulang, muat ulang halaman atau coba browser lain.',
        ],
      };
    default:
      return null;
  }
}

export interface InfoPerangkat {
  deviceId: string;
  label: string; // apa adanya dari enumerateDevices (boleh kosong)
  groupId?: string;
}

/**
 * Label pemilih perangkat yang jujur: sebelum izin, label biasanya
 * kosong (U2) — dinyatakan apa adanya, tidak dikarang. Sesudah izin
 * label asli dipakai; yang tetap kosong diberi nomor urut + catatan.
 */
export function labelPilihanPerangkat(
  daftar: InfoPerangkat[], jenis: JenisPerangkat,
): { deviceId: string; teks: string; labelAsli: boolean }[] {
  const Alat = jenis === 'mikrofon' ? 'Mikrofon' : 'Kamera';
  return daftar.map((d, i) => {
    const asli = d.label.trim();
    return {
      deviceId: d.deviceId,
      teks: asli || `${Alat} ${i + 1} (nama tidak diekspos browser)`,
      labelAsli: Boolean(asli),
    };
  });
}

export interface TrekMinimal {
  stop(): void;
  readyState?: string;
}

/** Hentikan semua trek; kembalikan jumlah yang benar-benar dihentikan. */
export function hentikanTrek(trek: TrekMinimal[]): number {
  let n = 0;
  for (const t of trek) {
    try {
      t.stop();
      n++;
    } catch { /* trek sudah mati: abaikan */ }
  }
  return n;
}
