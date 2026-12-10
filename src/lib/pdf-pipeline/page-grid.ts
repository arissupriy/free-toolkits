// PdfPageGrid bersama (Sprint PDF-2, retrofit RETRO-3): grid thumbnail
// halaman PDF via pdfjs. Empat mode, semuanya ketuk-toggle / tombol —
// tidak ada interaksi drag-only dan tidak ada DnD HTML5:
//   'reorder' tombol pindah ◀/▶ + putar ⟲/⟳ (≥44px) + seret sentuh
//             lewat pegangan (design/drag.ts, Pointer Events)
//   'mark'    ketuk sel = tandai hapus (delete-pdf-pages)
//   'select'  ketuk sel = pilih render (pdf-to-images; checkbox mungil
//             lama dihapus)
//   'split'   ketuk sel = potong sesudah halaman itu; pita warna per
//             bagian (split-pdf)
// Disiplin memori spec §2.6: page.cleanup() setelah tiap render thumbnail,
// dan teardown loading task pdfjs saat grid dibongkar/ganti file.
import { openPdf, type OpenedPdf, type PdfDocumentProxy } from './pdfjs-renderer';
import { PdfJobError } from './types';
import { attachDrag } from '../../components/design/drag';

export type PageGridMode = 'reorder' | 'mark' | 'select' | 'split';

export interface PageGridItem {
  /** Nomor halaman asal di dokumen (1-based) — identitas halaman. */
  page: number;
  /** Delta rotasi dari UI (derajat, kelipatan 90). Mode reorder saja. */
  rotation: number;
  /** mark: ditandai untuk dihapus. select: dipilih untuk dirender. */
  selected: boolean;
  /** split: ada potongan sesudah halaman ini. */
  cutAfter: boolean;
}

export interface PageGridHandle {
  /** Item dalam urutan visual saat ini (urutan array = urutan grid). */
  items: PageGridItem[];
  selectAll: (value: boolean) => void;
  /** split: terapkan daftar potongan dari luar (field rentang/span). */
  setCuts: (cuts: number[]) => void;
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
      // R-23: batas terenkripsi dinyatakan jujur + arahkan ke unlock-pdf.
      throw new PdfJobError('PASSWORD_REQUIRED', 'PDF ini dilindungi sandi dan belum dapat dibuka oleh tool ini. Buka proteksinya dulu dengan tool Unlock PDF, lalu kembali ke sini.');
    }
    throw new PdfJobError('INVALID_PDF', 'File bukan PDF yang valid atau rusak.');
  }
  const doc: PdfDocumentProxy = opened.doc;
  const total = doc.numPages;

  const items: PageGridItem[] = [];
  const cellByPage = new Map<number, HTMLElement>();
  const detachDrags: Array<() => void> = [];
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

  /** Sinkronkan tampilan satu sel dengan state item-nya. */
  function syncCell(item: PageGridItem) {
    const cell = cellByPage.get(item.page);
    if (!cell) return;
    const badge = cell.querySelector<HTMLElement>('.pg-badge')!;
    if (opts.mode === 'reorder') {
      badge.hidden = item.rotation === 0;
      badge.textContent = item.rotation ? `${item.rotation}°` : '';
      const idx = items.indexOf(item);
      const prev = cell.querySelector<HTMLButtonElement>('[data-pg-move="-1"]');
      const next = cell.querySelector<HTMLButtonElement>('[data-pg-move="1"]');
      if (prev) prev.disabled = idx <= 0;
      if (next) next.disabled = idx >= items.length - 1;
    } else if (opts.mode === 'mark') {
      badge.hidden = !item.selected;
      badge.textContent = item.selected ? 'Dihapus' : '';
      cell.classList.toggle('pg-marked', item.selected);
      cell.setAttribute('aria-pressed', String(item.selected));
    } else if (opts.mode === 'select') {
      badge.hidden = !item.selected;
      badge.textContent = item.selected ? '✓ Dipilih' : '';
      cell.classList.toggle('pg-unselected', !item.selected);
      cell.classList.toggle('pg-selected', item.selected);
      cell.setAttribute('aria-pressed', String(item.selected));
    } else {
      // split: pita warna + label bagian dari potongan berurutan.
      let part = 0;
      for (const it of items) {
        if (it === item) break;
        if (it.cutAfter) part++;
      }
      cell.dataset.part = String(part % 8);
      badge.hidden = false;
      badge.textContent = `Bagian ${part + 1}`;
      cell.classList.toggle('pg-cut', item.cutAfter && item.page < total);
      cell.setAttribute('aria-pressed', String(item.cutAfter));
      const cut = cell.querySelector<HTMLElement>('.pg-cutmark');
      if (cut) cut.hidden = !(item.cutAfter && item.page < total);
    }
  }

  function syncAll() {
    items.forEach(syncCell);
  }

  /** Pindahkan item ke indeks tujuan (tombol ◀/▶ dan seret). */
  function moveItem(item: PageGridItem, toIndex: number) {
    const from = items.indexOf(item);
    const to = Math.max(0, Math.min(items.length - 1, toIndex));
    if (from < 0 || from === to) return false;
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    const cell = cellByPage.get(item.page)!;
    const ref = cellsEl.children[to] ?? null;
    cellsEl.insertBefore(cell, to > from ? ref?.nextSibling ?? null : ref);
    syncAll();
    return true;
  }

  function toggle(item: PageGridItem) {
    if (opts.mode === 'mark' || opts.mode === 'select') {
      item.selected = !item.selected;
    } else if (opts.mode === 'split') {
      if (item.page >= total) return; // sesudah halaman terakhir tak ada potongan
      item.cutAfter = !item.cutAfter;
    } else {
      return;
    }
    syncAll();
    emit();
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
    if (opts.mode === 'split') {
      const cut = document.createElement('span');
      cut.className = 'pg-cutmark';
      cut.textContent = '✂ potong di sini';
      cut.hidden = true;
      thumb.append(cut);
    }
    cell.append(thumb);
    const meta = document.createElement('div');
    meta.className = 'pg-meta';
    const num = document.createElement('span');
    num.className = 'pg-num';
    num.textContent = `Hal. ${item.page}`;
    meta.append(num);

    if (opts.mode === 'reorder') {
      const mkBtn = (label: string, aria: string, cls: string, onClick: () => void) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = label;
        b.setAttribute('aria-label', `${aria} halaman ${item.page}`);
        b.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
        return b;
      };
      const prev = mkBtn('◀', 'Pindah ke kiri', 'pg-move pg-move-l', () => { if (moveItem(item, items.indexOf(item) - 1)) emit(); });
      prev.dataset.pgMove = '-1';
      const next = mkBtn('▶', 'Pindah ke kanan', 'pg-move pg-move-r', () => { if (moveItem(item, items.indexOf(item) + 1)) emit(); });
      next.dataset.pgMove = '1';
      thumb.append(prev, next);
      const grip = document.createElement('button');
      grip.type = 'button';
      grip.className = 'pg-grip';
      grip.textContent = '⠿';
      grip.setAttribute('aria-label', `Seret untuk memindah halaman ${item.page} (atau pakai tombol ◀ ▶)`);
      thumb.append(grip);
      // Seret sentuh/mouse lewat primitif bersama; target = sel di bawah
      // pointer, urutan diperbarui hidup. Alternatif non-gestur: ◀/▶.
      // Selama seret node DOM TIDAK dipindah: memindah elemen di bawah
      // pointer tertangkap membatalkan gestur sentuh. Target ditandai,
      // urutan diterapkan sekali saat pointer dilepas.
      let dragTarget = -1;
      detachDrags.push(attachDrag(grip, {
        onMove: (_fx, _fy, ev) => {
          cell.classList.add('pg-dragging');
          const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('.pg-cell');
          cellsEl.querySelectorAll('.pg-drop-target').forEach((el) => el.classList.remove('pg-drop-target'));
          if (!under || under === cell) { dragTarget = items.indexOf(item); return; }
          const to = items.findIndex((it) => it.page === Number(under.dataset.page));
          if (to >= 0) { dragTarget = to; under.classList.add('pg-drop-target'); }
        },
        onEnd: () => {
          cell.classList.remove('pg-dragging');
          cellsEl.querySelectorAll('.pg-drop-target').forEach((el) => el.classList.remove('pg-drop-target'));
          if (dragTarget >= 0) moveItem(item, dragTarget);
          dragTarget = -1;
          syncAll();
          emit();
        },
      }));
      const rot = (label: string, aria: string, delta: number) => mkBtn(label, aria, 'pg-rot', async () => {
        item.rotation = ((item.rotation + delta) % 360 + 360) % 360;
        syncCell(item);
        emit();
        await renderThumb(item, canvas);
      });
      meta.append(rot('⟲', 'Putar 90° ke kiri', -90), rot('⟳', 'Putar 90° ke kanan', 90));
    } else {
      // Ketuk-toggle: seluruh sel target, fokus + Enter/Spasi berfungsi.
      cell.classList.add('pg-clickable');
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-pressed', 'false');
      cell.setAttribute('aria-label',
        opts.mode === 'mark' ? `Tandai halaman ${item.page} untuk dihapus`
        : opts.mode === 'select' ? `Pilih halaman ${item.page} untuk dirender`
        : `Potong sesudah halaman ${item.page}`);
      cell.addEventListener('click', () => toggle(item));
      cell.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggle(item);
        }
      });
    }
    cell.append(meta);
    cellByPage.set(item.page, cell);
    return cell;
  }

  try {
    for (let n = 1; n <= total; n++) {
      if (destroyed) break;
      const item: PageGridItem = { page: n, rotation: 0, selected: opts.mode === 'select', cutAfter: false };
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
  syncAll();
  emit();

  return {
    items,
    selectAll(value: boolean) {
      for (const item of items) {
        if (opts.mode === 'split') item.cutAfter = value && item.page < total;
        else item.selected = value;
      }
      syncAll();
      emit();
    },
    setCuts(cuts: number[]) {
      const set = new Set(cuts);
      for (const item of items) item.cutAfter = set.has(item.page) && item.page < total;
      syncAll();
    },
    destroy() {
      destroyed = true;
      detachDrags.forEach((fn) => fn());
      cellsEl.innerHTML = '';
      void opened.destroy();
    },
  };
}
