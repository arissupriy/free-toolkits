// Kanvas halaman PDF bersama (TAM-2, tumbuh untuk 9 tool
// PDF Fase 6): render satu halaman pdf.js ke kanvas pada
// lebar target + ekstraksi teks beserta kotak kata dalam
// fraksi tampilan. Di atas openPdf existing (pdfjs-renderer)
// — pdf.js tetap lazy, same-origin /pdfjs/, CSP utuh.
import type { PdfDocumentProxy } from './pdfjs-renderer';

export interface HalamanRender {
  canvas: HTMLCanvasElement;
  /** Dimensi tampil halaman (pt, sesudah rotasi). */
  lebarPt: number;
  tinggiPt: number;
  rotasi: number;
}

/** Render halaman 1-based ke kanvas selebar targetLebar px
 * (dijepit 80..2400). Kanvas lama dapat dipakai ulang. */
export async function renderHalaman(
  doc: PdfDocumentProxy, nomor: number, targetLebar: number,
  kanvas?: HTMLCanvasElement,
): Promise<HalamanRender> {
  const page = await doc.getPage(nomor);
  try {
    const dasar = page.getViewport({ scale: 1 });
    const lebar = Math.min(2400, Math.max(80, Math.round(targetLebar)));
    const viewport = page.getViewport({ scale: lebar / dasar.width });
    const canvas = kanvas ?? document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return {
      canvas, lebarPt: dasar.width, tinggiPt: dasar.height,
      rotasi: page.rotate,
    };
  } finally {
    page.cleanup();
  }
}

export interface KotakTeksFraksi {
  teks: string;
  /** Jarak dari tepi kiri/atas/kanan/bawah tampilan (0..1). */
  kiri: number; atas: number; kanan: number; bawah: number;
}

export interface TeksHalaman {
  teks: string;
  kotak: KotakTeksFraksi[];
  lebarPt: number;
  tinggiPt: number;
  rotasi: number;
}

/**
 * Teks satu halaman + kotak tiap item teks dalam fraksi
 * tampilan (untuk margin otomatis + peringatan crop
 * memotong teks). Baris dikelompokkan seperti
 * extractPdfText existing; kotak dihitung lewat transform
 * viewport agar rotasi halaman benar.
 */
export async function teksHalaman(
  doc: PdfDocumentProxy, nomor: number,
): Promise<TeksHalaman> {
  const page = await doc.getPage(nomor);
  try {
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    interface Item {
      str: string; x: number; y: number; h: number;
      kotak: KotakTeksFraksi;
    }
    const items: Item[] = [];
    for (const it of tc.items as Array<Record<string, unknown>>) {
      if (typeof it.str !== 'string' || !it.str.trim()) continue;
      const tr = it.transform as number[];
      const lebarItem = typeof it.width === 'number' ? it.width : 0;
      const tinggiItem = typeof it.height === 'number' && it.height > 0
        ? it.height : Math.abs(tr[3]) || 10;
      // Sudut kotak item dalam ruang PDF tak-berotasi, lalu
      // dipetakan ke viewport tampil (y ke bawah).
      const sudut: Array<[number, number]> = [
        [tr[4], tr[5]], [tr[4] + lebarItem, tr[5]],
        [tr[4], tr[5] + tinggiItem], [tr[4] + lebarItem, tr[5] + tinggiItem],
      ].map(([x, y]) => viewport.convertToViewportPoint(x, y) as [number, number]);
      const xs = sudut.map((s) => s[0]);
      const ys = sudut.map((s) => s[1]);
      const kiriPx = Math.min(...xs);
      const kananPx = Math.max(...xs);
      const atasPx = Math.min(...ys);
      const bawahPx = Math.max(...ys);
      items.push({
        str: it.str, x: tr[4], y: tr[5], h: tinggiItem,
        kotak: {
          teks: it.str,
          kiri: kiriPx / viewport.width,
          atas: atasPx / viewport.height,
          kanan: 1 - kananPx / viewport.width,
          bawah: 1 - bawahPx / viewport.height,
        },
      });
    }
    const baris: Array<{ y: number; parts: Item[] }> = [];
    for (const it of items) {
      const b = baris.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.5));
      if (b) b.parts.push(it);
      else baris.push({ y: it.y, parts: [it] });
    }
    // Urutan baca: untuk rotasi 0 y besar = atas; rotasi lain
    // urutan baris mengikuti sumbu tampil lewat kotak atas.
    const rotasi = page.rotate;
    if (rotasi === 0) baris.sort((a, b) => b.y - a.y);
    else baris.sort((a, b) =>
      Math.min(...a.parts.map((p) => p.kotak.atas))
      - Math.min(...b.parts.map((p) => p.kotak.atas)));
    const teks = baris
      .map((l) => l.parts
        .sort((a, b) => (rotasi === 0 ? a.x - b.x : a.kotak.kiri - b.kotak.kiri))
        .map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    return {
      teks, kotak: items.map((i) => i.kotak),
      lebarPt: viewport.width, tinggiPt: viewport.height, rotasi,
    };
  } finally {
    page.cleanup();
  }
}

/** Teks semua halaman (bandingkan-pdf), progres per halaman. */
export async function teksSemuaHalaman(
  doc: PdfDocumentProxy,
  onProgress?: (halaman: number, total: number) => void,
): Promise<string[]> {
  const out: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    out.push((await teksHalaman(doc, n)).teks);
    onProgress?.(n, doc.numPages);
  }
  return out;
}
