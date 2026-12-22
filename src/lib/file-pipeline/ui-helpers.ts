// Helper UI bersama tool file Kategori 6. SEMUA nama file/entri dirender
// lewat textContent / DOM API — tidak pernah innerHTML (delta 06-17).
import type { ArchiveEntryInfo } from './types.ts';
import { formatBytes } from './client.ts';
import { translateFileMsg } from '../file-i18n.ts';
import {
  buildArchiveTree,
  entryDisabled,
  flattenArchiveTree,
  type ArchiveTreeNode,
} from './archive-tree.ts';

export { formatBytes };

export interface QueueItem {
  id: number;
  file: File;
  status: 'siap' | 'proses' | 'selesai' | 'gagal';
  note?: string;
}

/** Manajer antrean file bersama: dropzone UniversalDropzone + daftar per file. */
export class FileQueueManager {
  private items: QueueItem[] = [];
  private seq = 0;
  private listEl: HTMLElement;
  private metaEl: HTMLElement | null;
  onChange: (() => void) | null = null;
  /** RETRO-11: tombol ↑/↓ urutan (opt-in; csv-merger). Urutan = urutan proses. */
  reorderable = false;
  private en: boolean;

  constructor(root: HTMLElement) {
    this.en = root.dataset.locale === 'en'
      || root.querySelector('[data-file-queue]')?.getAttribute('data-locale') === 'en'
      || root.closest('[data-locale]')?.getAttribute('data-locale') === 'en';
    this.listEl = root.querySelector('[data-fq-list]')!;
    this.metaEl = root.querySelector('[data-fq-meta]');
    const input = root.querySelector<HTMLInputElement>('input[type="file"]');
    input?.addEventListener('change', () => {
      if (input.files) this.addFiles([...input.files]);
      input.value = '';
    });
    const zone = root.querySelector<HTMLElement>('[data-dropzone]');
    if (zone) {
      zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag');
        if (e.dataTransfer?.files.length) this.addFiles([...e.dataTransfer.files]);
      });
    }
  }

  addFiles(files: File[]): void {
    for (const file of files) this.items.push({ id: ++this.seq, file, status: 'siap' });
    this.render();
    this.onChange?.();
  }

  addGenerated(name: string, content: string | Uint8Array): void {
    const blob = typeof content === 'string' ? new Blob([content], { type: 'text/plain' }) : new Blob([content as BlobPart]);
    this.addFiles([new File([blob], name, { lastModified: Date.now() })]);
  }

  remove(id: number): void {
    this.items = this.items.filter((i) => i.id !== id);
    this.render();
    this.onChange?.();
  }

  clear(): void {
    this.items = [];
    this.render();
    this.onChange?.();
  }

  /** Pindahkan item ke indeks baru (kolase/sprite); urutan antrean = urutan proses. */
  move(id: number, toIndex: number): void {
    const from = this.items.findIndex((i) => i.id === id);
    if (from < 0) return;
    const to = Math.max(0, Math.min(this.items.length - 1, toIndex));
    if (from === to) return;
    const [item] = this.items.splice(from, 1);
    this.items.splice(to, 0, item);
    this.render();
    this.onChange?.();
  }

  get files(): QueueItem[] {
    return this.items;
  }

  get totalSize(): number {
    return this.items.reduce((a, i) => a + i.file.size, 0);
  }

  setStatus(id: number, status: QueueItem['status'], note?: string): void {
    const item = this.items.find((i) => i.id === id);
    if (item) { item.status = status; item.note = note; this.render(); }
  }

  private render(): void {
    this.listEl.replaceChildren();
    for (const item of this.items) {
      const li = document.createElement('li');
      li.className = 'fq-item';
      const main = document.createElement('div');
      main.className = 'fq-main';
      const name = document.createElement('span');
      name.className = 'fq-name';
      name.textContent = item.file.name; // teks — aman dari XSS nama file
      name.title = item.file.name;
      const meta = document.createElement('span');
      meta.className = 'fq-meta';
      const status = this.en ? { siap: 'ready', proses: 'processing', selesai: 'done', gagal: 'failed' }[item.status] : item.status;
      meta.textContent = `${formatBytes(item.file.size)} · ${status}${item.note ? ` · ${item.note}` : ''}`;
      main.append(name, meta);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost text-sm';
      btn.textContent = this.en ? 'Remove' : 'Hapus';
      btn.setAttribute('aria-label', this.en ? `Remove ${item.file.name} from queue` : `Hapus ${item.file.name} dari antrean`);
      btn.addEventListener('click', () => this.remove(item.id));
      if (this.reorderable) {
        const actions = document.createElement('div');
        actions.className = 'fq-actions';
        const idx = this.items.indexOf(item);
        const mkMove = (dir: -1 | 1, label: string) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn btn-ghost fq-move';
          b.textContent = label;
          b.disabled = dir === -1 ? idx === 0 : idx === this.items.length - 1;
          b.setAttribute('aria-label', this.en ? `Move ${item.file.name} ${dir === -1 ? 'up (processed earlier)' : 'down (processed later)'}` : `Pindahkan ${item.file.name} ke ${dir === -1 ? 'atas (lebih dulu diproses)' : 'bawah (lebih akhir diproses)'}`);
          b.addEventListener('click', () => this.move(item.id, idx + dir));
          return b;
        };
        actions.append(mkMove(-1, '↑'), mkMove(1, '↓'), btn);
        li.append(main, actions);
      } else {
        li.append(main, btn);
      }
      this.listEl.appendChild(li);
    }
    if (this.metaEl) {
      this.metaEl.textContent = this.items.length
        ? `${this.items.length} ${this.en && this.items.length !== 1 ? 'files' : 'file'} · total ${formatBytes(this.totalSize)}`
        : (this.en ? 'No files in the queue yet.' : 'Belum ada file dalam antrean.');
    }
  }
}

/**
 * Baris tabel daftar isi arsip (ZIP/TAR) — semua teks via textContent.
 * RETRO-5: kedalaman pohon menggeser nama, batang ukuran opsional (ZIP),
 * area ketuk checkbox ≥44px. Indeks + rumus nonaktif tidak berubah (R-12).
 */
export function renderEntryRow(
  entry: ArchiveEntryInfo,
  index: number,
  opts: {
    infoText: string;
    checked: boolean;
    depth?: number;
    displayName?: string;
    barFrac?: number;
    en?: boolean;
  },
): HTMLTableRowElement {
  const tr = document.createElement('tr');
  tr.className = 'entry-row';
  const tdCheck = document.createElement('td');
  const label = document.createElement('label');
  label.className = 'entry-check';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = opts.checked;
  cb.dataset.entryIndex = String(index);
  // Hanya file yang dapat diekstrak yang boleh dipilih: folder, entri
  // terenkripsi, entri tertolak traversal, dan symlink/hardlink/jenis lain
  // dikunci nonaktif (lapis UI; core tetap menolaknya juga sebagai
  // pertahanan berlapis). Rumus tunggal: entryDisabled (archive-tree.ts).
  cb.disabled = entryDisabled(entry);
  cb.setAttribute('aria-label', opts.en ? `Select ${entry.name}` : `Pilih ${entry.name}`);
  if (!cb.disabled) tr.dataset.selectable = '1';
  label.appendChild(cb);
  tdCheck.appendChild(label);

  const tdName = document.createElement('td');
  if (opts.depth) tdName.style.paddingLeft = `calc(0.7rem + ${opts.depth * 1.1}rem)`;
  const nameSpan = document.createElement('span');
  nameSpan.className = 'entry-name';
  nameSpan.textContent = opts.displayName ?? entry.name; // teks — payload XSS nama arsip tetap inert
  nameSpan.title = entry.name;
  tdName.appendChild(nameSpan);
  if (entry.linkName) {
    const link = document.createElement('span');
    link.className = 'entry-sub';
    link.textContent = opts.en ? ` → ${entry.linkName} (not followed)` : ` → ${entry.linkName} (tidak diikuti)`;
    tdName.appendChild(link);
  }

  const tdSize = document.createElement('td');
  tdSize.textContent = entry.isDirectory ? '—' : formatBytes(entry.uncompressedSize);
  if (opts.barFrac !== undefined && !entry.isDirectory) {
    // Batang ukuran relatif (ZIP): angka persisnya ada di teks ukuran/info.
    const bar = document.createElement('span');
    bar.className = 'entry-bar';
    bar.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'entry-bar-fill';
    fill.style.width = `${Math.max(2, Math.round(opts.barFrac * 100))}%`;
    bar.appendChild(fill);
    tdSize.appendChild(bar);
  }

  const tdInfo = document.createElement('td');
  tdInfo.textContent = opts.infoText;

  const tdStatus = document.createElement('td');
  const badges: string[] = [];
  if (entry.isDirectory) badges.push('folder');
  if (entry.encrypted) badges.push(opts.en ? 'encrypted — not supported in v1' : 'terenkripsi — tidak didukung di v1');
  if (entry.rejectedReason) badges.push(opts.en ? `rejected: ${translateFileMsg(entry.rejectedReason)}` : `ditolak: ${entry.rejectedReason}`);
  if (entry.kind === 'symlink') badges.push('symlink');
  if (entry.kind === 'hardlink') badges.push('hardlink');
  if (entry.sparse) badges.push('sparse');
  if (!entry.utf8Name) badges.push(opts.en ? 'non-UTF-8 name' : 'nama non-UTF-8');
  tdStatus.textContent = badges.join(' · ') || (opts.en ? 'ready' : 'siap');
  tdStatus.className = entry.rejectedReason || entry.encrypted ? 'entry-warn' : '';

  tr.append(tdCheck, tdName, tdSize, tdInfo, tdStatus);
  return tr;
}

export interface ArchiveListingOpts {
  infoText(entry: ArchiveEntryInfo, index: number): string;
  checked(entry: ArchiveEntryInfo, index: number): boolean;
  /** Fraksi batang ukuran 0..1 (ZIP); undefined = tanpa batang. */
  barFrac?(entry: ArchiveEntryInfo, index: number): number | undefined;
}

/**
 * Pengendali ArchiveListing v2 (RETRO-5): pohon folder lipat + filter nama +
 * pilihan yang bertahan melewati lipat/filter. Pengelompokan murni tampilan
 * (R-12): pilihan selalu disimpan per indeks entri asli; "Pilih semua"
 * hanya memilih entri aktif yang sedang tampak (filter/lipatan dihormati,
 * tidak ada entri tersembunyi yang ikut terekstrak diam-diam), "Batalkan
 * pilihan" membersihkan seluruh pilihan.
 */
export class ArchiveListingController {
  private box: HTMLElement;
  private main: HTMLElement;
  private body: HTMLElement;
  private filterInput: HTMLInputElement;
  private filterMeta: HTMLElement;
  private summary: HTMLElement;
  private opts: ArchiveListingOpts;
  private entries: ArchiveEntryInfo[] = [];
  private tree: ArchiveTreeNode[] = [];
  private collapsed = new Set<string>();
  private selected = new Set<number>();
  private en: boolean;

  constructor(box: HTMLElement, opts: ArchiveListingOpts) {
    this.en = box.dataset.locale === 'en';
    this.box = box;
    this.opts = opts;
    this.main = box.querySelector('[data-listing-main]')!;
    this.body = box.querySelector('[data-listing-body]')!;
    this.filterInput = box.querySelector('[data-listing-filter]')!;
    this.filterMeta = box.querySelector('[data-listing-filter-meta]')!;
    this.summary = box.querySelector('[data-listing-summary]')!;
    this.filterInput.addEventListener('input', () => this.render());
    box.querySelector('[data-listing-all]')?.addEventListener('click', () => {
      for (const cb of this.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:not(:disabled)')) {
        this.selected.add(Number(cb.dataset.entryIndex));
      }
      this.render();
    });
    box.querySelector('[data-listing-none]')?.addEventListener('click', () => {
      this.selected.clear();
      this.render();
    });
    // Ketuk baris (di luar label checkbox) ikut memilih/membatalkan.
    this.body.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      if (target.closest('label, button, input')) return;
      const tr = target.closest<HTMLElement>('tr.entry-row[data-selectable]');
      const cb = tr?.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (cb) {
        cb.checked = !cb.checked;
        cb.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    this.body.addEventListener('change', (ev) => {
      const cb = ev.target as HTMLInputElement;
      if (cb.type !== 'checkbox' || cb.dataset.entryIndex === undefined) return;
      const index = Number(cb.dataset.entryIndex);
      if (cb.checked && !cb.disabled) this.selected.add(index);
      else this.selected.delete(index);
      this.renderSummary();
    });
  }

  /** Tampilkan daftar isi baru: pohon dibangun ulang, pilihan = bawaan tool. */
  show(entries: ArchiveEntryInfo[]): void {
    this.entries = entries;
    this.tree = buildArchiveTree(entries);
    this.collapsed.clear();
    this.filterInput.value = '';
    this.selected = new Set(
      entries
        .map((entry, i) => (this.opts.checked(entry, i) && !entryDisabled(entry) ? i : -1))
        .filter((i) => i >= 0),
    );
    this.main.hidden = false;
    this.render();
  }

  hide(message?: string): void {
    message ??= this.en ? 'No archive selected yet.' : 'Belum ada arsip dipilih.';
    this.entries = [];
    this.tree = [];
    this.selected.clear();
    this.main.hidden = true;
    this.summary.textContent = message;
  }

  selectedIndices(): number[] {
    return [...this.selected].sort((a, b) => a - b);
  }

  private renderSummary(): void {
    if (!this.entries.length) return;
    const total = this.selectedIndices().reduce(
      (a, i) => a + this.entries[i].uncompressedSize,
      0,
    );
    this.summary.textContent = this.selected.size
      ? (this.en
        ? `${this.selected.size} entries selected · total ${formatBytes(total)} (per header)`
        : `${this.selected.size} entri terpilih · total ${formatBytes(total)} (menurut header)`)
      : (this.en ? 'No entries selected.' : 'Tidak ada entri terpilih.');
  }

  private render(): void {
    const filter = this.filterInput.value;
    const rows = flattenArchiveTree(this.tree, {
      entries: this.entries,
      collapsed: this.collapsed,
      filter,
    });
    this.body.replaceChildren();
    let visibleEntries = 0;
    for (const row of rows) {
      if (row.type === 'folder') {
        this.body.appendChild(this.renderFolderRow(row));
      } else {
        visibleEntries++;
        const entry = this.entries[row.index];
        this.body.appendChild(
          renderEntryRow(entry, row.index, {
            infoText: this.opts.infoText(entry, row.index),
            checked: this.selected.has(row.index),
            depth: row.depth,
            // Daun berkelompok tampil nama daunnya; akar (termasuk entri
            // berbahaya) tampil nama utuh. Nama penuh selalu di title/aria.
            displayName:
              row.depth > 0 ? entry.name.split('/').filter(Boolean).pop() : entry.name,
            barFrac: this.opts.barFrac?.(entry, row.index),
            en: this.en,
          }),
        );
      }
    }
    if (!rows.length) {
      const tr = document.createElement('tr');
      tr.className = 'entry-empty';
      const td = document.createElement('td');
      td.colSpan = 5;
      td.textContent = this.en ? 'No entries match the filter.' : 'Tidak ada entri yang cocok dengan filter.';
      tr.appendChild(td);
      this.body.appendChild(tr);
    }
    this.filterMeta.textContent = filter.trim()
      ? (this.en ? `${visibleEntries} entries match` : `${visibleEntries} entri cocok`)
      : '';
    this.renderSummary();
  }

  private renderFolderRow(row: {
    path: string;
    name: string;
    depth: number;
    expanded: boolean;
    entryCount: number;
    totalSize: number;
    dirIndex?: number;
  }): HTMLTableRowElement {
    const tr = document.createElement('tr');
    tr.className = 'entry-row entry-folder-row';
    if (row.dirIndex !== undefined) tr.dataset.entryIndex = String(row.dirIndex);
    const tdPad = document.createElement('td');
    const td = document.createElement('td');
    td.colSpan = 4;
    if (row.depth) td.style.paddingLeft = `calc(0.7rem + ${row.depth * 1.1}rem)`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'entry-folder-btn';
    btn.dataset.folderPath = row.path;
    btn.setAttribute('aria-expanded', String(row.expanded));
    btn.setAttribute(
      'aria-label',
      this.en
        ? `Folder ${row.path}, ${row.entryCount} entries, ${row.expanded ? 'collapse' : 'expand'}`
        : `Folder ${row.path}, ${row.entryCount} entri, ${row.expanded ? 'lipat' : 'buka'}`,
    );
    const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevron.setAttribute('class', 'entry-folder-chevron');
    chevron.setAttribute('width', '16');
    chevron.setAttribute('height', '16');
    chevron.setAttribute('viewBox', '0 0 24 24');
    chevron.setAttribute('fill', 'none');
    chevron.setAttribute('stroke', 'currentColor');
    chevron.setAttribute('stroke-width', '2.4');
    chevron.setAttribute('stroke-linecap', 'round');
    chevron.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'm9 6 6 6-6 6');
    chevron.appendChild(path);
    const name = document.createElement('span');
    name.className = 'entry-folder-name';
    name.textContent = `${row.name}/`; // teks — nama folder arsip tetap inert
    const meta = document.createElement('span');
    meta.className = 'entry-folder-meta';
    meta.textContent = this.en ? `${row.entryCount} entries · ${formatBytes(row.totalSize)}` : `${row.entryCount} entri · ${formatBytes(row.totalSize)}`;
    btn.append(chevron, name, meta);
    btn.addEventListener('click', () => {
      if (this.collapsed.has(row.path)) this.collapsed.delete(row.path);
      else this.collapsed.add(row.path);
      this.render();
      // Fokus kembali ke tombol folder yang sama sesudah render ulang.
      this.body
        .querySelector<HTMLButtonElement>(
          `[data-folder-path="${CSS.escape(row.path)}"]`,
        )
        ?.focus();
    });
    td.appendChild(btn);
    tr.append(tdPad, td);
    return tr;
  }
}

/** Ikat dropzone satu-file (mode Bongkar): klik/pilih + drag-drop + nama terpilih. */
export function bindSingleDropzone(root: HTMLElement, inputId: string, onFile: (file: File) => void): void {
  const input = root.querySelector<HTMLInputElement>(`#${CSS.escape(inputId)}`);
  const zone = root.querySelector<HTMLElement>(`[data-dropzone="${CSS.escape(inputId)}"]`);
  input?.addEventListener('change', () => {
    const f = input.files?.[0];
    if (f) onFile(f);
    input.value = '';
  });
  if (zone) {
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag');
      const f = e.dataTransfer?.files?.[0];
      if (f) onFile(f);
    });
  }
}

/** Atur status pill bersama (pola dev-status situs). */
export function setStatus(root: HTMLElement, selector: string, text: string, kind: 'idle' | 'ok' | 'err' = 'idle'): void {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) return;
  el.classList.toggle('dev-status-ok', kind === 'ok');
  el.classList.toggle('dev-status-err', kind === 'err');
  const textEl = el.querySelector('[data-status-text]');
  if (textEl) textEl.textContent = text;
}

/** Pengendali bilah progres + tombol Batal (ProgressCancel.astro). */
export class ProgressController {
  private wrap: HTMLElement;
  private fill: HTMLElement;
  private text: HTMLElement;
  private barWrap: HTMLElement;
  onCancel: (() => void) | null = null;

  constructor(root: HTMLElement, prefix: string) {
    this.wrap = root.querySelector<HTMLElement>(`[data-progress="${prefix}"]`)!;
    this.fill = this.wrap.querySelector<HTMLElement>('[data-progress-fill]')!;
    this.text = this.wrap.querySelector<HTMLElement>('[data-progress-text]')!;
    this.barWrap = this.wrap.querySelector<HTMLElement>('[data-progress-bar-wrap]')!;
    this.wrap.querySelector('[data-progress-cancel]')?.addEventListener('click', () => this.onCancel?.());
  }

  show(label: string): void {
    this.wrap.hidden = false;
    this.set(0, label);
  }

  /** frac 0..1 (atau -1 untuk tak tentu), label teks bebas. */
  set(frac: number, label: string): void {
    const pct = frac < 0 ? 0 : Math.min(100, Math.round(frac * 100));
    this.fill.style.width = `${pct}%`;
    this.barWrap.setAttribute('aria-valuenow', String(pct));
    this.text.textContent = label;
  }

  hide(): void {
    this.wrap.hidden = true;
  }
}

/** Render ringkasan hasil (ResultSummary.astro) — semua teks via textContent. */
export function renderSummary(
  root: HTMLElement,
  prefix: string,
  stats: Array<[string, string]>,
  notes: string[],
): void {
  const card = root.querySelector<HTMLElement>(`[data-summary="${prefix}"]`);
  if (!card) return;
  const en = root.dataset.locale === 'en';
  card.hidden = false;
  const statsBox = card.querySelector<HTMLElement>('[data-summary-stats]')!;
  statsBox.replaceChildren();
  const dl = document.createElement('dl');
  dl.className = 'summary-stats';
  for (const [k, v] of stats) {
    const item = document.createElement('div');
    item.className = 'summary-stat';
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dd.dataset.finalValue = v;
    item.append(dt, dd);
    dl.append(item);
    // Angka besar count-up saat hasil masuk; nilai akhir selalu persis string
    // asal (termasuk satuan/desimal Indonesia). Reduced-motion = langsung.
    const match = v.match(/^(-?\d+(?:[.,]\d+)?)(.*)$/);
    if (match && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const target = Number(match[1].replace(',', '.'));
      const decimals = match[1].includes(',') || match[1].includes('.')
        ? match[1].split(/[.,]/)[1].length
        : 0;
      const suffix = match[2];
      const started = performance.now();
      const tick = (now: number) => {
        if (!dd.isConnected || dd.dataset.finalValue !== v) return;
        const t = Math.min(1, (now - started) / 650);
        const eased = 1 - Math.pow(1 - t, 3);
        dd.textContent = t >= 1
          ? v
          : `${en ? (target * eased).toFixed(decimals) : (target * eased).toFixed(decimals).replace('.', ',')}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }
  statsBox.appendChild(dl);
  const notesBox = card.querySelector<HTMLElement>('[data-summary-notes]')!;
  notesBox.replaceChildren();
  for (const note of notes) {
    const li = document.createElement('li');
    li.textContent = note;
    notesBox.appendChild(li);
  }
}

