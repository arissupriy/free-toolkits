/// <reference lib="webworker" />
// Image Worker: menjalankan job gambar di luar main thread.
// - engine 'js'    : operasi OffscreenCanvas di file ini (js-ops).
// - engine 'tinygo': modul domain img-lite lewat glue TinyGo.
// - engine 'go'    : modul domain img-pro lewat glue Go standar.
// Glue tidak pernah dicampur: dipilih dari engine job.

interface JobMessage {
  jobId: string;
  tool: string;
  engine: 'js' | 'tinygo' | 'go';
  wasmFile?: string;
  payload: ArrayBuffer[];
  options: Record<string, unknown>;
}

interface Out { filename: string; mimeType: string; buffer: ArrayBuffer; meta?: Record<string, unknown> }

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(i: WebAssembly.Instance): Promise<void> };
  importScripts: (...u: string[]) => void;
  onmessage: ((e: MessageEvent<JobMessage>) => void) | null;
  postMessage: (m: unknown, t?: Transferable[]) => void;
  [key: string]: unknown;
};

function splitPayloads(buf: ArrayBuffer): Uint8Array[] {
  const bytes = new Uint8Array(buf);
  const parts: Uint8Array[] = [];
  let off = 0;
  const view = new DataView(buf);
  while (off + 4 <= bytes.length) {
    const n = view.getUint32(off, true); off += 4;
    if (off + n > bytes.length) return [bytes];
    parts.push(bytes.slice(off, off + n)); off += n;
  }
  return off === bytes.length && parts.length ? parts : [bytes];
}

async function runWasm(msg: JobMessage, execName: string, glue: string): Promise<Out[]> {
  scope.importScripts(glue);
  const go = new scope.Go();
  let instance: WebAssembly.Instance;
  const url = `/wasm/${msg.wasmFile}`;
  try {
    ({ instance } = await WebAssembly.instantiateStreaming(fetch(url), go.importObject));
  } catch {
    const bytes = await (await fetch(url)).arrayBuffer();
    ({ instance } = await WebAssembly.instantiate(bytes, go.importObject));
  }
  void go.run(instance);
  const execFn = () => scope[execName] as ((t: string, i: Uint8Array, o: string) => { ok: boolean; data?: Uint8Array; mimeType?: string; metaJson?: string; error?: string }) | undefined;
  for (let i = 0; i < 200 && !execFn(); i++) await new Promise((r) => setTimeout(r, 10));
  const fn = execFn();
  if (!fn) throw new Error(`${execName} tidak terdaftar oleh modul wasm`);
  const framed = new Uint8Array(msg.payload[0]);
  const parts = splitPayloads(msg.payload[0]);
  void parts; void framed;
  // Dispatcher menerima payload ter-frame apa adanya (Go: bridge.SplitPayloads).
  const res = fn(msg.tool, new Uint8Array(msg.payload[0]), JSON.stringify(msg.options ?? {}));
  if (!res.ok) throw new Error(res.error ?? 'tool error');
  const data = res.data ?? new Uint8Array();
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  let meta: Record<string, unknown> | undefined;
  if (res.metaJson) { try { meta = JSON.parse(res.metaJson); } catch { /* meta opsional */ } }
  const name = (msg.options?.outputName as string) || `${msg.tool}.bin`;
  return [{ filename: name, mimeType: res.mimeType || 'application/octet-stream', buffer, meta }];
}

// ---------- JS (OffscreenCanvas) ops ----------
async function bitmap(bytes: Uint8Array): Promise<ImageBitmap> {
  return createImageBitmap(new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer]));
}
async function encode(canvas: OffscreenCanvas, type: string, quality?: number): Promise<ArrayBuffer> {
  const blob = await canvas.convertToBlob({ type, quality });
  return blob.arrayBuffer();
}
function canvasOf(w: number, h: number): [OffscreenCanvas, OffscreenCanvasRenderingContext2D] {
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('OffscreenCanvas 2d context unavailable');
  return [c, ctx];
}

async function runJs(msg: JobMessage): Promise<Out[]> {
  const parts = splitPayloads(msg.payload[0]);
  const o = msg.options ?? {};
  const fmt = (o.format as string) || 'image/png';
  // Registry memakai skala 10-100; convertToBlob mengharapkan 0-1.
  // Tanpa normalisasi ini slider kualitas tidak berpengaruh (>1 di-clamp).
  const quality = typeof o.quality === 'number' ? (o.quality > 1 ? o.quality / 100 : o.quality) : undefined;
  const ext = fmt === 'image/jpeg' ? 'jpg' : fmt === 'image/webp' ? 'webp' : fmt === 'image/avif' ? 'avif' : 'png';

  if (msg.tool === 'image-rotate') {
    const outs: Out[] = [];
    for (let idx = 0; idx < parts.length; idx++) {
      const bmp = await bitmap(parts[idx]);
      const angle = Number(o.angle ?? 90) % 360;
      const flipH = !!o.flipH; const flipV = !!o.flipV;
      // RETRO-14 sudut bebas: kanvas = kotak pembatas rotasi agar sudut
      // gambar tidak terpotong (cermin rotatedDims di lib retro14.ts;
      // worker klasik tanpa import, rumus kecil diduplikasi sadar).
      const rad = (Math.abs(angle) * Math.PI) / 180;
      const cos = Math.abs(Math.cos(rad)); const sin = Math.abs(Math.sin(rad));
      const outW = Math.max(1, Math.round(bmp.width * cos + bmp.height * sin));
      const outH = Math.max(1, Math.round(bmp.width * sin + bmp.height * cos));
      const [c, ctx] = canvasOf(outW, outH);
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
      bmp.close();
      outs.push({ filename: `rotated-${idx + 1}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: outW, height: outH } });
    }
    return outs;
  }

  if (msg.tool === 'image-resize-canvas' || msg.tool === 'image-convert' || msg.tool === 'image-compress-canvas') {
    const outs: Out[] = [];
    for (let idx = 0; idx < parts.length; idx++) {
      const bmp = await bitmap(parts[idx]);
      let w = bmp.width; let h = bmp.height;
      if (msg.tool === 'image-resize-canvas') {
        const tw = o.width as number | undefined; const th = o.height as number | undefined;
        const scale = o.scale as number | undefined;
        if (scale) { w = Math.max(1, Math.round(w * scale)); h = Math.max(1, Math.round(h * scale)); }
        else if (tw && th) { w = tw; h = th; }
        else if (tw) { h = Math.max(1, Math.round((h * tw) / w)); w = tw; }
        else if (th) { w = Math.max(1, Math.round((w * th) / h)); h = th; }
      }
      if (msg.tool === 'image-compress-canvas') {
        // Preset max-dimension (Wave F): cap sisi terpanjang,
        // tidak pernah memperbesar, rasio dipertahankan.
        const maks = Number(String(o.maxDimension ?? '').replace('maks-', '')) || 0;
        if (maks > 0 && Math.max(w, h) > maks) {
          const f = maks / Math.max(w, h);
          w = Math.max(1, Math.round(w * f));
          h = Math.max(1, Math.round(h * f));
        }
      }
      const [c, ctx] = canvasOf(w, h);
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      outs.push({ filename: `output-${idx + 1}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: w, height: h } });
    }
    return outs;
  }

  if (msg.tool === 'image-split') {
    const bmp = await bitmap(parts[0]);
    const rows = (o.rows as number) || 3; const cols = (o.cols as number) || 3;
    const outs: Out[] = [];
    const tw = Math.floor(bmp.width / cols); const th = Math.floor(bmp.height / rows);
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const [c, ctx] = canvasOf(tw, th);
      ctx.drawImage(bmp, col * tw, r * th, tw, th, 0, 0, tw, th);
      outs.push({ filename: `tile-${r + 1}-${col + 1}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality) });
    }
    bmp.close();
    return outs;
  }

  if (msg.tool === 'image-collage') {
    const bmps: ImageBitmap[] = [];
    for (const p of parts) bmps.push(await bitmap(p));
    const layout = (o.layout as string) || 'horizontal';
    const gap = (o.gap as number) ?? 8;
    const bg = (o.background as string) || '#ffffff';
    const targetH = (o.height as number) || 600;
    const targetW = (o.width as number) || 600;
    let W = 0; let H = 0;
    const sizes = bmps.map((b) => ({ w: b.width, h: b.height }));
    if (layout === 'horizontal') {
      const scaled = sizes.map((s) => ({ w: Math.round((s.w * targetH) / s.h), h: targetH }));
      W = scaled.reduce((a, s) => a + s.w, 0) + gap * (scaled.length - 1); H = targetH;
      const [c, ctx] = canvasOf(W, H);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      let x = 0;
      bmps.forEach((b, i) => { ctx.drawImage(b, x, 0, scaled[i].w, scaled[i].h); x += scaled[i].w + gap; b.close(); });
      return [{ filename: `collage.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: W, height: H } }];
    }
    if (layout === 'vertical') {
      const scaled = sizes.map((s) => ({ w: targetW, h: Math.round((s.h * targetW) / s.w) }));
      W = targetW; H = scaled.reduce((a, s) => a + s.h, 0) + gap * (scaled.length - 1);
      const [c, ctx] = canvasOf(W, H);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      let y = 0;
      bmps.forEach((b, i) => { ctx.drawImage(b, 0, y, scaled[i].w, scaled[i].h); y += scaled[i].h + gap; b.close(); });
      return [{ filename: `collage.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: W, height: H } }];
    }
    // grid: kolom sqrt, semua sel sama
    const cols = Math.ceil(Math.sqrt(bmps.length));
    const rows = Math.ceil(bmps.length / cols);
    const cell = targetW;
    W = cols * cell + gap * (cols - 1); H = rows * cell + gap * (rows - 1);
    const [c, ctx] = canvasOf(W, H);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    bmps.forEach((b, i) => {
      const x = (i % cols) * (cell + gap); const y = Math.floor(i / cols) * (cell + gap);
      const s = Math.max(cell / b.width, cell / b.height);
      const dw = b.width * s; const dh = b.height * s;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, cell, cell); ctx.clip();
      ctx.drawImage(b, x + (cell - dw) / 2, y + (cell - dh) / 2, dw, dh); ctx.restore();
      b.close();
    });
    return [{ filename: `collage.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: W, height: H } }];
  }

  if (msg.tool === 'image-bg-replace') {
    const outs: Out[] = [];
    const bg = (o.background as string) || '#ffffff';
    const gradient = o.gradient as [string, string] | undefined;
    for (let idx = 0; idx < parts.length; idx++) {
      const bmp = await bitmap(parts[idx]);
      const [c, ctx] = canvasOf(bmp.width, bmp.height);
      if (gradient) {
        const g = ctx.createLinearGradient(0, 0, c.width, c.height);
        g.addColorStop(0, gradient[0]); g.addColorStop(1, gradient[1]);
        ctx.fillStyle = g;
      } else ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0);
      bmp.close();
      outs.push({ filename: `bg-${idx + 1}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality) });
    }
    return outs;
  }

  if (msg.tool === 'image-sprite-pack') {
    const bmps: ImageBitmap[] = [];
    for (const p of parts) bmps.push(await bitmap(p));
    const padding = (o.padding as number) ?? 0;
    const W = bmps.reduce((a, b) => a + b.width + padding, -padding);
    const H = Math.max(...bmps.map((b) => b.height));
    const [c, ctx] = canvasOf(Math.max(1, W), Math.max(1, H));
    let x = 0; const atlas: Record<string, unknown> = {};
    bmps.forEach((b, i) => {
      ctx.drawImage(b, x, 0);
      atlas[`sprite-${i + 1}`] = { x, y: 0, w: b.width, h: b.height };
      x += b.width + padding; b.close();
    });
    return [
      { filename: `spritesheet.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality), meta: { width: W, height: H } },
      { filename: 'atlas.json', mimeType: 'application/json', buffer: new TextEncoder().encode(JSON.stringify(atlas, null, 2)).buffer as ArrayBuffer },
    ];
  }

  if (msg.tool === 'image-sprite-slice') {
    const bmp = await bitmap(parts[0]);
    const cellW = (o.cellWidth as number) || 64; const cellH = (o.cellHeight as number) || 64;
    const outs: Out[] = [];
    let n = 0;
    for (let y = 0; y + cellH <= bmp.height; y += cellH) for (let x = 0; x + cellW <= bmp.width; x += cellW) {
      const [c, ctx] = canvasOf(cellW, cellH);
      ctx.drawImage(bmp, x, y, cellW, cellH, 0, 0, cellW, cellH);
      n++;
      outs.push({ filename: `sprite-${n}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality) });
    }
    bmp.close();
    return outs;
  }

  if (msg.tool === 'image-watermark') {
    const outs: Out[] = [];
    const text = (o.text as string) || 'Watermark';
    const opacity = typeof o.opacity === 'number' ? o.opacity : 0.35;
    const position = (o.position as string) || 'bottom-right';
    const color = (o.color as string) || '#ffffff';
    const rel = typeof o.size === 'number' ? o.size : 4; // persen dari lebar
    const tile = !!o.tile;
    for (let idx = 0; idx < parts.length; idx++) {
      const bmp = await bitmap(parts[idx]);
      const [c, ctx] = canvasOf(bmp.width, bmp.height);
      ctx.drawImage(bmp, 0, 0);
      bmp.close();
      const px = Math.max(10, Math.round((bmp.width * rel) / 100));
      ctx.font = `600 ${px}px system-ui, sans-serif`;
      ctx.fillStyle = color;
      ctx.globalAlpha = opacity;
      const tw = ctx.measureText(text).width;
      const pad = px * 0.8;
      const drawAt = (x: number, y: number) => ctx.fillText(text, x, y);
      if (tile) {
        for (let y = px; y < c.height + px; y += px * 3) for (let x = 0; x < c.width; x += tw + px * 2) drawAt(x, y);
      } else {
        // Grid 3x3 (RETRO-2): nilai lama (bottom-right, center, dst.)
        // tetap valid; top-center/center-left/center-right/bottom-center baru.
        const x = position.endsWith('left') ? pad
          : position.endsWith('right') ? c.width - tw - pad
          : (c.width - tw) / 2;
        const y = position.startsWith('top') ? pad + px * 0.6
          : position.startsWith('bottom') ? c.height - pad
          : c.height / 2;
        drawAt(x, y);
      }
      ctx.globalAlpha = 1;
      outs.push({ filename: `watermark-${idx + 1}.${ext}`, mimeType: fmt, buffer: await encode(c, fmt, quality) });
    }
    return outs;
  }

  throw new Error(`unknown js tool: ${msg.tool}`);
}

scope.onmessage = async (event) => {
  const msg = event.data;
  const post = (m: unknown, t?: Transferable[]) => scope.postMessage(m, t);
  try {
    post({ jobId: msg.jobId, type: 'PROGRESS', percent: 10, stage: 'memulai' });
    let outputs: Out[];
    if (msg.engine === 'js') outputs = await runJs(msg);
    else if (msg.engine === 'tinygo') outputs = await runWasm(msg, '__imgLiteExec', '/wasm/wasm_exec_tinygo.js');
    else outputs = await runWasm(msg, '__imgProExec', '/wasm/wasm_exec_go.js');
    post({ jobId: msg.jobId, type: 'PROGRESS', percent: 90, stage: 'menyelesaikan' });
    post({ jobId: msg.jobId, type: 'DONE', outputs }, outputs.map((o) => o.buffer));
  } catch (err) {
    post({ jobId: msg.jobId, type: 'ERROR', code: 'TOOL_ERROR', message: err instanceof Error ? err.message : String(err) });
  }
};
