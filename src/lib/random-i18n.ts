// Penerjemah string mesin kategori Acak, Permainan & Kreator Sosial
// (English Part 5 chunk C): lib acak-pipeline, social-counter, dan
// thread-splitter tetap menghasilkan pesan/label Bahasa Indonesia
// (dikunci tes unit); komponen locale en menerjemahkannya di sisi
// klien lewat peta eksak + templat regex di sini — pola yang sama
// dengan math-i18n.ts / finance-i18n.ts. Konten permainan khas
// Indonesia (kartu truth-or-dare) tetap data persis; UI/penjelasan
// Inggris menyebutnya jujur. Logika acak/keadilan tidak diubah.

const EXACT: Record<string, string> = {
  // --- label bersama acak-pipeline ---
  'Daftar tersimpan hanya di perangkat ini (browser ini) agar tidak perlu menempel ulang — tidak dikirim ke mana pun, dan dapat dihapus satu klik.':
    'The list is stored only on this device (this browser) so you do not have to paste it again — it is not sent anywhere, and can be deleted in one click.',
  'Di iPhone/iPad, gambar unduhan mendarat di aplikasi Files (folder Unduhan) — buka dari sana untuk membagikannya.':
    'On iPhone/iPad, downloaded images land in the Files app (Downloads folder) — open them from there to share.',
  '— dibuat di arc.ai.id': '— made at arc.ai.id',
  'BEBAS': 'FREE',
  'Kepala': 'Heads',
  'Ekor': 'Tails',
  'MOCKUP — contoh tampilan': 'MOCKUP — example layout',
  'Tanpa pewarnaan': 'No highlighting',
  'Kustom': 'Custom',
  'Asli': 'Original',
  'Polos gelap': 'Plain dark',
  'Persegi 1080×1080': 'Square 1080×1080',
  // template/latar/tema kreator
  'Senja Kreator': 'Creator Dusk',
  'Laut Dalam': 'Deep Sea',
  'Hutan Segar': 'Fresh Forest',
  'Ungu Panggung': 'Stage Purple',
  'Terang Bersih': 'Clean Light',
  'Bara Oranye': 'Orange Ember',
  'Malam': 'Night',
  'Senja': 'Dusk',
  'Hutan': 'Forest',
  'Terang': 'Light',
  'Laut': 'Sea',
  'Ungu': 'Purple',
  'Bara': 'Ember',
  // stiker meme
  'Bintang': 'Star',
  'Ledakan': 'Burst',
  'Panah': 'Arrow',
  'Gelembung': 'Bubble',
  // lambang kartu remi
  'Sekop': 'Spades',
  'Hati': 'Hearts',
  'Wajik': 'Diamonds',
  'Keriting': 'Clubs',
  // tingkat/jenis truth-or-dare (kartunya sendiri tetap Indonesia)
  'Perempat Final': 'Quarterfinal',
  'Semifinal': 'Semifinal',
  'Final': 'Final',
  'As': 'Ace',
  'Keluarga': 'Family',
  'Teman': 'Friends',

  // --- teks WhatsApp hasil (judul + baris lib) ---
  'Riwayat panggilan bingo': 'Bingo call history',
  'Belum ada nomor terpanggil.': 'No numbers called yet.',
  'Bracket turnamen': 'Tournament bracket',
  'Juara: belum ditentukan.': 'Champion: not decided yet.',
  'Hasil bagi kelompok acak': 'Random group split result',
  'Pemenang acak nama': 'Random name winner',
  'Hasil lempar dadu': 'Dice roll result',
  'Hasil lempar koin': 'Coin flip result',
  'Kartu remi terambil': 'Playing cards drawn',
  'Pemenang roda putar': 'Spin wheel winner',

  // --- social-counter: nama + catatan platform ---
  'URL dihitung 23, emoji lebar 2': 'URLs count as 23, wide emoji as 2',
  '30 hashtag maks': '30 hashtags max',
  '±210 karakter sebelum “lihat selengkapnya”': '±210 characters before “see more”',
  'batas umum; sebagian akun 4000': 'common limit; some accounts 4000',
  'YouTube judul': 'YouTube title',
  '±50 tampil utuh di hasil cari': '±50 shown in full in search results',
  'YouTube deskripsi': 'YouTube description',
  'perkiraan piksel Google, bukan aturan keras': 'Google pixel estimate, not a hard rule',
  'perkiraan tampil di hasil cari': 'estimated search-result display',
  'WhatsApp status teks': 'WhatsApp text status',

  // --- thread-splitter: catatan platform ---
  '280 karakter; URL dihitung 23 oleh X.': '280 characters; URLs count as 23 on X.',
  '500 karakter per postingan.': '500 characters per post.',
  'Atur batas sendiri (mis. Bluesky 300).': 'Set your own limit (e.g. Bluesky 300).',

  // --- pesan error lib (persis) ---
  'pilihPemenang: daftar kosong.': 'pickWinner: empty list.',
  'pilihBanyak: jumlah harus bilangan bulat ≥ 0.': 'pickMany: count must be an integer ≥ 0.',
  'bagiKelompok: daftar kosong.': 'splitGroups: empty list.',
  'bagiKelompok: jumlah kelompok harus bilangan bulat ≥ 1.':
    'splitGroups: number of groups must be an integer ≥ 1.',
  'jumlahKelompokDariUkuran: total dan ukuran harus bilangan bulat ≥ 1.':
    'groupCountFromSize: total and size must be integers ≥ 1.',
  'rencanaBagi: total nama harus bilangan bulat ≥ 1.':
    'splitPlan: total names must be an integer ≥ 1.',
  'rencanaBagi: jumlah kelompok harus bilangan bulat ≥ 1.':
    'splitPlan: number of groups must be an integer ≥ 1.',
  'rencanaBagi: ukuran kelompok harus bilangan bulat ≥ 1.':
    'splitPlan: group size must be an integer ≥ 1.',
  'terapkanHasil: match bye maju otomatis, tidak dicatat manual.':
    'applyResult: a bye match advances automatically and is not recorded manually.',
  'terapkanHasil: kedua peserta match belum diketahui.':
    'applyResult: both match entrants are not known yet.',
  'terapkanHasil: pemenang harus salah satu peserta match.':
    'applyResult: the winner must be one of the match entrants.',
  'terapkanHasil: skor harus bilangan bulat ≥ 0.':
    'applyResult: scores must be integers ≥ 0.',
  'Skor seri ditolak: eliminasi tunggal tidak mengenal seri — tentukan pemenang.':
    'Tied score rejected: single elimination has no ties — decide the winner.',
  'terapkanHasil: pemenang tidak cocok dengan skor.':
    'applyResult: the winner does not match the score.',
  'sudutSegmen: jumlah harus bilangan bulat ≥ 1.':
    'segmentAngle: count must be an integer ≥ 1.',
  'rotasiAkhir: jumlah segmen harus bilangan bulat ≥ 2.':
    'finalRotation: segment count must be an integer ≥ 2.',
  'rotasiAkhir: indeks pemenang di luar daftar segmen.':
    'finalRotation: winner index is outside the segment list.',
  'hapusPemenang: indeks pemenang di luar daftar.':
    'removeWinner: winner index is outside the list.',
};

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  [/^pilihBanyak: tidak dapat mengambil (\d+) tanpa pengulangan dari (\d+) entri\.$/,
    (n, total) => `pickMany: cannot take ${n} without repeats from ${total} entries.`],
  [/^bagiKelompok: (\d+) kelompok untuk (\d+) nama menyisakan kelompok kosong\.$/,
    (g, n) => `splitGroups: ${g} groups for ${n} names would leave an empty group.`],
  [/^rencanaBagi: (\d+) kelompok untuk (\d+) nama menyisakan kelompok kosong\.$/,
    (g, n) => `splitPlan: ${g} groups for ${n} names would leave an empty group.`],
  [/^hurufNomor: nomor harus bilangan bulat 1-75, bukan (.+)\.$/,
    (n) => `numberLetter: number must be an integer 1-75, not ${n}.`],
  [/^butuh minimal (\d+) kata unik, kamu punya (\d+)$/,
    (min, punya) => `needs at least ${min} unique words, you have ${punya}`],
  [/^buatSetKartu: jumlah kartu harus bilangan bulat 1-(\d+)\.$/,
    (maks) => `makeCardSet: card count must be an integer 1-${maks}.`],
  [/^ukuranBracket: peserta harus bilangan bulat (\d+)-(\d+)\.$/,
    (min, maks) => `bracketSize: entrants must be an integer ${min}-${maks}.`],
  [/^terapkanHasil: match (.+) tidak ada\.$/,
    (id) => `applyResult: match ${id} does not exist.`],
  [/^lemparDadu: jumlah dadu harus bilangan bulat 1-(\d+)\.$/,
    (maks) => `rollDice: dice count must be an integer 1-${maks}.`],
  [/^([\d, ]+) — selisih paling banyak 1 orang$/,
    (ukuran) => `${ukuran} — differing by at most 1 person`],
  [/^Turnamen eliminasi tunggal · (\d+) peserta$/,
    (n) => `Single-elimination tournament · ${n} entrants`],
  [/^Koin mendarat: (.+)$/, (sisi) => `Coin landed: ${translateRandom(sisi)}`],
  [/^Catatan sesi: Kepala (\d+)× · Ekor (\d+)× \(frekuensi observasi, bukan prediksi\)$/,
    (k, e) => `Session record: Heads ${k}× · Tails ${e}× (observed frequency, not a prediction)`],
  [/^Sisa tumpukan: (\d+) kartu$/, (n) => `Remaining deck: ${n} cards`],
  [/^(As|Jack|Queen|King|\d+) (Sekop|Hati|Keriting|Wajik)$/,
    (peringkat, lambang) => `${translateRandom(peringkat)} of ${translateRandom(lambang)}`],
  [/^— (.+) —$/, (babak) => `— ${translateRandom(babak)} —`],
  [/^Babak (\d+) Besar$/, (n) => `Round of ${n}`],
  [/^Juara: (.+)$/, (nama) => nama === 'belum ditentukan.' ? 'Champion: not decided yet.' : `Champion: ${nama}`],
  [/^(.+) mengalahkan (.+)$/, (a, b) => `${a} defeated ${b}`],
  [/^Terpanggil (\d+) dari 75 nomor\.$/, (n) => `Called ${n} of 75 numbers.`],
  [/^\*Kelompok (\d+)\* \((\d+) orang\)$/, (i, n) => `*Group ${i}* (${n} people)`],
  [/^Dadu: (.+)$/, (w) => `Dice: ${w}`],
  [/^Kode (\d+) baris melewati batas terbaca (\d+) baris — gambar tetap dibuat utuh \(tidak dipotong\), tetapi teksnya akan kecil di sosmed\. Pertimbangkan memecah snippet\.$/,
    (baris, maks) => `Code of ${baris} lines passes the readable limit of ${maks} lines — the image is still made whole (not cut), but its text will be small on social media. Consider splitting the snippet.`],
  [/^Baris terpanjang nomor (\d+) selebar (\d+) kolom melewati batas terbaca (\d+) kolom — gambar tetap dibuat utuh \(tidak dipotong\)\.$/,
    (nomor, kolom, maks) => `Longest line number ${nomor} at ${kolom} columns passes the readable limit of ${maks} columns — the image is still made whole (not cut).`],
];

/** Terjemahkan satu string mesin lib ke Inggris (eksak lalu templat). */
export function translateRandom(s: string): string {
  const exact = EXACT[s];
  if (exact !== undefined) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = s.match(re);
    if (m) return fn(...m.slice(1));
  }
  return s;
}

/** Terjemahkan teks multi-baris hasil lib (WhatsApp) baris per baris. */
export function translateRandomText(s: string): string {
  return s.split('\n').map((line) => {
    const bold = line.match(/^\*(.+)\*$/);
    if (bold) return `*${translateRandom(bold[1])}*`;
    const numbered = line.match(/^(\d+\. )(.+?)( [♠♥♣♦])?$/);
    if (numbered) return numbered[1] + translateRandom(numbered[2]) + (numbered[3] ?? '');
    return translateRandom(line);
  }).join('\n');
}
