// Render aman untuk hasil teks Kategori 5: SEMUA nilai dari pengguna /
// hasil dirender sebagai text node — tidak ada innerHTML di file ini.
import { copyText } from '../dev-pipeline/workspace';

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

export function copyButton(value: string, label = 'Salin', locale: 'id' | 'en' = 'id'): HTMLButtonElement {
  const btn = h('button', 'btn btn-sm sec-copy', label);
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    const ok = await copyText(value);
    btn.textContent = ok ? (locale === 'en' ? 'Copied ✓' : 'Disalin ✓') : (locale === 'en' ? 'Failed' : 'Gagal');
    setTimeout(() => { btn.textContent = label; }, 1500);
  });
  return btn;
}

export function emptyState(container: HTMLElement, message: string): void {
  container.replaceChildren();
  container.appendChild(h('p', 'sec-empty', message));
}

// setStatus memperbarui pill status .dev-status di kepala kolom hasil.
export function setStatus(
  status: HTMLElement,
  kind: 'idle' | 'ok' | 'err',
  text: string,
): void {
  const textEl = status.querySelector<HTMLElement>('[data-status-text]');
  status.className = `dev-status${kind === 'ok' ? ' dev-status-ok' : kind === 'err' ? ' dev-status-err' : ''}`;
  if (textEl) textEl.textContent = text;
}

// renderStats mengisi StatsStrip dengan pasangan label/nilai; pasangan
// kosong menyembunyikan strip.
export function renderStats(container: HTMLElement, pairs: Array<[string, string]>): void {
  container.replaceChildren();
  if (pairs.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const [label, value] of pairs) {
    const chip = h('span', 'text-stat');
    chip.appendChild(document.createTextNode(label));
    chip.appendChild(h('b', '', value));
    container.appendChild(chip);
  }
}
