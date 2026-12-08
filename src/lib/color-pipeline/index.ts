// Barrel color-pipeline (Kategori 7, DSG-1). Semua matematika warna lewat
// culori 4.0.2; lihat color.ts / gamut.ts / vision.ts / cmyk.ts / scale.ts.
export * from './color.ts';
export * from './cmyk.ts';
export * from './gamut.ts';
export * from './vision.ts';
export * from './scale.ts';
// contrast.ts (#99) dan image.ts (#100) sengaja TIDAK masuk barrel: tool
// yang membutuhkannya mengimpor modulnya langsung agar chunk #98 tidak ikut
// membesar oleh kode penilaian/piksel yang tidak dipakainya.
