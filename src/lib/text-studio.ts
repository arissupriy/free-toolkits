// text-studio (Wave E): operasi teks murni satu workspace.

export type OperasiBaris = 'urut-az' | 'urut-za' | 'urut-panjang' | 'acak' | 'balik' | 'unik' | 'hapus-kosong' | 'trim';
export function operasiBaris(teks: string, op: OperasiBaris, acak: () => number = Math.random): string {
  let baris = teks.split('\n');
  switch (op) {
    case 'urut-az': baris.sort((a, b) => a.localeCompare(b, 'id', { numeric: true })); break;
    case 'urut-za': baris.sort((a, b) => b.localeCompare(a, 'id', { numeric: true })); break;
    case 'urut-panjang': baris.sort((a, b) => a.length - b.length); break;
    case 'balik': baris.reverse(); break;
    case 'acak':
      for (let i = baris.length - 1; i > 0; i--) {
        const j = Math.floor(acak() * (i + 1));
        [baris[i], baris[j]] = [baris[j], baris[i]];
      }
      break;
    case 'unik': {
      const terlihat = new Set<string>();
      baris = baris.filter((b) => (terlihat.has(b) ? false : (terlihat.add(b), true)));
      break;
    }
    case 'hapus-kosong': baris = baris.filter((b) => b.trim() !== ''); break;
    case 'trim': baris = baris.map((b) => b.trim()); break;
  }
  return baris.join('\n');
}

export interface Ekstrak { hashtag: string[]; mention: string[]; telepon: string[]; angka: string[]; url: string[] }
export function ekstrak(teks: string): Ekstrak {
  const unik = (arr: string[]) => [...new Set(arr)];
  return {
    hashtag: unik(teks.match(/#[\p{L}\p{N}_]+/gu) ?? []),
    mention: unik(teks.match(/@[\p{L}\p{N}_.]+/gu) ?? []),
    telepon: unik((teks.match(/(?:\+62|62|0)[\s-]?8\d[\d\s-]{7,14}\d/g) ?? []).map((s) => s.trim())),
    angka: unik(teks.match(/\d+(?:[.,]\d+)?%?/g) ?? []),
    url: unik(teks.match(/https?:\/\/[^\s<>"')]+/g) ?? []),
  };
}

export interface Frekuensi { item: string; jumlah: number }
export function kataBerulang(teks: string, min = 2): Frekuensi[] {
  const peta = new Map<string, number>();
  for (const kata of teks.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []) {
    peta.set(kata, (peta.get(kata) ?? 0) + 1);
  }
  return [...peta.entries()].filter(([, n]) => n >= min)
    .map(([item, jumlah]) => ({ item, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.item.localeCompare(b.item));
}
export function frasaBerulang(teks: string, panjangKata = 3, min = 2): Frekuensi[] {
  const kata = teks.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  const peta = new Map<string, number>();
  for (let i = 0; i + panjangKata <= kata.length; i++) {
    const frasa = kata.slice(i, i + panjangKata).join(' ');
    peta.set(frasa, (peta.get(frasa) ?? 0) + 1);
  }
  return [...peta.entries()].filter(([, n]) => n >= min)
    .map(([item, jumlah]) => ({ item, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.item.localeCompare(b.item))
    .slice(0, 30);
}

export function visualWhitespace(teks: string): string {
  return teks
    .replaceAll('\u00a0', '⍽')
    .replaceAll(' ', '·')
    .replaceAll('\t', '→   ')
    .split('\n').map((b) => b + '¶').join('\n');
}

export function smartQuotes(teks: string): string {
  return teks
    .replace(/(^|[\s([{—–-])"/g, '$1“')
    .replaceAll('"', '”')
    .replace(/(^|[\s([{—–-])'/g, '$1‘')
    .replace(/(\p{L})'(\p{L})/gu, '$1’$2')
    .replaceAll("'", '’')
    .replaceAll('...', '…')
    .replace(/(\d)\s*-\s*(\d)/g, '$1–$2')
    .replaceAll(' -- ', ' — ');
}
export function luruskanQuotes(teks: string): string {
  return teks
    .replaceAll('“', '"').replaceAll('”', '"')
    .replaceAll('‘', "'").replaceAll('’', "'")
    .replaceAll('…', '...');
}

export interface StatistikTeks { karakter: number; kata: number; baris: number; kalimat: number; paragraf: number; rerataKataPerKalimat: number }
export function statistikTeks(teks: string): StatistikTeks {
  const kata = teks.match(/[\p{L}\p{N}']+/gu)?.length ?? 0;
  const kalimat = teks.match(/[^.!?]+[.!?]+/g)?.length ?? (teks.trim() ? 1 : 0);
  return {
    karakter: [...teks].length, kata,
    baris: teks === '' ? 0 : teks.split('\n').length,
    kalimat,
    paragraf: teks.split(/\n\s*\n/).filter((p) => p.trim()).length,
    rerataKataPerKalimat: kalimat ? kata / kalimat : 0,
  };
}
