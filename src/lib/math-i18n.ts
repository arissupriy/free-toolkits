// Penerjemah string mesin kategori Matematika, Statistik & Konversi
// (English Part 5 chunk A): lib math-pipeline, hari-kerja, math-sekolah,
// tambahan-pipeline/ipk, dan wave-f-modes tetap menghasilkan pesan
// Bahasa Indonesia (dikunci tes unit); komponen locale en
// menerjemahkannya di sisi klien lewat peta eksak + templat regex di
// sini — pola yang sama dengan text-i18n.ts / net-i18n.ts. String yang
// tidak dikenal diteruskan apa adanya (mis. isi pengguna). Angka dan
// formula tidak diubah oleh terjemahan.

const EXACT: Record<string, string> = {
  // --- bigint-base (number-base-converter) ---
  'Nilai kosong — ketik digit terlebih dahulu.': 'Empty value — type some digits first.',
  'Hanya tanda tanpa digit bukan nilai yang sah.': 'A sign with no digits is not a valid value.',
  'Lebih dari satu titik pecahan — nilai tidak sah.': 'More than one fraction point — invalid value.',
  'Tidak ada digit — nilai tidak sah.': 'No digits — invalid value.',

  // --- math-sekolah (math-sekolah-suite): judul langkah & hasil ---
  'Bagi dengan bilangan prima terkecil': 'Divide by the smallest prime',
  'Kumpulkan faktor primanya': 'Collect the prime factors',
  'Tulis sebagai pangkat': 'Write it as powers',
  'Faktorisasi prima kedua bilangan': 'Prime factorization of both numbers',
  'FPB: prima bersama, pangkat terkecil': 'GCD: shared primes, smallest powers',
  'KPK: semua prima, pangkat terbesar': 'LCM: all primes, largest powers',
  'Cek silang dengan algoritma Euclid': 'Cross-check with the Euclidean algorithm',
  'Penyebut tidak boleh nol.': 'The denominator must not be zero.',
  'Samakan penyebut (KPK penyebut)': 'Make the denominators equal (LCM of the denominators)',
  'Jumlahkan pembilang': 'Add the numerators',
  'Kurangkan pembilang': 'Subtract the numerators',
  'Kalikan pembilang dan penyebut': 'Multiply numerators and denominators',
  'Tidak bisa membagi dengan nol.': 'You cannot divide by zero.',
  'Balik pecahan kedua, lalu kalikan': 'Flip the second fraction, then multiply',
  'Kalikan': 'Multiply',
  'Sederhanakan (bagi FPB)': 'Simplify (divide by the GCD)',
  'Semua x memenuhi (0x + b = b).': 'Every x works (0x + b = b).',
  'Tidak ada penyelesaian (a = 0 tetapi b ≠ c).': 'No solution (a = 0 but b ≠ c).',
  'Tulis persamaannya': 'Write the equation',
  'Pindahkan konstanta ke kanan': 'Move the constant to the right',
  'Bagi kedua ruas dengan koefisien x': 'Divide both sides by the coefficient of x',
  'Periksa dengan substitusi': 'Check by substituting back',
  'a = 0 bukan persamaan kuadrat (itu linear).': 'a = 0 is not a quadratic equation (that is linear).',
  'Kenali koefisien': 'Identify the coefficients',
  'Hitung diskriminan D = b² − 4ac': 'Compute the discriminant D = b² − 4ac',
  'D > 0: dua akar real berbeda': 'D > 0: two distinct real roots',
  'Hitung kedua akar': 'Compute both roots',
  'D = 0: akar kembar': 'D = 0: a repeated root',
  'D < 0: tidak ada akar real': 'D < 0: no real roots',
  'Tidak ada akar real (D < 0)': 'No real roots (D < 0)',
  'Titik puncak & sumbu simetri': 'Vertex & axis of symmetry',
  'Persen artinya per seratus': 'Percent means per hundred',
  'Kalikan dengan nilainya': 'Multiply by the value',
  'Hitung besar diskon': 'Compute the discount amount',
  'Hitung besar kenaikan': 'Compute the increase amount',
  'Kurangkan dari harga awal': 'Subtract from the starting price',
  'Tambahkan ke nilai awal': 'Add to the starting value',
  'Cara cepat satu langkah': 'The one-step shortcut',
  'Masukkan data angka dulu.': 'Enter some numeric data first.',
  'Urutkan data': 'Sort the data',
  'Rata-rata = jumlah ÷ banyak data': 'Mean = sum ÷ number of values',
  'Median = nilai tengah data terurut': 'Median = the middle value of the sorted data',
  'Modus = paling sering muncul': 'Mode = the most frequent value',
  'Semua nilai muncul sekali, jadi tidak ada modus.': 'Every value appears once, so there is no mode.',
  'Jangkauan = terbesar − terkecil': 'Range = largest − smallest',
  'n harus 0–1000.': 'n must be 0–1000.',
  'Faktorial: kalikan turun sampai 1': 'Factorial: multiply down to 1',
  'Permutasi: urutan diperhatikan': 'Permutation: order matters',
  'Kombinasi: urutan tidak diperhatikan': 'Combination: order does not matter',
  'Kenapa BigInt?': 'Why BigInt?',
  'Faktorial tumbuh sangat cepat; 21! sudah melewati bilangan bulat aman JavaScript, jadi dihitung persis dengan BigInt.':
    'Factorials grow very fast; 21! already exceeds JavaScript’s safe integers, so it is computed exactly with BigInt.',
  'Suku ke-n: Un = a + (n−1)b': 'nth term: Un = a + (n−1)b',
  'Suku ke-n: Un = a × r^(n−1)': 'nth term: Un = a × r^(n−1)',
  'Jumlah: Sn = n/2 × (2a + (n−1)b)': 'Sum: Sn = n/2 × (2a + (n−1)b)',
  'Jumlah: Sn = a(r^n − 1)/(r − 1)': 'Sum: Sn = a(r^n − 1)/(r − 1)',

  // --- roman (roman-numeral-converter) ---
  'Masih kosong — ketik angka Romawi atau bangun dari papan huruf.':
    'Still empty — type a Roman numeral or build one from the letter pad.',
  'IIII bukan bentuk standar: I boleh berulang paling banyak 3 kali, dan 4 ditulis IV. IIII memang hidup sebagai tradisi pada angka 4 di banyak jam dinding — tetapi bentuk bakunya adalah IV.':
    'IIII is not the standard form: I may repeat at most 3 times, and 4 is written IV. IIII does live on as the traditional 4 on many wall clocks — but the standard form is IV.',
  'Masih kosong.': 'Still empty.',
  'Hanya satu kelompok kurung di awal yang diterima, mis. (IV) = 4000.':
    'Only one parenthesized group at the start is accepted, e.g. (IV) = 4000.',
  'Huruf ber-overline harus berkelompok di awal (bagian ribuan), tidak tercampur setelah huruf polos.':
    'Overlined letters must group at the start (the thousands part), not mix in after plain letters.',
  'Bagian satuan setelah kelompok ribuan harus < 1000 — kelebihannya masuk ke kelompok ribuan.':
    'The units part after the thousands group must be < 1000 — the excess belongs in the thousands group.',
  'Mode ekstensi vinculum mencakup 1 – 3.999.999.': 'Vinculum extension mode covers 1 – 3,999,999.',
  'Nol tidak memiliki angka Romawi: sistem ini tidak mengenal 0 (dan tidak ada negatif atau pecahan). Kata Latin abad pertengahan "nulla" kadang ditulis dalam tabel — itu trivia sejarah, bukan angka Romawi.':
    'Zero has no Roman numeral: this system does not know 0 (and there are no negatives or fractions). The medieval Latin word "nulla" was sometimes written in tables — that is historical trivia, not a Roman numeral.',

  // --- expr (scientific-calculator) ---
  'asin hanya terdefinisi untuk −1 ≤ x ≤ 1.': 'asin is only defined for −1 ≤ x ≤ 1.',
  'acos hanya terdefinisi untuk −1 ≤ x ≤ 1.': 'acos is only defined for −1 ≤ x ≤ 1.',
  'sqrt dari bilangan negatif tidak terdefinisi pada bilangan riil.':
    'sqrt of a negative number is not defined on the real numbers.',
  'ln hanya terdefinisi untuk x > 0.': 'ln is only defined for x > 0.',
  'log hanya terdefinisi untuk x > 0.': 'log is only defined for x > 0.',
  'log2 hanya terdefinisi untuk x > 0.': 'log2 is only defined for x > 0.',
  'Faktorial (n!) hanya terdefinisi untuk bilangan bulat ≥ 0.':
    'Factorial (n!) is only defined for integers ≥ 0.',
  'Ekspresi kosong — ketik sesuatu dulu, mis. 2+3*sqrt(16).':
    'Empty expression — type something first, e.g. 2+3*sqrt(16).',
  'Kurung tutup tanpa pasangan.': 'Closing parenthesis with no opening match.',
  'Koma hanya memisahkan argumen fungsi (desimal memakai titik, mis. 0.5).':
    'Commas only separate function arguments (decimals use a point, e.g. 0.5).',
  'Perkalian implisit tidak didukung — tulis operator eksplisit, mis. 2*pi atau 3*(4+5).':
    'Implicit multiplication is not supported — write the operator explicitly, e.g. 2*pi or 3*(4+5).',
  'Hasil tidak terdefinisi (NaN) — periksa domain operasi di ekspresi ini.':
    'Undefined result (NaN) — check the operation domains in this expression.',
  'Ekspresi berakhir tak terduga — operand hilang.': 'The expression ends unexpectedly — an operand is missing.',
  'Kurung tutup ")" hilang.': 'Closing parenthesis ")" is missing.',
  'Bilangan heksadesimal (0x…) tidak didukung di kalkulator ekspresi — konversi basis adalah wilayah Konverter Basis Bilangan (#126).':
    'Hexadecimal numbers (0x…) are not supported in the expression calculator — base conversion belongs to the Number Base Converter (#126).',
  'Angka tidak sah.': 'Invalid number.',
  'Kurung tutup tanpa isi/pasangan.': 'Closing parenthesis with no content/match.',

  // --- stats (statistics-calculator) ---
  'Interpolasi linear h = (n−1)p — default R, NumPy, Google Sheets, Excel QUARTILE.INC.':
    'Linear interpolation h = (n−1)p — default in R, NumPy, Google Sheets, Excel QUARTILE.INC.',
  'Interpolasi linear h = (n+1)p — Excel QUARTILE.EXC, Minitab, SPSS.':
    'Linear interpolation h = (n+1)p — Excel QUARTILE.EXC, Minitab, SPSS.',
  'Median dimasukkan ke kedua belahan saat n ganjil — asal-usul box plot (Tukey, 1977).':
    'The median is included in both halves when n is odd — the origin of the box plot (Tukey, 1977).',
  'Median dikeluarkan dari kedua belahan — konvensi buku ajar pengantar & TI-83/84.':
    'The median is excluded from both halves — the introductory-textbook & TI-83/84 convention.',
  'butuh n ≥ 2': 'needs n ≥ 2',
  'butuh n ≥ 3': 'needs n ≥ 3',
  'butuh semua data > 0': 'needs all data > 0',
  'semua nilai sama (sebaran 0)': 'all values equal (zero spread)',

  // --- matrix (matrix-calculator) ---
  'Penyebut pecahan tidak boleh 0.': 'A fraction denominator must not be 0.',
  'Pembagian dengan pecahan 0.': 'Division by the fraction 0.',
  'Determinan 0 — matriks singular, tidak memiliki invers.':
    'Determinant 0 — singular matrix, it has no inverse.',
  'Matriks awal': 'Initial matrix',
  'Matriks diperluas [A | I]': 'Augmented matrix [A | I]',
  'Hasil: [I | A⁻¹]': 'Result: [I | A⁻¹]',
  'Tidak ada baris matriks.': 'No matrix rows.',
  'Semua baris harus punya jumlah kolom yang sama.': 'Every row must have the same number of columns.',

  // --- percent (percentage-calculator) ---
  'Masih kosong.': 'Still empty.',
  'Angka di luar jangkauan floating-point.': 'Number outside the floating-point range.',
  'Ini terlihat seperti ekspresi, bukan angka polos. Ekspresi dihitung di Kalkulator Ilmiah & Ekspresi (#125) — tool ini hanya menerima angka.':
    'This looks like an expression, not a plain number. Expressions are computed in the Scientific & Expression Calculator (#125) — this tool only accepts numbers.',
  'Bukan angka yang sah — gunakan digit dengan paling banyak satu pemisah desimal.':
    'Not a valid number — use digits with at most one decimal separator.',

  // --- random (random-picker) ---
  'randomInt: min tidak boleh lebih besar dari max.': 'randomInt: min must not be greater than max.',
  'randomInts: rentang tidak valid (min ≤ max, bilangan bulat aman).': 'randomInts: invalid range (min ≤ max, safe integers).',
  'randomInts: jumlah harus bilangan bulat 1..100.000 (kebijakan tool).': 'randomInts: count must be an integer 1..100,000 (tool policy).',
  'randomInts: ukuran rentang melewati batas kebijakan 2^53.': 'randomInts: range size exceeds the 2^53 policy limit.',
  'weightedIndex: daftar bobot kosong.': 'weightedIndex: the weight list is empty.',
  'weightedIndex: bobot harus bilangan bulat ≥ 0.': 'weightedIndex: weights must be integers ≥ 0.',
  'weightedIndex: total bobot harus 1..2^53.': 'weightedIndex: total weight must be 1..2^53.',

  // --- ipk (kalkulator-ipk): vonis target + alasan parse transkrip ---
  'Target sudah tercapai bahkan sebelum sisa SKS diambil.':
    'The target is already reached even before the remaining SKS credits are taken.',
  'Realistis — rata-rata B ke atas di sisa mata kuliah sudah cukup.':
    'Realistic — averaging B or above in the remaining courses is enough.',
  'Menantang — perlu campuran A dan B yang konsisten, hindari nilai C.':
    'Challenging — needs a consistent mix of A and B; avoid C grades.',
  'Sangat berat — hampir semua sisa mata kuliah harus A/AB.':
    'Very demanding — almost all remaining courses must be A/AB.',
  'Tidak mungkin secara matematis dengan sisa SKS itu — turunkan target atau tambah SKS (semester pendek/ulang mata kuliah bila kampus mengizinkan).':
    'Mathematically impossible with that many SKS credits left — lower the target or add credits (short semester / retaking courses if your campus allows).',
  'nilai dan SKS tidak ditemukan': 'grade and SKS credits not found',
  'nilai (A/AB/B/…) tidak ditemukan': 'grade (A/AB/B/…) not found',
  'SKS (1–6) tidak ditemukan': 'SKS credits (1–6) not found',
  'AB/BC (umum PTN)': 'AB/BC (common at Indonesian public universities)',
  '4.0 murni (A–E)': 'Pure 4.0 (A–E)',
  'Kustom': 'Custom',
};

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  [/^Bagian ribuan \((.+)\): (.+)$/s, (h, rest) => `Thousands part (${h}): ${translateMath(rest)}`],
  [/^Basis harus bilangan bulat 2–36; diterima (.+)\.$/,
    (b) => `The base must be an integer from 2–36; got ${b}.`],
  [/^Digit "(.+)" pada posisi (\d+) tidak sah untuk basis (\d+) \(digit terbesar basis (\d+) adalah "(.+)"\)\.$/,
    (ch, pos, base, _b2, max) => `Digit "${ch}" at position ${pos} is not valid for base ${base} (the largest digit in base ${base} is "${max}").`],
  [/^Digit pecahan "(.+)" pada posisi (\d+) setelah titik tidak sah untuk basis (\d+) \(digit terbesar basis (\d+) adalah "(.+)"\)\.$/,
    (ch, pos, base, _b2, max) => `Fraction digit "${ch}" at position ${pos} after the point is not valid for base ${base} (the largest digit in base ${base} is "${max}").`],
  // --- math-sekolah: hasil/langkah/soal berparameter ---
  [/^(-?[\d.,]+) bukan bilangan komposit\/prima yang difaktorkan \(mulai dari 2\)\.$/,
    (n) => `${n} is not a composite/prime number to factorize (start from 2).`],
  [/^(-?[\d.,]+) adalah bilangan prima\.$/, (n) => `${n} is a prime number.`],
  [/^(.+) — hanya punya faktor 1 dan dirinya, jadi prima\.$/,
    (x) => `${x} — its only factors are 1 and itself, so it is prime.`],
  [/^FPB\((.+), (.+)\) = (.+) · KPK\((.+), (.+)\) = (.+)$/,
    (a, b, g, _a, _b, l) => `GCD(${a}, ${b}) = ${g} · LCM(${a}, ${b}) = ${l}`],
  [/^Tidak ada prima bersama, jadi FPB = 1 \(relatif prima\)\.$/,
    () => 'No shared primes, so GCD = 1 (coprime).'],
  [/^Sisa terakhir bukan nol = (.+) ✓ dan FPB × KPK = (.+)$/,
    (g, rest) => `Last non-zero remainder = ${g} ✓ and GCD × LCM = ${rest}`],
  [/^KPK\((.+), (.+)\) = (.+)$/s, (a, b, rest) => `LCM(${a}, ${b}) = ${rest}`],
  [/^FPB\((.+), (.+)\) = (.+), jadi (.+)$/,
    (a, b, g, rest) => `GCD(${a}, ${b}) = ${g}, so ${rest}`],
  [/^(.+) dan (.+)$/s, (a, b) => `${a} and ${b}`],
  [/^(.+), jadi (.+)$/s, (a, b) => `${a}, so ${b}`],
  [/^(.+) \(pecahan campuran\)(.+)$/s, (a, b) => `${a} (mixed fraction)${b}`],
  [/^(.+) ✓ sama dengan ruas kanan\.$/, (x) => `${x} ✓ matches the right-hand side.`],
  [/^a = (.+), b = (.+), c = (.+) untuk (.+)$/,
    (a, b, c, eq) => `a = ${a}, b = ${b}, c = ${c} for ${eq}`],
  [/^Parabola tidak memotong sumbu-x\. Akar kompleks: (.+)$/,
    (x) => `The parabola does not cross the x-axis. Complex roots: ${x}`],
  [/^x = (.+) \(kembar\)$/, (x) => `x = ${x} (repeated)`],
  [/^Sumbu simetri x = −b\/2a = (.+)$/,
    (xp) => `Axis of symmetry x = −b/2a = ${xp}`],
  [/^Puncak \((.+), (.+)\) — (minimum|maksimum) \(parabola membuka ke (atas|bawah)\)$/,
    (x, y, kind, dir) => `Vertex (${x}, ${y}) — ${kind === 'minimum' ? 'minimum' : 'maximum'} (parabola opens ${dir === 'atas' ? 'upward' : 'downward'})`],
  [/^(-?[\d.,]+)% dari (-?[\d.,]+) = (.+)$/, (p, v, r) => `${p}% of ${v} = ${r}`],
  [/^Harga akhir = (.+) \(hemat (.+)\)$/, (a, b) => `Final price = ${a} (you save ${b})`],
  [/^Nilai akhir = (.+) \(naik (.+)\)$/, (a, b) => `Final value = ${a} (up by ${b})`],
  [/^Rata-rata (.+) · Median (.+) · Modus (.+) · Jangkauan (.+)$/,
    (mean, med, mode, range) => `Mean ${mean} · Median ${med} · Mode ${mode === 'tidak ada' ? 'none' : mode} · Range ${range}`],
  [/^(.+)  \((\d+) data\)$/, (x, n) => `${x}  (${n} values)`],
  [/^Data ke-(\d+) = (.+)$/, (i, v) => `Value #${i} = ${v}`],
  [/^Rata-rata dua data tengah: (.+)$/, (x) => `Mean of the two middle values: ${x}`],
  [/^(.+) muncul (\d+) kali$/, (v, n) => `${v} appears ${n} times`],
  [/^Cek: C = P ÷ (.+)$/s, (x) => `Check: C = P ÷ ${x}`],
  [/^U(\d+) = (.+) · S(\d+) \(jumlah (\d+) suku pertama\) = (.+)$/,
    (n, un, _n2, _n3, sn) => `U${n} = ${un} · S${n} (sum of the first ${n} terms) = ${sn}`],
  [/^Kenali barisannya \(beda b = (.+)\)$/, (b) => `Identify the sequence (common difference b = ${b})`],
  [/^Kenali barisannya \(rasio r = (.+)\)$/, (r) => `Identify the sequence (common ratio r = ${r})`],
  [/^Suku awal: (.+)$/s, (x) => `First terms: ${x}`],
  [/^r = 1, jadi (.+)$/s, (x) => `r = 1, so ${x}`],
  [/^Berapa FPB dari (.+) dan (.+)\?$/, (a, b) => `What is the GCD of ${a} and ${b}?`],
  [/^Berapa (.+)\? \(jawab desimal, mis\. 1,25\)$/,
    (x) => `What is ${x}? (answer as a decimal, e.g. 1.25)`],
  [/^Jika (.+), berapa x\?$/, (x) => `If ${x}, what is x?`],
  [/^Harga (.+) didiskon (.+)%\. Berapa harga akhirnya\?$/,
    (v, p) => `A price of ${v} is discounted by ${p}%. What is the final price?`],
  [/^Barisan aritmetika mulai (.+) dengan beda (.+)\. Berapa suku ke-(\d+)\?$/,
    (a, b, n) => `An arithmetic sequence starts at ${a} with common difference ${b}. What is term ${n}?`],
  [/^Berapa (\d+)! \(faktorial\)\?$/, (n) => `What is ${n}! (factorial)?`],
  // --- roman: penolakan beralasan ---
  [/^"(.+)" bukan huruf Romawi\. Huruf yang sah hanya M, D, C, L, X, V, I\.$/,
    (ch) => `"${ch}" is not a Roman letter. The only valid letters are M, D, C, L, X, V, I.`],
  [/^([VLD]) tidak pernah berulang dan tidak pernah mengurangi — (.+) bukan penulisan yang sah\.$/,
    (ch, pair) => `${ch} never repeats and never subtracts — ${pair} is not a valid spelling.`],
  [/^([IXCM]) berulang (\d+) kali — maksimum 3 kali berurutan; nilai berikutnya ditulis dengan pasangan subtraktif\.$/,
    (ch, n) => `${ch} repeats ${n} times — at most 3 in a row; the next value is written with a subtractive pair.`],
  [/^(.+) adalah pengurangan yang tidak sah: (.) hanya boleh mengurangi (.+)\. Hanya enam pasangan subtraktif yang ada: IV, IX, XL, XC, CD, CM\.$/,
    (pair, cur, targets) => `${pair} is an invalid subtraction: ${cur} may only subtract from ${targets.replace(' atau ', ' or ')}. There are only six subtractive pairs: IV, IX, XL, XC, CD, CM.`],
  [/^Urutan tidak monoton menurun: (.+) \((\d+)\) diikuti (.+) \((\d+)\)\. Angka Romawi ditulis dari nilai terbesar ke terkecil\.$/,
    (a, av, b, bv) => `The order is not monotonically decreasing: ${a} (${av}) is followed by ${b} (${bv}). Roman numerals are written from the largest value to the smallest.`],
  [/^Setelah pasangan (.+), simbol berikutnya harus bernilai lebih kecil dari (.) \((\d+)\)\.$/,
    (pair, ch, v) => `After the pair ${pair}, the next symbol must be worth less than ${ch} (${v}).`],
  [/^(.+) menulis nilai yang sama dua kali: (.) sebagai simbol berdiri sendiri tidak boleh mendahului pasangan (.+)\.$/,
    (whole, ch, pair) => `${whole} writes the same value twice: ${ch} as a standalone symbol may not precede the pair ${pair}.`],
  [/^(.+) bernilai (\d+) — di atas 3999 tidak ada bentuk standar dengan tujuh huruf polos\. Gunakan mode ekstensi vinculum \(berlabel ekstensi, bukan standar\)\.$/,
    (s2, v) => `${s2} is worth ${v} — above 3999 there is no standard form with the seven plain letters. Use the vinculum extension mode (labeled as an extension, not standard).`],
  [/^(.+) tidak dalam bentuk baku\.$/, (s2) => `${s2} is not in standard form.`],
  // --- expr: error berparameter ---
  [/^pow\((.+), (.+)\) tidak terdefinisi pada bilangan riil\.$/,
    (a, b) => `pow(${a}, ${b}) is not defined on the real numbers.`],
  [/^Karakter tak terduga "(.+)"\.$/, (ch) => `Unexpected character "${ch}".`],
  [/^Pangkat ini tidak terdefinisi pada bilangan riil \((.+)\)\.$/,
    (x) => `This power is not defined on the real numbers (${x}).`],
  [/^Nama tidak dikenal "(.+)" — konstanta yang tersedia: pi, e, ans; fungsi: (.+)\.$/,
    (name, fns) => `Unknown name "${name}" — available constants: pi, e, ans; functions: ${fns}.`],
  [/^Fungsi "(.+)" harus diikuti kurung, mis\. (.+)\(…\)\.$/,
    (name, n2) => `Function "${name}" must be followed by parentheses, e.g. ${n2}(…).`],
  [/^Kurung tutup "\)" untuk fungsi "(.+)" hilang\.$/,
    (name) => `Closing parenthesis ")" for function "${name}" is missing.`],
  [/^Fungsi "(.+)" butuh tepat (\d+) argumen, diberi (\d+)\.$/,
    (name, need, got) => `Function "${name}" needs exactly ${need} argument(s), got ${got}.`],
  // --- holidays (hari-kerja/date-difference): nama libur resmi tetap
  // data Indonesia; sufiks + provenans diterjemahkan ---
  [/^(.+) \(libur nasional\)$/, (name) => `${name} (national holiday)`],
  [/^(.+) \(cuti bersama\)$/, (name) => `${name} (cuti bersama — joint leave)`],
  [/^Libur Indonesia (.+) · (.+) · snapshot (.+) · dapat berubah oleh SKB perubahan$/,
    (years, parts, snap) => `Indonesian holidays ${years} · ${parts} · snapshot ${snap} · may change by a revised SKB decree`],
  // --- matrix: error + judul langkah eliminasi ---
  [/^Dimensi tidak sama untuk (penjumlahan|pengurangan): A (.+), B (.+)\.$/,
    (op, a, b) => `Dimensions do not match for ${op === 'penjumlahan' ? 'addition' : 'subtraction'}: A ${a}, B ${b}.`],
  [/^Tidak dapat dikalikan: kolom A \((\d+)\) ≠ baris B \((\d+)\)\. A (.+) · B (.+) tidak terdefinisi\.$/,
    (ca, rb, a, b) => `Cannot multiply: columns of A (${ca}) ≠ rows of B (${rb}). A ${a} · B ${b} is undefined.`],
  [/^Tidak dapat dikalikan: kolom A \((\d+)\) ≠ baris B \((\d+)\)\.$/,
    (ca, rb) => `Cannot multiply: columns of A (${ca}) ≠ rows of B (${rb}).`],
  [/^(Trace|Determinan|Invers) hanya untuk matriks persegi; ini (.+)\.$/,
    (op, dims) => `${op === 'Determinan' ? 'Determinant' : op === 'Invers' ? 'Inverse' : op} is only for square matrices; this is ${dims}.`],
  [/^Kolom (\d+): pivot ≈ 0 — matriks singular$/,
    (col) => `Column ${col}: pivot ≈ 0 — singular matrix`],
  [/^Tukar baris (\d+) ↔ (\d+) \(partial pivoting\) — tanda determinan berbalik$/,
    (a, b) => `Swap rows ${a} ↔ ${b} (partial pivoting) — the determinant sign flips`],
  [/^Tukar baris (\d+) ↔ (\d+) \(partial pivoting\)$/,
    (a, b) => `Swap rows ${a} ↔ ${b} (partial pivoting)`],
  [/^Eliminasi kolom (\d+) di bawah pivot (.+)$/,
    (col, piv) => `Eliminate column ${col} below pivot ${piv}`],
  [/^Normalisasi baris (\d+) \(pivot → 1\)$/,
    (row) => `Normalize row ${row} (pivot → 1)`],
  [/^Eliminasi kolom (\d+) pada semua baris lain$/,
    (col) => `Eliminate column ${col} in all other rows`],
  [/^Mode eksak dibatasi (\d+)×(\d+) \(kebijakan tool — penyebut pecahan membesar sangat cepat\)\. Matriks ini (.+); gunakan mode float untuk ukuran ini\.$/,
    (a, b, dims) => `Exact mode is limited to ${a}×${b} (tool policy — fraction denominators grow very fast). This matrix is ${dims}; use float mode for this size.`],
  [/^Sel "(.+)" pada baris (\d+) bukan angka\.$/,
    (c, row) => `Cell "${c}" in row ${row} is not a number.`],
  [/^Sel "(.+)" pada baris (\d+) bukan angka\/pecahan yang sah\.$/,
    (c, row) => `Cell "${c}" in row ${row} is not a valid number/fraction.`],
];

// Frasa satuan (unit-converter): label + sumber dataset unit-factors
// diterjemahkan per frasa; faktor/angka tidak berubah.
const PHRASES: Array<[string, string]> = [
  ['Perjanjian Yard & Pon Internasional 1959', 'International Yard and Pound Agreement of 1959'],
  ['pon per inci persegi', 'pound per square inch'],
  ['sentimeter persegi', 'square centimeter'], ['kilometer persegi', 'square kilometer'],
  ['meter persegi', 'square meter'], ['inci persegi', 'square inch'],
  ['kaki persegi', 'square foot'], ['yard persegi', 'square yard'], ['mil persegi', 'square mile'],
  ['kaki-pon-gaya per detik', 'foot-pound-force per second'],
  ['tenaga kuda mekanik', 'mechanical horsepower'], ['tenaga kuda metrik', 'metric horsepower'],
  ['sentimeter per detik', 'centimeter per second'], ['kilometer per jam', 'kilometer per hour'],
  ['meter per detik', 'meter per second'], ['kaki per detik', 'foot per second'],
  ['mil per jam', 'mile per hour'], ['putaran per menit', 'revolutions per minute'],
  ['radian per detik', 'radian per second'],
  ['sendok makan AS', 'US tablespoon'], ['sendok teh AS', 'US teaspoon'],
  ['ons cair AS', 'US fluid ounce'], ['cangkir AS', 'US cup'],
  ['pint AS cair', 'US liquid pint'], ['galon (AS, cair)', 'gallon (US, liquid)'],
  ['galon (imperial)', 'gallon (imperial)'], ['AS cair', 'US liquid'], ['tsp AS', 'US tsp'], ['tbsp AS', 'US tbsp'], ['fl oz AS', 'US fl oz'], ['cup AS', 'US cup'], ['7 hari', '7 days'], ['8 bit', '8 bits'],
  ['meter kubik', 'cubic meter'], ['kaki kubik', 'cubic foot'],
  ['satuan astronomi', 'astronomical unit'], ['mil laut internasional', 'international nautical mile'],
  ['mil darat', 'statute mile'], ['mil laut', 'nautical mile'], ['mil laut/jam', 'nautical mile/hour'],
  ['kilogram-gaya', 'kilogram-force'], ['pon-gaya', 'pound-force'], ['kaki-pon-gaya', 'foot-pound-force'],
  ['kalori termokimia', 'thermochemical calorie'], ['kalori IT', 'IT calorie'],
  ['“kalori makanan”', '“food calorie”'], ['kilokalori', 'kilocalorie'], ['kkal', 'kcal'],
  ['watt-jam', 'watt-hour'], ['kilowatt-jam', 'kilowatt-hour'], ['elektronvolt', 'electronvolt'],
  ['menit busur', 'arcminute'], ['detik busur', 'arcsecond'], ['putaran penuh', 'full turn'],
  ['tahun Julian', 'Julian year'], ['ton metrik', 'metric ton'], ['ton imperial', 'imperial ton'],
  ['ton AS', 'US ton'], ['troy ons', 'troy ounce'], ['ons (oz, avoirdupois)', 'ounce (oz, avoirdupois)'],
  ['karat metrik', 'metric carat'],
  ['Konvensi situs konsisten #121', 'Site convention consistent with #121'],
  ['byte adalah satuan basis di sini', 'byte is the base unit here'],
  ['Awalan SI desimal', 'SI decimal prefix'], ['Awalan biner IEC', 'IEC binary prefix'],
  ['konsisten #121', 'consistent with #121'],
  ['Satuan basis SI', 'SI base unit'], ['Satuan turunan SI', 'SI derived unit'],
  ['Turunan SI', 'SI-derived'], ['Turunan —', 'Derived —'],
  ['awalan mili', 'milli prefix'], ['awalan senti', 'centi prefix'], ['awalan kilo', 'kilo prefix'],
  ['awalan mega', 'mega prefix'], ['awalan giga', 'giga prefix'],
  ['ditampilkan terpotong', 'shown truncated'], ['nilai hitung memakai', 'computed value uses'],
  ['konvensi astronomi', 'astronomy convention'], ['definisi UK 1985', 'UK definition of 1985'],
  ['menurut definisi metrik', 'by the metric definition'], ['menurut definisi', 'by definition'],
  ['Perjanjian 1959', '1959 Agreement'], ['Resolusi B2', 'Resolution B2'],
  ['bergantung densitas raksa', 'depends on mercury density'],
  ['dilabeli konvensional, bukan eksak', 'labeled conventional, not exact'],
  ['pecahan eksak atm', 'exact fraction of an atm'],
  ['berbeda konsep dari mmHg konvensional', 'a different concept from conventional mmHg'],
  ['diturunkan dari', 'derived from'], ['dan inci', 'and the inch'],
  ['label pangan memakai', 'food labels use'], ['muatan elementer eksak', 'exact elementary charge'],
  ['hasil kali eksak', 'exact product'], ['g standar', 'standard g'],
  ['milimeter', 'millimeter'], ['sentimeter', 'centimeter'], ['mililiter', 'milliliter'],
  ['miligram', 'milligram'], ['milidetik', 'millisecond'], ['hektare', 'hectare'],
  ['atmosfer', 'atmosphere'], ['derajat', 'degrees'], ['gradian', 'gradian'],
  ['KONVENSIONAL', 'CONVENTIONAL'], ['konvensional', 'conventional'],
  ['termokimia', 'thermochemical'], ['kalori', 'calorie'], ['karat', 'carat'],
  ['inci', 'inch'], ['kaki', 'foot'], ['pon (lb)', 'pound (lb)'], ['ons', 'ounce'],
  ['detik', 'second'], ['menit', 'minute'], ['hari', 'day'], ['minggu', 'week'],
  ['jam', 'hour'], ['cair', 'liquid'], ['eksak', 'exact'], ['putaran', 'turn'],
];
function applyPhrases(text: string): string {
  let out = text;
  for (const [id, en] of [...PHRASES].sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`(?<![A-Za-zÀ-ÿ])${id.replace(/[.*+?^${'{}'}()|[\]\\]/g, '\\$&')}(?![A-Za-zÀ-ÿ])`, 'g');
    out = out.replace(re, en);
  }
  return out.replace(/\bAS\b/g, 'US');
}

// Angka format Indonesia (1.234,56) di dalam string mesin menjadi
// format Inggris (1,234.56); nilai tidak berubah.
function enNumbers(text: string): string {
  return text
    .replace(/\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b/g, (m) => {
      const [int, frac] = m.replace(/\./g, '').split(',');
      const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u0001');
      return frac ? `${grouped}.${frac}` : grouped;
    })
    .replace(/\b(\d+),(\d+)\b/g, '$1.$2')
    .replace(/\u0001/g, ',');
}

/** Terjemahkan satu string mesin math ke Inggris (locale en saja). */
export function translateMath(text: string): string {
  if (!text) return text;
  if (text.includes('\n')) return text.split('\n').map((line) => translateMath(line)).join('\n');
  const exact = EXACT[text];
  if (exact) return enNumbers(exact);
  for (const [re, fn] of TEMPLATES) {
    const m = text.match(re);
    if (m) return enNumbers(fn(...m.slice(1)));
  }
  return enNumbers(text);
}

/** Terjemahkan label/sumber satuan dataset unit-factors (frasa). */
export function translateUnit(text: string): string {
  if (!text) return text;
  return enNumbers(applyPhrases(text));
}
