// Logika #75 Lorem Ipsum & Data Palsu (konsep §2 #75, Delta 05-08).
//
// Lorem: generator SENDIRI dari daftar kata Latin De finibus bonorum
// et malorum (Cicero, domain publik) + PRNG ber-seed (mulberry32) —
// deterministik: seed sama → teks sama. Tanpa pustaka.
//
// Data palsu: @faker-js/faker 10.6.0 (dimuat lazy oleh komponen).
// Modul ini menerima instance Faker apa adanya (duck-typed lewat
// antarmuka minimal di bawah) agar dapat diuji di Node dan agar
// Preset Aman dapat memakai RNG Faker itu sendiri — seed mengatur
// SEMUA keluaran, termasuk yang dipaksa Preset Aman.
//
// Preset Aman (default ON, Delta 05-08): email dipaksa ke domain
// RFC 2606 (example.com/.net/.org), IPv4 ke rentang dokumentasi
// RFC 5737 (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24).
// Preset Aman TIDAK mengklaim telepon +62 fiktif — rentang fiktif
// resmi Indonesia tidak terverifikasi; UI wajib menyatakannya.
// Data Faker pada dasarnya BISA kebetulan nyata (Jebakan 14).

// --- PRNG ber-seed (mulberry32) ---
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Lorem Ipsum (De finibus) ---
export const LOREM_OPENING =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua';

// Daftar kata dari teks klasik De finibus (domain publik) — sumber
// seluruh kosakata lorem ipsum tradisional.
export const LOREM_WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ' +
  'enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in ' +
  'reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa ' +
  'qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque ' +
  'laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta explicabo ' +
  'nemo enim ipsam voluptatem quia voluptas aspernatur odit aut fugit consequuntur magni dolores eos ratione sequi nesciunt ' +
  'neque porro quisquam dolorem numquam eius modi tempora incidunt magnam quaerat'
).split(' ');

export interface LoremOptions {
  paragraphs: number;
  /** Kalimat per paragraf: [min, maks]. */
  sentences: [number, number];
  /** Kata per kalimat: [min, maks]. */
  words: [number, number];
  /** Paragraf pertama diawali kalimat pembuka klasik. */
  classicOpening: boolean;
  seed: number;
}

export function generateLorem(opts: LoremOptions): string {
  const rnd = mulberry32(opts.seed);
  const ri = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const pick = () => LOREM_WORDS[Math.floor(rnd() * LOREM_WORDS.length)];
  const sentence = (wordCount: number): string => {
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) words.push(pick());
    // Koma sesekali di tengah kalimat panjang, seperti teks klasik.
    if (wordCount >= 9) words.splice(Math.floor(wordCount / 2), 0, '\u0001');
    const joined = words.join(' ').replace(' \u0001', ',').replace('\u0001', ',');
    return joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
  };
  const paras: string[] = [];
  for (let p = 0; p < opts.paragraphs; p++) {
    const count = ri(opts.sentences[0], opts.sentences[1]);
    const parts: string[] = [];
    for (let s = 0; s < count; s++) {
      if (p === 0 && s === 0 && opts.classicOpening) {
        parts.push(LOREM_OPENING + '.');
      } else {
        parts.push(sentence(ri(opts.words[0], opts.words[1])));
      }
    }
    paras.push(parts.join(' '));
  }
  return paras.join('\n\n');
}

// --- Data palsu (Faker) ---
/** Antarmuka minimal instance Faker yang dipakai modul ini. */
export interface FakerLike {
  person: {
    fullName(): string;
    jobTitle(): string;
  };
  internet: {
    email(): string;
    ipv4(): string;
    username(): string;
  };
  phone: { number(): string };
  location: {
    streetAddress(): string;
    city(): string;
  };
  company: { name(): string };
  date: { past(): Date; recent(): Date };
  number: { int(opts: { min: number; max: number }): number };
  helpers: { arrayElement<T>(arr: readonly T[]): T };
}

export type FakeField =
  | 'nama' | 'email' | 'telepon' | 'alamat' | 'kota'
  | 'perusahaan' | 'pekerjaan' | 'tanggal' | 'ipv4' | 'username';

export const FAKE_FIELDS: Array<{ id: FakeField; label: string }> = [
  { id: 'nama', label: 'Nama lengkap' },
  { id: 'email', label: 'Email' },
  { id: 'telepon', label: 'Telepon' },
  { id: 'alamat', label: 'Alamat jalan' },
  { id: 'kota', label: 'Kota' },
  { id: 'perusahaan', label: 'Perusahaan' },
  { id: 'pekerjaan', label: 'Pekerjaan' },
  { id: 'tanggal', label: 'Tanggal' },
  { id: 'ipv4', label: 'Alamat IPv4' },
  { id: 'username', label: 'Username' },
];

export const SAFE_EMAIL_DOMAINS = ['example.com', 'example.net', 'example.org'] as const;
/** Rentang dokumentasi RFC 5737: TEST-NET-1/2/3. */
export const SAFE_IPV4_PREFIXES = ['192.0.2', '198.51.100', '203.0.113'] as const;

export function safeEmail(faker: FakerLike): string {
  const local = faker.internet
    .username()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  const domain = faker.helpers.arrayElement(SAFE_EMAIL_DOMAINS);
  return `${local}@${domain}`;
}

export function safeIpv4(faker: FakerLike): string {
  const prefix = faker.helpers.arrayElement(SAFE_IPV4_PREFIXES);
  return `${prefix}.${faker.number.int({ min: 0, max: 255 })}`;
}

export interface FakeOptions {
  fields: FakeField[];
  count: number;
  safePreset: boolean;
}

export function generateFakeRows(
  faker: FakerLike,
  opts: FakeOptions,
): Array<Record<string, string>> {
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < opts.count; i++) {
    const row: Record<string, string> = {};
    for (const field of opts.fields) {
      switch (field) {
        case 'nama': row[field] = faker.person.fullName(); break;
        case 'email': row[field] = opts.safePreset ? safeEmail(faker) : faker.internet.email(); break;
        case 'telepon': row[field] = faker.phone.number(); break;
        case 'alamat': row[field] = faker.location.streetAddress(); break;
        case 'kota': row[field] = faker.location.city(); break;
        case 'perusahaan': row[field] = faker.company.name(); break;
        case 'pekerjaan': row[field] = faker.person.jobTitle(); break;
        case 'tanggal': row[field] = faker.date.past().toISOString().slice(0, 10); break;
        case 'ipv4': row[field] = opts.safePreset ? safeIpv4(faker) : faker.internet.ipv4(); break;
        case 'username': row[field] = faker.internet.username(); break;
      }
    }
    rows.push(row);
  }
  return rows;
}

export function rowsToJson(rows: Array<Record<string, string>>): string {
  return JSON.stringify(rows, null, 2);
}

/** CSV RFC 4180: header dari kunci baris pertama, field dikutip
 * lewat serializeField yang sama dengan #79/#84. */
export function rowsToCsv(
  rows: Array<Record<string, string>>,
  fields: FakeField[],
  serialize: (field: string, delim: string) => string,
): string {
  const lines = [fields.join(',')];
  for (const row of rows) {
    lines.push(fields.map((f) => serialize(row[f] ?? '', ',')).join(','));
  }
  return lines.join('\n');
}
