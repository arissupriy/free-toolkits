// PdfPageGrid bersama (Sprint PDF-2): grid thumbnail halaman PDF via pdfjs
// untuk #24 Rotate & Reorder, #25 Delete Pages, #27 PDF to Images.
// Tiga mode: 'reorder' (seret + tombol putar per halaman), 'mark' (klik
// untuk menandai), 'select' (kotak centang, bawaan semua terpilih).
// Disiplin memori spec §2.6: page.cleanup() setelah tiap render thumbnail,
// dan teardown loading task pdfjs saat grid dibongkar/ganti file.
import { openPdf, type OpenedPdf, type PdfDocumentProxy } from './pdfjs-renderer';
import { PdfJobError } from './types';

export type PageGridMode = 'reorder' | 'mark' | 'select';

export interface PageGridItem {
  /** Nomor halaman asal di dokumen (1-based) — identitas halaman. */
  page: number;
  /** Delta rotasi dari UI (derajat, kelipatan 90). Mode reorder saja. */
  rotation: number;
  /** mark: ditandai untuk dihapus. select: dipilih untuk dirender. */
  selected: boolean;
}

export interface PageGridHandle {
  /** Item dalam urutan visual saat ini (urutan array = urutan grid). */
  items: PageGridItem[];
  selectAll: (value: boolean) => void;
  destroy: () => void;
}

export interface PageGridOptions {
  mode: PageGridMode;
  onChange?: (items: PageGridItem[]) => void;
  thumbWidth?: number;
}

const THUMB_W = 150;

export async function mountPageGrid(
  root: HTMLElement,
  data: ArrayBuffer,
  opts: PageGridOptions,
): Promise<PageGridHandle> {
  const cellsEl = root.querySelector<HTMLElement>('.pg-cells');
  if (!cellsEl) throw new Error('Elemen .pg-cells tidak ditemukan.');
  let opened: OpenedPdf;
  try {
    opened = await openPdf(data);
  } catch (e) {
    if ((e as { name?: string })?.name === 'PasswordException') {
      throw new PdfJobError('PASSWORD_REQUIRED', 'PDF dilindungi sandi dan belum dapat dibuka oleh tool ini.');
    }
    throw new PdfJobError('INVALID_PDF', 'File bukan PDF yang valid atau rusak.');
  }
  const doc: PdfDocumentProxy = opened.doc;

  const items: PageGridItem[] = [];
  const cellByPage = new Map<number, HTMLElement>();
  let destroyed = false;

  async function renderThumb(item: PageGridItem, canvas: HTMLCanvasElement): Promise<void> {
    const page = await doc.getPage(item.page);
    try {
      const base = page.getViewport({ scale: 1 });
      const scale = (opts.thumbWidth ?? THUMB_W) / base.width;
      const viewport = page.getViewport({ scale, rotation: (page.rotate + item.rotation) % 360 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    } finally {
      page.cleanup();
    }
  }

  function emit() {
    opts.onChange?.(items);
  }

  function buildCell(item: PageGridItem): HTMLElement {
    const cell = document.createElement('div');
    cell.className = 'pg-cell';
    cell.dataset.page = String(item.page);
    const thumb = document.createElement('div');
    thumb.className = 'pg-thumb';
    const canvas = document.createElement('canvas');
    thumb.append(canvas);
    const badge = document.createElement('span');
    badge.className = 'pg-badge';
    badge.hidden = true;
    thumb.append(badge);
    cell.append(thumb);
    const meta = document.createElement('div');
    meta.className = 'pg-meta';
    const num = document.createElement('span');
    num.className = 'pg-num';
    num.textContent = `Hal. ${item.page}`;
    meta.append(num);

    const syncBadge = () => {
      if (opts.mode === 'reorder') {
        badge.hidden = item.rotation === 0;
        badge.textContent = item.rotation ? `${item.rotation}°` : '';
      } else if (opts.mode === 'mark') {
        badge.hidden = !item.selected;
        badge.textContent = item.selected ? 'Dihapus' : '';
        cell.classList.toggle('pg-marked', item.selected);
      }
    };

    if (opts.mode === 'reorder') {
      cell.draggable = true;
      const mkBtn = (label: string, title: string, delta: number) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = title;
        b.addEventListener('click', async () => {
          item.rotation = ((item.rotation + delta) % 360 + 360) % 360;
          syncBadge();
          emit();
          await renderThumb(item, canvas);
        });
        return b;
      };
      meta.append(mkBtn('⟲', 'Putar 90° ke kiri', -90), mkBtn('⟳', 'Putar 90° ke kanan', 90));
      cell.addEventListener('dragstart', (e) => {
        cell.classList.add('pg-dragging');
        e.dataTransfer?.setData('text/plain', String(item.page));
      });
      cell.addEventListener('dragend', () => cell.classList.remove('pg-dragging'));
      cell.addEventListener('dragover', (e) => e.preventDefault());
      cell.addEventListener('drop', (e) => {
        e.preventDefault();
        const fromPage = Number(e.dataTransfer?.getData('text/plain'));
        const from = items.findIndex((it) => it.page === fromPage);
        const to = items.indexOf(item);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved);
        const movedCell = cellByPage.get(fromPage)!;
        cellsEl.insertBefore(movedCell, to < from ? cell : cell.nextSibling);
        emit();
      });
    } else if (opts.mode === 'mark') {
      cell.classList.add('pg-clickable');
      cell.addEventListener('click', () => {
        item.selected = !item.selected;
        syncBadge();
        emit();
      });
    } else {
      // select
      const label = document.createElement('label');
      label.className = 'pg-check';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = item.selected;
      box.addEventListener('change', () => {
        item.selected = box.checked;
        cell.classList.toggle('pg-unselected', !box.checked);
        emit();
      });
      label.append(box, document.createTextNode('Render'));
      meta.append(label);
      (cell as HTMLElement & { __pgBox?: HTMLInputElement }).__pgBox = box;
    }
    cell.append(meta);
    syncBadge();
    cellByPage.set(item.page, cell);
    return cell;
  }

  try {
    for (let n = 1; n <= doc.numPages; n++) {
      if (destroyed) break;
      const item: PageGridItem = { page: n, rotation: 0, selected: opts.mode === 'select' };
      items.push(item);
      const cell = buildCell(item);
      cellsEl.append(cell);
      const canvas = cell.querySelector('canvas')!;
      await renderThumb(item, canvas);
    }
  } catch (e) {
    await opened.destroy();
    throw e;
  }
  emit();

  return {
    items,
    selectAll(value: boolean) {
      for (const item of items) {
        item.selected = value;
        const cell = cellByPage.get(item.page);
        if (!cell) continue;
        if (opts.mode === 'select') {
          const box = (cell as HTMLElement & { __pgBox?: HTMLInputElement }).__pgBox;
          if (box) box.checked = value;
          cell.classList.toggle('pg-unselected', !value);
        } else if (opts.mode === 'mark') {
          cell.classList.toggle('pg-marked', value);
          const badge = cell.querySelector<HTMLElement>('.pg-badge');
          if (badge) { badge.hidden = !value; badge.textContent = value ? 'Dihapus' : ''; }
        }
      }
      emit();
    },
    destroy() {
      destroyed = true;
      cellsEl.innerHTML = '';
      void opened.destroy();
    },
  };
}
