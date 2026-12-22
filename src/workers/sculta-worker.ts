// Worker boolean Studio 3D — satu-satunya tempat Wasm Sculta jalan
// (aturan repo: semua Wasm di Web Worker). Sculta 0.4.7
// (GPL-3.0-or-later, notice public/licenses/sculta-GPL-3.0.txt),
// chunk lazy hanya saat boolean pertama dipakai di halaman studio-3d.
// Menerima dua GLB + operasi, mengembalikan GLB hasil + invarian.
// Zero-upload: berkas tidak pernah meninggalkan perangkat.
// @ts-ignore ?url asset Wasm same-origin
import wasmUrl from 'sculta-3d/sculta.wasm?url';
import { loadSculta } from 'sculta-3d/edge';
import { booleanPipe, type BooleanOp } from '../lib/studio-3d';

interface BooleanRequest {
  id: number;
  op: BooleanOp;
  a: ArrayBuffer;
  b: ArrayBuffer;
  locale?: 'id' | 'en';
}

let enginePromise: Promise<Awaited<ReturnType<typeof loadSculta>>> | null = null;

self.onmessage = async (ev: MessageEvent<BooleanRequest>) => {
  const { id, op, a, b, locale } = ev.data ?? ({} as BooleanRequest);
  const en = locale === 'en';
  try {
    enginePromise ??= loadSculta(fetch(wasmUrl));
    const engine = await enginePromise;
    const session = engine.createSession();
    try {
      session.insertAsset('a.glb', new Uint8Array(a));
      session.insertAsset('b.glb', new Uint8Array(b));
      const started = performance.now();
      const obs = session.eval(booleanPipe(op), { strict: true });
      if (!obs.ok) {
        throw new Error(en ? 'Boolean rejected by the Sculta engine (non-manifold result). Nudge one object slightly and try again — the scene is unchanged.' : 'Boolean ditolak mesin Sculta (hasil tidak manifold). Geser sedikit salah satu objek lalu coba lagi — scene tidak berubah.');
      }
      const glb = session.exportBytes('glb');
      const inv = session.invariants('hasil');
      const buffer = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer;
      (self as unknown as Worker).postMessage({
        id,
        glb: buffer,
        ms: Math.round(performance.now() - started),
        triangles: inv.tris,
        watertight: inv.watertight,
        volume: inv.volume,
        approximate: obs.boolean_approximate,
      }, [buffer]);
    } finally {
      session.free();
    }
  } catch (e) {
    (self as unknown as Worker).postMessage({
      id,
      error: e instanceof Error && e.message
        ? e.message
        : (en ? 'Boolean failed in the Sculta engine — the scene is unchanged.' : 'Boolean gagal di mesin Sculta — scene tidak berubah.'),
    });
  }
};
