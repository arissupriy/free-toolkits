// URL Cleaner & UTM Builder (Wave C1) — buang parameter pelacak dari URL
// dan bangun URL kampanye UTM, semua lokal. Daftar pelacak ditampilkan
// terbuka di UI (bukan kotak hitam); pengguna bisa mempertahankan
// parameter tertentu lewat toggle per parameter.

export interface AturanPelacak {
  /** nama persis (huruf kecil) atau awalan bila diakhiri '*' */
  pola: string;
  sumber: string;
  sumberEn?: string;
}

export const PELACAK: AturanPelacak[] = [
  { pola: 'utm_*', sumber: 'UTM kampanye (Google Analytics dll.)', sumberEn: 'UTM campaign (Google Analytics etc.)' },
  { pola: 'fbclid', sumber: 'Facebook click ID' },
  { pola: 'gclid', sumber: 'Google Ads click ID' },
  { pola: 'gclsrc', sumber: 'Google Ads click source' },
  { pola: 'dclid', sumber: 'DoubleClick click ID' },
  { pola: 'msclkid', sumber: 'Microsoft Ads click ID' },
  { pola: 'igshid', sumber: 'Instagram share ID' },
  { pola: 'mc_*', sumber: 'Mailchimp (mc_cid, mc_eid)' },
  { pola: '_hsenc', sumber: 'HubSpot' },
  { pola: '_hsmi', sumber: 'HubSpot' },
  { pola: 'hsa_*', sumber: 'HubSpot Ads' },
  { pola: 'vero_*', sumber: 'Vero' },
  { pola: 'oly_*', sumber: 'Olytics' },
  { pola: '__s', sumber: 'Drip' },
  { pola: 'rb_clickid', sumber: 'Reddit Ads' },
  { pola: 's_cid', sumber: 'Adobe Analytics' },
  { pola: 'yclid', sumber: 'Yandex click ID' },
  { pola: 'twclid', sumber: 'X/Twitter click ID' },
  { pola: 'ttclid', sumber: 'TikTok click ID' },
  { pola: 'li_fat_id', sumber: 'LinkedIn click ID' },
  { pola: 'epik', sumber: 'Pinterest click ID' },
  { pola: 'mkt_tok', sumber: 'Marketo' },
  { pola: 'trk_*', sumber: 'LinkedIn tracking' },
  { pola: 'ref', sumber: 'Rujukan generik (ref)', sumberEn: 'Generic referral (ref)' },
  { pola: 'ref_src', sumber: 'Rujukan X/Twitter', sumberEn: 'X/Twitter referral' },
  { pola: 'ref_url', sumber: 'Rujukan X/Twitter', sumberEn: 'X/Twitter referral' },
  { pola: 'spm', sumber: 'Alibaba/Taobao spm' },
  { pola: 'scm', sumber: 'Alibaba scm' },
  { pola: 'share_id', sumber: 'ID berbagi generik', sumberEn: 'Generic share ID' },
  { pola: 'feature', sumber: 'YouTube feature' },
  { pola: 'si', sumber: 'YouTube/Spotify share ID' },
  { pola: 'pp', sumber: 'YouTube pp' },
  { pola: '_openstat', sumber: 'Openstat' },
  { pola: 'pk_*', sumber: 'Matomo/Piwik kampanye', sumberEn: 'Matomo/Piwik campaign' },
  { pola: 'piwik_*', sumber: 'Matomo/Piwik kampanye', sumberEn: 'Matomo/Piwik campaign' },
  { pola: 'mtm_*', sumber: 'Matomo kampanye', sumberEn: 'Matomo campaign' },
  { pola: 'pk_campaign', sumber: 'Matomo kampanye', sumberEn: 'Matomo campaign' },
];

/** Aturan yang cocok untuk sebuah nama parameter, atau null. */
export function aturanPelacak(nama: string): AturanPelacak | null {
  const n = nama.toLowerCase();
  for (const a of PELACAK) {
    if (a.pola.endsWith('*')) {
      if (n.startsWith(a.pola.slice(0, -1))) return a;
    } else if (n === a.pola) return a;
  }
  return null;
}

export interface ParamUrl {
  nama: string;
  nilai: string;
  pelacak: AturanPelacak | null;
}

export interface HasilBersih {
  asli: string;
  bersih: string;
  param: ParamUrl[];
  dibuang: ParamUrl[];
  dipertahankan: ParamUrl[];
  /** URL tanpa skema yang ditambah https:// otomatis */
  ditambahSkema: boolean;
}

/** Normalisasi: tambah https:// bila tanpa skema; lempar Error ramah bila rusak. */
export function parseUrlLonggar(teks: string, locale: 'id' | 'en' = 'id'): { url: URL; ditambahSkema: boolean } {
  const t = teks.trim();
  if (!t) throw new Error(locale === 'en' ? 'Empty URL — paste a URL first.' : 'URL kosong — tempel URL dulu.');
  try {
    return { url: new URL(t), ditambahSkema: false };
  } catch {
    try {
      return { url: new URL(`https://${t}`), ditambahSkema: true };
    } catch {
      throw new Error(locale === 'en' ? `"${t.slice(0, 60)}" is not a readable URL.` : `"${t.slice(0, 60)}" bukan URL yang bisa dibaca.`);
    }
  }
}

/**
 * Bersihkan URL: buang parameter pelacak kecuali yang namanya ada di
 * `pertahankan` (toggle pengguna). Urutan parameter lain dipertahankan.
 */
export function bersihkanUrl(teks: string, pertahankan: ReadonlySet<string> = new Set(), locale: 'id' | 'en' = 'id'): HasilBersih {
  const { url, ditambahSkema } = parseUrlLonggar(teks, locale);
  const param: ParamUrl[] = [];
  url.searchParams.forEach((nilai, nama) => {
    param.push({ nama, nilai, pelacak: aturanPelacak(nama) });
  });
  const dibuang = param.filter((p) => p.pelacak && !pertahankan.has(p.nama));
  const dipertahankan = param.filter((p) => !p.pelacak || pertahankan.has(p.nama));
  const hasil = new URL(url.toString());
  hasil.search = '';
  for (const p of dipertahankan) hasil.searchParams.append(p.nama, p.nilai);
  return { asli: teks.trim(), bersih: hasil.toString(), param, dibuang, dipertahankan, ditambahSkema };
}

export interface HasilMassal {
  baris: { asli: string; bersih: string | null; dibuang: number; error: string | null }[];
  totalDibuang: number;
  berhasil: number;
}

/** Bersihkan daftar URL (satu per baris); baris rusak dilaporkan, tidak menggagalkan semua. */
export function bersihkanMassal(teks: string, locale: 'id' | 'en' = 'id'): HasilMassal {
  const baris: HasilMassal['baris'] = [];
  let totalDibuang = 0;
  let berhasil = 0;
  for (const mentah of teks.split('\n')) {
    const asli = mentah.trim();
    if (!asli) continue;
    try {
      const r = bersihkanUrl(asli, new Set(), locale);
      baris.push({ asli, bersih: r.bersih, dibuang: r.dibuang.length, error: null });
      totalDibuang += r.dibuang.length;
      berhasil++;
    } catch (e) {
      baris.push({ asli, bersih: null, dibuang: 0, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { baris, totalDibuang, berhasil };
}

export interface UtmInput {
  url: string;
  source: string;
  medium: string;
  campaign: string;
  term?: string;
  content?: string;
}

/** Bangun URL UTM: utm lama diganti, parameter lain dipertahankan, nilai dirapikan. */
export function bangunUtm(input: UtmInput, locale: 'id' | 'en' = 'id'): string {
  const { url } = parseUrlLonggar(input.url, locale);
  const rapi = (v: string) => v.trim().toLowerCase().replace(/\s+/g, '_');
  const wajib: [string, string][] = [
    ['utm_source', input.source],
    ['utm_medium', input.medium],
    ['utm_campaign', input.campaign],
  ];
  for (const [nama, nilai] of wajib) {
    if (!nilai.trim()) throw new Error(locale === 'en' ? `${nama} is required for a campaign URL.` : `${nama} wajib diisi untuk URL kampanye.`);
  }
  for (const nama of [...url.searchParams.keys()]) {
    if (nama.toLowerCase().startsWith('utm_')) url.searchParams.delete(nama);
  }
  for (const [nama, nilai] of wajib) url.searchParams.set(nama, rapi(nilai));
  if (input.term?.trim()) url.searchParams.set('utm_term', rapi(input.term));
  if (input.content?.trim()) url.searchParams.set('utm_content', rapi(input.content));
  return url.toString();
}
