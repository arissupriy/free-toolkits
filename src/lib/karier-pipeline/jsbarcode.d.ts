// Deklarasi tipe subset JsBarcode 3.12.3 yang dipakai label-pengiriman
// (paket tidak membawa tipe): render SVG ke elemen, dan ObjectRenderer
// ke objek polos yang mengembalikan encodings berisi data modul.
declare module 'jsbarcode' {
  interface JsBarcodeOptions {
    format?: string;
    width?: number;
    height?: number;
    displayValue?: boolean;
    font?: string;
    fontSize?: number;
    margin?: number;
    marginLeft?: number;
    marginRight?: number;
    marginTop?: number;
    marginBottom?: number;
    background?: string;
    lineColor?: string;
  }
  interface JsBarcodeEncoding { text: string; data: string }
  function JsBarcode(
    element: SVGSVGElement | { encodings?: JsBarcodeEncoding[] },
    text: string,
    options?: JsBarcodeOptions,
  ): void;
  export default JsBarcode;
}
