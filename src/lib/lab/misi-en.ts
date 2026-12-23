// English Part 7 (Lab Keamanan) chunk A: mekanisme overlay misi EN.
// Definisi misi Indonesia (misi-*.ts) tetap satu-satunya sumber
// perilaku (slug, fase, buktiState, flagHash, dunia); berkas ini hanya
// memetakan slug -> field naratif Inggris yang sejajar persis. Chunk
// berikut (G2a/G2b/CVE/G3a/G3b/G4) menambah berkas misi-en-<grup>.ts
// lalu mendaftarkannya di MISI_EN di bawah — jangan mengubah bentuk
// overlay tanpa memperbarui validateMissionEn + tes lab-en.
// Frontmatter LabMissionTool menggabungkan overlay saat locale en
// sehingga JSON misi tertanam sudah Inggris; ID tidak berubah.
import type { MissionDef } from './mission.ts';
import { MISI_EN_G1 } from './misi-en-g1.ts';
import { MISI_EN_G2A } from './misi-en-g2a.ts';
import { MISI_EN_G2B } from './misi-en-g2b.ts';
import { MISI_EN_KASUS_CVE } from './misi-en-kasus-cve.ts';
import { MISI_EN_G3A } from './misi-en-g3a.ts';
import { MISI_EN_G3B } from './misi-en-g3b.ts';
import { MISI_EN_G4 } from './misi-en-g4.ts';

export interface LangkahEn {
  id: string; judul: string; tujuan: string;
  hint: [string, string, string];
}
export interface MissionEnOverlay {
  topik: string; model: string; judul: string; skenario: string;
  tujuanAkhir: string; aksiPertamaLabel: string;
  cabang: {
    filter?: string; reaksiTarget?: string;
    jalurAlternatif: string[]; jalanBuntu: string[]; rantai?: string;
  };
  dampakLabel: Record<string, string>;
  perbaikan: string;
  langkah: LangkahEn[];
}

/** Registri overlay EN per slug; tumbuh per chunk Part 7. */
export const MISI_EN: Record<string, MissionEnOverlay> = {
  ...MISI_EN_G1,
  ...MISI_EN_G2A,
  ...MISI_EN_G2B,
  ...MISI_EN_KASUS_CVE,
  ...MISI_EN_G3A,
  ...MISI_EN_G3B,
  ...MISI_EN_G4,
};

/** Gabungkan overlay EN ke salinan misi; misi ID tidak dimutasi. */
export function misiEn(m: MissionDef): MissionDef {
  const o = MISI_EN[m.slug];
  if (!o) return m;
  return {
    ...m,
    topik: o.topik, model: o.model, judul: o.judul, skenario: o.skenario,
    tujuanAkhir: o.tujuanAkhir, perbaikan: o.perbaikan,
    aksiPertama: { ...m.aksiPertama, label: o.aksiPertamaLabel },
    cabang: { ...o.cabang },
    dampakLabel: { ...o.dampakLabel },
    langkah: m.langkah.map((l, i) => ({
      ...l, judul: o.langkah[i].judul, tujuan: o.langkah[i].tujuan,
      hint: [...o.langkah[i].hint] as [string, string, string],
    })),
  };
}

/** Kelengkapan sejajar overlay terhadap misi ID; [] = lengkap. */
export function validateMissionEn(m: MissionDef, o: MissionEnOverlay | undefined): string[] {
  if (!o) return [`overlay EN hilang: ${m.slug}`];
  const err: string[] = [];
  for (const k of ['topik', 'model', 'judul', 'skenario', 'tujuanAkhir', 'aksiPertamaLabel', 'perbaikan'] as const)
    if (!o[k]?.trim()) err.push(`${m.slug}: ${k} kosong`);
  for (const k of ['filter', 'reaksiTarget', 'rantai'] as const) {
    if (m.cabang[k] && !o.cabang[k]?.trim()) err.push(`${m.slug}: cabang.${k} kosong`);
    if (!m.cabang[k] && o.cabang[k]) err.push(`${m.slug}: cabang.${k} tidak ada di ID`);
  }
  for (const k of ['jalurAlternatif', 'jalanBuntu'] as const) {
    if (o.cabang[k].length !== m.cabang[k].length)
      err.push(`${m.slug}: cabang.${k} ${o.cabang[k].length} != ID ${m.cabang[k].length}`);
    if (o.cabang[k].some((s) => !s.trim())) err.push(`${m.slug}: cabang.${k} ada kosong`);
  }
  const idKeys = Object.keys(m.dampakLabel).sort().join(',');
  const enKeys = Object.keys(o.dampakLabel).sort().join(',');
  if (idKeys !== enKeys) err.push(`${m.slug}: dampakLabel kunci ${enKeys} != ID ${idKeys}`);
  if (Object.values(o.dampakLabel).some((s) => !s.trim()))
    err.push(`${m.slug}: dampakLabel ada kosong`);
  if (o.langkah.length !== m.langkah.length)
    err.push(`${m.slug}: langkah ${o.langkah.length} != ID ${m.langkah.length}`);
  o.langkah.forEach((l, i) => {
    const src = m.langkah[i];
    if (!src) return;
    if (l.id !== src.id) err.push(`${m.slug}: langkah[${i}] id ${l.id} != ID ${src.id}`);
    if (!l.judul.trim() || !l.tujuan.trim()) err.push(`${m.slug}: langkah ${l.id} judul/tujuan kosong`);
    if (l.hint.length !== 3 || l.hint.some((h) => !h.trim()))
      err.push(`${m.slug}: langkah ${l.id} hint harus 3 tingkat terisi`);
  });
  return err;
}
