// Penerjemah string mesin kategori Islami & Budaya (English Part 6
// chunk C): lib falak/kalender/zakat/faraid/satuan-tanah/tasbih/
// nama-bayi tetap menghasilkan label/pesan Bahasa Indonesia (dikunci
// tes unit + dataset resmi); komponen locale en menerjemahkannya di
// sisi klien lewat peta eksak + templat regex di sini — pola yang
// sama dengan career-i18n.ts / payroll-i18n.ts. Istilah Arab/Islam
// dan budaya Indonesia (zakat, nisab, sholat, kiblat, hijriah,
// faraid, weton, pasaran, neptu, tumbak, bau, dzikir) dipertahankan
// + diglos Inggris; dataset/parameter resmi (SK BAZNAS, Kemenag,
// falak) persis termasuk label sumber + validUntil. Format angka
// tetap Indonesia (Rp1.000.000, 2,5%).

const MONTHS: Record<string, string> = {
  Januari: 'January', Februari: 'February', Maret: 'March', April: 'April',
  Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August',
  September: 'September', Oktober: 'October', November: 'November', Desember: 'December',
  Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', Jun: 'Jun', Jul: 'Jul',
  Agu: 'Aug', Sep: 'Sep', Okt: 'Oct', Nov: 'Nov', Des: 'Dec',
};
const DAYS: Record<string, string> = {
  Minggu: 'Sunday', Senin: 'Monday', Selasa: 'Tuesday', Rabu: 'Wednesday',
  Kamis: 'Thursday', Jumat: 'Friday', Sabtu: 'Saturday',
  Min: 'Sun', Sen: 'Mon', Sel: 'Tue', Rab: 'Wed', Kam: 'Thu', Jum: 'Fri', Sab: 'Sat',
};
export function monthEn(text: string): string {
  return text.replace(/\b(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember|Jan|Feb|Mar|Apr|Jun|Jul|Agu|Sep|Okt|Nov|Des)\b/g,
    (m) => MONTHS[m] ?? m);
}
export function dayEn(text: string): string {
  return text.replace(/\b(Minggu|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Min|Sen|Sel|Rab|Kam|Jum|Sab)\b/g,
    (m) => DAYS[m] ?? m);
}

// --- nama bayi: gender, asal bahasa, tema arti ---
export const GENDER_EN: Record<string, string> = {
  'Laki-laki': 'Boy', 'Perempuan': 'Girl', 'Uniseks': 'Unisex',
  L: 'Boy', P: 'Girl', unisex: 'Unisex',
};
export const ASAL_EN: Record<string, string> = {
  Arab: 'Arabic', Ibrani: 'Hebrew', Aram: 'Aramaic', Persia: 'Persian',
  Yunani: 'Greek', Turki: 'Turkish',
};
export const TEMA_EN: Record<string, string> = {
  keimanan: 'Faith', tokoh: 'Figures', kemuliaan: 'Nobility',
  keindahan: 'Beauty', 'kasih-sayang': 'Compassion', alam: 'Nature',
  kegembiraan: 'Joy', kebaikan: 'Goodness', harapan: 'Hope',
  kemenangan: 'Victory', kelembutan: 'Gentleness', kesucian: 'Purity',
  cahaya: 'Light', 'bintang-langit': 'Stars & sky', bunga: 'Flowers',
  keberanian: 'Courage', kebijaksanaan: 'Wisdom', rezeki: 'Provision',
  kekuatan: 'Strength',
};

// Glos arti nama bayi: dataset nama-bayi.json menyimpan arti Bahasa
// Indonesia (ditulis ulang dari glosa Wiktionary CC BY-SA 4.0);
// halaman EN menampilkan glos Inggris di bawah ini untuk tiap arti
// unik dataset (263). Nama/Arab/tema/sumber tidak diubah.
export const ARTI_EN: Record<string, string> = {
  'Hasan kecil; yang baik': 'little Hasan; the good one',
  'abadi, kekal': 'eternal, everlasting',
  'adil, jujur': 'just, honest',
  'agung, kuat, terlindungi': 'great, strong, protected',
  'akhir malam menjelang fajar': 'the end of the night before dawn',
  'aman, terlindungi, dapat dipercaya': 'safe, protected, trustworthy',
  'anggun, elegan': 'graceful, elegant',
  'ayah anak sulung (glosa kamus)': 'father of the eldest child (dictionary gloss)',
  'bahagia, beruntung': 'happy, fortunate',
  'bahagia, gembira': 'happy, joyful',
  'baik, ramah': 'good, friendly',
  'baik, tampan': 'good, handsome',
  'batu api, batu putih keras; bukit di Makkah': 'flint, hard white stone; a hill in Makkah',
  'batu pirus (dari Persia)': 'turquoise (from Persian)',
  'bayi yang baru lahir': 'newborn baby',
  'berbibir merah gelap': 'dark-red-lipped',
  'berbuat baik, kedermawanan': 'doing good, generosity',
  'bercahaya, bersinar': 'radiant, shining',
  'berjalan dengan anggun': 'walking gracefully',
  'berkaitan dengan bulan purnama': 'related to the full moon',
  'bermata lebar': 'wide-eyed',
  'berpipi lembut': 'soft-cheeked',
  'berserah diri kepada Allah': 'submitting oneself to Allah',
  'bertekad kuat, berani': 'strong-willed, brave',
  'berumur panjang': 'long-lived',
  'berwajah dan bertubuh indah': 'beautiful in face and form',
  'bintang': 'star',
  'bisikan, percakapan rahasia': 'whisper, secret conversation',
  'bukti, dalil': 'proof, evidence',
  'bulan': 'moon',
  'bulan kesembilan kalender Hijriah': 'the ninth month of the Hijri calendar',
  'bulan purnama': 'full moon',
  'bulan sabit': 'crescent moon',
  'bunga dahlia': 'dahlia flower',
  'bunga gurun yang harum': 'fragrant desert flower',
  'bunga lili (dari Persia)': 'lily flower (from Persian)',
  'bunga mawar': 'rose',
  'bunga melati (dari Persia)': 'jasmine flower (from Persian)',
  'bunga narsis (dari Persia)': 'narcissus flower (from Persian)',
  'bunga, kembang': 'flower, blossom',
  'cahaya': 'light',
  'cahaya di sekeliling bulan': 'light around the moon (halo)',
  'cantik, indah': 'beautiful, lovely',
  'cerdas': 'intelligent',
  'cinta yang dalam': 'deep love',
  'cinta, kasih sayang': 'love, affection',
  'dapat dipercaya, setia': 'trustworthy, loyal',
  'dermawan, mulia': 'generous, noble',
  'disegani, sangat dihormati': 'revered, highly respected',
  'doa, permohonan': 'prayer (duʿa), supplication',
  'dunia, kehidupan dunia': 'the world, worldly life',
  'embun': 'dew',
  'gugus bintang Pleiades': 'the Pleiades star cluster',
  'hadiah, pemberian': 'gift, present',
  'halus, lembut': 'fine, gentle',
  'hamba Allah': 'servant of Allah',
  'hamba Sang Mahasejahtera': 'servant of the All-Peaceful (as-Salam)',
  'hamba Sang Pemberi Petunjuk': 'servant of the Guide (al-Hadi)',
  'hamba Sang Pemberi Rezeki': 'servant of the Provider (ar-Razzaq)',
  'hamba Sang Pembuka': 'servant of the Opener (al-Fattah)',
  'hamba Sang Raja': 'servant of the King (al-Malik)',
  'hamba Yang Maha Bijaksana': 'servant of the All-Wise (al-Hakim)',
  'hamba Yang Maha Kaya': 'servant of the All-Rich (al-Ghani)',
  'hamba Yang Maha Kuasa': 'servant of the All-Powerful (al-Qadir)',
  'hamba Yang Maha Lembut': 'servant of the Most Gentle (al-Latif)',
  'hamba Yang Maha Mulia': 'servant of the Most Glorious (al-Majid)',
  'hamba Yang Maha Pemberi': 'servant of the Bestower (al-Wahhab)',
  'hamba Yang Maha Pemurah': 'servant of the Most Generous (al-Karim)',
  'hamba Yang Maha Pengampun': 'servant of the Most Forgiving (al-Ghafur)',
  'hamba Yang Maha Pengasih': 'servant of the Most Merciful (ar-Rahman)',
  'hamba Yang Maha Penyantun': 'servant of the Most Forbearing (al-Halim)',
  'hamba Yang Maha Penyayang': 'servant of the Most Compassionate (ar-Rahim)',
  'hamba Yang Maha Perkasa': 'servant of the Almighty (al-Aziz)',
  'hamba Yang Maha Terpuji': 'servant of the Most Praiseworthy (al-Hamid)',
  'harapan': 'hope',
  'harapan, keinginan': 'hope, wish',
  'harapan, pengharapan': 'hope, expectation',
  'harapan-harapan, cita-cita': 'hopes, aspirations',
  'hati': 'heart',
  'huruf pembuka Surah Thaha': 'the opening letters of Surah Ta-Ha',
  'huruf pembuka Surah Yasin': 'the opening letters of Surah Ya-Sin',
  "ibu Nabi Isa, disebut dalam Al-Qur'an": "mother of the Prophet Isa (Jesus), mentioned in the Qur'an",
  'ilham, inspirasi': 'inspiration',
  'iman, kepercayaan': 'faith, belief',
  'indah, tampan': 'beautiful, handsome',
  'jujur, tulus': 'honest, sincere',
  'kabar gembira': 'glad tidings',
  'kasih sayang, rahmat': 'compassion, mercy',
  'keabadian': 'eternity',
  'keagungan, kemegahan': 'grandeur, majesty',
  'keakraban, kebersamaan': 'closeness, togetherness',
  'kebahagiaan, keberuntungan': 'happiness, good fortune',
  'kebahagiaan, ketenteraman': 'happiness, tranquillity',
  'kebaikan agama': 'goodness of religion',
  'keberhasilan': 'success',
  'keberhasilan dari Allah': 'success from Allah',
  'keberuntungan': 'good fortune',
  'kecemerlangan, cahaya': 'brilliance, light',
  'kedamaian, ketenteraman': 'peace, tranquillity',
  'kedermawanan': 'generosity',
  'kegembiraan, kebahagiaan': 'joy, happiness',
  'keharuman, wangi': 'fragrance, scent',
  'kehidupan': 'life',
  'keindahan': 'beauty',
  'keindahan; indah': 'beauty; beautiful',
  'keinginan, cita-cita': 'wish, aspiration',
  'kekasih': 'beloved',
  'kekasih, yang tercinta': 'beloved, the dearly loved',
  'kelembutan, kasih sayang': 'gentleness, compassion',
  'kelimpahan; sungai di surga': 'abundance; a river in Paradise',
  'kemenangan': 'victory',
  'kemudahan; kekayaan': 'ease; wealth',
  'kemuliaan, kemegahan': 'glory, majesty',
  'kemurnian, kejernihan': 'purity, clarity',
  'kenangan, ingatan': 'memory, remembrance',
  'kenyamanan, kemakmuran': 'comfort, prosperity',
  'keramahan, keakraban': 'friendliness, closeness',
  'keridaan, kepuasan': 'contentment, satisfaction',
  'keselamatan, penyelamatan': 'safety, salvation',
  'kesempurnaan': 'perfection',
  'kesetiaan': 'loyalty',
  'ketenangan batin, kedamaian': 'inner calm, peace',
  'ketinggian, kedudukan tinggi': 'height, high station',
  'langit': 'sky',
  'lebih bercahaya, paling bercahaya': 'more radiant, most radiant',
  'lembut, baik hati': 'gentle, kind-hearted',
  'lembut, halus': 'gentle, delicate',
  'malaikat': 'angel',
  'malam': 'night',
  'manis, menyenangkan, lembut': 'sweet, pleasant, gentle',
  'manusia; nama nabi pertama': 'human; name of the first prophet',
  'mata air di surga': 'a spring in Paradise',
  'matahari': 'sun',
  'mawar Damaskus': 'Damascus rose',
  'mawar liar (dari Persia)': 'wild rose (from Persian)',
  'mekar, bersinar': 'blooming, shining',
  'memandang dengan saksama': 'gazing attentively',
  'menawan, memikat': 'captivating, enchanting',
  'mercusuar, penunjuk cahaya': 'lighthouse, light guide',
  'mimpi-mimpi': 'dreams',
  'mulia': 'noble',
  'mulia, agung': 'noble, great',
  'mulia, bangsawan': 'noble, aristocratic',
  'mulia, perkasa; tersayang': 'noble, mighty; beloved',
  'mulia, terhormat': 'noble, honoured',
  'mutiara': 'pearl',
  'mutiara atau manik': 'pearl or bead',
  "nama ayah Maryam dalam Al-Qur'an": "name of Maryam's father in the Qur'an",
  'nama ibu Nabi Ismail': 'name of the mother of the Prophet Ismail',
  "nama nabi dalam Al-Qur'an": "name of a prophet in the Qur'an",
  "nama nabi dalam Al-Qur'an; asal kata belum pasti": "name of a prophet in the Qur'an; word origin uncertain",
  'nama sahabat Nabi': 'name of a companion of the Prophet',
  'nama-nama': 'names',
  'nyonya, perempuan terhormat': 'lady, honoured woman',
  "orang bijak yang disebut dalam Al-Qur'an": "a wise man mentioned in the Qur'an",
  'panggilan, seruan': 'call, summons',
  'pedang': 'sword',
  'pelopor, pemimpin': 'pioneer, leader',
  'pemanah': 'archer',
  'pembawa kabar gembira': 'bearer of glad tidings',
  'pemenang': 'winner, victor',
  'pemenang, yang berhasil': 'winner, the successful one',
  'pemilik': 'owner',
  'pemimpin, pangeran': 'leader, prince',
  'penakluk, pembuka': 'conqueror, opener',
  'pencapaian, keberhasilan': 'achievement, success',
  'penebus, penyelamat': 'redeemer, saviour',
  'penengah, yang memutuskan': 'mediator, the one who decides',
  'pengampunan': 'forgiveness',
  'penolong, pembantu': 'helper, assistant',
  'penolong, pendukung': 'helper, supporter',
  'penunggang kuda, kesatria': 'horseman, knight',
  'penunjuk jalan': 'guide, way-shower',
  'perak murni': 'pure silver',
  'perawi, pencerita': 'narrator, storyteller',
  'percakapan malam': 'night conversation',
  'perhatian, kepedulian': 'attention, care',
  'perhiasan, keindahan': 'ornament, beauty',
  'perjalanan malam': 'night journey',
  'perjuangan': 'struggle',
  'perkasa; tersayang': 'mighty; beloved',
  'pertumbuhan, tambahan': 'growth, increase',
  'petunjuk': 'guidance',
  'pohon palem muda yang lembut': 'young, tender palm tree',
  'pohon penghasil getah harum': 'tree producing fragrant resin',
  'pohon sidr': 'sidr (lote) tree',
  'potongan besi kecil': 'small piece of iron',
  'pujian': 'praise',
  'pujian, sanjungan': 'praise, commendation',
  'putri, pemimpin perempuan': 'princess, female leader',
  'putri, perempuan mulia': 'princess, noble woman',
  'ramah, sahabat yang akrab': 'friendly, a close friend',
  'ratu': 'queen',
  'rusa betina': 'doe (female deer)',
  'rusa oryx': 'oryx',
  'rusa, kijang': 'deer, gazelle',
  'sabar, lapang dada': 'patient, broad-hearted',
  'sabar, teguh': 'patient, steadfast',
  'sahabat karib': 'close friend',
  'sahabat, penolong (dari Persia)': 'friend, helper (from Persian)',
  'saleh, baik': 'righteous, good',
  'sangat cantik': 'very beautiful',
  'sebelah kanan; beruntung': 'right side; fortunate',
  'selamat, aman': 'safe, secure',
  'selamat, sehat': 'safe, healthy',
  'sempurna, lengkap': 'perfect, complete',
  'senyuman': 'smile',
  'singa': 'lion',
  'singa (kata lama)': 'lion (archaic word)',
  'suara lembut merpati': 'soft cooing of a dove',
  'suci, bersih': 'pure, clean',
  'suci, jernih': 'pure, clear',
  'suci, menjaga kesucian': 'pure, guarding purity',
  'suci, tak bercela': 'pure, blameless',
  'sungai kecil, aliran air': 'small river, stream',
  'surga, taman tertingginya': 'Paradise, its highest garden',
  'taman, padang rumput': 'garden, meadow',
  'taman; surga': 'garden; Paradise',
  'tampan': 'handsome',
  'tanaman selasih yang harum': 'fragrant basil plant',
  "tanda; ayat Al-Qur'an": "sign; a verse of the Qur'an",
  'tegas, teguh pendirian': 'firm, steadfast in stance',
  'tegukan air': 'a sip of water',
  'teman berbincang di malam hari': 'night-time conversation companion',
  'tenang, bahagia': 'calm, happy',
  'tenang, bahagia, tenteram': 'calm, happy, serene',
  'terampil, mahir': 'skilled, proficient',
  'terkenal, dikenal baik': 'famous, well known',
  'tiang, penopang': 'pillar, support',
  'tidak mudah marah': 'not easily angered',
  'tinggi, luhur': 'high, lofty',
  'tuan, pemimpin': 'master, leader',
  'tunggal, satu-satunya': 'sole, the only one',
  'tunggal, unik': 'single, unique',
  'ucapan selamat': 'greeting, congratulation',
  'waktu menjelang tengah hari': 'the time approaching midday',
  'yang berhati-hati menjaga diri (takwa)': 'the one who carefully guards himself (taqwa)',
  'yang bersujud dalam salat': 'the one who prostrates in prayer (salat)',
  'yang bersyukur': 'the grateful one',
  'yang cukup air; pintu surga bagi yang berpuasa': 'well-watered; a gate of Paradise for those who fast',
  'yang hidup': 'the living one',
  'yang memahami': 'the one who understands',
  'yang membasahi': 'the one who moistens/waters',
  'yang membedakan benar dan salah': 'the one who distinguishes right from wrong',
  'yang membuka, penakluk': 'the opener, conqueror',
  'yang memuji': 'the one who praises',
  'yang menahan diri (glosa kamus)': 'the self-restrained one (dictionary gloss)',
  'yang menang': 'the victorious one',
  'yang menang, berjaya': 'the victorious, triumphant one',
  'yang menang, ditolong': 'the victorious, aided one',
  'yang mendapat petunjuk': 'the guided one',
  'yang mengetuk; bintang pagi': 'the knocker; morning star',
  'yang menghancurkan (glosa kamus)': 'the destroyer (dictionary gloss)',
  'yang mengikuti jalan yang benar': 'the one who follows the right path',
  'yang mengumpulkan': 'the gatherer',
  'yang naik, meninggi': 'the rising, ascending one',
  'yang paling mulia': 'the most noble',
  'yang paling terpuji': 'the most praiseworthy',
  'yang terjaga di malam hari': 'the one awake at night',
  'yang terpilih': 'the chosen one',
  'yang terpuji': 'the praiseworthy one',
  'yang tersenyum': 'the smiling one',
  'yang terus-menerus menang': 'the continually victorious one',
};
export function artiEn(arti: string): string {
  return ARTI_EN[arti] ?? arti;
}

// Nama provinsi resmi dipertahankan, arah mata angin diglos Inggris.
export function provinsiEn(text: string): string {
  return text
    .replace(/DI Yogyakarta/g, 'DI Yogyakarta (Special Region of Yogyakarta)')
    .replace(/DKI Jakarta/g, 'DKI Jakarta (Special Capital Region)')
    .replace(/Jawa Tengah/g, 'Central Java (Jawa Tengah)')
    .replace(/Jawa Timur/g, 'East Java (Jawa Timur)')
    .replace(/Jawa Barat/g, 'West Java (Jawa Barat)')
    .replace(/Sumatera Barat/g, 'West Sumatra (Sumatera Barat)')
    .replace(/Sumatera Utara/g, 'North Sumatra (Sumatera Utara)')
    .replace(/Sumatera Selatan/g, 'South Sumatra (Sumatera Selatan)')
    .replace(/Kepulauan Bangka Belitung/g, 'Bangka Belitung Islands (Kepulauan Bangka Belitung)')
    .replace(/Kepulauan Riau/g, 'Riau Islands (Kepulauan Riau)')
    .replace(/Kalimantan Selatan/g, 'South Kalimantan (Kalimantan Selatan)')
    .replace(/Kalimantan Barat/g, 'West Kalimantan (Kalimantan Barat)')
    .replace(/Kalimantan Tengah/g, 'Central Kalimantan (Kalimantan Tengah)')
    .replace(/Kalimantan Timur/g, 'East Kalimantan (Kalimantan Timur)')
    .replace(/Kalimantan Utara/g, 'North Kalimantan (Kalimantan Utara)')
    .replace(/Sulawesi Utara/g, 'North Sulawesi (Sulawesi Utara)')
    .replace(/Sulawesi Barat/g, 'West Sulawesi (Sulawesi Barat)')
    .replace(/Sulawesi Selatan/g, 'South Sulawesi (Sulawesi Selatan)')
    .replace(/Sulawesi Tengah/g, 'Central Sulawesi (Sulawesi Tengah)')
    .replace(/Sulawesi Tenggara/g, 'Southeast Sulawesi (Sulawesi Tenggara)')
    .replace(/Maluku Utara/g, 'North Maluku (Maluku Utara)')
    .replace(/Nusa Tenggara Timur/g, 'East Nusa Tenggara (Nusa Tenggara Timur)')
    .replace(/Nusa Tenggara Barat/g, 'West Nusa Tenggara (Nusa Tenggara Barat)')
    .replace(/Papua Pegunungan/g, 'Highland Papua (Papua Pegunungan)')
    .replace(/Papua Selatan/g, 'South Papua (Papua Selatan)')
    .replace(/Papua Tengah/g, 'Central Papua (Papua Tengah)')
    .replace(/Papua Barat Daya/g, 'Southwest Papua (Papua Barat Daya)')
    .replace(/Papua Barat/g, 'West Papua (Papua Barat)');
}

// Label metode falak dataset (LABEL_METODE) diterjemahkan utuh;
// parameternya (Subuh −20° Kemenag, Isya −18°, ihtiyat 2 menit) persis.
export const LABEL_METODE_EN =
  'General Indonesian criteria — Subuh −20° (Kemenag), Isya −18°, ihtiyat 2 minutes';
export function labelMetodeEn(text: string): string {
  return text
    .replace('Kriteria umum Indonesia', 'General Indonesian criteria')
    .replace('ihtiyat 2 menit', 'ihtiyat 2 minutes');
}

// --- satuan tanah lokal: nama adat dipertahankan, metrik diglos ---
export const SATUAN_TANAH_EN: Record<string, string> = {
  Tumbak: 'Tumbak', Bata: 'Bata', Ru: 'Ru', Ubin: 'Ubin', Rante: 'Rante',
  'Bau (bahu)': 'Bau (bahu)', Are: 'Are', 'Hektare (ha)': 'Hectare (ha)',
  'Meter persegi (m²)': 'Square metres (m²)',
};
export function satuanTanahEn(label: string): string {
  return SATUAN_TANAH_EN[label] ?? label;
}
export function provenansTanahEn(text: string): string {
  return text
    .replace(/perkiraan adat/g, 'customary estimate')
    .replace(/satuan metrik baku, satuan sertifikat BPN/g, 'standard metric unit, the BPN certificate unit')
    .replace(/satuan metrik baku/g, 'standard metric unit')
    .replace(/faktor manualmu/g, 'your manual factor')
    .replace(/1 hektare/g, '1 hectare');
}
export const VARIAN_TANAH_EN: Record<string, { label: string; catatan: string }> = {
  'bau-bouw': {
    label: 'Bau of the bouw / Cultuurstelsel tradition',
    catatan: 'Some old Javanese references and Cultuurstelsel-era records list 1 bahu/bouw at about 7.096,5 m², and in some places the range is 7.000–7.400 m². This tool\u2019s preset uses 7.031,25 m² to stay consistent with 500 ubin; if your region uses 7.096,5, change the bau factor manually.',
  },
  'rante-rantai-persegi': {
    label: 'Rante of the square-chain tradition',
    catatan: 'On Sumatran plantations, the chain (square chain) = 484 square yards (22 × 22 yards) = 404,68564424 m². This tool\u2019s preset uses 400 m² (20 × 20 m), common in North Sumatra; change the rante factor manually if your region\u2019s reference is the square chain.',
  },
  'tumbak-bulat-lisan': {
    label: 'Spoken rounding of 14 m²',
    catatan: 'In everyday conversation 1 tumbak/bata/ru/ubin is often rounded to 14 m². The difference shows on large land (100 ubin: 1.400 vs 1.406,25 m²). The preset uses 14,0625 m²; the factor can be changed to 14 if that is the spoken agreement in your region.',
  },
};
export const PEMBANDING_TANAH_EN: Record<string, string> = {
  'lapangan-sepak-bola': '105 × 68 m = 7.140 m² is the size FIFA recommends; the Laws of the Game allow other size ranges, so this is a scale reference, not a single standard.',
  'rumah-36': 'The silhouette is drawn 6 × 6 m purely so its area is exactly 36 m² as a scale reference; it is not a floor plan or a standard size for a type-36 house, whose shape and land area vary.',
};

// --- faraid: label ahli waris + grup (istilah faraid dipertahankan) ---
export const WARIS_LABEL_EN: Record<string, string> = {
  suami: 'Husband', istri: 'Wife',
  anakL: 'Son', anakP: 'Daughter',
  cucuL: "Grandson (through a son)", cucuP: "Granddaughter (through a son)",
  ayah: 'Father', ibu: 'Mother',
  kakek: "Grandfather (father's father)",
  nenekIbu: "Grandmother (mother's mother)",
  nenekAyah: "Grandmother (father's mother)",
  saudaraKandungL: 'Full brother', saudaraKandungP: 'Full sister',
  saudaraSeayahL: 'Paternal half-brother', saudaraSeayahP: 'Paternal half-sister',
  saudaraSeibuL: 'Maternal half-brother', saudaraSeibuP: 'Maternal half-sister',
  sisa: 'Remainder — baitul mal / deliberation',
};
export const WARIS_GRUP_EN: Record<string, string> = {
  Pasangan: 'Spouse', Keturunan: 'Descendants',
  'Orang tua & kakek-nenek': 'Parents & grandparents', Saudara: 'Siblings',
};
export function warisLabelEn(kunci: string, label: string): string {
  return WARIS_LABEL_EN[kunci] ?? label;
}

const EXACT: Record<string, string> = {
  // faraid: pesan invalid + penolakan beda pendapat
  'Suami dan istri tidak dapat bersamaan menjadi ahli waris satu pewaris — pilih salah satu sesuai siapa yang wafat.':
    'A husband and wife cannot both be heirs of one deceased — choose one according to who has passed away.',
  'Kakek bersama saudara kandung/seayah — beda pendapat klasik, tidak dihitung sepihak':
    'Grandfather with full/paternal siblings — a classical difference of opinion, not calculated one-sidedly',
  'Pendapat Abu Bakr dan mazhab Hanafi: kakek berkedudukan seperti ayah, sehingga saudara kandung/seayah terhalang oleh kakek.':
    'The opinion of Abu Bakr and the Hanafi school: the grandfather stands in the place of the father, so full/paternal siblings are blocked by the grandfather.',
  "Pendapat Zaid bin Tsabit dan jumhur (Maliki, Syafi'i, Hanbali): kakek berbagi dengan saudara (muqasamah), mengambil yang terbaik baginya di antara bagian setara saudara, sepertiga sisa, atau seperenam harta, dengan rincian lanjutan.":
    "The opinion of Zayd ibn Thabit and the majority (Maliki, Shafi'i, Hanbali): the grandfather shares with the siblings (muqasamah), taking the best for him among a share equal to a sibling, one third of the remainder, or one sixth of the estate, with further detail.",
  'Karena hasilnya berbeda menurut pendapat yang diikuti, tool ini menolak memberi angka untuk kombinasi ini. Musyawarahkan dengan ulama/penyuluh KUA atau ajukan penetapan ahli waris ke Pengadilan Agama. Kakek tanpa saudara kandung/seayah tetap dapat dihitung di sini sebagai pengganti ayah.':
    'Because the result differs according to the opinion followed, this tool refuses to give a figure for this combination. Deliberate with a scholar/KUA counsellor or apply for an heir determination at the Religious Court (Pengadilan Agama). A grandfather without full/paternal siblings can still be calculated here as a substitute for the father.',
  'Kasus musyarakah — beda pendapat klasik, tidak dihitung sepihak':
    'The musyarakah case — a classical difference of opinion, not calculated one-sidedly',
  "Sebagian ulama (antara lain Syafi'i dan Maliki): saudara kandung laki-laki ikut berbagi sepertiga bagian saudara seibu secara rata (musyarakah).":
    "Some scholars (among them Shafi'i and Maliki): the full brother shares equally in the maternal siblings' one-third share (musyarakah).",
  'Sebagian ulama lain (antara lain Hanafi dan Hanbali): saudara kandung laki-laki adalah ashabah yang menerima sisa, dan pada susunan ini sisa habis oleh bagian pasti sehingga ia tidak mendapat bagian.':
    'Other scholars (among them Hanafi and Hanbali): the full brother is an ashabah who receives the remainder, and in this arrangement the remainder is exhausted by the fixed shares so he receives no share.',
  'Karena hasilnya berbeda menurut pendapat yang diikuti, tool ini menolak memberi angka untuk kombinasi ini. Musyawarahkan dengan ulama/penyuluh KUA atau ajukan penetapan ahli waris ke Pengadilan Agama.':
    'Because the result differs according to the opinion followed, this tool refuses to give a figure for this combination. Deliberate with a scholar/KUA counsellor or apply for an heir determination at the Religious Court (Pengadilan Agama).',
  // faraid: hijab
  'Terhalang oleh anak laki-laki yang lebih dekat.': 'Blocked (hijab) by the nearer son.',
  'Terhalang oleh ayah yang lebih dekat.': 'Blocked (hijab) by the nearer father.',
  'Terhalang oleh ibu yang lebih dekat.': 'Blocked (hijab) by the nearer mother.',
  'Terhalang oleh ibu.': 'Blocked (hijab) by the mother.',
  'Terhalang oleh ayah (anaknya) yang lebih dekat.': 'Blocked (hijab) by the father (her son), who is nearer.',
  'Terhalang oleh saudara laki-laki kandung yang lebih kuat.': 'Blocked (hijab) by the stronger full brother.',
  'Terhalang oleh saudara perempuan kandung yang menjadi ashabah bersama anak/cucu perempuan.':
    'Blocked (hijab) by the full sister who becomes ashabah together with a daughter/granddaughter.',
  'Terhalang oleh dua anak perempuan atau lebih yang menghabiskan 2/3, tanpa cucu laki-laki yang menjadikannya ashabah.':
    'Blocked (hijab) by two or more daughters who exhaust the 2/3, with no grandson to make her ashabah.',
  'Terhalang oleh dua saudara perempuan kandung atau lebih yang menghabiskan 2/3, tanpa saudara laki-laki seayah.':
    'Blocked (hijab) by two or more full sisters who exhaust the 2/3, with no paternal half-brother.',
  // faraid: fardhu
  'Fardhu suami 1/4 karena ada keturunan.': "Husband's fardhu (fixed share) 1/4 because there are descendants.",
  'Fardhu suami 1/2 karena tidak ada keturunan.': "Husband's fardhu 1/2 because there are no descendants.",
  'Umariyyatain: ibu mendapat 1/3 dari sisa sesudah bagian pasangan, ayah mengambil sisanya.':
    "Umariyyatain: the mother receives 1/3 of the remainder after the spouse's share, the father takes the rest.",
  'Fardhu ibu 1/6 karena ada keturunan.': "Mother's fardhu 1/6 because there are descendants.",
  'Fardhu ibu 1/6 karena ada dua saudara atau lebih (meski saudara terhalang ayah, ibu tetap turun).':
    "Mother's fardhu 1/6 because there are two or more siblings (even if the siblings are blocked by the father, the mother still drops).",
  'Fardhu ibu 1/3 karena tidak ada keturunan dan tidak ada dua saudara.':
    "Mother's fardhu 1/3 because there are no descendants and no two siblings.",
  'Fardhu nenek 1/6 bersama dibagi rata dua nenek.': "Grandmothers' fardhu 1/6 together, divided equally between two grandmothers.",
  'Fardhu nenek 1/6.': "Grandmother's fardhu 1/6.",
  'Fardhu anak perempuan tunggal 1/2.': "Single daughter's fardhu 1/2.",
  'Fardhu cucu perempuan tunggal 1/2 (kedudukan anak perempuan).':
    "Single granddaughter's fardhu 1/2 (in the position of a daughter).",
  'Fardhu cucu perempuan 1/6 bersama, melengkapi 2/3 bersama anak perempuan.':
    "Granddaughters' fardhu 1/6 together, completing the 2/3 together with the daughter.",
  'Fardhu saudara perempuan kandung tunggal 1/2.': "Single full sister's fardhu 1/2.",
  'Fardhu saudara perempuan seayah tunggal 1/2.': "Single paternal half-sister's fardhu 1/2.",
  'Fardhu saudara perempuan seayah 1/6 bersama, melengkapi 2/3 bersama saudara perempuan kandung.':
    "Paternal half-sisters' fardhu 1/6 together, completing the 2/3 together with the full sister.",
  'Fardhu saudara seibu tunggal 1/6.': "Single maternal sibling's fardhu 1/6.",
  // faraid: ashabah
  'Ashabah bi-ghayrihi: sisa dibagi anak laki-laki dan perempuan dengan perbandingan 2:1.':
    'Ashabah bi-ghayrihi: the remainder is divided between sons and daughters in a 2:1 ratio.',
  'Ashabah bi-nafsihi: anak laki-laki mengambil seluruh sisa.':
    'Ashabah bi-nafsihi: the son takes the entire remainder.',
  'Ashabah bi-ghayrihi: sisa dibagi cucu laki-laki dan perempuan dari anak laki-laki dengan perbandingan 2:1.':
    "Ashabah bi-ghayrihi: the remainder is divided between a son's sons and daughters in a 2:1 ratio.",
  'Ashabah bi-nafsihi: cucu laki-laki dari anak laki-laki mengambil sisa.':
    "Ashabah bi-nafsihi: a son's son takes the remainder.",
  'Ashabah bi-ghayrihi: sisa dibagi saudara kandung laki-laki dan perempuan dengan perbandingan 2:1.':
    'Ashabah bi-ghayrihi: the remainder is divided between full brothers and sisters in a 2:1 ratio.',
  'Ashabah bi-nafsihi: saudara laki-laki kandung mengambil sisa.':
    'Ashabah bi-nafsihi: the full brother takes the remainder.',
  "Ashabah ma'a ghayrihi: saudara perempuan kandung mengambil sisa bersama anak/cucu perempuan.":
    "Ashabah ma'a ghayrihi: the full sister takes the remainder together with a daughter/granddaughter.",
  'Ashabah bi-ghayrihi: sisa dibagi saudara seayah laki-laki dan perempuan dengan perbandingan 2:1.':
    'Ashabah bi-ghayrihi: the remainder is divided between paternal half-brothers and half-sisters in a 2:1 ratio.',
  'Ashabah bi-nafsihi: saudara laki-laki seayah mengambil sisa.':
    'Ashabah bi-nafsihi: the paternal half-brother takes the remainder.',
  "Ashabah ma'a ghayrihi: saudara perempuan seayah mengambil sisa bersama anak/cucu perempuan.":
    "Ashabah ma'a ghayrihi: the paternal half-sister takes the remainder together with a daughter/granddaughter.",
  "Ashabah, tetapi sisa habis karena 'aul menaikkan penyebut.":
    "Ashabah, but the remainder is exhausted because 'aul raised the denominator.",
  'Ashabah, tetapi bagian pasti sudah menghabiskan harta sehingga sisa nol.':
    'Ashabah, but the fixed shares already exhaust the estate so the remainder is zero.',
  'Radd: tidak ada ashabah, sisa dikembalikan kepada ahli waris nasab penerima bagian pasti sebanding bagiannya; pasangan tidak menerima radd.':
    'Radd: there is no ashabah, so the remainder is returned to the blood heirs receiving fixed shares in proportion to their shares; a spouse does not receive radd.',
  'Sisa tidak diradd ke pasangan dan tidak ada ahli waris nasab penerima radd pada susunan ini — sisa ditampilkan eksplisit untuk musyawarah/baitul mal, tidak hilang.':
    'The remainder is not returned by radd to the spouse and there is no blood heir receiving radd in this arrangement — the remainder is shown explicitly for deliberation/baitul mal, not lost.',
  'Umariyyatain: ibu 1/3 dari sisa sesudah pasangan, ayah mengambil sisanya.':
    "Umariyyatain: the mother takes 1/3 of the remainder after the spouse, the father takes the rest.",
  'Tidak menerima bagian pada susunan ini.': 'Receives no share in this arrangement.',
  'Sisa eksplisit: tidak diradd ke pasangan dan tidak ada penerima radd nasab pada susunan ini.':
    'Explicit remainder: not returned by radd to the spouse and there is no blood radd recipient in this arrangement.',
  'Sisa — baitul mal / musyawarah': 'Remainder — baitul mal / deliberation',
  "Jumlah bagian pasti melebihi harta, maka berlaku 'aul: penyebut dinaikkan dan semua bagian dikurangi sebanding.":
    "The fixed shares together exceed the estate, so 'aul applies: the denominator is raised and every share is reduced proportionally.",
  'Sisa dikembalikan secara radd sebanding bagian pasti (pasangan tidak menerima radd).':
    'The remainder is returned by radd in proportion to the fixed shares (a spouse does not receive radd).',
  'Wasiat melebihi sepertiga sisa sesudah biaya jenazah dan utang. Kelebihan di atas sepertiga pada umumnya memerlukan persetujuan para ahli waris — angka wasiat tetap dikurangkan sesuai isianmu agar terlihat, bukan diblokir diam-diam; musyawarahkan sebelum membagi.':
    'The wasiat exceeds one third of the remainder after funeral costs and debts. An excess above one third generally requires the heirs\u2019 consent — the wasiat figure is still deducted as you entered it so it stays visible, not silently blocked; deliberate before dividing.',
};
const TEMPLATES: [RegExp, (...m: string[]) => string][] = [
  // faraid templat berangka/nama
  [/^(.+): jumlah harus bilangan bulat 0–(\d+)\.$/, (label, maks) =>
    `${label}: the count must be a whole number 0–${maks}.`],
  [/^Terhalang oleh (anak laki-laki|cucu laki-laki dari anak laki-laki|ayah|keturunan pewaris|kakek)\.$/, (who) =>
    `Blocked (hijab) by ${{
      'anak laki-laki': 'the son',
      'cucu laki-laki dari anak laki-laki': "a son's son",
      ayah: 'the father',
      'keturunan pewaris': "the deceased's descendants",
      kakek: 'the grandfather',
    }[who] ?? who}.`],
  [/^Fardhu istri (1\/8|1\/4) bersama(?: dibagi rata (\d+) istri)? (karena ada keturunan|karena tidak ada keturunan)\.$/,
    (frac, n, why) => `Wives' fardhu ${frac} together${n ? ` divided equally among ${n} wives` : ''} ${why === 'karena ada keturunan' ? 'because there are descendants' : 'because there are no descendants'}.`],
  [/^Fardhu (ayah|kakek) 1\/6 karena ada keturunan laki-laki\.$/, (who) =>
    `${who === 'ayah' ? "Father's" : "Grandfather's"} fardhu 1/6 because there is a male descendant.`],
  [/^Fardhu (ayah|kakek) 1\/6 ditambah sisa sebagai ashabah karena keturunan hanya perempuan\.$/, (who) =>
    `${who === 'ayah' ? "Father's" : "Grandfather's"} fardhu 1/6 plus the remainder as ashabah because the descendants are only female.`],
  [/^Fardhu (\d+) anak perempuan 2\/3 bersama dibagi rata\.$/, (n) =>
    `${n} daughters' fardhu 2/3 together, divided equally.`],
  [/^Fardhu (\d+) cucu perempuan 2\/3 bersama dibagi rata\.$/, (n) =>
    `${n} granddaughters' fardhu 2/3 together, divided equally.`],
  [/^Fardhu (\d+) saudara perempuan kandung 2\/3 bersama dibagi rata\.$/, (n) =>
    `${n} full sisters' fardhu 2/3 together, divided equally.`],
  [/^Fardhu (\d+) saudara perempuan seayah 2\/3 bersama dibagi rata\.$/, (n) =>
    `${n} paternal half-sisters' fardhu 2/3 together, divided equally.`],
  [/^Fardhu saudara seibu (\d+) orang 1\/3 bersama dibagi rata \(laki-laki dan perempuan sama\)\.$/, (n) =>
    `${n} maternal siblings' fardhu 1/3 together, divided equally (male and female alike).`],
  [/^Ashabah bi-nafsihi: (ayah|kakek) mengambil sisa sesudah fardhu 1\/6-nya\.$/, (who) =>
    `Ashabah bi-nafsihi: the ${who === 'ayah' ? 'father' : 'grandfather'} takes the remainder after his 1/6 fardhu.`],
  [/^Ashabah bi-nafsihi: (ayah|kakek) mengambil seluruh sisa( \(kakek pengganti ayah, tanpa saudara kandung\/seayah\))?\.$/,
    (who, note) => `Ashabah bi-nafsihi: the ${who === 'ayah' ? 'father' : 'grandfather'} takes the entire remainder${note ? ' (grandfather substituting for the father, with no full/paternal siblings)' : ''}.`],
  [/^'Aul: jumlah fardhu ([\d/]+) melebihi 1, semua bagian pasti dikurangi sebanding; ashabah tidak menerima sisa\.$/,
    (frac) => `'Aul: the fardhu total ${frac} exceeds 1, so every fixed share is reduced proportionally; the ashabah receives no remainder.`],
  [/^(Biaya jenazah|Utang|Wasiat) melebihi harta yang tersisa pada urutannya — yang dapat dibayar dari harta ini hanya sebagian, kekurangannya tidak ditutupi diam-diam\.$/,
    (nama) => `${{ 'Biaya jenazah': 'Funeral costs', Utang: 'Debts', Wasiat: 'The wasiat' }[nama] ?? nama} exceed the estate remaining at their turn — only part can be paid from this estate, and the shortfall is not silently covered.`],
];

/** Dasar/catatan faraid dapat berupa gabungan dua kalimat lib. */
export function faraidEn(text: string): string {
  // EXACT utuh dulu: arahan penolakan multi-kalimat adalah satu kunci;
  // pemecahan kalimat hanya untuk gabungan dasar fardhu + 'aul/radd.
  if (EXACT[text]) return EXACT[text];
  return text.split(/(?<=\.) /).map((part) => translateIslami(part)).join(' ');
}

export function translateIslami(text: string): string {
  if (!text) return text;
  if (text.includes('\n')) return text.split('\n').map((line) => translateIslami(line)).join('\n');
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  const mon = dayEn(monthEn(text));
  if (mon !== text) return mon;
  return text;
}

// ---------- Kalender: label hisab/varian/rentang (parameter persis) ----------
export const LABEL_HISAB_EN =
  'Tabular hisab — can differ by ±1 day from the government isbat (moon-sighting) decision.';
export const LABEL_VARIAN_EN =
  'Variant used: tabular civil (civil epoch, 30-year cycle), calculated locally on your device.';
export const RENTANG_JAWA_LABEL_EN =
  '24 March 1936 – 25 August 2052 (1 Sura 1867 – 29 Besar 1986, Asapon kurup)';
export const BULAN_MASEHI_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
/** "Jumat, 17 Agustus 1945" -> "Friday, 17 August 1945"; weton hari likewise. */
export const tanggalEn = (text: string) => dayEn(monthEn(text));

// ---------- Penanda puasa/hari besar (nama + keterangan lib) ----------
const PENANDA_EXACT: Record<string, string> = {
  'Tahun Baru Hijriah': 'Hijri New Year (Tahun Baru Hijriah)',
  '1 Muharram — awal tahun Hijriah (hisab tabular).':
    '1 Muharram — start of the Hijri year (tabular hisab).',
  'Maulid Nabi Muhammad SAW': 'Mawlid of the Prophet Muhammad (peace be upon him)',
  '12 Rabiulawal — peringatan kelahiran Nabi Muhammad SAW.':
    '12 Rabiulawal — commemoration of the birth of the Prophet Muhammad (peace be upon him).',
  'Isra Mikraj': "Isra and Mi'raj",
  '27 Rajab — peringatan Isra Mikraj Nabi Muhammad SAW.':
    "27 Rajab — commemoration of the Prophet Muhammad's Isra and Mi'raj (peace be upon him).",
  'Awal Ramadan': 'Start of Ramadan',
  '1 Ramadan — awal puasa Ramadan (hisab; ketetapan isbat pemerintah).':
    '1 Ramadan — start of the Ramadan fast (hisab; government isbat determination).',
  'Nuzulul Quran (tradisi)': "Nuzul al-Qur'an (tradition)",
  '17 Ramadan — diperingati sebagai Nuzulul Quran menurut tradisi; bukan ketetapan tanggal wahyu pertama.':
    "17 Ramadan — commemorated as Nuzul al-Qur'an by tradition; not a determination of the date of the first revelation.",
  'Idul Fitri': 'Idul Fitri (Eid al-Fitr)',
  '1 Syawal — hari raya Idul Fitri; haram berpuasa.':
    '1 Syawal — the Idul Fitri festival; fasting is prohibited.',
  'Idul Adha': 'Idul Adha (Eid al-Adha)',
  '10 Dzulhijjah — hari raya Idul Adha; haram berpuasa.':
    '10 Dzulhijjah — the Idul Adha festival; fasting is prohibited.',
  'Hari Tasyrik — haram puasa': 'Days of Tasyrik — fasting prohibited',
  'Haram berpuasa': 'Fasting prohibited',
  '1 Syawal (Idul Fitri) adalah hari yang diharamkan berpuasa.':
    '1 Syawal (Idul Fitri) is a day on which fasting is prohibited.',
  '10 Dzulhijjah (Idul Adha) adalah hari yang diharamkan berpuasa.':
    '10 Dzulhijjah (Idul Adha) is a day on which fasting is prohibited.',
  'Puasa Ramadan (wajib)': 'Ramadan fast (obligatory)',
  Ayyamul: 'Ayyamul',
  'Ayyamul Bidh': 'Ayyamul Bidh',
  'Puasa Arafah': 'Arafah fast',
  '9 Dzulhijjah — puasa sunnah Arafah bagi yang tidak berhaji.':
    '9 Dzulhijjah — the sunnah Arafah fast for those not performing hajj.',
  'Puasa Tasua': 'Tasua fast',
  '9 Muharram — puasa sunnah Tasua, sehari sebelum Asyura.':
    '9 Muharram — the sunnah Tasua fast, one day before Ashura.',
  'Puasa Asyura': 'Ashura fast',
  '10 Muharram — puasa sunnah Asyura.': '10 Muharram — the sunnah Ashura fast.',
  'Hari Asyura': 'Day of Ashura',
  '10 Muharram — hari Asyura.': '10 Muharram — the day of Ashura.',
  'Anjuran 6 hari Syawal (rentang)': 'Recommended six days of Syawal (range)',
  'Jendela awal anjuran puasa enam hari di bulan Syawal sesudah Idul Fitri — boleh hari mana pun di Syawal, bukan tanggal pasti per orang.':
    'The opening window of the recommended six-day fast in Syawal after Idul Fitri — any day in Syawal is allowed, not a fixed date per person.',
  Ramadan: 'Ramadan',
};
const PENANDA_TEMPLATES: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+) Dzulhijjah termasuk hari Tasyrik; dilarang berpuasa\.$/,
    (d) => `${d} Dzulhijjah is among the days of Tasyrik; fasting is prohibited.`],
  [/^(.+) — puasa Ramadan wajib bagi yang mampu \(hisab tabular ±1 hari vs isbat\)\.$/,
    (label) => `${label} — the Ramadan fast is obligatory for those able (tabular hisab ±1 day vs isbat).`],
  [/^Puasa (Senin|Kamis)$/, (hari) => `${dayEn(hari)} fast`],
  [/^Puasa sunnah (Senin|Kamis) mingguan\.$/,
    (hari) => `The weekly sunnah ${dayEn(hari)} fast.`],
  [/^(\d+) (\S+) — puasa Ayyamul Bidh \(13–15 Hijriah\)\.$/,
    (d, bulan) => `${d} ${bulan} — the Ayyamul Bidh fast (13–15 Hijri).`],
  [/^(.+) — jatuh hari haram$/,
    (nama) => `${penandaEn(nama)} — falls on a prohibited day`],
  [/^(.+) Tanggal ini hari haram puasa, jadi puasa sunnah itu tidak dilakukan hari ini\.$/,
    (ket) => `${penandaEn(ket)} This date is a day on which fasting is prohibited, so that sunnah fast is not done today.`],
];
export function penandaEn(text: string): string {
  if (PENANDA_EXACT[text]) return PENANDA_EXACT[text];
  for (const [re, fn] of PENANDA_TEMPLATES) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  return text;
}

// ---------- Falak: kriteria waktu sholat (parameter persis) ----------
export const KRITERIA_EN: Record<string, string> = {
  imsak: '10 minutes before Subuh — a precautionary limit for starting the fast (not the start of Subuh).',
  subuh: 'Sun −20° below the horizon (Kemenag criterion), ihtiyat +2 minutes.',
  terbit: 'Sunrise (end of Subuh time), minus ihtiyat 3 minutes.',
  dhuha: '27 minutes after Terbit is shown — start of Dhuha time.',
  dzuhur: 'Sun past its culmination point, ihtiyat +2 minutes.',
  ashar: "An object's shadow equal to its length (Shafi'i), ihtiyat +2 minutes.",
  maghrib: 'Sunset, ihtiyat +2 minutes.',
  isya: 'Sun −18° below the horizon, ihtiyat +2 minutes.',
};
export const KRITERIA_SUBUH_MUHAMMADIYAH_EN =
  'Sun −18° below the horizon (PP Muhammadiyah Decree 734/KEP/I.0/B/2021), ihtiyat +2 minutes.';
export function kriteriaEn(id: string, kriteria: string): string {
  if (kriteria.includes('734/KEP/I.0/B/2021')) return KRITERIA_SUBUH_MUHAMMADIYAH_EN;
  return KRITERIA_EN[id] ?? kriteria;
}
/** Nama waktu dipertahankan; Terbit diglos karena kata umum Indonesia. */
export const namaWaktuEn = (nama: string) => (nama === 'Terbit' ? 'Terbit (sunrise)' : nama);
