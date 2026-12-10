// Tes MED-7: media-pipeline/recorder.ts murni — pickMimeType dengan
// stub profil browser (Chromium webm saja, Safari mp4 saja, semua
// false → null), extensionForMime dari mime AKTUAL termasuk parameter
// codecs (Jebakan 4), isMobileUA untuk kartu Layar, estimateBytes,
// dan cap durasi delta 11-13. Rekaman nyata butuh perangkat → CDP
// smoke dengan fake media device.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VIDEO_MIME_PREFERENCES,
  AUDIO_MIME_PREFERENCES,
  RECORDER_MAX_SECONDS,
  RECORDER_WARN_SECONDS,
  pickMimeType,
  extensionForMime,
  isMobileUA,
  estimateBytes,
} from '../src/lib/media-pipeline/recorder.ts';

const chromiumLike = (m) => m.includes('webm');
const safariLike = (m) => m === 'video/mp4' || m === 'audio/mp4';
const noneSupported = () => false;

describe('daftar preferensi mime', () => {
  it('video: mp4 dulu, lalu webm vp9/vp8/polos', () => {
    assert.deepEqual(VIDEO_MIME_PREFERENCES, [
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]);
  });
  it('audio: mp4 dulu, lalu webm opus/polos, ogg opus', () => {
    assert.deepEqual(AUDIO_MIME_PREFERENCES, [
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ]);
  });
});

describe('pickMimeType', () => {
  it('profil Chromium (webm saja) → vp9+opus', () => {
    assert.equal(pickMimeType(VIDEO_MIME_PREFERENCES, chromiumLike), 'video/webm;codecs=vp9,opus');
    assert.equal(pickMimeType(AUDIO_MIME_PREFERENCES, chromiumLike), 'audio/webm;codecs=opus');
  });
  it('profil Safari (mp4 saja) → mp4, bukan webm hardcode (Jebakan 4)', () => {
    assert.equal(pickMimeType(VIDEO_MIME_PREFERENCES, safariLike), 'video/mp4');
    assert.equal(pickMimeType(AUDIO_MIME_PREFERENCES, safariLike), 'audio/mp4');
  });
  it('semua false → null (pesan jujur, bukan tebakan)', () => {
    assert.equal(pickMimeType(VIDEO_MIME_PREFERENCES, noneSupported), null);
    assert.equal(pickMimeType(AUDIO_MIME_PREFERENCES, noneSupported), null);
    assert.equal(pickMimeType([], chromiumLike), null);
  });
  it('probe yang melempar diperlakukan tidak didukung', () => {
    const throwing = (m) => {
      if (m === 'video/mp4') throw new Error('probe rusak');
      return m.includes('vp8');
    };
    assert.equal(pickMimeType(VIDEO_MIME_PREFERENCES, throwing), 'video/webm;codecs=vp8,opus');
  });
});

describe('extensionForMime (dari mime aktual recorder.mimeType)', () => {
  it('mp4 video → mp4, termasuk parameter codecs Safari', () => {
    assert.equal(extensionForMime('video/mp4', 'video'), 'mp4');
    assert.equal(extensionForMime('video/mp4;codecs=avc1.640028,mp4a.40.2', 'video'), 'mp4');
  });
  it('mp4 audio → m4a', () => {
    assert.equal(extensionForMime('audio/mp4', 'audio'), 'm4a');
    assert.equal(extensionForMime('audio/mp4;codecs=mp4a.40.2', 'audio'), 'm4a');
  });
  it('webm/ogg dengan codecs → ekstensi kontainer', () => {
    assert.equal(extensionForMime('video/webm;codecs=vp9,opus', 'video'), 'webm');
    assert.equal(extensionForMime('audio/webm;codecs=opus', 'audio'), 'webm');
    assert.equal(extensionForMime('audio/ogg;codecs=opus', 'audio'), 'ogg');
    assert.equal(extensionForMime('video/ogg', 'video'), 'ogg');
  });
  it('audio/mpeg → mp3; tak dikenal/kosong → webm berlabel', () => {
    assert.equal(extensionForMime('audio/mpeg', 'audio'), 'mp3');
    assert.equal(extensionForMime('video/x-aneh', 'video'), 'webm');
    assert.equal(extensionForMime('', 'audio'), 'webm');
  });
});

describe('isMobileUA', () => {
  it('iPhone/iPad/Android → true (kartu Layar nonaktif jujur)', () => {
    assert.equal(isMobileUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'), true);
    assert.equal(isMobileUA('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15'), true);
    assert.equal(isMobileUA('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'), true);
  });
  it('desktop Windows/macOS/Linux → false', () => {
    assert.equal(isMobileUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36'), false);
    assert.equal(isMobileUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'), false);
    assert.equal(isMobileUA(''), false);
  });
});

describe('estimateBytes + cap', () => {
  it('bitrate × durasi / 8', () => {
    assert.equal(estimateBytes(5_000_000, 60), 37_500_000);
    assert.equal(estimateBytes(128_000, 10), 160_000);
    assert.equal(estimateBytes(2_500_000, 0), 0);
  });
  it('input tak valid → 0, bukan NaN/negatif', () => {
    assert.equal(estimateBytes(NaN, 10), 0);
    assert.equal(estimateBytes(128_000, Infinity), 0);
    assert.equal(estimateBytes(-128_000, 10), 0);
  });
  it('cap keras 60 menit, peringatan 30 menit (delta 11-13)', () => {
    assert.equal(RECORDER_MAX_SECONDS, 3600);
    assert.equal(RECORDER_WARN_SECONDS, 1800);
  });
});
