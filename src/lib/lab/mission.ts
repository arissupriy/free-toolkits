// LAB-1: format definisi misi (topik × model) — fondasi §7 + kurikulum.
// Misi adalah data + konfigurasi dunia; engine menilai dari state,
// bukan dari payload yang diharapkan. Mode Terpandu/Bebas memakai
// definisi yang sama; Bebas hanya menyembunyikan langkah/hint.

export type Level = 'pemula' | 'menengah' | 'lanjut';
export type Fase = 'recon' | 'hipotesis' | 'uji' | 'eksploitasi' | 'dampak' | 'perbaikan' | 'buktikan-perbaikan';

export interface Langkah {
  id: string; fase: Fase; judul: string;
  /** Apa yang harus dibuktikan (bukan payload-nya). */
  tujuan: string;
  /** Id dampak di Assessment yang menandai langkah selesai. */
  buktiState: string;
  hint: [string, string, string]; // arah -> teknik -> hampir-jawaban
}

export interface MissionDef {
  slug: string; topik: string; model: string; level: Level;
  judul: string; skenario: string;
  prasyarat: string[];
  rujukan: { wstg?: string; cwe?: string; top10?: string; asvs?: string; cve?: string };
  /** Percabangan wajib dinyatakan (syarat Aris): filter, reaksi, jalur alternatif, jalan buntu. */
  cabang: { filter?: string; reaksiTarget?: string; jalurAlternatif: string[]; jalanBuntu: string[]; rantai?: string };
  langkah: Langkah[];
  /** Tujuan akhir dalam satu kalimat awam — selalu tampil di panggung. */
  tujuanAkhir: string;
  /** Satu aksi pertama yang jelas: tombol utama saat misi dibuka. */
  aksiPertama: { label: string; tab: 'target' | 'term' | 'rep'; url?: string; perintah?: string };
  /** Label dampak yang dinilai, kunci = field Assessment. */
  dampakLabel: Record<string, string>;
  /** SHA-256 flag; flag plaintext tidak disimpan di bundle misi. */
  flagHash: string;
  perbaikan: string;
  /** Konfigurasi kerentanan dunia untuk misi ini + versi tambalnya. */
  dunia: Record<string, boolean>;
}

export function validateMission(m: MissionDef): string[] {
  const err: string[] = [];
  if (!m.cabang.jalurAlternatif.length) err.push('jalur alternatif wajib (kasus bercabang)');
  if (!m.cabang.jalanBuntu.length) err.push('jalan buntu mendidik wajib dinyatakan');
  if (!/^[0-9a-f]{64}$/.test(m.flagHash)) err.push('flagHash harus SHA-256 hex');
  const fase = new Set(m.langkah.map((l) => l.fase));
  for (const f of ['recon', 'eksploitasi', 'dampak', 'perbaikan', 'buktikan-perbaikan'] as Fase[])
    if (!fase.has(f)) err.push(`fase ${f} belum ada`);
  for (const l of m.langkah) if (l.hint.some((h) => !h.trim())) err.push(`hint 3 tingkat belum lengkap: ${l.id}`);
  const faseWajib: Fase[] = ['recon', 'hipotesis', 'uji', 'eksploitasi', 'dampak', 'perbaikan', 'buktikan-perbaikan'];
  for (const f of faseWajib) if (!fase.has(f)) err.push(`fase ${f} belum ada (7 fase wajib)`);
  if (!m.tujuanAkhir?.trim()) err.push('tujuanAkhir wajib');
  if (!m.aksiPertama?.label?.trim()) err.push('aksiPertama wajib');
  return err;
}

export async function verifyFlag(flag: string, flagHash: string): Promise<boolean> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(flag.trim()));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('') === flagHash;
}
