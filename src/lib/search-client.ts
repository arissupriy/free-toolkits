// Klien pencarian katalog (Fase 2, konsep §5D): lazy singleton ke search-worker
// yang menjalankan search.wasm (TinyGo).
// - Worker TIDAK dibuat sebelum ada pemicu preload (idle ~1.5 dtk setelah load,
//   pointerenter/focus pada Search Pill, atau ⌘K) atau kueri pertama.
// - Kueri yang datang sebelum engine siap ditahan lalu dijalankan saat ready.
// - Bila wasm gagal dimuat/diinstansiasi, fallback transparan ke filter JS
//   Fase 1 atas katalog eksternal /katalog.json (gelombang 2; dulu JSON
//   inline di tiap halaman) — pencarian tidak pernah mati total.

import { loadCatalog, type CatalogEntry } from './catalog-client';

export type SearchEntry = CatalogEntry;

export interface RankedHit {
  entry: SearchEntry;
  score: number;
}

export interface SearchOutcome {
  hits: RankedHit[];
  /** Latensi terukur (ms). Dari respons wasm, atau pengukuran JS saat fallback. */
  ms: number | null;
  engine: 'wasm' | 'js';
}

type Status = 'idle' | 'loading' | 'ready' | 'failed';

interface PendingQuery {
  resolve: (json: string) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface SearchState {
  status: Status;
  worker: Worker | null;
  readyPromise: Promise<boolean> | null;
  readyResolve: ((ok: boolean) => void) | null;
  seq: number;
  pending: Map<number, PendingQuery>;
}

const win = window as unknown as { __freeSearch?: SearchState };

function state(): SearchState {
  if (!win.__freeSearch) {
    win.__freeSearch = { status: 'idle', worker: null, readyPromise: null, readyResolve: null, seq: 0, pending: new Map() };
  }
  return win.__freeSearch;
}

export function readSearchIndex(): Promise<SearchEntry[]> {
  return loadCatalog();
}

async function entryMap(): Promise<Map<string, SearchEntry>> {
  return new Map((await loadCatalog()).map((e) => [e.slug, e]));
}

/** Daftar awal palet: peringkat kurasi tertinggi dulu (R_d), lalu judul. */
const isEn = () => location.pathname === '/en' || location.pathname.startsWith('/en/');
/** Di /en/: hanya tool ber-overlay EN, judul/kategori Inggris. */
function localize(entries: SearchEntry[]): SearchEntry[] {
  if (!isEn()) return entries;
  return entries
    .filter((e) => e.enTitle)
    .map((e) => ({ ...e, title: e.enTitle!, category: e.enCategory ?? e.category, keywords: e.enKeywords ?? '' }));
}

export async function topEntries(limit: number): Promise<SearchEntry[]> {
  return localize([...(await loadCatalog())])
    .sort((a, b) => (b.rank ?? 1) - (a.rank ?? 1) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

// ===== Fallback JS (perilaku Fase 1, dipertahankan persis) =====
async function jsSearch(query: string, limit: number): Promise<SearchOutcome> {
  const t0 = performance.now();
  const q = query.toLowerCase().trim();
  const hits = localize(await loadCatalog())
    .map((e) => {
      const title = e.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((e.keywords + ' ' + e.category + ' ' + e.engine).toLowerCase().includes(q)) s = 1;
      return { entry: e, score: s };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit);
  return { hits, ms: performance.now() - t0, engine: 'js' };
}

// ===== Worker lifecycle =====
function markFailed(st: SearchState) {
  if (st.status === 'failed') return;
  st.status = 'failed';
  st.readyResolve?.(false);
  for (const p of st.pending.values()) {
    clearTimeout(p.timer);
    p.reject(new Error('search worker gagal'));
  }
  st.pending.clear();
  try { st.worker?.terminate(); } catch { /* abaikan */ }
  st.worker = null;
}

function ensureWorker(): Promise<boolean> {
  const st = state();
  if (st.status === 'ready') return Promise.resolve(true);
  if (st.status === 'failed') return Promise.resolve(false);
  if (st.readyPromise) return st.readyPromise;
  st.status = 'loading';
  st.readyPromise = new Promise<boolean>((resolve) => { st.readyResolve = resolve; });
  try {
    const worker = new Worker(new URL('../workers/search-worker.ts', import.meta.url));
    st.worker = worker;
    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as { type: string; id?: number; ok?: boolean; json?: string; error?: string };
      if (msg.type === 'ready') {
        st.status = 'ready';
        st.readyResolve?.(true);
        return;
      }
      if (msg.type === 'init-error') {
        markFailed(st);
        return;
      }
      if (msg.type === 'result' && typeof msg.id === 'number') {
        const p = st.pending.get(msg.id);
        if (!p) return;
        st.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.ok && typeof msg.json === 'string') p.resolve(msg.json);
        else p.reject(new Error(msg.error ?? 'search error'));
      }
    };
    worker.onerror = () => markFailed(st);
    worker.postMessage({ type: 'init' });
  } catch {
    markFailed(st);
    return Promise.resolve(false);
  }
  // Batas tunggu inisialisasi: lewat ini, fallback JS mengambil alih sesi ini.
  setTimeout(() => { if (st.status === 'loading') markFailed(st); }, 5000);
  return st.readyPromise;
}

/** Pemicu preload (idle / pointerenter / focus / ⌘K). Aman dipanggil berulang. */
export function preloadSearch(): void {
  void loadCatalog();
  void ensureWorker();
}

export function searchEngineReady(): boolean {
  return state().status === 'ready';
}

async function queryWorker(query: string, limit: number): Promise<SearchOutcome> {
  const st = state();
  const json = await new Promise<string>((resolve, reject) => {
    const id = ++st.seq;
    const timer = setTimeout(() => {
      st.pending.delete(id);
      reject(new Error('search timeout'));
    }, 2500);
    st.pending.set(id, { resolve, reject, timer });
    st.worker!.postMessage({ type: 'query', id, query, limit });
  });
  const parsed = JSON.parse(json) as { ms: number; hits: { id: string; score: number }[] };
  const bySlug = await entryMap();
  const hits: RankedHit[] = [];
  for (const h of parsed.hits) {
    const entry = bySlug.get(h.id);
    if (entry) hits.push({ entry, score: h.score });
  }
  return { hits, ms: parsed.ms, engine: 'wasm' };
}

/** Cari tools: wasm bila siap, antre bila sedang dimuat, JS bila wasm gagal. */
export async function searchTools(query: string, limit = 8): Promise<SearchOutcome> {
  // Indeks search.wasm berbahasa Indonesia; di /en/ pencarian JS atas
  // katalog terlokalisasi agar kata kunci Inggris cocok.
  if (isEn()) return jsSearch(query, limit);
  const st = state();
  if (st.status === 'failed') return jsSearch(query, limit);
  const ok = await ensureWorker();
  if (!ok || st.status !== 'ready' || !st.worker) return jsSearch(query, limit);
  try {
    return await queryWorker(query, limit);
  } catch {
    return jsSearch(query, limit);
  }
}

// Preload saat idle: ~1.5 detik setelah load (konsep §5D), sekali per dokumen.
const idleWin = window as unknown as { __freeSearchIdleBound?: boolean };
if (!idleWin.__freeSearchIdleBound) {
  idleWin.__freeSearchIdleBound = true;
  const schedule = () => {
    setTimeout(() => {
      if ('requestIdleCallback' in window) {
        (window as unknown as { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void })
          .requestIdleCallback(() => preloadSearch(), { timeout: 2500 });
      } else {
        preloadSearch();
      }
    }, 1500);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}
