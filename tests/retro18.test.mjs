// RETRO-18: model murni seleksi hex, jepit crop/persegi, kapasitas QR.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hexKeyMove, tapRange, clampPxRect, rectFromDrag, capacityState } from '../src/lib/retro18.ts';

describe('hexKeyMove', () => {
  const sel = { start: 20, end: 21 };
  it('panah bergerak ±1/±16 dari byte fokus', () => {
    assert.deepEqual(hexKeyMove('ArrowRight', sel, 1000, false), { start: 21, end: 22 });
    assert.deepEqual(hexKeyMove('ArrowLeft', sel, 1000, false), { start: 19, end: 20 });
    assert.deepEqual(hexKeyMove('ArrowDown', sel, 1000, false), { start: 36, end: 37 });
    assert.deepEqual(hexKeyMove('ArrowUp', sel, 1000, false), { start: 4, end: 5 });
  });
  it('Page ±256, Home/End ujung baris 16 byte', () => {
    assert.deepEqual(hexKeyMove('PageDown', sel, 1000, false), { start: 276, end: 277 });
    assert.deepEqual(hexKeyMove('PageUp', { start: 300, end: 301 }, 1000, false), { start: 44, end: 45 });
    assert.deepEqual(hexKeyMove('Home', sel, 1000, false), { start: 16, end: 17 });
    assert.deepEqual(hexKeyMove('End', sel, 1000, false), { start: 31, end: 32 });
  });
  it('dijepit ke ukuran file; tombol lain = null; tanpa seleksi mulai 0', () => {
    assert.deepEqual(hexKeyMove('ArrowLeft', { start: 0, end: 1 }, 100, false), { start: 0, end: 1 });
    assert.deepEqual(hexKeyMove('ArrowRight', { start: 99, end: 100 }, 100, false), { start: 99, end: 100 });
    assert.deepEqual(hexKeyMove('End', { start: 97, end: 98 }, 100, false), { start: 99, end: 100 });
    assert.equal(hexKeyMove('a', sel, 100, false), null);
    assert.equal(hexKeyMove('ArrowRight', sel, 0, false), null);
    assert.deepEqual(hexKeyMove('ArrowRight', null, 100, false), { start: 1, end: 2 });
  });
  it('Shift memperluas rentang dari jangkar, termasuk ke belakang', () => {
    assert.deepEqual(hexKeyMove('ArrowRight', { start: 20, end: 24 }, 1000, true), { start: 20, end: 25 });
    assert.deepEqual(hexKeyMove('ArrowDown', { start: 20, end: 21 }, 1000, true), { start: 20, end: 37 });
    assert.deepEqual(hexKeyMove('ArrowLeft', { start: 20, end: 21 }, 1000, true), { start: 19, end: 21 });
  });
});

describe('tapRange', () => {
  it('ketuk pertama jangkar, ketuk kedua menutup rentang urutan bebas', () => {
    const first = tapRange(null, 40);
    assert.deepEqual(first, { anchor: 40, range: { start: 40, end: 41 } });
    assert.deepEqual(tapRange(first.anchor, 55), { anchor: null, range: { start: 40, end: 56 } });
    assert.deepEqual(tapRange(55, 40), { anchor: null, range: { start: 40, end: 56 } });
    assert.deepEqual(tapRange(40, 40), { anchor: null, range: { start: 40, end: 41 } });
  });
});

describe('clampPxRect', () => {
  it('jepit posisi/ukuran ke gambar, minimal 1px', () => {
    assert.deepEqual(clampPxRect({ x: -5, y: 10, w: 200, h: 50 }, 800, 600), { x: 0, y: 10, w: 200, h: 50 });
    assert.deepEqual(clampPxRect({ x: 700, y: 550, w: 200, h: 200 }, 800, 600), { x: 600, y: 400, w: 200, h: 200 });
    assert.deepEqual(clampPxRect({ x: 0, y: 0, w: 99999, h: 0 }, 800, 600), { x: 0, y: 0, w: 800, h: 1 });
    assert.deepEqual(clampPxRect({ x: Number.NaN, y: Number.NaN, w: Number.NaN, h: Number.NaN }, 800, 600), { x: 0, y: 0, w: 1, h: 1 });
  });
  it('ratio menurunkan h dari w dan tetap di dalam gambar', () => {
    assert.deepEqual(clampPxRect({ x: 0, y: 0, w: 400, h: 999 }, 800, 600, 16 / 9), { x: 0, y: 0, w: 400, h: 225 });
    const tall = clampPxRect({ x: 0, y: 0, w: 800, h: 600 }, 800, 600, 0.5625);
    assert.ok(tall.h <= 600 && tall.w <= 800 && Math.abs(tall.w / tall.h - 0.5625) < 0.01, JSON.stringify(tall));
  });
});

describe('rectFromDrag', () => {
  it('normalisasi sudut terbalik + jepit tepi', () => {
    assert.deepEqual(rectFromDrag(300, 200, 100, 50, 800, 600), { x: 100, y: 50, w: 200, h: 150 });
    assert.deepEqual(rectFromDrag(-20, -10, 900, 700, 800, 600), { x: 0, y: 0, w: 800, h: 600 });
    assert.deepEqual(rectFromDrag(10, 10, 10, 10, 800, 600), { x: 10, y: 10, w: 0, h: 0 });
  });
});

describe('capacityState', () => {
  it('ambang warn 0,85 dan over >1, pct dijepit 100', () => {
    assert.deepEqual(capacityState(50, 100), { pct: 50, state: 'ok' });
    assert.equal(capacityState(85, 100).state, 'ok');
    assert.equal(capacityState(86, 100).state, 'warn');
    assert.deepEqual(capacityState(150, 100), { pct: 100, state: 'over' });
  });
});
