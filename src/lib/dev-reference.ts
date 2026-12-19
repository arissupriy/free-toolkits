// Developer Reference Suite (Wave F quick): parser URL GitHub,
// tabel ASCII, referensi git + cara membatalkannya, konverter IPv4
// (dotted/integer/hex/binary). Semua lokal, data referensi statis.

export interface HasilGithub {
  valid: boolean;
  jenis: string;
  owner?: string;
  repo?: string;
  detail: [string, string][];
  cloneHttps?: string;
  cloneSsh?: string;
  pesan?: string;
}

export function parseGithubUrl(masukan: string): HasilGithub {
  let teks = masukan.trim();
  if (!teks) return { valid: false, jenis: '-', detail: [], pesan: 'Tempel URL GitHub dulu.' };
  // Bentuk SSH: git@github.com:owner/repo.git
  const ssh = teks.match(/^git@github\.com:([^/]+)\/(.+?)(?:\.git)?$/);
  if (ssh) teks = `https://github.com/${ssh[1]}/${ssh[2]}`;
  if (!/^https?:\/\//.test(teks)) teks = 'https://' + teks;
  let u: URL;
  try { u = new URL(teks); } catch { return { valid: false, jenis: '-', detail: [], pesan: 'URL tidak terbaca.' }; }
  if (!/(^|\.)github\.com$/.test(u.hostname) && u.hostname !== 'raw.githubusercontent.com') {
    return { valid: false, jenis: '-', detail: [], pesan: `Host ${u.hostname} bukan github.com.` };
  }
  const seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (u.hostname === 'raw.githubusercontent.com') {
    const [owner, repo, ref, ...path] = seg;
    return { valid: true, jenis: 'File mentah (raw)', owner, repo,
      detail: [['Owner', owner ?? '-'], ['Repo', repo ?? '-'], ['Ref', ref ?? '-'], ['Path', path.join('/') || '-']],
      cloneHttps: `https://github.com/${owner}/${repo}.git`, cloneSsh: `git@github.com:${owner}/${repo}.git` };
  }
  if (seg.length === 0) return { valid: true, jenis: 'Beranda GitHub', detail: [] };
  if (seg.length === 1) return { valid: true, jenis: 'Profil pengguna/organisasi', owner: seg[0],
    detail: [['Pengguna/Org', seg[0]]] };
  const [owner, repoRaw, aksi, ...sisa] = seg;
  const repo = repoRaw.replace(/\.git$/, '');
  const dasar: [string, string][] = [['Owner', owner], ['Repo', repo]];
  const clone = { cloneHttps: `https://github.com/${owner}/${repo}.git`,
    cloneSsh: `git@github.com:${owner}/${repo}.git` };
  if (!aksi) return { valid: true, jenis: 'Repositori', owner, repo, detail: dasar, ...clone };
  const jenisMap: Record<string, string> = {
    issues: sisa[0] ? 'Issue' : 'Daftar issue', pull: sisa[0] ? 'Pull request' : 'Daftar PR',
    commit: 'Commit', blob: 'File', tree: 'Folder/branch', releases: 'Rilis',
    actions: 'GitHub Actions', wiki: 'Wiki', compare: 'Perbandingan (compare)',
    branches: 'Daftar branch', tags: 'Daftar tag', stargazers: 'Stargazer',
    forks: 'Fork', graphs: 'Grafik/insights', settings: 'Pengaturan repo',
  };
  const detail = [...dasar];
  if ((aksi === 'issues' || aksi === 'pull') && sisa[0]) detail.push(['Nomor', '#' + sisa[0]]);
  if (aksi === 'commit' && sisa[0]) detail.push(['SHA', sisa[0]]);
  if ((aksi === 'blob' || aksi === 'tree') && sisa.length) {
    detail.push(['Ref', sisa[0]], ['Path', sisa.slice(1).join('/') || '(root)']);
  }
  if (aksi === 'releases' && sisa[0] === 'tag' && sisa[1]) detail.push(['Tag rilis', sisa[1]]);
  if (aksi === 'compare' && sisa[0]) detail.push(['Rentang', sisa[0]]);
  if (u.search) detail.push(['Query', u.search]);
  if (u.hash) detail.push(['Anchor', u.hash]);
  return { valid: true, jenis: jenisMap[aksi] ?? `Halaman repo (${aksi})`, owner, repo, detail, ...clone };
}

// ---- ASCII ----
const NAMA_KONTROL = ['NUL','SOH','STX','ETX','EOT','ENQ','ACK','BEL','BS','HT','LF','VT','FF','CR','SO','SI',
  'DLE','DC1','DC2','DC3','DC4','NAK','SYN','ETB','CAN','EM','SUB','ESC','FS','GS','RS','US'];
export interface BarisAscii { kode: number; hex: string; oktal: string; biner: string; karakter: string; nama: string; }
export function tabelAscii(): BarisAscii[] {
  return Array.from({ length: 128 }, (_, i) => ({
    kode: i,
    hex: '0x' + i.toString(16).toUpperCase().padStart(2, '0'),
    oktal: i.toString(8).padStart(3, '0'),
    biner: i.toString(2).padStart(8, '0'),
    karakter: i === 32 ? '␣' : i === 127 ? '⌫' : i < 32 ? '·' : String.fromCharCode(i),
    nama: i < 32 ? NAMA_KONTROL[i] : i === 32 ? 'SPACE' : i === 127 ? 'DEL' : String.fromCharCode(i),
  }));
}

// ---- Git reference + undo ----
export interface PerintahGit { perintah: string; guna: string; batal?: string; kelompok: string; }
export const GIT_REFERENCE: PerintahGit[] = [
  { kelompok: 'Dasar', perintah: 'git status', guna: 'Lihat keadaan working tree & staging' },
  { kelompok: 'Dasar', perintah: 'git add <file>', guna: 'Stage perubahan file', batal: 'git restore --staged <file>' },
  { kelompok: 'Dasar', perintah: 'git add -p', guna: 'Stage per hunk, pilih bagian saja', batal: 'git restore --staged <file>' },
  { kelompok: 'Dasar', perintah: 'git commit -m "pesan"', guna: 'Commit perubahan ter-stage', batal: 'git reset --soft HEAD~1 (commit batal, perubahan tetap ter-stage)' },
  { kelompok: 'Dasar', perintah: 'git commit --amend', guna: 'Ubah commit terakhir (pesan/isi)', batal: 'git reflog lalu git reset --hard <hash-sebelumnya>' },
  { kelompok: 'Dasar', perintah: 'git log --oneline --graph --all', guna: 'Riwayat ringkas bercabang' },
  { kelompok: 'Dasar', perintah: 'git diff', guna: 'Perubahan belum ter-stage' },
  { kelompok: 'Dasar', perintah: 'git diff --staged', guna: 'Perubahan sudah ter-stage' },
  { kelompok: 'Branch', perintah: 'git switch -c <branch>', guna: 'Buat + pindah branch baru', batal: 'git switch - lalu git branch -D <branch>' },
  { kelompok: 'Branch', perintah: 'git switch <branch>', guna: 'Pindah branch' },
  { kelompok: 'Branch', perintah: 'git merge <branch>', guna: 'Gabung branch ke branch aktif', batal: 'git merge --abort (saat konflik) / git reset --hard ORIG_HEAD (sesudah merge)' },
  { kelompok: 'Branch', perintah: 'git rebase <branch>', guna: 'Pindah basis commit di atas branch lain', batal: 'git rebase --abort / git reset --hard ORIG_HEAD' },
  { kelompok: 'Branch', perintah: 'git branch -d <branch>', guna: 'Hapus branch yang sudah merge', batal: 'git branch <branch> <hash> (dari reflog)' },
  { kelompok: 'Remote', perintah: 'git pull --rebase', guna: 'Ambil + putar ulang commit lokal di atas remote' },
  { kelompok: 'Remote', perintah: 'git push -u origin <branch>', guna: 'Push + set upstream', batal: 'git push origin --delete <branch>' },
  { kelompok: 'Remote', perintah: 'git push --force-with-lease', guna: 'Force-push aman (gagal bila remote berubah)', batal: 'Tidak ada undo otomatis — koordinasi dengan tim' },
  { kelompok: 'Selamatkan', perintah: 'git restore <file>', guna: 'Buang perubahan file (belum ter-stage)', batal: 'Tidak bisa — perubahan yang dibuang hilang' },
  { kelompok: 'Selamatkan', perintah: 'git stash push -m "catatan"', guna: 'Simpan sementara perubahan', batal: 'git stash pop' },
  { kelompok: 'Selamatkan', perintah: 'git reset --soft HEAD~1', guna: 'Batalkan commit, perubahan tetap ter-stage' },
  { kelompok: 'Selamatkan', perintah: 'git reset --hard HEAD', guna: 'Samakan working tree dengan HEAD (buang semua perubahan lokal)', batal: 'Commit lama masih di git reflog; perubahan belum commit hilang' },
  { kelompok: 'Selamatkan', perintah: 'git reflog', guna: 'Jejak semua perpindahan HEAD — pintu penyelamat' },
  { kelompok: 'Selamatkan', perintah: 'git cherry-pick <hash>', guna: 'Ambil satu commit dari branch lain', batal: 'git reset --hard HEAD~1' },
  { kelompok: 'Selamatkan', perintah: 'git bisect start', guna: 'Cari commit penyebab regresi dengan binary search', batal: 'git bisect reset' },
];

// ---- IPv4 ----
export interface HasilIpv4 {
  dotted: string; integer: number; hex: string; biner: string;
  privat: boolean; keterangan: string;
}
export function konversiIpv4(masukan: string): HasilIpv4 | null {
  const teks = masukan.trim().toLowerCase();
  let n: number | null = null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(teks)) {
    const o = teks.split('.').map(Number);
    if (o.some((x) => x > 255)) return null;
    n = o.reduce((a, x) => a * 256 + x, 0);
  } else if (/^0x[0-9a-f]{1,8}$/.test(teks)) n = parseInt(teks, 16);
  else if (/^[01]{32}$/.test(teks)) n = parseInt(teks, 2);
  else if (/^\d+$/.test(teks)) n = Number(teks);
  if (n === null || !Number.isFinite(n) || n < 0 || n > 0xffffffff) return null;
  const o = [24, 16, 8, 0].map((s) => Math.floor(n! / 2 ** s) % 256);
  const dotted = o.join('.');
  const privat = o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168);
  const keterangan = o[0] === 127 ? 'Loopback (localhost)'
    : privat ? 'Alamat privat (RFC 1918)'
    : o[0] === 169 && o[1] === 254 ? 'Link-local (APIPA)'
    : o[0] >= 224 && o[0] <= 239 ? 'Multicast'
    : dotted === '255.255.255.255' ? 'Broadcast terbatas'
    : 'Alamat publik/umum';
  return {
    dotted, integer: n,
    hex: '0x' + n.toString(16).toUpperCase().padStart(8, '0'),
    biner: o.map((x) => x.toString(2).padStart(8, '0')).join('.'),
    privat, keterangan,
  };
}
