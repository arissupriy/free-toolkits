import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeWithCaps } from '../src/lib/audio-pipeline/decode.ts';
import { RenderToken, renderSegmentChannels } from '../src/lib/audio-pipeline/render.ts';
import { probeWebCodecsExport, bufferToWavBlob } from '../src/lib/audio-pipeline/export.ts';
import { AUDIO_MAX_FILE_BYTES } from '../src/lib/audio-pipeline/caps.ts';

function fakeBuffer(duration, sr=44100, ch=2){
  const len = Math.floor(duration*sr);
  const data = Array.from({length:ch},()=>new Float32Array(len).fill(0.5));
  return { duration, sampleRate:sr, numberOfChannels:ch, length:len, getChannelData(c){return data[c];} };
}
describe('decode caps',()=>{
  it('101MB rejected before decode called', async()=>{
    let called=false;
    await assert.rejects(()=>decodeWithCaps(AUDIO_MAX_FILE_BYTES+1024*1024, async()=>{called=true; return fakeBuffer(1);}), /melebihi batas/);
    assert.equal(called,false);
  });
  it('21 min rejected after decode', async()=>{
    await assert.rejects(()=>decodeWithCaps(1000, async()=>fakeBuffer(21*60)), /melebihi batas.*menit/);
  });
  it('ok path returns buffer', async()=>{ const b=fakeBuffer(5); assert.equal(await decodeWithCaps(1000, async()=>b), b); });
});
describe('probe',()=>{
  it('opus only', async()=>{
    const ctor={ isConfigSupported: async(cfg)=>({supported: cfg.codec==='opus'}) };
    const r=await probeWebCodecsExport({sampleRate:44100, numberOfChannels:2}, ctor);
    assert.deepEqual(r.map(x=>x.id), ['opus']);
  });
  it('none -> []', async()=>{
    const ctor={ isConfigSupported: async()=>({supported:false}) };
    assert.deepEqual(await probeWebCodecsExport({sampleRate:44100, numberOfChannels:2}, ctor), []);
  });
  it('undefined ctor -> []', async()=>{ assert.deepEqual(await probeWebCodecsExport({sampleRate:44100, numberOfChannels:2}, undefined), []); });
});
describe('RenderToken',()=>{
  it('semantics',()=>{ const t=new RenderToken(); const a=t.begin(); assert.ok(t.isCurrent(a)); t.invalidate(); assert.ok(!t.isCurrent(a)); const b=t.begin(); assert.ok(t.isCurrent(b)); });
});
describe('render segment fade monotonic',()=>{
  it('fade-in monotonic',()=>{
    const src=fakeBuffer(2); // constant 0.5
    const r=renderSegmentChannels(src,{startSec:0,endSec:1,fadeInSec:0.5,fadeOutSec:0});
    const ch=r.getChannelData(0);
    for(let i=1;i<Math.floor(0.5*44100);i++) assert.ok(Math.abs(ch[i])>=Math.abs(ch[i-1])-1e-9, `not monotonic at ${i}`);
    // bit-exact middle
    assert.equal(ch[Math.floor(0.75*44100)], 0.5);
  });
  it('wav blob header', async()=>{
    const b=await bufferToWavBlob(fakeBuffer(0.1)).arrayBuffer();
    const v=new Uint8Array(b); assert.equal(String.fromCharCode(...v.slice(0,4)),'RIFF');
  });
});
