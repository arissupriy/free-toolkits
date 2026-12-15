// Deklarasi tipe subset opentype.js 2.0.2 + wawoff2 2.0.1 yang
// dipakai font-engine.ts (kedua paket tidak membawa tipe;
// permukaan API dibaca dari dist/build sebenarnya + probe TAM-3).
declare module 'opentype.js' {
  export interface GlyphFont { index: number; name?: string; unicode?: number }
  export interface FontTerparse {
    names: Record<string, Record<string, Record<string, string>>>;
    glyphs: { length: number; get(i: number): GlyphFont };
    unitsPerEm: number;
    ascender: number;
    descender: number;
    tables: Record<string, { fsType?: number } | undefined>;
    charToGlyphIndex(c: string): number;
    charToGlyph(c: string): GlyphFont;
  }
  export function parse(buffer: ArrayBuffer): FontTerparse;
  export class Font {
    constructor(opsi: {
      familyName: string; styleName: string; unitsPerEm: number;
      ascender: number; descender: number; glyphs: GlyphFont[];
    });
    toArrayBuffer(): ArrayBuffer;
  }
}
declare module 'wawoff2/compress.js' {
  const compress: (buffer: Uint8Array) => Promise<Uint8Array>;
  export default compress;
}
declare module 'wawoff2/decompress.js' {
  const decompress: (buffer: Uint8Array) => Promise<Uint8Array>;
  export default decompress;
}
