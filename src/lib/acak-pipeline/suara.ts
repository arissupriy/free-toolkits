// Suara DIY Kategori 17 (ACAK-1, delta D-3.2/D-5): WebAudio
// sintesis — tick roda, ketukan dadu, fanfare pemenang, flip
// kartu. Nol berkas audio, nol lisensi, volume rendah. Bawaan
// NYALA tetapi hanya sesudah gestur pengguna pertama: tidak ada
// AudioContext sebelum gestur (kebijakan autoplay + kesopanan
// kelas). Saklar bisu terlihat, diingat lokal free.acak.prefs.v1
// bersama saklar konfeti.

export interface PrefsAcak {
  suara: boolean;
  konfeti: boolean;
}

export const KUNCI_PREFS = 'free.acak.prefs.v1';
export const PREFS_BAWAAN: PrefsAcak = { suara: true, konfeti: true };

export function normalisasiPrefs(raw: unknown): PrefsAcak {
  if (!raw || typeof raw !== 'object') return { ...PREFS_BAWAAN };
  const r = raw as Record<string, unknown>;
  return {
    suara: typeof r.suara === 'boolean' ? r.suara : PREFS_BAWAAN.suara,
    konfeti: typeof r.konfeti === 'boolean' ? r.konfeti : PREFS_BAWAAN.konfeti,
  };
}

export interface StoragePrefs {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function bacaPrefs(storage: StoragePrefs): PrefsAcak {
  try {
    return normalisasiPrefs(JSON.parse(storage.getItem(KUNCI_PREFS) ?? 'null'));
  } catch {
    return { ...PREFS_BAWAAN };
  }
}

export function simpanPrefs(storage: StoragePrefs, prefs: PrefsAcak): void {
  try {
    storage.setItem(KUNCI_PREFS, JSON.stringify(normalisasiPrefs(prefs)));
  } catch { /* diblokir: preferensi sesi ini tetap berlaku */ }
}

export interface SuaraAcak {
  /** Panggil dari handler gestur (klik/ketuk/tombol). Satu-
   * satunya jalan AudioContext lahir. */
  gestur(): void;
  tick(): void;
  ketukan(): void;
  fanfare(): void;
  flip(): void;
  aturBisu(bisu: boolean): void;
  bisu(): boolean;
  konteksDibuat(): boolean;
}

type PabrikKonteks = () => AudioContext;

export function buatSuara(
  opts: { pabrikKonteks?: PabrikKonteks; storage?: StoragePrefs } = {},
): SuaraAcak {
  const storage = opts.storage
    ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  let prefs: PrefsAcak = storage ? bacaPrefs(storage) : { ...PREFS_BAWAAN };
  let ctx: AudioContext | null = null;
  let sudahGestur = false;

  const pabrik: PabrikKonteks = opts.pabrikKonteks
    ?? (() => new AudioContext());

  function pastikanKonteks(): AudioContext | null {
    if (!sudahGestur || !prefs.suara) return null;
    if (!ctx) {
      try { ctx = pabrik(); } catch { return null; }
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function nada(
    frekuensiAwal: number, frekuensiAkhir: number,
    durasi: number, tunda: number, volume: number,
    jenis: OscillatorType = 'triangle',
  ): void {
    const c = pastikanKonteks();
    if (!c) return;
    const t0 = c.currentTime + tunda;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = jenis;
    osc.frequency.setValueAtTime(frekuensiAwal, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(frekuensiAkhir, 1), t0 + durasi);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durasi);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + durasi + 0.02);
  }

  return {
    gestur() {
      sudahGestur = true;
      pastikanKonteks();
    },
    tick() { nada(1750, 1150, 0.035, 0, 0.05, 'square'); },
    ketukan() { nada(190, 72, 0.13, 0, 0.16, 'sine'); },
    fanfare() {
      // C5 - E5 - G5 naik, pendek dan tidak memekakkan kelas.
      nada(523.25, 523.25, 0.16, 0, 0.11);
      nada(659.25, 659.25, 0.16, 0.13, 0.11);
      nada(783.99, 783.99, 0.34, 0.26, 0.13);
    },
    flip() {
      const c = pastikanKonteks();
      if (!c) return;
      const durasi = 0.18;
      const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * durasi), c.sampleRate);
      const data = buffer.getChannelData(0);
      // Noise sintesis untuk desis kartu (visual/audio saja,
      // bukan penentu hasil — bukan jalur RNG).
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (1 - i / data.length);
      }
      const sumber = c.createBufferSource();
      sumber.buffer = buffer;
      const saring = c.createBiquadFilter();
      saring.type = 'bandpass';
      saring.frequency.setValueAtTime(420, c.currentTime);
      saring.frequency.exponentialRampToValueAtTime(1700, c.currentTime + durasi);
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.09, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durasi);
      sumber.connect(saring);
      saring.connect(gain);
      gain.connect(c.destination);
      sumber.start();
      sumber.stop(c.currentTime + durasi + 0.02);
    },
    aturBisu(bisu: boolean) {
      prefs = { ...prefs, suara: !bisu };
      if (storage) simpanPrefs(storage, prefs);
      if (!bisu) { sudahGestur = true; pastikanKonteks(); }
    },
    bisu: () => !prefs.suara,
    konteksDibuat: () => ctx !== null,
  };
}

// ---------- Saklar prefs terlihat (≥44px, aria-pressed) ----------
const CSS_ID = 'acak-saklar-css';
const CSS = `
.acak-saklar{display:flex;flex-wrap:wrap;gap:.55rem}
.acak-saklar button{min-height:44px;padding:.5rem 1rem;border-radius:999px;border:1.5px solid var(--acak-garis,#d8d2e8);background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}
.acak-saklar button[aria-pressed="true"]{border-color:transparent;color:#fff;background:linear-gradient(135deg,#db2777,#a36907)}
.acak-saklar button:focus-visible{outline:3px solid #db2777;outline-offset:2px}
@media (prefers-color-scheme:dark){.acak-saklar{--acak-garis:#4b4365}}
`;

export function buatSaklarPrefs(
  root: HTMLElement,
  opts: { storage?: StoragePrefs; locale?: 'id' | 'en'; onUbah?: (prefs: PrefsAcak) => void } = {},
): { ambil(): PrefsAcak } {
  if (!document.getElementById(CSS_ID)) {
    const style = document.createElement('style');
    style.id = CSS_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const storage = opts.storage
    ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  let prefs: PrefsAcak = storage ? bacaPrefs(storage) : { ...PREFS_BAWAAN };
  root.classList.add('acak-saklar');
  root.replaceChildren();

  function buatTombol(
    labelNyala: string, labelMati: string, kunci: keyof PrefsAcak,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    const render = () => {
      btn.setAttribute('aria-pressed', String(prefs[kunci]));
      btn.textContent = prefs[kunci] ? labelNyala : labelMati;
    };
    btn.addEventListener('click', () => {
      prefs = { ...prefs, [kunci]: !prefs[kunci] };
      if (storage) simpanPrefs(storage, prefs);
      render();
      opts.onUbah?.({ ...prefs });
    });
    render();
    return btn;
  }

  const en = opts.locale === 'en';
  root.append(
    buatTombol(en ? 'Sound: on' : 'Suara: nyala', en ? 'Sound: muted' : 'Suara: bisu', 'suara'),
    buatTombol(en ? 'Confetti: on' : 'Konfeti: nyala', en ? 'Confetti: off' : 'Konfeti: mati', 'konfeti'),
  );
  return { ambil: () => ({ ...prefs }) };
}
