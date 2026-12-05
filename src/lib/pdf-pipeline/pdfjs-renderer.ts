// Wrapper pdfjs-dist untuk Mode Kuat Compress (spec §2 jebakan 5/6):
// render halaman PDF ke JPEG pada DPI pilihan. pdfjs di-import DINAMIS —
// bundelnya hanya dimuat saat pengguna memilih Mode Kuat, tidak pernah
// di beranda atau tool lain. Worker + cmaps + font standar same-origin
// dari /pdfjs/ (scripts/prepare-pdfjs.mjs), sesuai CSP connect-src 'self'.

export interface RenderedPage {
  name: string;
  mimeType: string;
  buffer: ArrayBuffer;
}

type PdfJs = typeof import('pdfjs-dist');
export type PdfDocumentProxy = Awaited<ReturnType<PdfJs['getDocument']>['promise']>;

let libPromise: Promise<PdfJs> | null = null;

export function loadPdfJs(): Promise<PdfJs> {
  if (!libPromise) {
    libPromise = import('pdfjs-dist').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
      return lib;
    });
  }
  return libPromise;
}

export interface OpenedPdf {
  doc: PdfDocumentProxy;
  /** Hancurkan loading task pdfjs; aman dipanggil lebih dari sekali. */
  destroy(): Promise<void>;
}

/** Buka dokumen PDF dengan pdfjs (cmaps + font standar same-origin).
 * pdfjs 6.5 tidak lagi menyediakan destroy() pada PDFDocumentProxy;
 * teardown dimiliki PDFDocumentLoadingTask dan dibungkus di sini.
 * Pemanggil WAJIB memanggil destroy() pada handle hasil saat selesai. */
export async function openPdf(data: ArrayBuffer): Promise<OpenedPdf> {
  const lib = await loadPdfJs();
  const loadingTask = lib.getDocument({
    data: new Uint8Array(data.slice(0)),
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
  });
  let destroyPromise: Promise<void> | null = null;
  const destroy = (): Promise<void> => {
    if (!destroyPromise) destroyPromise = loadingTask.destroy();
    return destroyPromise;
  };
  try {
    const doc = await loadingTask.promise;
    return { doc, destroy };
  } catch (e) {
    await destroy().catch(() => undefined);
    throw e;
  }
}

export interface ImageRenderOptions {
  dpi: number;
  format: 'png' | 'jpg';
  /** Kualitas JPEG 0..1 (diabaikan untuk PNG). */
  quality?: number;
  /** Nomor halaman 1-based yang dirender; kosong = semua halaman. */
  pages?: number[];
  onProgress?: (page: number, total: number) => void;
}

/**
 * #27 PDF to Images: render halaman terpilih ke PNG/JPG pada DPI pilihan.
 * Nama file: halaman-N.png/.jpg mengikuti nomor halaman asli dokumen.
 */
export async function renderPdfToImages(
  data: ArrayBuffer,
  opts: ImageRenderOptions,
): Promise<RenderedPage[]> {
  const opened = await openPdf(data);
  const doc = opened.doc;
  const out: RenderedPage[] = [];
  try {
    const wanted = opts.pages?.length
      ? opts.pages.filter((n) => n >= 1 && n <= doc.numPages)
      : Array.from({ length: doc.numPages }, (_, i) => i + 1);
    const scale = opts.dpi / 72;
    const mime = opts.format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = opts.format === 'png' ? 'png' : 'jpg';
    for (const n of wanted) {
      const page = await doc.getPage(n);
      try {
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, mime, opts.format === 'jpg' ? (opts.quality ?? 0.92) : undefined));
        if (!blob) throw new Error(`Gagal merender halaman ${n}.`);
        out.push({ name: `halaman-${n}.${ext}`, mimeType: mime, buffer: await blob.arrayBuffer() });
        opts.onProgress?.(n, doc.numPages);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await opened.destroy();
  }
  return out;
}

export interface ExtractedPageText {
  page: number;
  text: string;
  hasText: boolean;
}

/**
 * #33 Extract Text: getTextContent per halaman; item dikelompokkan menjadi
 * baris berdasarkan koordinat y (item.transform[5], spec §3 #33) dengan
 * toleransi setengah tinggi font, diurutkan atas-ke-bawah lalu kiri-ke-kanan.
 * Halaman tanpa lapisan teks (hasil pindai) ditandai hasText=false — tidak
 * ada OCR, UI wajib menyatakannya dengan jujur.
 */
export async function extractPdfText(
  data: ArrayBuffer,
  onProgress?: (page: number, total: number) => void,
): Promise<ExtractedPageText[]> {
  const opened = await openPdf(data);
  const doc = opened.doc;
  const out: ExtractedPageText[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      try {
        const tc = await page.getTextContent();
        interface Item { str: string; x: number; y: number; h: number; eol: boolean }
        const items: Item[] = [];
        for (const it of tc.items as Array<Record<string, unknown>>) {
          if (typeof it.str !== 'string') continue; // TextMarkedContent tidak punya str
          const tr = it.transform as number[];
          items.push({ str: it.str, x: tr[4], y: tr[5], h: Math.abs(tr[3]) || 10, eol: it.hasEOL === true });
        }
        const lines: Array<{ y: number; parts: Item[] }> = [];
        for (const it of items) {
          const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.5));
          if (line) line.parts.push(it);
          else lines.push({ y: it.y, parts: [it] });
        }
        lines.sort((a, b) => b.y - a.y); // koordinat PDF: y besar = lebih atas
        const text = lines
          .map((l) => l.parts.sort((a, b) => a.x - b.x).map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join('\n');
        out.push({ page: n, text, hasText: text.length > 0 });
        onProgress?.(n, doc.numPages);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await opened.destroy();
  }
  return out;
}

/**
 * Render semua halaman PDF ke JPEG (kualitas 0.82) pada DPI yang diminta.
 * Disiplin memori spec §2.6: page.cleanup() per halaman dan teardown
 * loading task pdfjs di akhir. Nama file: halaman-1.jpg, halaman-2.jpg, ...
 */
export async function renderPdfToJpegs(
  data: ArrayBuffer,
  dpi: number,
  onProgress?: (page: number, total: number) => void,
): Promise<RenderedPage[]> {
  const opened = await openPdf(data);
  const doc = opened.doc;
  const pages: RenderedPage[] = [];
  try {
    const scale = dpi / 72;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      try {
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
        if (!blob) throw new Error(`Gagal merender halaman ${i} ke JPEG.`);
        pages.push({ name: `halaman-${i}.jpg`, mimeType: 'image/jpeg', buffer: await blob.arrayBuffer() });
        onProgress?.(i, doc.numPages);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await opened.destroy();
  }
  return pages;
}
