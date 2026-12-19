// XML/YAML Formatter & Validator (Wave F quick).
// XML: parser tulisan sendiri (tokenizer + stack) agar error menunjuk
// baris persis dan jalan sama di browser/Node; format/minify dari
// pohon hasil parse. YAML: paket `yaml` yang sudah jadi dependensi
// repo (dipakai compose) — error-nya membawa linePos.
// Konversi XML<->YAML lewat objek perantara (@atribut, #text) dan
// dilabeli jujur: urutan campuran/namespace/komentar bisa hilang.
import { parse as parseYaml, stringify as stringifyYaml, YAMLParseError } from 'yaml';

export interface Galat { pesan: string; baris: number; kolom: number; }
export interface HasilFormat { ok: boolean; keluaran?: string; galat?: Galat; }

interface SimpulXml {
  nama: string;
  atribut: [string, string][];
  anak: (SimpulXml | { teks: string })[];
  deklarasi?: string;
}

const barisKolom = (s: string, idx: number) => {
  const sebelum = s.slice(0, idx);
  return { baris: sebelum.split('\n').length, kolom: idx - sebelum.lastIndexOf('\n') };
};

export function parseXml(sumber: string): { akar?: SimpulXml; galat?: Galat } {
  const s = sumber;
  let i = 0;
  const tumpuk: SimpulXml[] = [];
  let akar: SimpulXml | undefined;
  let deklarasi: string | undefined;
  const gagal = (pesan: string, idx: number) => ({ galat: { pesan, ...barisKolom(s, idx) } });
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const teksMentah = lt === -1 ? s.slice(i) : s.slice(i, lt);
    if (teksMentah.trim()) {
      if (!tumpuk.length) return gagal('Teks di luar elemen akar', i + teksMentah.search(/\S/));
      tumpuk[tumpuk.length - 1].anak.push({ teks: teksMentah.trim() });
    }
    if (lt === -1) break;
    if (s.startsWith('<!--', lt)) {
      const akhir = s.indexOf('-->', lt);
      if (akhir === -1) return gagal('Komentar <!-- tidak ditutup', lt);
      i = akhir + 3; continue;
    }
    if (s.startsWith('<![CDATA[', lt)) {
      const akhir = s.indexOf(']]>', lt);
      if (akhir === -1) return gagal('CDATA tidak ditutup', lt);
      if (!tumpuk.length) return gagal('CDATA di luar elemen akar', lt);
      tumpuk[tumpuk.length - 1].anak.push({ teks: s.slice(lt + 9, akhir) });
      i = akhir + 3; continue;
    }
    if (s.startsWith('<?', lt)) {
      const akhir = s.indexOf('?>', lt);
      if (akhir === -1) return gagal('Processing instruction tidak ditutup', lt);
      if (s.startsWith('<?xml', lt)) deklarasi = s.slice(lt, akhir + 2);
      i = akhir + 2; continue;
    }
    if (s.startsWith('<!', lt)) { // DOCTYPE dsb: lewati sampai >
      const akhir = s.indexOf('>', lt);
      if (akhir === -1) return gagal('Deklarasi <! tidak ditutup', lt);
      i = akhir + 1; continue;
    }
    const gt = s.indexOf('>', lt);
    if (gt === -1) return gagal('Tag tidak ditutup dengan >', lt);
    const isi = s.slice(lt + 1, gt);
    if (isi.startsWith('/')) {
      const nama = isi.slice(1).trim();
      const atas = tumpuk.pop();
      if (!atas) return gagal(`Tag penutup </${nama}> tanpa tag pembuka`, lt);
      if (atas.nama !== nama) return gagal(`Tag penutup </${nama}> tidak cocok dengan <${atas.nama}>`, lt);
      i = gt + 1; continue;
    }
    const tutupSendiri = isi.endsWith('/');
    const badan = tutupSendiri ? isi.slice(0, -1) : isi;
    const cocok = badan.match(/^([^\s/>]+)([\s\S]*)$/);
    if (!cocok) return gagal('Tag tidak terbaca', lt);
    const nama = cocok[1];
    const atribut: [string, string][] = [];
    const sisaAttr = cocok[2];
    const reAttr = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    let terpakai = 0;
    while ((m = reAttr.exec(sisaAttr))) {
      atribut.push([m[1], m[2] ?? m[3] ?? '']);
      terpakai = reAttr.lastIndex;
    }
    if (sisaAttr.slice(terpakai).trim()) return gagal(`Atribut tidak valid pada <${nama}>`, lt);
    const simpul: SimpulXml = { nama, atribut, anak: [] };
    if (tumpuk.length) tumpuk[tumpuk.length - 1].anak.push(simpul);
    else if (akar) return gagal('Lebih dari satu elemen akar', lt);
    else akar = simpul;
    if (!tutupSendiri) tumpuk.push(simpul);
    i = gt + 1;
  }
  if (tumpuk.length) return gagal(`Elemen <${tumpuk[tumpuk.length - 1].nama}> belum ditutup`, s.length);
  if (!akar) return gagal('Tidak ada elemen akar', 0);
  akar.deklarasi = deklarasi;
  return { akar };
}

const escTeks = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (t: string) => escTeks(t).replace(/"/g, '&quot;');

function cetakXml(simpul: SimpulXml, indent: number, tingkat: number): string {
  const pad = ' '.repeat(indent * tingkat);
  const attr = simpul.atribut.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
  if (!simpul.anak.length) return `${pad}<${simpul.nama}${attr}/>`;
  if (simpul.anak.length === 1 && 'teks' in simpul.anak[0]) {
    return `${pad}<${simpul.nama}${attr}>${escTeks(simpul.anak[0].teks)}</${simpul.nama}>`;
  }
  const dalam = simpul.anak.map((a) => 'teks' in a
    ? ' '.repeat(indent * (tingkat + 1)) + escTeks(a.teks)
    : cetakXml(a, indent, tingkat + 1)).join('\n');
  return `${pad}<${simpul.nama}${attr}>\n${dalam}\n${pad}</${simpul.nama}>`;
}

export function formatXml(sumber: string, indent = 2): HasilFormat {
  const { akar, galat } = parseXml(sumber);
  if (galat || !akar) return { ok: false, galat };
  const kepala = akar.deklarasi ? akar.deklarasi + '\n' : '';
  return { ok: true, keluaran: kepala + cetakXml(akar, indent, 0) };
}

export function minifyXml(sumber: string): HasilFormat {
  const { akar, galat } = parseXml(sumber);
  if (galat || !akar) return { ok: false, galat };
  const cetak = (n: SimpulXml): string => {
    const attr = n.atribut.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
    if (!n.anak.length) return `<${n.nama}${attr}/>`;
    const dalam = n.anak.map((a) => 'teks' in a ? escTeks(a.teks) : cetak(a)).join('');
    return `<${n.nama}${attr}>${dalam}</${n.nama}>`;
  };
  return { ok: true, keluaran: (akar.deklarasi ?? '') + cetak(akar) };
}

export function formatYaml(sumber: string, indent = 2): HasilFormat {
  try {
    const data = parseYaml(sumber);
    return { ok: true, keluaran: stringifyYaml(data, { indent }).trimEnd() };
  } catch (e) {
    return { ok: false, galat: galatYaml(e) };
  }
}

export function minifyYaml(sumber: string): HasilFormat {
  try {
    const data = parseYaml(sumber);
    return { ok: true, keluaran: stringifyYaml(data, { indent: 2, flow: true }).trimEnd() };
  } catch (e) {
    return { ok: false, galat: galatYaml(e) };
  }
}

function galatYaml(e: unknown): Galat {
  if (e instanceof YAMLParseError && e.linePos?.length) {
    return { pesan: e.message.split('\n')[0], baris: e.linePos[0].line, kolom: e.linePos[0].col };
  }
  return { pesan: e instanceof Error ? e.message.split('\n')[0] : 'YAML tidak valid', baris: 1, kolom: 1 };
}

// Konversi lewat objek: @atribut, #text, elemen berulang -> array.
function xmlKeObjek(n: SimpulXml): unknown {
  const obj: Record<string, unknown> = {};
  n.atribut.forEach(([k, v]) => { obj['@' + k] = v; });
  const teks = n.anak.filter((a) => 'teks' in a).map((a) => (a as { teks: string }).teks).join(' ').trim();
  const elemen = n.anak.filter((a) => !('teks' in a)) as SimpulXml[];
  if (!elemen.length && !n.atribut.length) return teks;
  elemen.forEach((e) => {
    const nilai = xmlKeObjek(e);
    if (e.nama in obj) {
      if (!Array.isArray(obj[e.nama])) obj[e.nama] = [obj[e.nama]];
      (obj[e.nama] as unknown[]).push(nilai);
    } else obj[e.nama] = nilai;
  });
  if (teks) obj['#text'] = teks;
  return obj;
}

export function xmlKeYaml(sumber: string): HasilFormat {
  const { akar, galat } = parseXml(sumber);
  if (galat || !akar) return { ok: false, galat };
  return { ok: true, keluaran: stringifyYaml({ [akar.nama]: xmlKeObjek(akar) }).trimEnd() };
}

function objekKeXml(nama: string, nilai: unknown, indent: number, tingkat: number): string {
  const pad = ' '.repeat(indent * tingkat);
  if (nilai === null || nilai === undefined) return `${pad}<${nama}/>`;
  if (typeof nilai !== 'object') return `${pad}<${nama}>${escTeks(String(nilai))}</${nama}>`;
  if (Array.isArray(nilai)) return nilai.map((v) => objekKeXml(nama, v, indent, tingkat)).join('\n');
  const entri = Object.entries(nilai as Record<string, unknown>);
  const attr = entri.filter(([k]) => k.startsWith('@'))
    .map(([k, v]) => ` ${k.slice(1)}="${escAttr(String(v))}"`).join('');
  const anak = entri.filter(([k]) => !k.startsWith('@') && k !== '#text');
  const teks = (nilai as Record<string, unknown>)['#text'];
  if (!anak.length) {
    return teks === undefined ? `${pad}<${nama}${attr}/>`
      : `${pad}<${nama}${attr}>${escTeks(String(teks))}</${nama}>`;
  }
  const dalam = anak.map(([k, v]) => objekKeXml(k, v, indent, tingkat + 1)).join('\n');
  return `${pad}<${nama}${attr}>\n${dalam}\n${pad}</${nama}>`;
}

export function yamlKeXml(sumber: string): HasilFormat {
  let data: unknown;
  try { data = parseYaml(sumber); } catch (e) { return { ok: false, galat: galatYaml(e) }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: true, keluaran: objekKeXml('root', data, 2, 0) };
  }
  const entri = Object.entries(data as Record<string, unknown>);
  if (entri.length === 1) return { ok: true, keluaran: objekKeXml(entri[0][0], entri[0][1], 2, 0) };
  return { ok: true, keluaran: objekKeXml('root', data, 2, 0) };
}

export function deteksiFormat(sumber: string): 'xml' | 'yaml' {
  return sumber.trimStart().startsWith('<') ? 'xml' : 'yaml';
}
