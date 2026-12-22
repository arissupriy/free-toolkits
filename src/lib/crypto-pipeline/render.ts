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

type Locale = 'id' | 'en';
function copyButton(value: string, label = 'Salin', locale: Locale = 'id'): HTMLButtonElement {
  const en = locale === 'en';
  const btn = h('button', 'btn btn-sm sec-copy', label);
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    const ok = await copyText(value);
    btn.textContent = en ? (ok ? 'Copied ✓' : 'Failed') : (ok ? 'Disalin ✓' : 'Gagal');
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
export function renderHashRows(container: HTMLElement, result: HashResult, locale: Locale = 'id'): void {
  const en = locale === 'en';
  container.replaceChildren();
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of [en ? 'Algorithm' : 'Algoritma', 'Hex', '']) headRow.appendChild(h('th', '', col));
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const row of result.hashes) {
    const tr = h('tr');
    const algoCell = h('td', 'sec-matrix-name', row.algo.toUpperCase());
    if (row.legacy) {
      algoCell.appendChild(h('span', 'sec-chip sec-chip-medium', en ? 'Legacy' : 'Lawas'));
    }
    tr.appendChild(algoCell);
    const hexCell = h('td', 'crypto-hex');
    const code = h('code', 'sec-tree-vals', row.hex);
    hexCell.appendChild(code);
    const b64 = h('div', 'sec-tree-vals', `Base64: ${row.b64}`);
    hexCell.appendChild(b64);
    tr.appendChild(hexCell);
    const copyCell = h('td', '');
    copyCell.appendChild(copyButton(row.hex, en ? 'Copy' : 'Salin', locale));
    tr.appendChild(copyCell);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  container.appendChild(table);
  const note = h(
    'p',
    'dev-pane-meta',
    en
      ? 'MD5 and SHA-1 are labelled Legacy: only for checksums and legacy-system compatibility — do not use them for security.'
      : 'MD5 dan SHA-1 berlabel Lawas: hanya untuk checksum dan kompatibilitas sistem lama — jangan dipakai untuk keamanan.',
  );
  container.appendChild(note);
}

// renderHmacResult (RETRO-9): tab hex/Base64 CodePanel + strip kekuatan +
// sorot diff verify (karakter berbeda ditandai pada nilai terhitung).
export function renderHmacResult(container: HTMLElement, result: HmacResult, expected = '', locale: Locale = 'id'): void {
  const en = locale === 'en';
  container.replaceChildren();
  const wrap = h('div', 'r9-pop');
  const bits = result.hex.length * 4;
  const hero = h('div', 'r9-hero');
  for (const [v, l] of [[`HMAC-${result.algo.toUpperCase()}`, en ? 'Algorithm' : 'Algoritma'], [`${bits} bit`, en ? 'Tag length' : 'Panjang tag'], [`${result.inputBytes} B`, en ? 'Message' : 'Pesan']] as const) {
    const s = h('div', 'r9-stat'); s.append(h('b', '', v), h('span', '', l)); hero.appendChild(s);
  }
  const meter = h('div', 'r9-meter'); const fill = h('i');
  meter.appendChild(fill);
  const strength = h('p', 'dev-pane-meta',
    en
      ? (result.legacy ? 'Legacy SHA-1 — only for verifying old systems.'
        : bits >= 384 ? 'Strength strip: long tag, a very large guessing space.'
        : 'Strength strip: 256-bit tag, the standard for webhooks/APIs.')
      : (result.legacy ? 'SHA-1 lawas — hanya verifikasi sistem lama.'
        : bits >= 384 ? 'Strip kekuatan: tag panjang, ruang tebakan sangat besar.'
        : 'Strip kekuatan: tag 256-bit, standar untuk webhook/API.'));
  const tabs = h('div', 'r9-chips');
  const code = h('pre', 'r9-code');
  const copyRow = h('div', 'r9-actionbar');
  let fmt: 'hex' | 'b64' = 'hex';
  const paint = () => {
    const value = fmt === 'hex' ? result.hex : result.b64;
    code.replaceChildren();
    const e = expected.trim().replace(/\s+/g, '');
    const comparable = e && ((/^[0-9a-fA-F]+$/.test(e) && fmt === 'hex') || (fmt === 'b64' && !/^[0-9a-fA-F]+$/.test(e)));
    if (comparable) {
      const norm = fmt === 'hex' ? e.toLowerCase() : e;
      for (let i = 0; i < value.length; i++) {
        code.appendChild(h('span', norm[i] === value[i] ? '' : 'r9-diff-bad', value[i]));
      }
      const diff = [...value].filter((c, i) => norm[i] !== c).length;
      strength.textContent = en
        ? (diff === 0 ? 'Diff verify: every character matches ✓'
          : `Diff verify: ${diff} of ${value.length} characters differ (red).`)
        : (diff === 0 ? 'Diff verify: semua karakter sama ✓'
          : `Diff verify: ${diff} dari ${value.length} karakter berbeda (merah).`);
    } else code.textContent = value;
    copyRow.replaceChildren(copyButton(value, en ? `Copy ${fmt === 'hex' ? 'hex' : 'Base64'}` : `Salin ${fmt === 'hex' ? 'hex' : 'Base64'}`, locale));
    for (const b of tabs.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.fmt === fmt));
  };
  for (const [f, label] of [['hex', 'Hex'], ['b64', 'Base64']] as const) {
    const b = h('button', 'r9-chip', label); b.type = 'button'; b.dataset.fmt = f;
    b.setAttribute('aria-pressed', String(f === 'hex'));
    b.addEventListener('click', () => { fmt = f; paint(); });
    tabs.appendChild(b);
  }
  paint();
  wrap.append(hero, meter, strength, tabs, code, copyRow);
  container.appendChild(wrap);
  requestAnimationFrame(() => { fill.style.width = `${Math.min(100, (bits / 512) * 100)}%`; });
}

// renderBaseResult: hasil encode/decode #64 (teks mono + salin + unduh bila biner).
export function renderBaseResult(
  container: HTMLElement,
  result: BaseResult,
  onDownloadBinary?: (base64: string) => void,
  locale: Locale = 'id',
): void {
  const en = locale === 'en';
  container.replaceChildren();
  if (result.binary) {
    container.appendChild(h(
      'p',
      'sec-empty',
      en
        ? 'The decode result is binary data (not valid UTF-8 text) — download it as a file.'
        : 'Hasil decode adalah data biner (bukan teks UTF-8 yang valid) — unduh sebagai file.',
    ));
    const btn = h('button', 'btn btn-primary', en ? 'Download decode result' : 'Unduh hasil decode');
    btn.type = 'button';
    btn.addEventListener('click', () => onDownloadBinary?.(result.result));
    container.appendChild(btn);
    return;
  }
  const pre = h('pre', 'sec-fix', result.result);
  container.appendChild(pre);
  container.appendChild(copyButton(result.result, en ? 'Copy result' : 'Salin hasil', locale));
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
  const en = el.dataset.locale === 'en';
  let revealed = false;
  const paint = () => {
    const v = getValue();
    valueEl.textContent = v ? (revealed ? v : maskSecret(v)) : '—';
    toggle.textContent = en ? (revealed ? 'Hide' : 'Show') : (revealed ? 'Sembunyikan' : 'Tampilkan');
  };
  toggle.addEventListener('click', () => {
    revealed = !revealed;
    paint();
  });
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(getValue());
      copyBtn.textContent = en ? (ok ? 'Copied ✓' : 'Failed') : (ok ? 'Disalin ✓' : 'Gagal');
      setTimeout(() => { copyBtn.textContent = en ? 'Copy' : 'Salin'; }, 1500);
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
