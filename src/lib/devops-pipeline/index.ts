// Modul DevOps bersama Kategori 8 (delta 08-15): kalkulator izin
// chmod #117 (permissions.ts, NET-3), loader dataset #118/#123
// (NET-4/NET-6), mapping Compose #122 dan generator #124 (NET-6)
// tinggal di sini. Isi dibangun pada sprint pemiliknya — tanpa kode
// spekulatif.
export * from './permissions.ts';
export * from './http-reference.ts';
export * from './mac-address.ts';
export * from './bandwidth.ts';
export * from './gitignore.ts';
export * from './robots-sitemap.ts';
// CATATAN: user-agent.ts (#119) SENGAJA tidak diekspor dari sini —
// ia mengimpor Bowser yang gerbangnya lazy hanya di halaman #119
// (delta 08-06/08-07). Mengekspornya dari index akan menyeret Bowser
// ke graf chunk tool lain yang mengimpor index ini. #119 mengimpor
// user-agent.ts langsung dari path modulnya.
// Hal yang sama berlaku untuk compose.ts (#122): ia mengimpor parser
// YAML pemenang bake-off (delta 08-08) yang lazy hanya di halaman
// #122 — #122 mengimpor compose.ts langsung dari path modulnya.
