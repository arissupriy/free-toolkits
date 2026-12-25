// Studio Film fase 3 — ekspor proyek untuk render di mesin pengguna:
// 1) HyperFrames: HTML deterministik sesuai kontrak publiknya
//    (komposisi data-width/height/fps/duration, klip data-start/
//    data-duration/data-track-index dalam detik, tanpa jam dinding,
//    tanpa acak tak berbenih, aset lokal di assets/).
// 2) Remotion: proyek React/TS (Sequence from/durationInFrames,
//    interpolate untuk animasi masuk/keluar + keyframe).
//
// Keduanya best-effort jujur: komponen/efek yang tidak terpetakan
// persis dicatat di warnings + README ekspor, dan model proyek penuh
// ikut disertakan (project.json) agar tidak ada data yang hilang.
// Audio campuran disertakan sebagai assets/audio.wav oleh pemanggil
// (satu campuran PCM yang sama dengan ekspor video).

import {
  ASPECT_DIMENSIONS, allClips,
  type AudioProps, type FilmClip, type FilmProject,
} from './studio-film.ts';

export interface InterchangeExport {
  /** path -> isi teks (aset biner ditambahkan pemanggil). */
  files: Record<string, string>;
  warnings: string[];
}

const sec = (ms: number) => Math.round(ms) / 1000;
const esc = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const slugify = (s: string) => s.toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'studio-film';

function clipText(clip: FilmClip): string {
  const p = clip.props as { text?: string; placeholderLabel?: string };
  return p.text ?? p.placeholderLabel ?? clip.label;
}

function unmappedWarnings(project: FilmProject, target: 'hyperframes' | 'remotion'): string[] {
  const warnings: string[] = [];
  for (const { clip } of allClips(project)) {
    const fx = clip.effects ?? {};
    const heavy = (['grain', 'vignette', 'glow'] as const)
      .filter((k) => (fx[k] ?? 0) > 0.01);
    if (heavy.length) {
      warnings.push(`${clip.label}: efek ${heavy.join(', ')} tidak terpetakan persis di ${target} (best-effort).`);
    }
    if (clip.transitionIn?.kind === 'glitch' || clip.transitionOut?.kind === 'glitch') {
      warnings.push(`${clip.label}: transisi glitch didekati fade di ${target}.`);
    }
    if (clip.kind === 'waveform' || clip.kind === 'countdown' || clip.kind === 'progress') {
      warnings.push(`${clip.label}: komponen ${clip.kind} digambar ulang sederhana di ${target}, bukan piksel-identik.`);
    }
  }
  return warnings;
}

function assetFileName(project: FilmProject, assetId: string | null): string | null {
  if (!assetId) return null;
  const asset = project.assets.find((a) => a.id === assetId);
  if (!asset) return null;
  const safe = asset.name.replace(/[^A-Za-z0-9._-]+/g, '-');
  return `assets/${asset.id}-${safe}`;
}

/** Peta assetId -> path berkas di zip, untuk pemanggil menempel Blob. */
export function interchangeAssetPaths(project: FilmProject): Map<string, string> {
  const map = new Map<string, string>();
  for (const asset of project.assets) {
    const path = assetFileName(project, asset.id);
    if (path) map.set(asset.id, path);
  }
  return map;
}

// ---------------------------------------------------------------------
// HyperFrames
// ---------------------------------------------------------------------
export function hyperframesExport(project: FilmProject): InterchangeExport {
  const dims = ASPECT_DIMENSIONS[project.aspect];
  const warnings = unmappedWarnings(project, 'hyperframes');
  const trackIndex = new Map(project.tracks.map((t, i) => [t.id, i]));
  const clips = allClips(project)
    .filter(({ clip }) => clip.kind !== 'audio')
    .sort((a, b) => a.clip.z - b.clip.z);
  const clipHtml = clips.map(({ track, clip }) => {
    const f = clip.frames[project.aspect];
    const style = [
      'position:absolute',
      `left:${(f.x * 100).toFixed(3)}%`, `top:${(f.y * 100).toFixed(3)}%`,
      `width:${(f.w * 100).toFixed(3)}%`, `height:${(f.h * 100).toFixed(3)}%`,
      `z-index:${clip.z}`,
    ].join(';');
    const attrs = [
      `data-clip-id="${esc(clip.id)}"`,
      `data-kind="${clip.kind}"`,
      `data-start="${sec(clip.startMs)}"`,
      `data-duration="${sec(clip.durationMs)}"`,
      `data-track-index="${trackIndex.get(track.id) ?? 0}"`,
      clip.transitionIn ? `data-transition-in="${clip.transitionIn.kind}"` : '',
      clip.transitionOut ? `data-transition-out="${clip.transitionOut.kind}"` : '',
      clip.keyframes?.length
        ? `data-keyframes="${esc(JSON.stringify(clip.keyframes))}"` : '',
    ].filter(Boolean).join(' ');
    let inner: string;
    if (clip.kind === 'scene') {
      const p = clip.props as { gradient: [string, string] };
      inner = `<div style="width:100%;height:100%;background:linear-gradient(135deg,${p.gradient[0]},${p.gradient[1]})"></div>`;
    } else if (clip.kind === 'image') {
      const p = clip.props as { assetId: string | null; placeholderEmoji: string; placeholderLabel: string; gradient: [string, string] };
      const file = assetFileName(project, p.assetId);
      inner = file
        ? `<img src="${esc(file)}" alt="${esc(clip.label)}" style="width:100%;height:100%;object-fit:cover;border-radius:24px" />`
        : `<div style="width:100%;height:100%;display:grid;place-items:center;border-radius:24px;background:linear-gradient(135deg,${p.gradient[0]},${p.gradient[1]});color:#fff;font-size:48px">${esc(p.placeholderEmoji)} ${esc(p.placeholderLabel)}</div>`;
    } else {
      const p = clip.props as { color?: string; background?: string; fontSize?: number };
      const bg = p.background ? `background:${p.background};border-radius:999px;` : '';
      const size = p.fontSize ? Math.round(p.fontSize * dims.width) : 40;
      inner = `<div style="width:100%;height:100%;display:grid;place-items:center;text-align:center;${bg}color:${p.color ?? '#fff'};font-size:${size}px;font-weight:800;font-family:system-ui,sans-serif;padding:8px">${esc(clipText(clip))}</div>`;
    }
    return `    <div class="clip" ${attrs} style="${style}">${inner}</div>`;
  }).join('\n');
  const hasAudio = allClips(project).some(({ clip }) => clip.kind === 'audio');
  const audioHtml = hasAudio
    ? `\n    <audio data-start="0" data-duration="${sec(project.durationMs)}" data-track-index="${project.tracks.length}" src="assets/audio.wav"></audio>`
    : '';
  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${esc(project.title)} — Studio Film (HyperFrames)</title>
<style>
  body { margin: 0; background: #000; }
  #composition { position: relative; overflow: hidden; background: #000;
    width: ${dims.width}px; height: ${dims.height}px; }
  .clip { will-change: transform, opacity; }
</style>
</head>
<body>
  <!-- Komposisi deterministik Studio Film: waktu hanya fungsi seek,
       tanpa jam dinding / acak tak berbenih. Kontrak HyperFrames:
       data-start/data-duration (detik) + data-track-index per klip. -->
  <div id="composition" data-composition-id="${slugify(project.title)}"
       data-width="${dims.width}" data-height="${dims.height}"
       data-fps="${project.fps}" data-duration="${sec(project.durationMs)}">
${clipHtml}${audioHtml}
  </div>
<script>
  // Seek deterministik: tampilkan klip aktif + animasi masuk/keluar
  // sederhana dari data-start/data-duration. Renderer HyperFrames
  // men-seek timeline ini per frame; pratinjau browser memakai rAF.
  const clips = [...document.querySelectorAll('.clip')];
  function seek(t) {
    for (const el of clips) {
      const start = Number(el.dataset.start);
      const duration = Number(el.dataset.duration);
      const local = t - start;
      const active = local >= 0 && local <= duration;
      el.style.visibility = active ? 'visible' : 'hidden';
      if (!active) continue;
      const enter = Math.min(1, local / 0.6);
      const exit = Math.min(1, (duration - local) / 0.45);
      el.style.opacity = String(Math.max(0, Math.min(enter, exit)));
    }
  }
  window.__studioFilmSeek = seek;
  seek(0);
</script>
</body>
</html>
`;
  const readme = `# ${project.title} — ekspor HyperFrames (Studio Film)

Render di mesinmu sendiri (zero-upload; berkas ini dibuat lokal):

\`\`\`bash
npm install -g hyperframes   # atau npx hyperframes
npx hyperframes render . --output ${slugify(project.title)}.mp4
\`\`\`

Butuh Node >= 22.19 dan FFmpeg terpasang untuk renderer HyperFrames.
Komposisi: ${dims.width}x${dims.height}, ${project.fps} fps, ${sec(project.durationMs)} detik.
Klip memakai kontrak publik HyperFrames (data-start/data-duration/
data-track-index), aset lokal di \`assets/\`, audio campuran di
\`assets/audio.wav\`, model proyek penuh di \`project.json\`.

Best-effort jujur — tidak piksel-identik dengan pratinjau Studio Film:
${warnings.length ? warnings.map((w) => `- ${w}`).join('\n') : '- (tidak ada catatan)'}
`;
  return {
    files: {
      'index.html': html,
      'README.md': readme,
      'project.json': JSON.stringify(project, null, 2),
    },
    warnings,
  };
}

// ---------------------------------------------------------------------
// Remotion
// ---------------------------------------------------------------------
function remotionClipComponent(project: FilmProject): string {
  const dims = ASPECT_DIMENSIONS[project.aspect];
  const clips = allClips(project)
    .filter(({ clip }) => clip.kind !== 'audio')
    .sort((a, b) => a.clip.z - b.clip.z);
  const fps = project.fps;
  const blocks = clips.map(({ clip }) => {
    const from = Math.round((clip.startMs / 1000) * fps);
    const durationInFrames = Math.max(1, Math.round((clip.durationMs / 1000) * fps));
    const f = clip.frames[project.aspect];
    const enterFrames = Math.max(1, Math.round((clip.animation.enterMs / 1000) * fps));
    const kf = clip.keyframes?.length
      ? `\n  const kfScale = interpolate(frame, [${clip.keyframes.map((k) => Math.round((k.atMs / 1000) * fps)).join(', ')}], [${clip.keyframes.map((k) => k.scale).join(', ')}], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });`
      : '\n  const kfScale = 1;';
    let inner: string;
    if (clip.kind === 'scene') {
      const p = clip.props as { gradient: [string, string] };
      inner = `<AbsoluteFill style={{ background: 'linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})' }} />`;
    } else if (clip.kind === 'image') {
      const p = clip.props as { assetId: string | null; placeholderEmoji: string; placeholderLabel: string; gradient: [string, string] };
      const file = assetFileName(project, p.assetId);
      inner = file
        ? `<Img src={staticFile(${JSON.stringify(file.replace(/^assets\//, ''))})} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 24 }} />`
        : `<div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', borderRadius: 24, background: 'linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})', color: '#fff', fontSize: 48 }}>{${JSON.stringify(`${p.placeholderEmoji} ${p.placeholderLabel}`)}}</div>`;
    } else {
      const p = clip.props as { color?: string; background?: string; fontSize?: number };
      const size = p.fontSize ? Math.round(p.fontSize * dims.width) : 40;
      inner = `<div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', ${p.background ? `background: ${JSON.stringify(p.background)}, borderRadius: 999, ` : ''}color: ${JSON.stringify(p.color ?? '#ffffff')}, fontSize: ${size}, fontWeight: 800, fontFamily: 'system-ui, sans-serif', padding: 8 }}>{${JSON.stringify(clipText(clip))}}</div>`;
    }
    const name = `Clip_${clip.id.replace(/[^A-Za-z0-9]+/g, '_')}`;
    return `const ${name}: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, ${enterFrames}], [0, 1], { extrapolateRight: 'clamp' });${kf}
  return (
    <div style={{
      position: 'absolute',
      left: ${JSON.stringify(`${(f.x * 100).toFixed(3)}%`)},
      top: ${JSON.stringify(`${(f.y * 100).toFixed(3)}%`)},
      width: ${JSON.stringify(`${(f.w * 100).toFixed(3)}%`)},
      height: ${JSON.stringify(`${(f.h * 100).toFixed(3)}%`)},
      opacity: enter,
      transform: \`scale(\${kfScale})\`,
    }}>
      ${inner}
    </div>
  );
};`;
  }).join('\n\n');
  const sequences = clips.map(({ clip }) => {
    const from = Math.round((clip.startMs / 1000) * fps);
    const durationInFrames = Math.max(1, Math.round((clip.durationMs / 1000) * fps));
    const name = `Clip_${clip.id.replace(/[^A-Za-z0-9]+/g, '_')}`;
    return `      <Sequence from={${from}} durationInFrames={${durationInFrames}} name=${JSON.stringify(clip.label)}>\n        <${name} />\n      </Sequence>`;
  }).join('\n');
  const hasAudio = allClips(project).some(({ clip }) => clip.kind === 'audio');
  return `import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';

// Komposisi Studio Film "${project.title}" — deterministik dari nomor
// frame. Aset di public/ (audio campuran: public/audio.wav).
${blocks}

export const StudioFilm: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: '#000' }}>
${sequences}
${hasAudio ? "    <Audio src={staticFile('audio.wav')} />" : ''}
  </AbsoluteFill>
);
`;
}

export function remotionExport(project: FilmProject): InterchangeExport {
  const dims = ASPECT_DIMENSIONS[project.aspect];
  const warnings = unmappedWarnings(project, 'remotion');
  const durationInFrames = Math.max(1, Math.round((project.durationMs / 1000) * project.fps));
  const audioNote = (project.tracks.find((t) => t.kind === 'audio')?.clips ?? [])
    .map((clip) => {
      const p = clip.props as AudioProps;
      return p.source === 'procedural'
        ? `musik prosedural mood "${p.mood}" sudah dirender ke public/audio.wav`
        : `audio berkas "${clip.label}" sudah tercampur ke public/audio.wav`;
    }).join('; ');
  const files: Record<string, string> = {
    'package.json': JSON.stringify({
      name: slugify(project.title),
      private: true,
      scripts: {
        start: 'remotion studio src/index.ts',
        render: `remotion render src/index.ts StudioFilm out/${slugify(project.title)}.mp4`,
      },
      dependencies: {
        '@remotion/cli': '4.0.491',
        react: '19.0.0',
        'react-dom': '19.0.0',
        remotion: '4.0.491',
      },
      devDependencies: { '@types/react': '19.0.0', typescript: '5.7.0' },
    }, null, 2),
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        target: 'ES2022', module: 'ESNext', jsx: 'react-jsx',
        moduleResolution: 'bundler', strict: true, esModuleInterop: true,
        skipLibCheck: true, forceConsistentCasingInFileNames: true,
      },
      include: ['src'],
    }, null, 2),
    'src/index.ts': `import { registerRoot } from 'remotion';
import { RemotionRoot } from './Root';

registerRoot(RemotionRoot);
`,
    'src/Root.tsx': `import React from 'react';
import { Composition } from 'remotion';
import { StudioFilm } from './StudioFilm';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="StudioFilm"
    component={StudioFilm}
    durationInFrames={${durationInFrames}}
    fps={${project.fps}}
    width={${dims.width}}
    height={${dims.height}}
  />
);
`,
    'src/StudioFilm.tsx': remotionClipComponent(project),
    'project.json': JSON.stringify(project, null, 2),
    'README.md': `# ${project.title} — ekspor Remotion (Studio Film)

Render di mesinmu sendiri (zero-upload; proyek ini dibuat lokal):

\`\`\`bash
npm install
npm run render        # -> out/${slugify(project.title)}.mp4
npm start             # Remotion Studio untuk pratinjau/edit
\`\`\`

Komposisi: ${dims.width}x${dims.height}, ${project.fps} fps, ${durationInFrames} frame.
Setiap klip adalah \`<Sequence from durationInFrames>\` dengan
\`interpolate\` untuk animasi masuk dan skala keyframe. Aset gambar di
\`public/\`; ${audioNote || 'tanpa audio'}. Model proyek penuh di
\`project.json\`.

Catatan lisensi: Remotion berlisensi source-available khusus (gratis
untuk individu/tim kecil; lihat remotion.dev/license) — periksa
ketentuan yang berlaku untukmu sebelum render komersial.

Best-effort jujur — tidak piksel-identik dengan pratinjau Studio Film:
${warnings.length ? warnings.map((w) => `- ${w}`).join('\n') : '- (tidak ada catatan)'}
`,
  };
  return { files, warnings };
}
