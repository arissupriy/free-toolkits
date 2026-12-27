// Regresi perbaikan demo Arena 2026-12-27: isolasi mode, fisika,
// kamera, kontrol DNF, tautan battle, publish opt-in, origin trial.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CANNON from 'cannon-es';
import { BattleMatch } from '../src/lib/arena-battle-core.ts';

const comp = readFileSync(new URL('../src/components/tools/ArenaAiTool.astro', import.meta.url), 'utf8');
const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../workers/arena-battle/src/index.ts', import.meta.url), 'utf8');

test('publish ranking opt-in: checkbox tak tercentang, default core/worker mati', () => {
  assert.match(comp, /data-battle-publish \/>/);
  assert.doesNotMatch(comp, /data-battle-publish checked/);
  assert.equal(new BattleMatch(0, {}).publishRanking, false);
  assert.equal(new BattleMatch(0, { publishRanking: true }).publishRanking, true);
  assert.match(worker, /publishRanking: body\.publishRanking === true/);
});

test('isolasi mode: exitBattle menutup koneksi, newAttempt keluar battle, satu timer', () => {
  assert.match(comp, /function exitBattle\(\)/);
  assert.match(comp, /battle\.ws\.close\(\)/);
  assert.match(comp, /battle\.bc\.close\(\)/);
  assert.match(comp, /if \(battle\) exitBattle\(\);/);
  assert.match(comp, /function enterBattle\(\) \{\s+session = null;/);
  // tickTimers kembali sesudah battle: timer single tidak menimpa.
  const tick = comp.slice(comp.indexOf('function tickTimers'), comp.indexOf('function refreshProgress'));
  assert.match(tick, /if \(battle\?\.view\) \{[\s\S]*return;\s+\}/);
  assert.match(comp, /data-battle-exit/);
});

test('kontrol terkunci tanpa attempt aktif dan sesudah DNF', () => {
  assert.match(comp, /function updateControls\(\)/);
  assert.match(comp, /\[data-move\][\s\S]{0,120}disabled = !active/);
  assert.match(comp, /resetStageCube\(0, session\.facelets\)/);
});

test('kamera terbatas, reset per mode, pinch/wheel, pointercancel', () => {
  assert.match(comp, /camPhi = Math\.min\(1\.78, Math\.max\(0\.72/);
  assert.match(comp, /function resetCamera\(\)/);
  assert.match(comp, /pointercancel/);
  assert.match(comp, /addEventListener\('wheel'/);
});

test('tautan battle tidak meluber: grid minmax(0,1fr) + tombol nowrap', () => {
  assert.match(comp, /\.aa-link-row \{ display:grid; grid-template-columns:minmax\(0,1fr\) auto;/);
  assert.match(comp, /\.aa-link-row \.aa-btn \{ min-height:44px; white-space:nowrap; \}/);
});

test('copy-state hanya attempt aktif, sukses/gagal jujur', () => {
  const copyStart = comp.indexOf("[data-copy-state]");
  const copy = comp.slice(copyStart, comp.indexOf("[data-download-replay]", copyStart));
  assert.match(copy, /Tidak ada attempt aktif/);
  assert.match(copy, /Gagal menyalin state/);
});

test('origin trial WebMCP terpasang sekali di blok /*, kedaluwarsa tercatat', () => {
  const lines = headers.split('\n').filter((l) => l.includes('Origin-Trial:'));
  assert.equal(lines.length, 1);
  assert.match(headers, /kedaluwarsa 2027-05-25/);
  const blockStart = headers.indexOf('\n/*\n');
  assert.ok(headers.indexOf('Origin-Trial:') > blockStart);
});

test('fisika baru: filter per kubus, lantai per kubus, blend bukan teleport', () => {
  assert.match(comp, /collisionFilterGroup: 8 << i, collisionFilterMask: 2 << i/);
  assert.match(comp, /collisionFilterGroup: 2 << i, collisionFilterMask: 8 << i/);
  assert.match(comp, /slerpQuaternions/);
  assert.match(comp, /restitution: 0\.3/);
  assert.doesNotMatch(comp, /angularVelocity\.set\(1\.4, 2\.1, 0\.6\)/);
});

// Simulasi cannon-es persis parameter baru: single (kubus tak terlihat
// di sebelahnya), battle desktop, battle mobile bertumpuk.
function simDrop(offsets, dropIdx) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  const cubeMat = new CANNON.Material('c');
  const groundMat = new CANNON.Material('g');
  world.addContactMaterial(new CANNON.ContactMaterial(cubeMat, groundMat, {
    friction: 0.5, restitution: 0.3,
  }));
  const cubes = offsets.map((offset, i) => {
    const ground = new CANNON.Body({
      mass: 0, shape: new CANNON.Plane(), material: groundMat,
      collisionFilterGroup: 8 << i, collisionFilterMask: 2 << i,
    });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    ground.position.set(offset[0], offset[1] - 1.47, offset[2]);
    world.addBody(ground);
    const body = new CANNON.Body({
      mass: 1.2, shape: new CANNON.Box(new CANNON.Vec3(1.47, 1.47, 1.47)),
      material: cubeMat, linearDamping: 0.08, angularDamping: 0.28,
      allowSleep: true, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.4,
      collisionFilterGroup: 2 << i, collisionFilterMask: 8 << i,
    });
    body.position.set(...offset);
    world.addBody(body);
    body.sleep();
    return { body, offset, dropping: false, settleSince: 0 };
  });
  for (const i of dropIdx) {
    const c = cubes[i];
    c.dropping = true;
    c.body.wakeUp();
    c.body.position.set(c.offset[0], c.offset[1] + 2.55, c.offset[2]);
    c.body.velocity.set(0, 0, 0);
    c.body.angularVelocity.set(0.55, 0.85, 0.3);
    c.body.quaternion.setFromEuler(0.14, 0.32, 0.07);
  }
  let minBottomGap = Infinity;
  let maxDrift = 0;
  let settleAt = null;
  for (let step = 0; step < 120 * 6; step++) {
    world.step(1 / 120);
    for (const i of dropIdx) {
      const c = cubes[i];
      if (!c.dropping) continue;
      minBottomGap = Math.min(minBottomGap, (c.body.position.y - 1.47) - (c.offset[1] - 1.47));
      maxDrift = Math.max(maxDrift, Math.hypot(
        c.body.position.x - c.offset[0], c.body.position.z - c.offset[2]));
      const calm = c.body.velocity.length() < 0.12
        && c.body.angularVelocity.length() < 0.18
        && c.body.position.y <= c.offset[1] + 0.08;
      if (calm && !c.settleSince) c.settleSince = step;
      if (!calm) c.settleSince = 0;
      if (c.settleSince && step - c.settleSince >= 26) {
        c.dropping = false;
        settleAt = step / 120;
      }
    }
    if (dropIdx.every((i) => !cubes[i].dropping)) break;
  }
  return { settleAt, minBottomGap, maxDrift, cubes };
}

test('drop single: tidak ditabrak kubus tak terlihat, mendarat di matras', () => {
  const r = simDrop([[0, -0.2, 0], [0, -0.2, 0]], [0]);
  assert.ok(r.settleAt !== null && r.settleAt < 4.2, `settle ${r.settleAt}`);
  assert.ok(r.maxDrift < 1.6, `drift ${r.maxDrift}`);
  assert.ok(r.minBottomGap > -0.25, `tembus lantai ${r.minBottomGap}`);
});

test('drop battle desktop + mobile bertumpuk: keduanya mendarat', () => {
  const desktop = simDrop([[-2.85, -0.2, 0], [2.85, -0.2, 0]], [0, 1]);
  assert.ok(desktop.settleAt !== null && desktop.settleAt < 4.2, `desktop ${desktop.settleAt}`);
  const mobile = simDrop([[0, 2.6, 0], [0, -2.6, 0]], [0, 1]);
  assert.ok(mobile.settleAt !== null && mobile.settleAt < 4.2, `mobile ${mobile.settleAt}`);
  assert.ok(mobile.maxDrift < 1.6, `mobile drift ${mobile.maxDrift}`);
});
