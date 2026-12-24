// WebMCP Fase 1: adapter tipis dua bentuk API + executor pilot 16 tool.
// Jalankan: node --test tests/webmcp-pilot.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectWebMcp, registerAgentTools } from '../src/lib/webmcp-adapter.ts';
import { PILOT_TOOLS, executePilotTool } from '../src/lib/webmcp-pilot.ts';

test('executor pilot: hasil benar lintas kelas teks + formulir', async () => {
  assert.equal((await executePilotTool('json-format', { text: '{"b":1,"a":2}', indent: '2' })).result,
    '{\n  "b": 1,\n  "a": 2\n}');
  assert.equal((await executePilotTool('case-converter', { text: 'halo dunia', mode: 'snake' })).result, 'halo_dunia');
  assert.equal((await executePilotTool('slug-generator', { text: 'Halo, Dunia Baru!' })).result, 'halo-dunia-baru');
  const wc = await executePilotTool('word-counter', { text: 'Satu dua tiga. Empat!' });
  assert.equal(wc.words, 4); assert.equal(wc.sentences, 2);
  assert.equal((await executePilotTool('remove-duplicate-lines', { text: 'b\na\nb' })).result, 'b\na');
  assert.equal((await executePilotTool('whitespace-cleaner', { text: '  a   b \n\n\n c  ' })).result, 'a b\nc');
  assert.equal((await executePilotTool('url-encoder', { text: 'a b&c', mode: 'encode' })).result, 'a%20b%26c');
  assert.equal((await executePilotTool('html-entities', { text: '<b>&', mode: 'encode' })).result, '&lt;b&gt;&amp;');
  assert.equal((await executePilotTool('base-encoder-decoder', { text: 'halo', mode: 'encode' })).result, 'aGFsbw==');
  assert.equal((await executePilotTool('percentage-calculator', { mode: 'percent_of', a: 15, b: 200 })).result, 30);
  assert.equal((await executePilotTool('margin-markup-calculator', { cost: 80000, marginPercent: 20 })).sellingPrice, 100000);
  assert.equal((await executePilotTool('aspect-ratio-calculator', { width: 1920, height: 1080, targetWidth: 1280 })).ratio, '16:9');
  assert.equal((await executePilotTool('px-to-rem-converter', { value: 32, mode: 'px_to_rem', rootPx: 16 })).result, 2);
  assert.equal((await executePilotTool('roman-numeral-converter', { text: '2026' })).result, 'MMXXVI');
  assert.equal((await executePilotTool('roman-numeral-converter', { text: 'MMXXVI' })).result, '2026');
  assert.equal((await executePilotTool('number-base-converter', { text: 'ff', fromBase: 16, toBase: 10 })).result, '255');
  assert.deepEqual(await executePilotTool('chmod-calculator', { owner: 'all', group: 'read_execute', others: 'read_execute' }),
    { octal: '755', symbolic: 'rwxr-xr-x' });
});

test('executor pilot: input tak tepercaya divalidasi + output berplafon', async () => {
  await assert.rejects(() => executePilotTool('json-format', { text: '{rusak' }), /JSON/);
  await assert.rejects(() => executePilotTool('case-converter', { text: 'x', mode: 'aneh' }));
  await assert.rejects(() => executePilotTool('word-counter', { text: 'x'.repeat(20001) }));
  await assert.rejects(() => executePilotTool('tidak-ada', {}));
  const big = await executePilotTool('case-converter', { text: 'a'.repeat(5000), mode: 'upper' });
  assert.equal(big.truncated, true);
  assert.ok(JSON.stringify(big).length <= 1600, `output ${JSON.stringify(big).length} > plafon`);
  assert.equal(PILOT_TOOLS.length, 16);
});

test('adapter: deteksi document.modelContext (Chrome trial) + registrasi datar', async () => {
  const registered = [];
  const fakeDoc = { modelContext: { registerTool: async (tool, opts) => { registered.push([tool, opts]); } } };
  assert.equal(detectWebMcp({ document: fakeDoc }).shape, 'document-model-context');
  const reg = await registerAgentTools(PILOT_TOOLS.slice(0, 1), {
    env: { document: fakeDoc }, locale: 'en',
    execute: async () => ({ result: 'ok', truncated: false, originalLength: 2 }),
  });
  assert.equal(reg.shape, 'document-model-context');
  assert.deepEqual(reg.names, ['format_json']);
  assert.equal(registered[0][0].name, 'format_json');
  assert.ok(registered[0][0].description.length <= 500);
  assert.equal(typeof registered[0][0].execute, 'function');
  assert.ok(registered[0][1].signal instanceof AbortSignal);
  reg.dispose();
});

test('adapter: deteksi window.toolManager (draf baru) bentuk bersarang', async () => {
  const registered = [];
  const fakeWin = { toolManager: { registerTool: async (tool) => { registered.push(tool); } } };
  assert.equal(detectWebMcp({ window: fakeWin }).shape, 'window-tool-manager');
  const reg = await registerAgentTools(PILOT_TOOLS.slice(0, 1), {
    env: { window: fakeWin }, locale: 'id',
    execute: async () => ({ result: 'ok', truncated: false, originalLength: 2 }),
  });
  assert.equal(registered[0].name, 'format_json');
  assert.ok(registered[0].naturalLanguageProperties.description.length <= 500);
  assert.equal(registered[0].naturalLanguageProperties.inputSchema.type, 'object');
  reg.dispose();
});

test('adapter: tanpa API diam saja; consequential wajib konfirmasi UI', async () => {
  assert.equal(detectWebMcp({}), null);
  const reg = await registerAgentTools(PILOT_TOOLS.slice(0, 1), { env: {}, locale: 'id', execute: async () => ({}) });
  assert.deepEqual(reg.names, []);

  const tools = [{ ...PILOT_TOOLS[0], annotations: { ...PILOT_TOOLS[0].annotations, consequentialHint: true } }];
  let captured;
  const fakeDoc = { modelContext: { registerTool: async (tool) => { captured = tool; } } };
  await registerAgentTools(tools, {
    env: { document: fakeDoc }, locale: 'id',
    execute: async () => ({ result: 'jalan' }),
    confirm: async () => false,
  });
  await assert.rejects(() => captured.execute({ text: '{}' }), /konfirmasi|confirm/i);
});
