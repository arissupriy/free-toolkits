// Loader Turnstile GAM-3: script eksternal HANYA dimuat saat
// pemain membuka form buat/masuk/pairing di permukaan auth
// (CSP halaman itu saja yang mengizinkan challenges.cloudflare.com,
// spike GAM-0 §Spike-3). Halaman lain tidak pernah memuatnya.

interface TurnstileApi {
  render(el: HTMLElement, opsi: {
    sitekey: string; action: string; theme?: string;
    callback: (token: string) => void;
    'expired-callback'?: () => void;
    'error-callback'?: () => void;
  }): string;
  reset(id?: string): void;
  remove(id: string): void;
}

declare global {
  interface Window { turnstile?: TurnstileApi }
}

let janjiMuat: Promise<TurnstileApi> | null = null;

export function muatTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  janjiMuat ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile
      ? resolve(window.turnstile)
      : reject(new Error('Verifikasi anti-bot gagal dimuat.'));
    script.onerror = () => {
      janjiMuat = null;
      reject(new Error('Verifikasi anti-bot gagal dimuat — periksa koneksimu.'));
    };
    document.head.append(script);
  });
  return janjiMuat;
}

/**
 * Render widget ke elemen; token datang via callback. Mengembalikan
 * fungsi reset (token Turnstile sekali pakai + kedaluwarsa ±5 mnt).
 */
export async function pasangWidgetTurnstile(
  wadah: HTMLElement, sitekey: string, aksi: 'create' | 'pair' | 'redeem',
  onToken: (token: string | null) => void, tema: 'dark' | 'light' = 'dark',
): Promise<() => void> {
  const api = await muatTurnstile();
  wadah.replaceChildren();
  const id = api.render(wadah, {
    sitekey, action: aksi, theme: tema,
    callback: (token) => onToken(token),
    'expired-callback': () => onToken(null),
    'error-callback': () => onToken(null),
  });
  return () => { onToken(null); api.reset(id); };
}
