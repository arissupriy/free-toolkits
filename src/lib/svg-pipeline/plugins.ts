// Registry subset plugin SVGO 4.1.0 untuk #109 (kewajiban U5, delta
// 07-06). SVGO tidak mengekspor subpath lewat "exports" paketnya, jadi
// modul plugin diimpor lewat path berkas internalnya — tetap SVGO resmi
// 4.1.0 yang sama, BUKAN penulisan ulang.
//
// Mengapa subset, bukan optimize() bawaan: optimize() menarik SELURUH
// ±65 plugin (bundle penuh 610,9 kB min terverifikasi konsep §1.C).
// Subset v1 ini memilih 40 plugin dalam tiga kelompok risiko; yang
// SENGAJA TIDAK masuk subset v1: plugin berbasis csso/css-tree
// (inlineStyles, minifyStyles — dependensi terberat di SVGO) dan plugin
// gaya/ekspor lain di luar cakupan konsep §2 #109. Konsekuensinya
// dinyatakan jujur di UI: subset ini tidak menata-ulang CSS di dalam
// <style> selain menggabungkannya (mergeStyles).
//
// Urutan array = urutan eksekusi (mengikuti urutan preset-default SVGO,
// sisipan ditempatkan sejajar kerabatnya).

/* eslint-disable @typescript-eslint/no-explicit-any */
import * as removeDoctype from '../../../node_modules/svgo/plugins/removeDoctype.js';
import * as removeXMLProcInst from '../../../node_modules/svgo/plugins/removeXMLProcInst.js';
import * as removeComments from '../../../node_modules/svgo/plugins/removeComments.js';
import * as removeDeprecatedAttrs from '../../../node_modules/svgo/plugins/removeDeprecatedAttrs.js';
import * as removeMetadata from '../../../node_modules/svgo/plugins/removeMetadata.js';
import * as removeEditorsNSData from '../../../node_modules/svgo/plugins/removeEditorsNSData.js';
import * as cleanupAttrs from '../../../node_modules/svgo/plugins/cleanupAttrs.js';
import * as mergeStyles from '../../../node_modules/svgo/plugins/mergeStyles.js';
import * as cleanupIds from '../../../node_modules/svgo/plugins/cleanupIds.js';
import * as removeUselessDefs from '../../../node_modules/svgo/plugins/removeUselessDefs.js';
import * as cleanupNumericValues from '../../../node_modules/svgo/plugins/cleanupNumericValues.js';
import * as cleanupListOfValues from '../../../node_modules/svgo/plugins/cleanupListOfValues.js';
import * as convertColors from '../../../node_modules/svgo/plugins/convertColors.js';
import * as removeUnknownsAndDefaults from '../../../node_modules/svgo/plugins/removeUnknownsAndDefaults.js';
import * as removeNonInheritableGroupAttrs from '../../../node_modules/svgo/plugins/removeNonInheritableGroupAttrs.js';
import * as removeUselessStrokeAndFill from '../../../node_modules/svgo/plugins/removeUselessStrokeAndFill.js';
import * as cleanupEnableBackground from '../../../node_modules/svgo/plugins/cleanupEnableBackground.js';
import * as removeHiddenElems from '../../../node_modules/svgo/plugins/removeHiddenElems.js';
import * as removeEmptyText from '../../../node_modules/svgo/plugins/removeEmptyText.js';
import * as convertShapeToPath from '../../../node_modules/svgo/plugins/convertShapeToPath.js';
import * as convertEllipseToCircle from '../../../node_modules/svgo/plugins/convertEllipseToCircle.js';
import * as moveElemsAttrsToGroup from '../../../node_modules/svgo/plugins/moveElemsAttrsToGroup.js';
import * as moveGroupAttrsToElems from '../../../node_modules/svgo/plugins/moveGroupAttrsToElems.js';
import * as collapseGroups from '../../../node_modules/svgo/plugins/collapseGroups.js';
import * as convertPathData from '../../../node_modules/svgo/plugins/convertPathData.js';
import * as convertTransform from '../../../node_modules/svgo/plugins/convertTransform.js';
import * as removeEmptyAttrs from '../../../node_modules/svgo/plugins/removeEmptyAttrs.js';
import * as removeEmptyContainers from '../../../node_modules/svgo/plugins/removeEmptyContainers.js';
import * as mergePaths from '../../../node_modules/svgo/plugins/mergePaths.js';
import * as removeUnusedNS from '../../../node_modules/svgo/plugins/removeUnusedNS.js';
import * as sortAttrs from '../../../node_modules/svgo/plugins/sortAttrs.js';
import * as sortDefsChildren from '../../../node_modules/svgo/plugins/sortDefsChildren.js';
import * as reusePaths from '../../../node_modules/svgo/plugins/reusePaths.js';
import * as removeOffCanvasPaths from '../../../node_modules/svgo/plugins/removeOffCanvasPaths.js';
import * as convertOneStopGradients from '../../../node_modules/svgo/plugins/convertOneStopGradients.js';
import * as removeScripts from '../../../node_modules/svgo/plugins/removeScripts.js';
import * as removeViewBox from '../../../node_modules/svgo/plugins/removeViewBox.js';
import * as removeTitle from '../../../node_modules/svgo/plugins/removeTitle.js';
import * as removeDesc from '../../../node_modules/svgo/plugins/removeDesc.js';
import * as removeDimensions from '../../../node_modules/svgo/plugins/removeDimensions.js';

export type PluginGroup = 'aman' | 'lanjutan' | 'berisiko';

export interface SvgoPluginModule {
  name: string;
  fn: (root: any, params: any, info: any) => any;
}

export interface PluginDef {
  name: string;
  label: string;
  desc: string;
  group: PluginGroup;
  defaultOn: boolean;
  /** Peringatan wajib tampil di samping saklar (Jebakan 7). */
  warning?: string;
  mod: SvgoPluginModule;
}

const P = (
  mod: SvgoPluginModule,
  label: string,
  desc: string,
  group: PluginGroup,
  defaultOn: boolean,
  warning?: string,
): PluginDef => ({ name: mod.name, label, desc, group, defaultOn, warning, mod });

export const PLUGIN_DEFS: PluginDef[] = [
  // --- Aman: isi preset-default SVGO (minus yang berisiko/di luar subset) ---
  P(removeDoctype, 'Hapus DOCTYPE', 'Membuang deklarasi DOCTYPE warisan.', 'aman', true),
  P(removeXMLProcInst, 'Hapus instruksi XML', 'Membuang <?xml …?> di awal berkas.', 'aman', true),
  P(removeComments, 'Hapus komentar', 'Membuang komentar; komentar lisensi diawali ! dipertahankan.', 'aman', true),
  P(removeDeprecatedAttrs, 'Hapus atribut usang', 'Membuang atribut SVG 1.1 yang sudah tidak berlaku.', 'aman', true),
  P(removeMetadata, 'Hapus metadata', 'Membuang elemen <metadata>.', 'aman', true),
  P(removeEditorsNSData, 'Hapus data editor', 'Membuang namespace & data Inkscape/Illustrator.', 'aman', true),
  P(cleanupAttrs, 'Rapikan atribut', 'Membersihkan spasi/baris baru berlebih di atribut.', 'aman', true),
  P(mergeStyles, 'Gabung elemen style', 'Menggabungkan beberapa <style> menjadi satu.', 'aman', true),
  P(removeUselessDefs, 'Hapus defs tak terpakai', 'Membuang isi <defs> yang tidak dirender.', 'aman', true),
  P(cleanupNumericValues, 'Padatkan angka', 'Membulatkan nilai numerik atribut ke presisi 3.', 'aman', true),
  P(cleanupListOfValues, 'Padatkan daftar angka', 'Membulatkan daftar angka (points, viewBox, dsb.).', 'aman', true),
  P(convertColors, 'Padatkan warna', 'rgb() → hex, hex panjang → pendek bila bisa.', 'aman', true),
  P(removeUnknownsAndDefaults, 'Hapus nilai bawaan', 'Membuang atribut yang sama dengan nilai bawaannya.', 'aman', true),
  P(removeNonInheritableGroupAttrs, 'Rapikan atribut grup', 'Membuang atribut grup yang tidak diwariskan.', 'aman', true),
  P(removeUselessStrokeAndFill, 'Hapus stroke/fill sia-sia', 'Membuang stroke/fill yang tidak berpengaruh.', 'aman', true),
  P(cleanupEnableBackground, 'Rapikan enable-background', 'Membersihkan atribut enable-background tak terpakai.', 'aman', true),
  P(removeHiddenElems, 'Hapus elemen tersembunyi', 'Membuang elemen yang pasti tidak terlihat.', 'aman', true),
  P(removeEmptyText, 'Hapus teks kosong', 'Membuang elemen teks tanpa isi.', 'aman', true),
  P(convertShapeToPath, 'Bentuk → path', 'Mengubah rect/circle/line/dsb. menjadi <path>.', 'aman', true),
  P(convertEllipseToCircle, 'Elips → lingkaran', 'Mengubah elips beradius sama menjadi <circle>.', 'aman', true),
  P(moveElemsAttrsToGroup, 'Naikkan atribut ke grup', 'Memindah atribut bersama anak ke <g>.', 'aman', true),
  P(moveGroupAttrsToElems, 'Turunkan atribut grup', 'Kebalikannya: atribut <g> ke anak bila aman.', 'aman', true),
  P(collapseGroups, 'Runtuhkan grup', 'Menghilangkan <g> yang tidak perlu.', 'aman', true),
  P(convertPathData, 'Optimalkan data path', 'Memadatkan perintah path (inti "path minifier").', 'aman', true),
  P(convertTransform, 'Padatkan transform', 'Memadatkan rantai transformasi.', 'aman', true),
  P(removeEmptyAttrs, 'Hapus atribut kosong', 'Membuang atribut bernilai string kosong.', 'aman', true),
  P(removeEmptyContainers, 'Hapus wadah kosong', 'Membuang elemen wadah tanpa isi.', 'aman', true),
  P(mergePaths, 'Gabung path', 'Menggabungkan path berurutan bergaya sama.', 'aman', true),
  P(removeUnusedNS, 'Hapus namespace tak terpakai', 'Membuang deklarasi xmlns yang tidak dipakai.', 'aman', true),
  P(sortAttrs, 'Urutkan atribut', 'Urutan atribut konsisten (xmlns & xlink dulu).', 'aman', true),
  P(sortDefsChildren, 'Urutkan isi defs', 'Mengurutkan anak <defs> untuk gzip lebih baik.', 'aman', true),
  // --- Lanjutan: mengubah struktur lebih jauh; mati secara bawaan ---
  P(reusePaths, 'Pakai ulang path via <use>', 'Path identik diganti <use> + satu definisi.', 'lanjutan', false),
  P(removeOffCanvasPaths, 'Hapus path luar canvas', 'Membuang path yang seluruhnya di luar viewBox.', 'lanjutan', false),
  P(convertOneStopGradients, 'Gradien 1 stop → solid', 'Gradien satu warna diganti warna solidnya.', 'lanjutan', false),
  P(removeScripts, 'Hapus elemen script', 'Membuang <script> — SVG menjadi statis & aman disisipkan.', 'lanjutan', false),
  // --- Berisiko: peringatan wajib (Jebakan 7) ---
  P(removeViewBox, 'Hapus viewBox', 'Membuang viewBox bila width/height ada.', 'berisiko', false,
    'Tanpa viewBox, SVG tidak lagi berskala responsif mengikuti wadahnya.'),
  P(cleanupIds, 'Bersihkan & minifikasi ID', 'Mengganti ID menjadi nama pendek.', 'berisiko', false,
    'ID yang dirujuk CSS/JS eksternal atau <use> lintas berkas akan patah.'),
  P(removeTitle, 'Hapus <title>', 'Membuang elemen judul.', 'berisiko', false,
    '<title> adalah nama aksesibel SVG — menghapusnya mengurangi aksesibilitas.'),
  P(removeDesc, 'Hapus <desc>', 'Membuang elemen deskripsi.', 'berisiko', false,
    '<desc> adalah deskripsi aksesibel SVG — menghapusnya mengurangi aksesibilitas.'),
  P(removeDimensions, 'Hapus width/height', 'Membuang width/height bila viewBox ada.', 'berisiko', false,
    'Ukuran intrinsik hilang; sebagian penyisip lama butuh width/height eksplisit.'),
];

export const PLUGIN_MAP: Record<string, PluginDef> = Object.fromEntries(
  PLUGIN_DEFS.map((d) => [d.name, d]),
);

/** Nama plugin bawaan-nyala (preset aman v1). */
export const DEFAULT_ENABLED: string[] = PLUGIN_DEFS.filter((d) => d.defaultOn).map((d) => d.name);
