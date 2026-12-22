// passphrase (Wave E): diceware kata Indonesia 1024 kata
// (10 bit entropi per kata). Daftar dikurasi tangan untuk tool
// ini dari kata sehari-hari Indonesia (alam, hewan, benda, tubuh,
// kerja, sifat, gerak, abstrak, tempat, makanan, tumbuhan) —
// bukan salinan daftar diceware/BIP39 mana pun.

const BARIS_KATA: string[] = [
  'gunung sungai danau laut pantai pulau hutan lembah bukit tebing gua air terjun ombak pasir batu',
  'tanah lumpur debu asap api bara abu salju hujan badai petir kilat guntur angin awan kabut',
  'embun pelangi fajar senja malam pagi siang bintang bulan matahari langit bumi samudra teluk tanjung semenanjung',
  'rawa sawah ladang kebun taman padang gurun es kristal berlian emas perak tembaga besi baja kayu',
  'bambu rotan daun bunga akar ranting batang biji buah rumput lumut jamur karang mutiara kerang garam',
  'gula madu susu kopi teh beras jagung gandum sagu singkong ubi kentang cabai bawang jahe kunyit',
  'lada pala cengkih vanili kakao kelapa pisang mangga jeruk apel anggur melon semangka pepaya nanas durian',
  'rambutan manggis salak jambu belimbing nangka sukun petai jengkol terong tomat wortel bayam kangkung sawi brokoli',
  'labu timun kacang kedelai kucing anjing kuda sapi kerbau kambing domba babi ayam bebek angsa burung',
  'elang merpati gagak hantu rajawali merak flamingo penguin lumba paus hiu gurita cumi kepiting udang ikan',
  'lele mas nila gurame tuna salmon sarden teri bandeng belut ular kadal tokek cicak katak kodok',
  'kura buaya komodo harimau singa macan gajah badak jerapah zebra nil unta rusa kijang kelinci tikus',
  'tupai monyet orangutan gorila simpanse beruang panda koala kanguru landak musang luwak trenggiling kelelawar kupu lebah',
  'semut rayap laba cacing siput keong tiram ubur rumah pintu jendela atap dinding lantai tangga kamar',
  'dapur meja kursi lemari rak laci cermin lampu lilin kipas jam kalender buku pensil pena kertas',
  'gunting pisau sendok garpu piring gelas mangkuk panci wajan kompor kulkas televisi radio telepon komputer laptop',
  'tablet kamera sepeda motor mobil bus kereta kapal pesawat perahu sampan jembatan jalan gang pasar toko',
  'warung kantor sekolah kampus masjid gereja pura vihara istana benteng menara mercusuar bandara pelabuhan stasiun terminal',
  'hotel restoran warteg angkringan tenda payung tas koper dompet kunci gembok rantai tali kawat paku palu',
  'obeng bor gergaji kapak cangkul sekop ember gayung sapu pel sikat sabun sampo handuk bantal selimut',
  'kasur karpet tirai vas lukisan patung topeng wayang gamelan gitar piano drum seruling biola terompet kepala',
  'rambut wajah mata hidung telinga mulut bibir gigi lidah leher bahu lengan tangan jari kuku dada',
  'punggung perut pinggang kaki lutut tumit kulit tulang darah jantung paru hati ginjal otak saraf otot',
  'sendi keringat senyum tawa suara napas denyut langkah genggam peluk cium pandang dengar rasa bau sentuh',
  'pikir mimpi ingat lupa harap cinta rindu bahagia sedih marah takut berani tenang sabar syukur ikhlas',
  'jujur adil bijak pandai rajin tekun setia ramah sopan santun hormat malu bangga kagum heran penasaran',
  'semangat lelah segar sehat kuat lemah cepat lambat tinggi rendah besar kecil panjang pendek lebar sempit',
  'tebal tipis berat ringan keras lunak kasar halus tajam tumpul panas dingin hangat sejuk basah kering',
  'terang gelap jernih keruh bersih kotor wangi busuk manis asin asam pahit pedas gurih lezat guru',
  'dokter perawat petani nelayan pedagang sopir pilot masinis tentara polisi hakim jaksa pengacara notaris arsitek insinyur',
  'programer desainer penulis penyair pelukis penyanyi aktor sutradara wartawan fotografer koki barista tukang ojek kurir satpam',
  'petugas manajer direktur sekretaris bendahara ketua anggota warga tetangga sahabat keluarga ayah ibu anak kakak adik',
  'kakek nenek paman bibi sepupu keponakan cucu menantu mertua suami istri bayi remaja dewasa lansia siswa',
  'mahasiswa dosen rektor dekan wakil panitia relawan donatur pelanggan penjual pembeli tamu tuan nyonya bapak saudara',
  'kawan lawan musuh pahlawan raja ratu pangeran putri sultan presiden menteri gubernur bupati walikota camat lurah',
  'desa baik buruk indah jelek cantik tampan gagah anggun megah mewah sederhana rapi acak teratur kacau',
  'aman bahaya damai perang bebas merdeka zalim benar salah tepat keliru jelas samar nyata maya asli',
  'palsu baru lama muda tua layu hidup mati tumbuh mekar gugur subur tandus kaya miskin cukup',
  'kurang lebih penuh kosong padat longgar rapat renggang dalam dangkal jauh dekat atas bawah depan belakang',
  'kiri kanan luar tengah tepi sudut pusat lingkaran kotak segitiga garis titik lengkung gelombang spiral pola',
  'warna merah biru hijau kuning ungu jingga cokelat hitam putih zamrud safir rubi intan giok opal',
  'topaz lari lompat terbang renang selam panjat turun naik duduk berdiri tidur bangun makan minum masak',
  'cuci tanam panen petik tangkap lempar tendang pukul dorong tarik angkat bawa kirim terima beri ambil',
  'simpan buang cari temu hilang dapat buat rusak perbaiki roboh buka tutup ikat lepas potong jahit',
  'anyam rajut ukir lukis gambar tulis baca hitung ukur timbang jual beli tukar bayar hutang tabung',
  'pinjam sewa gadai waris bagi gabung pisah kumpul sebar pilih saring urut campur aduk tuang tumpah',
  'isi bakar rebus goreng kukus panggang jemur rendam peras tapis giling tumbuk iris cincang kupas parut',
  'waktu hari minggu tahun musim abad zaman era sore kemarin besok lusa sekarang nanti dulu kelak',
  'selalu sering kadang jarang pernah belum sudah sedang akan masih lagi kembali mulai selesai awal akhir',
  'puncak dasar ujung pangkal sebab akibat alasan tujuan cara arah nasib takdir rezeki jodoh umur lahir',
  'janji sumpah amanah tugas kewajiban hak kuasa hukum aturan adat budaya bahasa ilmu seni agama negara',
  'bangsa rakyat pemerintah demokrasi pemilu partai pilihan keputusan musyawarah mufakat gotong royong kerja bakti arisan pengajian',
  'tahlilan selamatan syukuran pernikahan khitanan kelahiran kematian pemakaman ziarah mudik lebaran natal imlek nyepi waisak galungan',
  'paskah ramadan puasa sahur tarawih zakat sedekah wakaf haji umrah kurban aqiqah jakarta surabaya bandung medan',
  'semarang makassar palembang batam bogor depok tangerang bekasi yogyakarta solo malang denpasar manado pontianak banjarmasin samarinda',
  'balikpapan pekanbaru jambi bengkulu lampung aceh pinang cirebon pekalongan magelang salatiga kediri blitar madiun mojokerto pasuruan',
  'probolinggo banyuwangi jember lumajang situbondo bondowoso bangkalan sampang pamekasan sumenep gianyar badung tabanan buleleng karangasem klungkung',
  'bangli jembrana mataram bima dompu sumbawa kupang ende maumere ruteng waingapu ambon ternate tidore sorong jayapura',
  'merauke timika wamena manokwari nabire biak sambal rendang sate bakso soto rawon gudeg pempek siomay batagor',
  'martabak klepon onde lemper lapis bolu donat roti biskuit kerupuk keripik emping abon dendeng serundeng urap',
  'pecel gado ketoprak kupat lontong ketupat buras lemang dodol wajik jenang bubur kolak cendol dawet bandrek',
  'bajigur sekoteng wedang ronde jamu kencur temulawak sambiloto meniran kumis sirih gambir kapur tembakau cengkeh ketumbar',
  'jintan adas kemiri lengkuas serai salam kemangi seledri mint melati mawar anggrek kamboja flamboyan akasia mahoni',
  'jati meranti ulin bangkirai sungkai trembesi waru ketapang beringin cemara pinus damar cendana gaharu eboni sonokeling',
];
export const KATA_DICEWARE: string[] = BARIS_KATA.flatMap((b) => b.split(' '));

export interface OpsiPassphrase {
  jumlahKata: number;
  pemisah: string;
  kapital: boolean;
  tambahAngka: boolean;
  tambahSimbol: boolean;
}
export const SIMBOL = '!@#$%^&*?';

/** Indeks acak kriptografis tanpa bias modulo (rejection sampling). */
export function indeksAcak(maks: number, sumber: (n: number) => Uint32Array = (n) => {
  const a = new Uint32Array(n);
  crypto.getRandomValues(a);
  return a;
}): number {
  const batas = Math.floor(0x100000000 / maks) * maks;
  for (;;) {
    const v = sumber(1)[0];
    if (v < batas) return v % maks;
  }
}
export function buatPassphrase(o: OpsiPassphrase): string {
  const kata = Array.from({ length: o.jumlahKata }, () => {
    const k = KATA_DICEWARE[indeksAcak(KATA_DICEWARE.length)];
    return o.kapital ? k.charAt(0).toUpperCase() + k.slice(1) : k;
  });
  let hasil = kata.join(o.pemisah);
  if (o.tambahAngka) hasil += o.pemisah + String(indeksAcak(100)).padStart(2, '0');
  if (o.tambahSimbol) hasil += SIMBOL[indeksAcak(SIMBOL.length)];
  return hasil;
}
export function entropiBit(o: OpsiPassphrase): number {
  let bit = o.jumlahKata * Math.log2(KATA_DICEWARE.length);
  if (o.tambahAngka) bit += Math.log2(100);
  if (o.tambahSimbol) bit += Math.log2(SIMBOL.length);
  return bit;
}
export function labelKekuatan(bit: number, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  if (bit < 40) return en ? 'Weak' : 'Lemah';
  if (bit < 55) return en ? 'Moderate' : 'Sedang';
  if (bit < 70) return en ? 'Strong' : 'Kuat';
  if (bit < 90) return en ? 'Very strong' : 'Sangat kuat';
  return en ? 'Exceptional' : 'Luar biasa';
}
