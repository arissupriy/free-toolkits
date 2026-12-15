// Deklarasi tipe subset mammoth 1.13.1 yang dipakai
// office-engine.ts (paket tidak membawa tipe; permukaan
// API dibaca dari README + probe TAM-10).
declare module 'mammoth' {
  export interface PesanMammoth { type: string; message: string }
  export interface HasilMammoth { value: string; messages: PesanMammoth[] }
  export interface GambarMammoth {
    contentType: string;
    read(encoding: 'base64'): Promise<string>;
  }
  const mammoth: {
    convertToHtml(
      input: { arrayBuffer: ArrayBuffer; buffer: Uint8Array },
      options?: {
        convertImage?: unknown;
        ignoreEmptyParagraphs?: boolean;
      },
    ): Promise<HasilMammoth>;
    images: {
      imgElement(
        fn: (image: GambarMammoth) => Promise<{ src: string }>,
      ): unknown;
    };
  };
  export default mammoth;
}
