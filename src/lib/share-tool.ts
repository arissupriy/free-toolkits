// Logika tombol bagikan tool (komponen ui/ShareTool.astro, semua halaman
// tool ID+EN). Delegasi global sekali pasang: tahan ClientRouter.
// Perangkat sentuh + Web Share API -> share sheet native (judul + URL
// kanonis locale). Selain itu menu: salin tautan (umpan balik jelas) +
// tautan jaringan langsung yang sudah dirender server. Tanpa tracking.
const w = window as unknown as { __shareToolBound?: boolean };

function closeMenus(except?: HTMLElement) {
  document.querySelectorAll<HTMLElement>('[data-share-menu]:not([hidden])').forEach((m) => {
    if (m === except) return;
    m.hidden = true;
    m.closest('[data-share-variant]')?.querySelector('[data-share-btn]')
      ?.setAttribute('aria-expanded', 'false');
  });
}

async function copyLink(root: HTMLElement) {
  const url = root.dataset.shareUrl || location.href;
  const copied = root.dataset.shareCopied || 'Copied!';
  const live = root.querySelector('[data-share-live]');
  const label = root.querySelector('[data-share-copy-label]');
  const btnLabel = root.querySelector('[data-share-btn-label]');
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  if (live) live.textContent = copied;
  const swap = (el: Element | null) => {
    if (!el) return;
    const prev = el.textContent;
    el.textContent = copied;
    window.setTimeout(() => { el.textContent = prev; }, 2000);
  };
  swap(label);
  swap(btnLabel);
}

function bindShare() {
  if (w.__shareToolBound) return;
  w.__shareToolBound = true;

  document.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;
    const dismiss = target.closest('[data-share-dismiss]');
    if (dismiss) {
      dismiss.closest<HTMLElement>('.share-bar')?.remove();
      return;
    }
    const copy = target.closest('[data-share-copy]');
    if (copy) {
      const root = copy.closest<HTMLElement>('[data-share-variant]');
      if (root) await copyLink(root);
      window.setTimeout(() => closeMenus(), 650);
      return;
    }
    const btn = target.closest<HTMLElement>('[data-share-btn]');
    if (!btn) {
      if (!target.closest('[data-share-menu]')) closeMenus();
      return;
    }
    const root = btn.closest<HTMLElement>('[data-share-variant]');
    if (!root) return;
    const url = root.dataset.shareUrl || location.href;
    const title = root.dataset.shareTitle || document.title;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: title, url });
      } catch { /* pengguna membatalkan sheet: diam saja */ }
      return;
    }
    const menu = root.querySelector<HTMLElement>('[data-share-menu]');
    if (!menu) return;
    const opening = menu.hidden;
    closeMenus(menu);
    menu.hidden = !opening;
    btn.setAttribute('aria-expanded', String(opening));
    if (opening) menu.querySelector<HTMLElement>('[data-share-copy]')?.focus();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenus();
  });

  // Bilah sesudah workspace menonjol sesudah hasil/ekspor berhasil:
  // mutasi bermakna pertama di workspace (di luar field isian, sesudah
  // render awal) atau klik unduh/ekspor. Tool real-time dikecualikan
  // (mutasi tiap detik bukan "hasil"), sama seperti pengumum aria-live
  // di ToolLayout. Sekali saja, tanpa popup.
  const REALTIME = /^(lab-|typing-|stopwatch|timer-|jam-|metronome|tes-reaksi|reaction-)/;
  function armBar() {
    const bar = document.querySelector<HTMLElement>('.share-bar');
    const ws = document.querySelector<HTMLElement>('[data-workspace]');
    const slug = document.querySelector<HTMLElement>('[data-tool-slug]')?.dataset.toolSlug || '';
    if (!bar || !ws || bar.dataset.shareArmed) return;
    bar.dataset.shareArmed = '1';
    if (REALTIME.test(slug)) return;
    const armedAt = Date.now();
    let timer = 0;
    const hot = () => { bar.classList.add('is-hot'); observer.disconnect(); };
    const observer = new MutationObserver((muts) => {
      const meaningful = muts.some((m) => {
        const t = m.target as Node;
        const el = t.nodeType === 1 ? (t as HTMLElement) : t.parentElement;
        return !!el && !el.closest('input, textarea, select, [aria-hidden="true"]');
      });
      if (!meaningful) return;
      if (Date.now() - armedAt < 800) return; // render awal workspace
      window.clearTimeout(timer);
      timer = window.setTimeout(hot, 1200);
    });
    observer.observe(ws, { childList: true, subtree: true, characterData: true });
    ws.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest('a[download], button, a');
      if (!el) return;
      const text = (el.textContent || '').toLowerCase();
      if (el.hasAttribute('download') || /unduh|download|ekspor|export|simpan|save/.test(text)) {
        window.setTimeout(hot, 400);
      }
    });
  }
  armBar();
  document.addEventListener('astro:page-load', armBar);
}

bindShare();
