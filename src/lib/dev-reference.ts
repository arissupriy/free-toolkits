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

export function parseGithubUrl(masukan: string, locale: 'id' | 'en' = 'id'): HasilGithub {
  const en = locale === 'en';
  let teks = masukan.trim();
  if (!teks) return { valid: false, jenis: '-', detail: [], pesan: en ? 'Paste a GitHub URL first.' : 'Tempel URL GitHub dulu.' };
  // Bentuk SSH: git@github.com:owner/repo.git
  const ssh = teks.match(/^git@github\.com:([^/]+)\/(.+?)(?:\.git)?$/);
  if (ssh) teks = `https://github.com/${ssh[1]}/${ssh[2]}`;
  if (!/^https?:\/\//.test(teks)) teks = 'https://' + teks;
  let u: URL;
  try { u = new URL(teks); } catch { return { valid: false, jenis: '-', detail: [], pesan: en ? 'The URL could not be read.' : 'URL tidak terbaca.' }; }
  if (!/(^|\.)github\.com$/.test(u.hostname) && u.hostname !== 'raw.githubusercontent.com') {
    return { valid: false, jenis: '-', detail: [], pesan: en ? `Host ${u.hostname} is not github.com.` : `Host ${u.hostname} bukan github.com.` };
  }
  const seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (u.hostname === 'raw.githubusercontent.com') {
    const [owner, repo, ref, ...path] = seg;
    return { valid: true, jenis: en ? 'Raw file' : 'File mentah (raw)', owner, repo,
      detail: [['Owner', owner ?? '-'], ['Repo', repo ?? '-'], ['Ref', ref ?? '-'], ['Path', path.join('/') || '-']],
      cloneHttps: `https://github.com/${owner}/${repo}.git`, cloneSsh: `git@github.com:${owner}/${repo}.git` };
  }
  if (seg.length === 0) return { valid: true, jenis: en ? 'GitHub home' : 'Beranda GitHub', detail: [] };
  if (seg.length === 1) return { valid: true, jenis: en ? 'User/organization profile' : 'Profil pengguna/organisasi', owner: seg[0],
    detail: [[en ? 'User/Org' : 'Pengguna/Org', seg[0]]] };
  const [owner, repoRaw, aksi, ...sisa] = seg;
  const repo = repoRaw.replace(/\.git$/, '');
  const dasar: [string, string][] = [['Owner', owner], ['Repo', repo]];
  const clone = { cloneHttps: `https://github.com/${owner}/${repo}.git`,
    cloneSsh: `git@github.com:${owner}/${repo}.git` };
  if (!aksi) return { valid: true, jenis: en ? 'Repository' : 'Repositori', owner, repo, detail: dasar, ...clone };
  const jenisMap: Record<string, string> = en ? {
    issues: sisa[0] ? 'Issue' : 'Issue list', pull: sisa[0] ? 'Pull request' : 'PR list',
    commit: 'Commit', blob: 'File', tree: 'Folder/branch', releases: 'Releases',
    actions: 'GitHub Actions', wiki: 'Wiki', compare: 'Comparison (compare)',
    branches: 'Branch list', tags: 'Tag list', stargazers: 'Stargazers',
    forks: 'Forks', graphs: 'Graphs/insights', settings: 'Repository settings',
  } : {
    issues: sisa[0] ? 'Issue' : 'Daftar issue', pull: sisa[0] ? 'Pull request' : 'Daftar PR',
    commit: 'Commit', blob: 'File', tree: 'Folder/branch', releases: 'Rilis',
    actions: 'GitHub Actions', wiki: 'Wiki', compare: 'Perbandingan (compare)',
    branches: 'Daftar branch', tags: 'Daftar tag', stargazers: 'Stargazer',
    forks: 'Fork', graphs: 'Grafik/insights', settings: 'Pengaturan repo',
  };
  const detail = [...dasar];
  if ((aksi === 'issues' || aksi === 'pull') && sisa[0]) detail.push([en ? 'Number' : 'Nomor', '#' + sisa[0]]);
  if (aksi === 'commit' && sisa[0]) detail.push(['SHA', sisa[0]]);
  if ((aksi === 'blob' || aksi === 'tree') && sisa.length) {
    detail.push(['Ref', sisa[0]], ['Path', sisa.slice(1).join('/') || '(root)']);
  }
  if (aksi === 'releases' && sisa[0] === 'tag' && sisa[1]) detail.push([en ? 'Release tag' : 'Tag rilis', sisa[1]]);
  if (aksi === 'compare' && sisa[0]) detail.push([en ? 'Range' : 'Rentang', sisa[0]]);
  if (u.search) detail.push(['Query', u.search]);
  if (u.hash) detail.push(['Anchor', u.hash]);
  return { valid: true, jenis: jenisMap[aksi] ?? (en ? `Repository page (${aksi})` : `Halaman repo (${aksi})`), owner, repo, detail, ...clone };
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
export interface PerintahGit { perintah: string; guna: string; batal?: string; kelompok: string; gunaEn: string; batalEn?: string; kelompokEn: string; perintahEn?: string; }
export const GIT_REFERENCE: PerintahGit[] = [
  { kelompok: 'Dasar', perintah: 'git status', guna: 'Lihat keadaan working tree & staging' , kelompokEn: 'Basics', gunaEn: 'See the working tree & staging state' },
  { kelompok: 'Dasar', perintah: 'git add <file>', guna: 'Stage perubahan file', batal: 'git restore --staged <file>' , kelompokEn: 'Basics', gunaEn: 'Stage file changes' },
  { kelompok: 'Dasar', perintah: 'git add -p', guna: 'Stage per hunk, pilih bagian saja', batal: 'git restore --staged <file>' , kelompokEn: 'Basics', gunaEn: 'Stage per hunk, pick only parts' },
  { kelompok: 'Dasar', perintah: 'git commit -m "pesan"', guna: 'Commit perubahan ter-stage', batal: 'git reset --soft HEAD~1 (commit batal, perubahan tetap ter-stage)' , kelompokEn: 'Basics', gunaEn: 'Commit staged changes', batalEn: 'git reset --soft HEAD~1 (commit undone, changes stay staged)', perintahEn: 'git commit -m "message"' },
  { kelompok: 'Dasar', perintah: 'git commit --amend', guna: 'Ubah commit terakhir (pesan/isi)', batal: 'git reflog lalu git reset --hard <hash-sebelumnya>' , kelompokEn: 'Basics', gunaEn: 'Change the last commit (message/content)', batalEn: 'git reflog then git reset --hard <previous-hash>' },
  { kelompok: 'Dasar', perintah: 'git log --oneline --graph --all', guna: 'Riwayat ringkas bercabang' , kelompokEn: 'Basics', gunaEn: 'Compact branching history' },
  { kelompok: 'Dasar', perintah: 'git diff', guna: 'Perubahan belum ter-stage' , kelompokEn: 'Basics', gunaEn: 'Unstaged changes' },
  { kelompok: 'Dasar', perintah: 'git diff --staged', guna: 'Perubahan sudah ter-stage' , kelompokEn: 'Basics', gunaEn: 'Staged changes' },
  { kelompok: 'Branch', perintah: 'git switch -c <branch>', guna: 'Buat + pindah branch baru', batal: 'git switch - lalu git branch -D <branch>' , kelompokEn: 'Branch', gunaEn: 'Create + switch to a new branch', batalEn: 'git switch - then git branch -D <branch>' },
  { kelompok: 'Branch', perintah: 'git switch <branch>', guna: 'Pindah branch' , kelompokEn: 'Branch', gunaEn: 'Switch branch' },
  { kelompok: 'Branch', perintah: 'git merge <branch>', guna: 'Gabung branch ke branch aktif', batal: 'git merge --abort (saat konflik) / git reset --hard ORIG_HEAD (sesudah merge)' , kelompokEn: 'Branch', gunaEn: 'Merge a branch into the active branch', batalEn: 'git merge --abort (during conflicts) / git reset --hard ORIG_HEAD (after merging)' },
  { kelompok: 'Branch', perintah: 'git rebase <branch>', guna: 'Pindah basis commit di atas branch lain', batal: 'git rebase --abort / git reset --hard ORIG_HEAD' , kelompokEn: 'Branch', gunaEn: 'Move the commit base on top of another branch' },
  { kelompok: 'Branch', perintah: 'git branch -d <branch>', guna: 'Hapus branch yang sudah merge', batal: 'git branch <branch> <hash> (dari reflog)' , kelompokEn: 'Branch', gunaEn: 'Delete a merged branch', batalEn: 'git branch <branch> <hash> (from reflog)' },
  { kelompok: 'Remote', perintah: 'git pull --rebase', guna: 'Ambil + putar ulang commit lokal di atas remote' , kelompokEn: 'Remote', gunaEn: 'Fetch + replay local commits on top of the remote' },
  { kelompok: 'Remote', perintah: 'git push -u origin <branch>', guna: 'Push + set upstream', batal: 'git push origin --delete <branch>' , kelompokEn: 'Remote', gunaEn: 'Push + set upstream' },
  { kelompok: 'Remote', perintah: 'git push --force-with-lease', guna: 'Force-push aman (gagal bila remote berubah)', batal: 'Tidak ada undo otomatis — koordinasi dengan tim' , kelompokEn: 'Remote', gunaEn: 'Safe force-push (fails if the remote changed)', batalEn: 'No automatic undo — coordinate with your team' },
  { kelompok: 'Selamatkan', perintah: 'git restore <file>', guna: 'Buang perubahan file (belum ter-stage)', batal: 'Tidak bisa — perubahan yang dibuang hilang' , kelompokEn: 'Rescue', gunaEn: 'Discard file changes (unstaged)', batalEn: 'Not possible — discarded changes are gone' },
  { kelompok: 'Selamatkan', perintah: 'git stash push -m "catatan"', guna: 'Simpan sementara perubahan', batal: 'git stash pop' , kelompokEn: 'Rescue', gunaEn: 'Temporarily stash changes', batalEn: 'git stash pop', perintahEn: 'git stash push -m "note"' },
  { kelompok: 'Selamatkan', perintah: 'git reset --soft HEAD~1', guna: 'Batalkan commit, perubahan tetap ter-stage' , kelompokEn: 'Rescue', gunaEn: 'Undo the commit, changes stay staged' },
  { kelompok: 'Selamatkan', perintah: 'git reset --hard HEAD', guna: 'Samakan working tree dengan HEAD (buang semua perubahan lokal)', batal: 'Commit lama masih di git reflog; perubahan belum commit hilang' , kelompokEn: 'Rescue', gunaEn: 'Match the working tree to HEAD (discard all local changes)', batalEn: 'Old commits remain in git reflog; uncommitted changes are gone' },
  { kelompok: 'Selamatkan', perintah: 'git reflog', guna: 'Jejak semua perpindahan HEAD — pintu penyelamat' , kelompokEn: 'Rescue', gunaEn: 'Trace of every HEAD move — the rescue door' },
  { kelompok: 'Selamatkan', perintah: 'git cherry-pick <hash>', guna: 'Ambil satu commit dari branch lain', batal: 'git reset --hard HEAD~1' , kelompokEn: 'Rescue', gunaEn: 'Take one commit from another branch' },
  { kelompok: 'Selamatkan', perintah: 'git bisect start', guna: 'Cari commit penyebab regresi dengan binary search', batal: 'git bisect reset' , kelompokEn: 'Rescue', gunaEn: 'Find the regressing commit by binary search' },
];

// ---- IPv4 ----
export interface HasilIpv4 {
  dotted: string; integer: number; hex: string; biner: string;
  privat: boolean; keterangan: string;
}
export function konversiIpv4(masukan: string, locale: 'id' | 'en' = 'id'): HasilIpv4 | null {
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
  const en = locale === 'en';
  const keterangan = o[0] === 127 ? 'Loopback (localhost)'
    : privat ? (en ? 'Private address (RFC 1918)' : 'Alamat privat (RFC 1918)')
    : o[0] === 169 && o[1] === 254 ? 'Link-local (APIPA)'
    : o[0] >= 224 && o[0] <= 239 ? 'Multicast'
    : dotted === '255.255.255.255' ? (en ? 'Limited broadcast' : 'Broadcast terbatas')
    : (en ? 'Public/general address' : 'Alamat publik/umum');
  return {
    dotted, integer: n,
    hex: '0x' + n.toString(16).toUpperCase().padStart(8, '0'),
    biner: o.map((x) => x.toString(2).padStart(8, '0')).join('.'),
    privat, keterangan,
  };
}
