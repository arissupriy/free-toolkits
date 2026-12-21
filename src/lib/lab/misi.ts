// Indeks semua misi Lab Pentest Virtual (etika/recon + G1 + G2a + G2b + Kasus CVE + G3a + G3b + G4).
import type { MissionDef } from './mission.ts';
import { MISI_ETIKA_RECON } from './misi-etika-recon.ts';
import { MISI_G1 } from './misi-g1.ts';
import { MISI_G2A } from './misi-g2a.ts';
import { MISI_G2B } from './misi-g2b.ts';
import { MISI_KASUS_CVE } from './misi-kasus-cve.ts';
import { MISI_G3A } from './misi-g3a.ts';
import { MISI_G3B } from './misi-g3b.ts';
import { MISI_G4 } from './misi-g4.ts';

export const SEMUA_MISI: MissionDef[] = [MISI_ETIKA_RECON, ...MISI_G1, ...MISI_G2A, ...MISI_G2B, ...MISI_KASUS_CVE, ...MISI_G3A, ...MISI_G3B, ...MISI_G4];
export const MISI_BY_SLUG: Record<string, MissionDef> =
  Object.fromEntries(SEMUA_MISI.map((m) => [m.slug, m]));
