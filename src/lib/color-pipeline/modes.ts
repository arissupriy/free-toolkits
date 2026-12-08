// Registrasi mode culori 4.0.2 yang dipakai kategori Desain — SATU tempat,
// diimpor untuk efek samping oleh semua modul color-pipeline. Hanya mode
// yang benar-benar dibutuhkan yang didaftarkan (tree-shaking culori/fn):
// rgb + lrgb (basis konversi & WCAG), hsl/hsv/hwb, oklab/oklch,
// lab/lch (D50) + lab65 (pembanding jujur D50≠D65), xyz50/xyz65, p3.
import {
  useMode,
  modeRgb,
  modeLrgb,
  modeHsl,
  modeHsv,
  modeHwb,
  modeOklab,
  modeOklch,
  modeLab,
  modeLch,
  modeLab65,
  modeXyz50,
  modeXyz65,
  modeP3,
} from 'culori/fn';

for (const m of [
  modeRgb, modeLrgb, modeHsl, modeHsv, modeHwb, modeOklab, modeOklch,
  modeLab, modeLch, modeLab65, modeXyz50, modeXyz65, modeP3,
]) {
  useMode(m);
}
