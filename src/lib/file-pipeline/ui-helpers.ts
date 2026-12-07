// Helper UI bersama tool file Kategori 6. SEMUA nama file/entri dirender
// lewat textContent / DOM API — tidak pernah innerHTML (delta 06-17).
import type { ArchiveEntryInfo } from './types.ts';
import { formatBytes } from './client.ts';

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

  constructor(root: HTMLElement) {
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
      meta.textContent = `${formatBytes(item.file.size)} · ${item.status}${item.note ? ` · ${item.note}` : ''}`;
      main.append(name, meta);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost text-sm';
      btn.textContent = 'Hapus';
      btn.setAttribute('aria-label', `Hapus ${item.file.name} dari antrean`);
      btn.addEventListener('click', () => this.remove(item.id));
      li.append(main, btn);
      this.listEl.appendChild(li);
    }
    if (this.metaEl) {
      this.metaEl.textContent = this.items.length
        ? `${this.items.length} file · total ${formatBytes(this.totalSize)}`
        : 'Belum ada file dalam antrean.';
    }
  }
}

/** Baris tabel daftar isi arsip (ZIP/TAR) — semua teks via textContent. */
export function renderEntryRow(
  entry: ArchiveEntryInfo,
  index: number,
  opts: { infoText: string; checked: boolean },
): HTMLTableRowElement {
  const tr = document.createElement('tr');
  const tdCheck = document.createElement('td');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = opts.checked;
  cb.dataset.entryIndex = String(index);
  // Hanya file yang dapat diekstrak yang boleh dipilih: folder, entri
  // terenkripsi, entri tertolak traversal, dan symlink/hardlink/jenis lain
  // dikunci nonaktif (lapis UI; core tetap menolaknya juga sebagai
  // pertahanan berlapis).
  cb.disabled = entry.kind !== 'file' || entry.encrypted || Boolean(entry.rejectedReason);
  cb.setAttribute('aria-label', `Pilih ${entry.name}`);
  tdCheck.appendChild(cb);

  const tdName = document.createElement('td');
  const nameSpan = document.createElement('span');
  nameSpan.className = 'entry-name';
  nameSpan.textContent = entry.name; // teks — payload XSS nama arsip tetap inert
  tdName.appendChild(nameSpan);
  if (entry.linkName) {
    const link = document.createElement('span');
    link.className = 'entry-sub';
    link.textContent = ` → ${entry.linkName} (tidak diikuti)`;
    tdName.appendChild(link);
  }

  const tdSize = document.createElement('td');
  tdSize.textContent = entry.isDirectory ? '—' : formatBytes(entry.uncompressedSize);

  const tdInfo = document.createElement('td');
  tdInfo.textContent = opts.infoText;

  const tdStatus = document.createElement('td');
  const badges: string[] = [];
  if (entry.isDirectory) badges.push('folder');
  if (entry.encrypted) badges.push('terenkripsi — tidak didukung di v1');
  if (entry.rejectedReason) badges.push(`ditolak: ${entry.rejectedReason}`);
  if (entry.kind === 'symlink') badges.push('symlink');
  if (entry.kind === 'hardlink') badges.push('hardlink');
  if (entry.sparse) badges.push('sparse');
  if (!entry.utf8Name) badges.push('nama non-UTF-8');
  tdStatus.textContent = badges.join(' · ') || 'siap';
  tdStatus.className = entry.rejectedReason || entry.encrypted ? 'entry-warn' : '';

  tr.append(tdCheck, tdName, tdSize, tdInfo, tdStatus);
  return tr;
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
  card.hidden = false;
  const statsBox = card.querySelector<HTMLElement>('[data-summary-stats]')!;
  statsBox.replaceChildren();
  const dl = document.createElement('dl');
  dl.className = 'summary-stats';
  for (const [k, v] of stats) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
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

