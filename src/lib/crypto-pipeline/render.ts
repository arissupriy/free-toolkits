// Render aman untuk hasil crypto (konsep §3B + delta 04-11):
// SEMUA nilai dari pengguna / hasil dirender sebagai text node —
// tidak ada innerHTML di file ini. Rahasia tersamar secara default
// (SecretViewer) dan tidak pernah ditulis ke localStorage/console/URL.
import type { BaseResult, HashResult, HmacResult } from './types';
import { copyText } from '../dev-pipeline/workspace';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function copyButton(value: string, label = 'Salin'): HTMLButtonElement {
  const btn = h('button', 'btn btn-sm sec-copy', label);
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    const ok = await copyText(value);
    btn.textContent = ok ? 'Disalin ✓' : 'Gagal';
    setTimeout(() => { btn.textContent = label; }, 1500);
  });
  return btn;
}

export function emptyState(container: HTMLElement, message: string): void {
  container.replaceChildren();
  container.appendChild(h('p', 'sec-empty', message));
}

// renderHashRows: tabel semua algoritma sekaligus (#56/#57) dengan label
// "Lawas" di setiap baris MD5/SHA-1 dan tombol salin per baris.
export function renderHashRows(container: HTMLElement, result: HashResult): void {
  container.replaceChildren();
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Algoritma', 'Hex', '']) headRow.appendChild(h('th', '', col));
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const row of result.hashes) {
    const tr = h('tr');
    const algoCell = h('td', 'sec-matrix-name', row.algo.toUpperCase());
    if (row.legacy) {
      algoCell.appendChild(h('span', 'sec-chip sec-chip-medium', 'Lawas'));
    }
    tr.appendChild(algoCell);
    const hexCell = h('td', 'crypto-hex');
    const code = h('code', 'sec-tree-vals', row.hex);
    hexCell.appendChild(code);
    const b64 = h('div', 'sec-tree-vals', `Base64: ${row.b64}`);
    hexCell.appendChild(b64);
    tr.appendChild(hexCell);
    const copyCell = h('td', '');
    copyCell.appendChild(copyButton(row.hex));
    tr.appendChild(copyCell);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  container.appendChild(table);
  const note = h(
    'p',
    'dev-pane-meta',
    'MD5 dan SHA-1 berlabel Lawas: hanya untuk checksum dan kompatibilitas sistem lama — jangan dipakai untuk keamanan.',
  );
  container.appendChild(note);
}

// renderHmacResult: satu baris HMAC (hex + Base64) + salin (#62).
export function renderHmacResult(container: HTMLElement, result: HmacResult): void {
  container.replaceChildren();
  const wrap = h('div', 'sec-tree');
  const hexRow = h('div', 'sec-tree-row');
  hexRow.appendChild(h('span', 'sec-tree-dir', `HMAC-${result.algo.toUpperCase()} · hex`));
  hexRow.appendChild(h('code', 'sec-tree-vals', result.hex));
  hexRow.appendChild(copyButton(result.hex));
  wrap.appendChild(hexRow);
  const b64Row = h('div', 'sec-tree-row');
  b64Row.appendChild(h('span', 'sec-tree-dir', `HMAC-${result.algo.toUpperCase()} · Base64`));
  b64Row.appendChild(h('code', 'sec-tree-vals', result.b64));
  b64Row.appendChild(copyButton(result.b64));
  wrap.appendChild(b64Row);
  container.appendChild(wrap);
  if (result.legacy) {
    container.appendChild(h(
      'p',
      'dev-pane-meta',
      'HMAC-SHA-1 berlabel Lawas: hanya untuk verifikasi sistem lama — jangan dipakai untuk sistem baru.',
    ));
  }
}

// renderBaseResult: hasil encode/decode #64 (teks mono + salin + unduh bila biner).
export function renderBaseResult(
  container: HTMLElement,
  result: BaseResult,
  onDownloadBinary?: (base64: string) => void,
): void {
  container.replaceChildren();
  if (result.binary) {
    container.appendChild(h(
      'p',
      'sec-empty',
      'Hasil decode adalah data biner (bukan teks UTF-8 yang valid) — unduh sebagai file.',
    ));
    const btn = h('button', 'btn btn-primary', 'Unduh hasil decode');
    btn.type = 'button';
    btn.addEventListener('click', () => onDownloadBinary?.(result.result));
    container.appendChild(btn);
    return;
  }
  const pre = h('pre', 'sec-fix', result.result);
  container.appendChild(pre);
  container.appendChild(copyButton(result.result, 'Salin hasil'));
}

// setVerdict: memperbarui kartu VerdictCard (.astro) — state COCOK /
// TIDAK COCOK / idle. Judul dan catatan selalu text node.
export function setVerdict(
  card: HTMLElement,
  state: 'idle' | 'match' | 'mismatch',
  title: string,
  note: string,
): void {
  const titleEl = card.querySelector<HTMLElement>('[data-verdict-title]');
  const noteEl = card.querySelector<HTMLElement>('[data-verdict-note]');
  if (!titleEl || !noteEl) return;
  titleEl.textContent = title;
  noteEl.textContent = note;
  const box = card.querySelector<HTMLElement>('[data-verdict-box]');
  if (box) {
    box.className = `sec-verdict ${state === 'match' ? 'sec-verdict-aman' : state === 'mismatch' ? 'sec-verdict-bahaya' : ''}`;
  }
}

// --- SecretViewer ---
// Nilai rahasia tersamar secara default; tombol "Tampilkan" mengungkapnya
// di halaman saja (tanpa menyalin otomatis, tanpa menyimpan). Masker:
// 4 karakter pertama + **** + 4 terakhir (nilai pendek: 2+2; <=6: ********).
export function maskSecret(v: string): string {
  const n = v.length;
  if (n <= 6) return '********';
  if (n <= 12) return v.slice(0, 2) + '****' + v.slice(n - 2);
  return v.slice(0, 4) + '****' + v.slice(n - 4);
}

export function bindSecretViewer(el: HTMLElement, getValue: () => string): void {
  const valueEl = el.querySelector<HTMLElement>('[data-secret-value]');
  const toggle = el.querySelector<HTMLButtonElement>('[data-secret-toggle]');
  const copyBtn = el.querySelector<HTMLButtonElement>('[data-secret-copy]');
  if (!valueEl || !toggle) return;
  let revealed = false;
  const paint = () => {
    const v = getValue();
    valueEl.textContent = v ? (revealed ? v : maskSecret(v)) : '—';
    toggle.textContent = revealed ? 'Sembunyikan' : 'Tampilkan';
  };
  toggle.addEventListener('click', () => {
    revealed = !revealed;
    paint();
  });
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(getValue());
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal';
      setTimeout(() => { copyBtn.textContent = 'Salin'; }, 1500);
    });
  }
  // Bersihkan dari DOM saat navigasi pergi (ClientRouter).
  document.addEventListener('astro:before-swap', () => {
    valueEl.textContent = '—';
    revealed = false;
  }, { once: true });
  (el as HTMLElement & { __paintSecret?: () => void }).__paintSecret = paint;
  paint();
}

export function repaintSecretViewer(el: HTMLElement): void {
  (el as HTMLElement & { __paintSecret?: () => void }).__paintSecret?.();
}

// clearSecretsOnNavigate: mengosongkan semua input bertanda data-secret
// saat pengguna pergi dari halaman (delta 04-11).
export function clearSecretsOnNavigate(root: HTMLElement): void {
  document.addEventListener('astro:before-swap', () => {
    for (const input of root.querySelectorAll<HTMLInputElement>('[data-secret]')) {
      input.value = '';
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-secret-viewer]')) {
      const valueEl = el.querySelector<HTMLElement>('[data-secret-value]');
      if (valueEl) valueEl.textContent = '—';
    }
  }, { once: true });
}
