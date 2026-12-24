// Arketipe layout per tool (konsep layout per tool 2026-12-24,
// docs/concepts/layout-wave1-studio3d-pilot-20261224.md): kerangka
// halaman mengikuti cara kerja tool, bukan satu cetakan untuk semua.
// Field registry `layout` memilih arketipe; tool tanpa field ini
// memakai layout halaman standar sampai wave-nya berjalan.
// Urutan = urutan wave: Editor/Studio, Batch/Berkas, Perangkat live,
// Simulasi/Permainan, Lab misi, Pemeriksa/Laporan, Dataset/Tabel,
// Generator/Galeri, Kalkulator hasil langsung, Konverter dua panel.
export const TOOL_LAYOUTS = [
  'editor',
  'batch',
  'perangkat',
  'simulasi',
  'lab',
  'pemeriksa',
  'dataset',
  'generator',
  'kalkulator',
  'konverter',
] as const;

export type ToolLayoutArchetype = (typeof TOOL_LAYOUTS)[number];
