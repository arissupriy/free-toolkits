#!/usr/bin/env node
// Asersi hash wordlist BIP39 (build-time, Delta 04-16).
//
// Sumber (satu-satunya yang resmi): wordlist Inggris BIP39 dari repo
// bitcoin/bips, berkas bip-0039/english.txt (lisensi MIT):
//   https://raw.githubusercontent.com/bitcoin/bips/master/bip-0039/english.txt
// Salinan di-vendor di wasm/pkg/cryptolite/wordlist/english.txt agar build
// tidak bergantung pada jaringan. SHA-256 terpin:
//   2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda
// (2.048 kata, kata pertama "abandon", terakhir "zoo", tidak berubah
// sejak 7 Feb 2014.)
//
// GERBANG MENGIKAT: hash harus cocok persis DAN jumlah kata tepat 2.048.
// Bila tidak, skrip gagal (exit 1) dan build berhenti — jangan pernah
// mengganti wordlist dari sumber tidak resmi.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WORDLIST_PATH = path.join(root, 'wasm', 'pkg', 'cryptolite', 'wordlist', 'english.txt');
const EXPECTED_SHA256 = '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda';
const EXPECTED_WORDS = 2048;

function fail(msg) {
  console.error(`check-bip39-wordlist: GAGAL — ${msg}`);
  process.exit(1);
}

const raw = readFileSync(WORDLIST_PATH);
const sha = createHash('sha256').update(raw).digest('hex');
if (sha !== EXPECTED_SHA256) {
  fail(`sha256 wordlist berubah (${sha}) — verifikasi ulang sumber resmi bitcoin/bips sebelum melanjutkan.`);
}
const words = raw.toString('utf8').split('\n').filter((w) => w.length > 0);
if (words.length !== EXPECTED_WORDS) {
  fail(`jumlah kata ${words.length}, diharapkan tepat ${EXPECTED_WORDS}.`);
}
if (words[0] !== 'abandon' || words[words.length - 1] !== 'zoo') {
  fail('kata pertama/terakhir bukan abandon/zoo — wordlist tidak resmi.');
}
console.log(`check-bip39-wordlist: OK — 2048 kata, sha256 ${sha.slice(0, 12)}…`);
