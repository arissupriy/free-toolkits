// Indeks semua misi Lab Pentest Virtual (etika/recon + gelombang G1).
import type { MissionDef } from './mission.ts';
import { MISI_ETIKA_RECON } from './misi-etika-recon.ts';
import { MISI_G1 } from './misi-g1.ts';

export const SEMUA_MISI: MissionDef[] = [MISI_ETIKA_RECON, ...MISI_G1];
export const MISI_BY_SLUG: Record<string, MissionDef> =
  Object.fromEntries(SEMUA_MISI.map((m) => [m.slug, m]));
