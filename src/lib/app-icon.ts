// app-icon-letter-favicon (Wave D): daftar ukuran ikon platform,
// pembangun ICO (PNG tertanam), dan manifest PWA. Melengkapi
// favicon-generator (paket favicon dari gambar): di sini sumber
// huruf/emoji/gambar menjadi ikon aplikasi iOS/Android/PWA lengkap.
export interface UkuranIkon { path: string; ukuran: number; label: string }
export const UKURAN_IOS: UkuranIkon[] = [
  { path: 'ios/icon-1024.png', ukuran: 1024, label: 'App Store 1024' },
  { path: 'ios/icon-180.png', ukuran: 180, label: 'iPhone @3x 180' },
  { path: 'ios/icon-167.png', ukuran: 167, label: 'iPad Pro 167' },
  { path: 'ios/icon-152.png', ukuran: 152, label: 'iPad @2x 152' },
  { path: 'ios/icon-120.png', ukuran: 120, label: 'iPhone @2x 120' },
  { path: 'ios/icon-87.png', ukuran: 87, label: 'Settings @3x 87' },
  { path: 'ios/icon-80.png', ukuran: 80, label: 'Spotlight @2x 80' },
  { path: 'ios/icon-76.png', ukuran: 76, label: 'iPad 76' },
  { path: 'ios/icon-60.png', ukuran: 60, label: 'iPhone 60' },
  { path: 'ios/icon-40.png', ukuran: 40, label: 'Spotlight 40' },
];
export const UKURAN_ANDROID: UkuranIkon[] = [
  { path: 'android/mipmap-mdpi/ic_launcher.png', ukuran: 48, label: 'mdpi 48' },
  { path: 'android/mipmap-hdpi/ic_launcher.png', ukuran: 72, label: 'hdpi 72' },
  { path: 'android/mipmap-xhdpi/ic_launcher.png', ukuran: 96, label: 'xhdpi 96' },
  { path: 'android/mipmap-xxhdpi/ic_launcher.png', ukuran: 144, label: 'xxhdpi 144' },
  { path: 'android/mipmap-xxxhdpi/ic_launcher.png', ukuran: 192, label: 'xxxhdpi 192' },
  { path: 'android/play-store-512.png', ukuran: 512, label: 'Play Store 512' },
];
export const UKURAN_PWA: UkuranIkon[] = [
  { path: 'pwa/icon-192.png', ukuran: 192, label: 'PWA 192' },
  { path: 'pwa/icon-512.png', ukuran: 512, label: 'PWA 512' },
  { path: 'pwa/icon-maskable-512.png', ukuran: 512, label: 'Maskable 512' },
  { path: 'pwa/apple-touch-icon.png', ukuran: 180, label: 'Apple touch 180' },
  { path: 'pwa/favicon-32.png', ukuran: 32, label: 'Favicon 32' },
  { path: 'pwa/favicon-16.png', ukuran: 16, label: 'Favicon 16' },
];
export const SEMUA_UKURAN = [...UKURAN_IOS, ...UKURAN_ANDROID, ...UKURAN_PWA];
/** ICO dengan PNG tertanam (format modern, didukung browser & Windows). */
export function bangunIco(pngPerUkuran: Array<{ ukuran: number; png: Uint8Array }>): Uint8Array {
  const jumlah = pngPerUkuran.length;
  const header = 6 + jumlah * 16;
  const total = header + pngPerUkuran.reduce((a, p) => a + p.png.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true); // reserved
  dv.setUint16(2, 1, true); // type icon
  dv.setUint16(4, jumlah, true);
  let offset = header;
  pngPerUkuran.forEach((p, i) => {
    const dasar = 6 + i * 16;
    out[dasar] = p.ukuran >= 256 ? 0 : p.ukuran;
    out[dasar + 1] = p.ukuran >= 256 ? 0 : p.ukuran;
    out[dasar + 2] = 0; // palet
    out[dasar + 3] = 0; // reserved
    dv.setUint16(dasar + 4, 1, true); // planes
    dv.setUint16(dasar + 6, 32, true); // bit count
    dv.setUint32(dasar + 8, p.png.length, true);
    dv.setUint32(dasar + 12, offset, true);
    out.set(p.png, offset);
    offset += p.png.length;
  });
  return out;
}
export function manifestPwa(nama: string, warnaTema: string, warnaLatar: string): string {
  return JSON.stringify({
    name: nama || 'Aplikasi Saya',
    short_name: (nama || 'Aplikasi').slice(0, 12),
    start_url: '.',
    display: 'standalone',
    theme_color: warnaTema,
    background_color: warnaLatar,
    icons: [
      { src: 'pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'pwa/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 2);
}
export function cuplikanHtml(nama: string): string {
  return [
    `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">`,
    `<link rel="icon" type="image/png" href="/pwa/favicon-32.png" sizes="32x32">`,
    `<link rel="apple-touch-icon" href="/pwa/apple-touch-icon.png">`,
    `<link rel="manifest" href="/site.webmanifest">`,
    `<meta name="theme-color" content="#111827">`,
    `<!-- ${nama || 'Aplikasi'}: salin folder pwa/ + favicon.ico + site.webmanifest ke root situs -->`,
  ].join('\n');
}
