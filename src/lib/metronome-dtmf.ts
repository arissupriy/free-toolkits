// Metronome + DTMF Studio (Wave F quick): matematika tempo,
// tap-tempo, nama tempo klasik, dan peta frekuensi DTMF standar
// (ITU Q.23: baris 697/770/852/941 Hz × kolom 1209/1336/1477/1633 Hz).

export const BPM_MIN = 30;
export const BPM_MAKS = 240;

export function intervalDetik(bpm: number, subdivisi = 1): number {
  return 60 / bpm / subdivisi;
}

export function namaTempo(bpm: number): string {
  if (bpm < 40) return 'Grave';
  if (bpm < 50) return 'Largo';
  if (bpm < 60) return 'Adagio';
  if (bpm < 76) return 'Andante';
  if (bpm < 108) return 'Moderato';
  if (bpm < 132) return 'Allegro';
  if (bpm < 168) return 'Vivace';
  if (bpm < 200) return 'Presto';
  return 'Prestissimo';
}

/** BPM dari ketukan tap (ms epoch); abaikan jeda > 2 detik (mulai baru). */
export function bpmDariTap(ketukan: number[]): number | null {
  if (ketukan.length < 2) return null;
  const jeda: number[] = [];
  for (let i = 1; i < ketukan.length; i++) {
    const d = ketukan[i] - ketukan[i - 1];
    if (d > 2000) return bpmDariTap(ketukan.slice(i));
    if (d > 0) jeda.push(d);
  }
  if (!jeda.length) return null;
  const rata = jeda.reduce((a, b) => a + b, 0) / jeda.length;
  return Math.min(BPM_MAKS, Math.max(BPM_MIN, Math.round(60000 / rata)));
}

export const DTMF: Record<string, [number, number]> = {
  '1': [697, 1209], '2': [697, 1336], '3': [697, 1477], 'A': [697, 1633],
  '4': [770, 1209], '5': [770, 1336], '6': [770, 1477], 'B': [770, 1633],
  '7': [852, 1209], '8': [852, 1336], '9': [852, 1477], 'C': [852, 1633],
  '*': [941, 1209], '0': [941, 1336], '#': [941, 1477], 'D': [941, 1633],
};

export const TOMBOL_DTMF = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'];
