// Tes Social Image Maker: preset platform + zona aman oklusi UI,
// cover-fit/pan foto, wrap + auto-fit teks (pengukur semu).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESET_SOSIAL, GRADIEN_SOSIAL, presetById, namaBerkasPreset,
  coverFit, panDariSeret, bungkusTeksSosial, autoFitTeksSosial,
  ukuranJudulAwal, ukuranJudulMinimum, ukuranSub,
  titikDiZonaBahaya, kotakMenyentuhZona,
} from '../src/lib/social-image.ts';

describe('preset platform: dimensi persis spek', () => {
  const harap = {
    'ig-post': [1080, 1080], 'ig-portrait': [1080, 1350],
    'story-reel': [1080, 1920], 'x-post': [1600, 900],
    'x-header': [1500, 500], 'linkedin-post': [1200, 627],
    'linkedin-banner': [1584, 396], 'yt-thumbnail': [1280, 720],
    'yt-banner': [2560, 1440], 'fb-cover': [1640, 924],
    'profil': [1080, 1080],
  };
  it('11 preset, id unik, dimensi sesuai', () => {
    assert.equal(PRESET_SOSIAL.length, 11);
    assert.equal(new Set(PRESET_SOSIAL.map((p) => p.id)).size, 11);
    for (const [id, [w, h]] of Object.entries(harap)) {
      const p = presetById(id);
      assert.ok(p, id);
      assert.equal(p.w, w, id); assert.equal(p.h, h, id);
    }
    assert.equal(presetById('tidak-ada'), undefined);
  });
  it('kotak aman selalu di dalam kanvas dan berukuran positif', () => {
    for (const p of PRESET_SOSIAL) {
      assert.ok(p.aman.x >= 0 && p.aman.y >= 0, p.id);
      assert.ok(p.aman.x + p.aman.w <= p.w, p.id);
      assert.ok(p.aman.y + p.aman.h <= p.h, p.id);
      assert.ok(p.aman.w > 0 && p.aman.h > 0, p.id);
    }
  });
  it('nama berkas bermakna per preset+format', () => {
    assert.equal(namaBerkasPreset(presetById('story-reel'), 'png'),
      'sosial-story-reel-1080x1920.png');
    assert.equal(namaBerkasPreset(presetById('yt-banner'), 'jpg'),
      'sosial-yt-banner-2560x1440.jpg');
  });
});

describe('zona aman: oklusi UI per platform', () => {
  it('story/reel: profil atas, caption bawah, rel aksi kanan; aman bebas ketiganya', () => {
    const p = presetById('story-reel');
    assert.equal(p.zona.length, 3);
    assert.equal(titikDiZonaBahaya(p, 540, 100)?.id, 'profil');
    assert.equal(titikDiZonaBahaya(p, 540, 1800)?.id, 'caption');
    assert.equal(titikDiZonaBahaya(p, 990, 1200)?.id, 'rel-aksi');
    // Seluruh kotak aman bersih dari zona bahaya.
    assert.equal(kotakMenyentuhZona(p, p.aman), null);
  });
  it('header X & banner LinkedIn: avatar lingkaran kiri-bawah menimpa', () => {
    for (const id of ['x-header', 'linkedin-banner']) {
      const p = presetById(id);
      assert.equal(p.zona[0].jenis, 'lingkaran', id);
      const z = p.zona[0];
      assert.equal(titikDiZonaBahaya(p, z.x + z.w / 2, z.y + z.h / 2)?.id, 'avatar', id);
      assert.equal(kotakMenyentuhZona(p, p.aman), null, id);
    }
  });
  it('thumbnail YouTube: badge durasi kanan-bawah', () => {
    const p = presetById('yt-thumbnail');
    assert.equal(titikDiZonaBahaya(p, 1200, 680)?.id, 'durasi');
    assert.equal(titikDiZonaBahaya(p, 640, 300), null);
    assert.equal(kotakMenyentuhZona(p, p.aman), null);
  });
  it('banner YouTube: aman persis kotak tengah 1235×338', () => {
    const p = presetById('yt-banner');
    assert.deepEqual(p.aman, { x: 662, y: 551, w: 1235, h: 338 });
    assert.equal(titikDiZonaBahaya(p, 1280, 100)?.id, 'atas');
    assert.equal(titikDiZonaBahaya(p, 1280, 1400)?.id, 'bawah');
    assert.equal(titikDiZonaBahaya(p, 200, 720)?.id, 'kiri');
    assert.equal(titikDiZonaBahaya(p, 2300, 720)?.id, 'kanan');
    assert.equal(titikDiZonaBahaya(p, 1280, 720), null);
    assert.equal(kotakMenyentuhZona(p, p.aman), null);
  });
  it('profil: sudut di luar lingkaran bahaya, tengah aman', () => {
    const p = presetById('profil');
    assert.equal(p.zona[0].jenis, 'lingkaran-panduan');
    assert.ok(titikDiZonaBahaya(p, 10, 10));
    assert.ok(titikDiZonaBahaya(p, 1070, 1070));
    assert.equal(titikDiZonaBahaya(p, 540, 540), null);
    assert.equal(kotakMenyentuhZona(p, p.aman), null);
  });
  it('preset tanpa oklusi tidak pernah melaporkan zona', () => {
    for (const id of ['ig-post', 'ig-portrait', 'x-post', 'linkedin-post']) {
      const p = presetById(id);
      assert.equal(p.zona.length, 0, id);
      assert.equal(titikDiZonaBahaya(p, 0, 0), null, id);
    }
  });
  it('kotak teks yang menjorok ke zona terdeteksi (peringatan UI)', () => {
    const p = presetById('story-reel');
    const menjorok = { x: 56, y: 1400, w: 814, h: 200 }; // masuk caption
    assert.equal(kotakMenyentuhZona(p, menjorok)?.id, 'caption');
  });
});

describe('coverFit: menutup kotak tanpa celah', () => {
  it('foto lebar ke story: skala dari tinggi, x negatif, pan memilih jendela', () => {
    const tengah = coverFit(4000, 3000, 1080, 1920);
    assert.equal(tengah.h, 1920);
    assert.ok(tengah.w > 1080);
    assert.ok(Math.abs(tengah.x + (tengah.w - 1080) / 2) < 1e-9);
    assert.equal(tengah.y, 0);
    assert.equal(coverFit(4000, 3000, 1080, 1920, 1, 0, 0.5).x, 0);
    const kanan = coverFit(4000, 3000, 1080, 1920, 1, 1, 0.5);
    assert.ok(Math.abs(kanan.x + kanan.w - 1080) < 1e-9);
  });
  it('foto potret ke banner lebar: skala dari lebar', () => {
    const f = coverFit(1000, 2000, 2560, 1440);
    assert.equal(f.w, 2560);
    assert.ok(f.h > 1440 && f.y < 0 && f.x === 0);
  });
  it('zoom memperbesar dan pan di luar 0..1 dijepit; zoom <1 diabaikan', () => {
    const dasar = coverFit(1080, 1080, 1080, 1080);
    assert.deepEqual([dasar.x, dasar.y, dasar.w, dasar.h], [0, 0, 1080, 1080]);
    const zoom = coverFit(1080, 1080, 1080, 1080, 2, 5, -3);
    assert.equal(zoom.w, 2160);
    assert.equal(zoom.x, -1080); // panX dijepit 1
    assert.equal(zoom.y, 0);     // panY dijepit 0
    assert.equal(coverFit(1080, 1080, 1080, 1080, 0.5).w, 1080);
  });
  it('tepi foto tidak pernah masuk kotak pada kombinasi apa pun', () => {
    for (const p of PRESET_SOSIAL) {
      for (const [iw, ih] of [[4000, 3000], [900, 1600], [800, 800]]) {
        const f = coverFit(iw, ih, p.w, p.h, 1.7, 0.23, 0.81);
        assert.ok(f.x <= 0 && f.y <= 0, `${p.id} ${iw}x${ih}`);
        assert.ok(f.x + f.w >= p.w && f.y + f.h >= p.h, `${p.id} ${iw}x${ih}`);
      }
    }
  });
});

describe('panDariSeret', () => {
  it('seret kanan menggeser foto ke kanan (panX mengecil), dijepit 0..1', () => {
    const hasil = coverFit(4000, 3000, 1080, 1920); // sisaX besar, sisaY 0
    const pan = panDariSeret(0.5, 0.5, 200, 500, hasil, 1080, 1920);
    assert.ok(pan.panX < 0.5);
    assert.equal(pan.panY, 0.5); // pas tinggi: sumbu Y tak bergerak
    assert.equal(panDariSeret(0.5, 0.5, 1e9, 0, hasil, 1080, 1920).panX, 0);
    assert.equal(panDariSeret(0.5, 0.5, -1e9, 0, hasil, 1080, 1920).panX, 1);
  });
});

// Pengukur semu: lebar = jumlah karakter × 0,5 × ukuran font.
const ukurPada = (s, ukuran) => s.length * ukuran * 0.5;
const ukur = (s) => ukurPada(s, 40);

describe('bungkusTeksSosial', () => {
  it('membungkus per kata ke lebar maks', () => {
    // 40px semu: 20px/karakter; lebar 200 = 10 karakter.
    assert.deepEqual(bungkusTeksSosial('promo akhir tahun ini', 200, ukur),
      ['promo', 'akhir', 'tahun ini']);
  });
  it('kata superpanjang dipecah per karakter, tak meluber', () => {
    const baris = bungkusTeksSosial('supercalifragilistic', 200, ukur);
    assert.ok(baris.length > 1);
    for (const b of baris) assert.ok(ukur(b) <= 200, b);
    assert.equal(baris.join(''), 'supercalifragilistic');
  });
  it('paragraf kosong dipertahankan; teks kosong = satu baris kosong', () => {
    assert.deepEqual(bungkusTeksSosial('satu\n\ndua', 200, ukur),
      ['satu', '', 'dua']);
    assert.deepEqual(bungkusTeksSosial('', 200, ukur), ['']);
  });
});

describe('autoFitTeksSosial', () => {
  it('mengecilkan sampai muat tinggi kotak aman', () => {
    const fit = autoFitTeksSosial({
      teks: 'Promo Akhir Tahun Besar Besaran',
      lebarMaks: 800, tinggiMaks: 300, ukurPada, awal: 140, minimum: 40,
    });
    assert.equal(fit.meluber, false);
    assert.ok(fit.ukuran < 140 && fit.ukuran >= 40);
    assert.ok(fit.baris.length * fit.ukuran * 1.12 <= 300);
    for (const b of fit.baris) assert.ok(ukurPada(b, fit.ukuran) <= 800, b);
  });
  it('berhenti di minimum terbaca dan menyatakan meluber', () => {
    const fit = autoFitTeksSosial({
      teks: 'kata '.repeat(60).trim(),
      lebarMaks: 300, tinggiMaks: 120, ukurPada, awal: 120, minimum: 44,
    });
    assert.equal(fit.ukuran, 44);
    assert.equal(fit.meluber, true);
  });
  it('teks pendek memakai ukuran awal', () => {
    const fit = autoFitTeksSosial({
      teks: 'Halo', lebarMaks: 800, tinggiMaks: 400,
      ukurPada, awal: 110, minimum: 40,
    });
    assert.deepEqual(fit, { ukuran: 110, baris: ['Halo'], meluber: false });
  });
});

describe('ukuran teks per preset & gradien contoh', () => {
  it('banner pendek dibatasi tinggi aman; story dibatasi lebar aman', () => {
    const banner = presetById('linkedin-banner');
    assert.ok(ukuranJudulAwal(banner) <= banner.aman.h * 0.34 + 1);
    const story = presetById('story-reel');
    assert.ok(ukuranJudulAwal(story) <= story.aman.w * 0.13 + 1);
    for (const p of PRESET_SOSIAL) {
      assert.ok(ukuranJudulAwal(p) > ukuranJudulMinimum(p), p.id);
      assert.ok(ukuranSub(p) >= 24, p.id);
      assert.ok(ukuranSub(p) < ukuranJudulAwal(p), p.id);
    }
  });
  it('gradien contoh hidup tanpa foto, warna teks kontras dinyatakan', () => {
    assert.ok(GRADIEN_SOSIAL.length >= 4);
    for (const g of GRADIEN_SOSIAL) {
      assert.match(g.dari, /^#[0-9a-f]{6}$/);
      assert.match(g.ke, /^#[0-9a-f]{6}$/);
      assert.match(g.teks, /^#[0-9a-f]{6}$/);
    }
  });
});
