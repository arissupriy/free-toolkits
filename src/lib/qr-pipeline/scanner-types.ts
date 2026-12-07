// Kontrak pesan scanner-worker (#97) — dibagi worker & client agar
// tidak ada string protokol yang diduplikasi.

export interface ScannerDecodeRequest {
  id: number;
  type: 'decode';
  /** ImageData dari canvas (file/kamera) — didekode zxing di worker. */
  image: ImageData;
}

export type ScannerRequest = ScannerDecodeRequest;

export interface ScannerHit {
  format: string;
  text: string;
}

export type ScannerResponse =
  | { id: number; type: 'results'; results: ScannerHit[] }
  | { id: number; type: 'error'; message: string };
