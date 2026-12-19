// Tanggal "ditambahkan" tiap tool = tanggal commit git PERTAMA berkas
// JSON registry-nya (bukan tanggal tanam). Ditulis ke
// src/generated/tool-dates.json untuk sortir Terbaru/Terlama di halaman
// kategori. Bila git tidak tersedia, berkas lama dipertahankan.
import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
try {
  const out = execFileSync(
    'git',
    ['log', '--diff-filter=A', '--format=@@@%cs', '--name-only', '--', 'src/content/tools'],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  const dates = {};
  let date = null;
  // Log berjalan terbaru -> terlama; kemunculan TERAKHIR sebuah berkas
  // adalah commit penambah pertamanya, jadi selalu timpa.
  for (const line of out.split('\n')) {
    if (line.startsWith('@@@')) date = line.slice(3).trim();
    else if (line.endsWith('.json') && date) {
      dates[line.split('/').at(-1).replace(/\.json$/, '')] = date;
    }
  }
  // Hanya tool yang masih ada di registry (yang terhapus tidak ikut).
  const alive = new Set(readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
  const sorted = Object.fromEntries(Object.entries(dates)
    .filter(([slug]) => alive.has(slug)).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(join(root, 'src/generated/tool-dates.json'), JSON.stringify(sorted, null, 1) + '\n');
  console.log(`tool-dates.json: ${Object.keys(sorted).length} tool bertanggal tambah dari git`);
} catch {
  console.warn('generate-tool-dates: git tidak tersedia — tool-dates.json lama dipertahankan.');
}
