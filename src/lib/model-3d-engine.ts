// Mesin render Viewer Model 3D — chunk LAZY terpisah.
// File ini HANYA dimuat dynamic import dari halaman tool
// viewer-model-3d saat contoh/model pertama dibuka; beranda dan
// katalog tidak pernah memuat three.js. three 0.187.0 (MIT) terpin
// exact; probe bundle (OrbitControls + GLTF/STL/OBJ/MTL loader +
// RoomEnvironment) diukur dari dist saat build dan dinyatakan di UI.
// Semua berkas dibaca lokal (ArrayBuffer/blob URL) — zero-upload,
// tanpa permintaan jaringan selain chunk ini sendiri (CSP 'self').
// Draco/KTX2/Meshopt sengaja TIDAK dibundel di v1 (decoder Draco
// saja ±250 KB mentah); model yang memakainya ditolak berpesan
// jelas lewat deteksi header di model-3d.ts.
import {
  ACESFilmicToneMapping, AnimationClip, AnimationMixer, Box3, Box3Helper,
  Clock, Color, CylinderGeometry, DirectionalLight, DoubleSide, GridHelper,
  Group, HemisphereLight, IcosahedronGeometry, LoadingManager, LoopRepeat,
  Mesh, MeshBasicMaterial, MeshNormalMaterial, MeshStandardMaterial,
  NumberKeyframeTrack, PMREMGenerator, PerspectiveCamera, PlaneGeometry,
  Scene, ShadowMaterial, SphereGeometry, TorusKnotGeometry, Vector3,
  WebGLRenderer,
} from 'three';
import type { AnimationAction, Material, Object3D, Texture } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  countGeometry, extOf, fitDistance, groupFiles, parseGlbInfo,
  parseGltfInfo, summarizeMeshes,
} from './model-3d';
import type { MeshInfo } from './model-3d';

export interface MaterialInfo { name: string; type: string }
export interface TextureInfo { name: string; size: string }
export interface AnimationInfo { name: string; duration: number }

export interface InspectorData {
  name: string;
  formatLabel: string;
  fileBytes: number;
  meshes: MeshInfo[];
  materials: MaterialInfo[];
  textures: TextureInfo[];
  animations: AnimationInfo[];
  bboxSize: [number, number, number];
  bboxCenter: [number, number, number];
  triangles: number;
  vertices: number;
  notes: string[];
}

export interface AnimState {
  clipIndex: number;
  playing: boolean;
  time: number;
  duration: number;
}

export type ViewMode = 'normal' | 'normals' | 'xray';

const FORMAT_LABEL: Record<string, string> = {
  glb: 'glTF biner (.glb)', gltf: 'glTF JSON (.gltf)',
  stl: 'STL', obj: 'Wavefront OBJ', contoh: 'Contoh prosedural (dibuat di kode)',
};
const FORMAT_LABEL_EN: Record<string, string> = {
  glb: 'Binary glTF (.glb)', gltf: 'glTF JSON (.gltf)',
  stl: 'STL', obj: 'Wavefront OBJ', contoh: 'Procedural sample (built in code)',
};

export class ModelViewer {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private controls: OrbitControls;
  private hemi = new HemisphereLight(0xffffff, 0x445566, 0.9);
  private sun = new DirectionalLight(0xffffff, 2.2);
  private grid: GridHelper | null = null;
  private ground: Mesh | null = null;
  private model: Object3D | null = null;
  private mixer: AnimationMixer | null = null;
  private actions: AnimationAction[] = [];
  private clips: AnimationClip[] = [];
  private clipIndex = 0;
  private playing = false;
  private clock = new Clock();
  private raf = 0;
  private visible = true;
  private blobUrls: string[] = [];
  private highlight: Box3Helper | null = null;
  private highlightTarget: Object3D | null = null;
  private meshObjects: Object3D[] = [];
  private mode: ViewMode = 'normal';
  private userMoved = false;
  private wireframe = false;
  private center = new Vector3();
  private radius = 1;
  private normalOverride = new MeshNormalMaterial({ flatShading: false });
  private xrayOverride = new MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.22,
    depthWrite: false, side: DoubleSide,
  });
  onAnim: ((s: AnimState) => void) | null = null;
  private get en(): boolean { return this.locale === 'en'; }
  private tr(id: string, enText: string): string { return this.en ? enText : id; }

  constructor(private canvas: HTMLCanvasElement, private locale: 'id' | 'en' = 'id') {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.camera = new PerspectiveCamera(45, 1, 0.01, 1000);
    this.camera.position.set(3.2, 2.2, 4.2);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.addEventListener('start', () => { this.userMoved = true; });
    this.controls.dampingFactor = 0.08;
    // Satu jari orbit, dua jari cubit-zoom + geser (bawaan OrbitControls).
    this.scene.background = new Color(0x11151c);
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.sun.position.set(4, 6, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(this.hemi, this.sun);
    new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true;
    }).observe(canvas);
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (!this.visible || document.hidden) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      if (this.mixer && this.playing) {
        this.mixer.update(dt);
        this.emitAnim();
      }
      this.controls.update();
      if (this.highlight && this.highlightTarget) {
        this.highlight.box.setFromObject(this.highlightTarget);
      }
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  resize(width: number, height: number) {
    if (width < 10 || height < 10) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Masuk/keluar layar penuh mengubah aspect: bingkai ulang selama
    // pengguna belum menggerakkan kamera sendiri.
    if (this.model && !this.userMoved) {
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      const dist = fitDistance(this.radius, this.camera.fov, this.camera.aspect);
      this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
      this.controls.update();
    }
  }

  // ---------- pemuatan model ----------

  private clearModel() {
    if (this.mixer) { this.mixer.stopAllAction(); this.mixer = null; }
    this.actions = []; this.clips = []; this.playing = false;
    if (this.highlight) { this.scene.remove(this.highlight); this.highlight = null; }
    this.highlightTarget = null;
    if (this.model) {
      this.scene.remove(this.model);
      const seenMat = new Set<Material>();
      const seenTex = new Set<Texture>();
      this.model.traverse((o) => {
        const mesh = o as Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m || seenMat.has(m)) continue;
            seenMat.add(m);
            for (const v of Object.values(m as unknown as Record<string, unknown>)) {
              const tex = v as Texture;
              if (tex && tex.isTexture && !seenTex.has(tex)) { seenTex.add(tex); tex.dispose(); }
            }
            m.dispose();
          }
        }
      });
      this.model = null;
    }
    for (const url of this.blobUrls) URL.revokeObjectURL(url);
    this.blobUrls = [];
    this.meshObjects = [];
  }

  private adoptModel(
    object: Object3D, clips: AnimationClip[],
    name: string, format: string, fileBytes: number, notes: string[],
  ): InspectorData {
    this.clearModel();
    this.model = object;
    this.scene.add(object);
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
    });
    // Bounding box + bingkai kamera + grid/bayangan mengikuti skala model.
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    this.center = box.getCenter(new Vector3());
    this.radius = Math.max(size.length() / 2, 1e-4);
    this.frameScene(box, size);
    this.resetView();
    // Animasi
    this.clips = clips;
    if (clips.length) {
      this.mixer = new AnimationMixer(object);
      this.actions = clips.map((clip) => {
        const action = this.mixer!.clipAction(clip);
        action.setLoop(LoopRepeat, Infinity);
        return action;
      });
      this.selectClip(0, true);
    }
    this.applyMode();
    return this.inspect(name, format, fileBytes, notes, size);
  }

  private frameScene(box: Box3, size: Vector3) {
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); }
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); }
    const span = Math.max(size.x, size.z, this.radius) * 2.4;
    this.grid = new GridHelper(span, 24, 0x3b82f6, 0x2a3444);
    this.grid.position.set(this.center.x, box.min.y, this.center.z);
    (this.grid.material as Material).transparent = true;
    (this.grid.material as Material).opacity = 0.5;
    this.ground = new Mesh(
      new PlaneGeometry(span * 1.6, span * 1.6),
      new ShadowMaterial({ opacity: 0.28 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(this.center.x, box.min.y - this.radius * 0.001, this.center.z);
    this.ground.receiveShadow = true;
    this.scene.add(this.grid, this.ground);
    const s = this.radius * 1.6;
    this.sun.position.set(this.center.x + s, this.center.y + s * 1.4, this.center.z + s * 0.7);
    this.sun.target.position.copy(this.center);
    this.sun.target.updateMatrixWorld();
    const cam = this.sun.shadow.camera;
    cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
    cam.near = 0.01; cam.far = s * 6;
    cam.updateProjectionMatrix();
  }

  private inspect(
    name: string, format: string, fileBytes: number, notes: string[], size: Vector3,
  ): InspectorData {
    const meshes: MeshInfo[] = [];
    const materials = new Map<string, MaterialInfo>();
    const textures = new Map<string, TextureInfo>();
    this.meshObjects = [];
    this.model!.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      this.meshObjects.push(mesh);
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      const counts = countGeometry(pos?.count ?? 0, geo.getIndex()?.count ?? null);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const matNames: string[] = [];
      for (const m of mats) {
        if (!m) continue;
        const label = m.name || this.tr('(tanpa nama)', '(unnamed)');
        matNames.push(label);
        const key = `${m.uuid}`;
        if (!materials.has(key)) materials.set(key, { name: label, type: m.type.replace('Mesh', '').replace('Material', '') || m.type });
        for (const [prop, v] of Object.entries(m as unknown as Record<string, unknown>)) {
          const tex = v as Texture;
          if (tex && tex.isTexture && !textures.has(tex.uuid)) {
            const img = tex.image as { width?: number; height?: number } | undefined;
            textures.set(tex.uuid, {
              name: tex.name || prop,
              size: img?.width ? `${img.width}×${img.height}` : '—',
            });
          }
        }
      }
      meshes.push({
        name: mesh.name || `mesh-${meshes.length + 1}`,
        material: matNames.join(', ') || '—',
        ...counts,
      });
    });
    const total = summarizeMeshes(meshes);
    return {
      name, formatLabel: (this.en ? FORMAT_LABEL_EN : FORMAT_LABEL)[format] ?? format, fileBytes,
      meshes, materials: [...materials.values()], textures: [...textures.values()],
      animations: this.clips.map((c) => ({ name: c.name || this.tr('(tanpa nama)', '(unnamed)'), duration: c.duration })),
      bboxSize: [size.x, size.y, size.z],
      bboxCenter: [this.center.x, this.center.y, this.center.z],
      triangles: total.triangles, vertices: total.vertices, notes,
    };
  }

  /** Contoh prosedural: simpul torus + cincin bola beranimasi, tanpa aset eksternal. */
  loadSample(): InspectorData {
    const group = new Group();
    group.name = 'contoh';
    const knot = new Mesh(
      new TorusKnotGeometry(0.72, 0.24, 220, 36),
      new MeshStandardMaterial({ name: this.tr('Simpul biru metalik', 'Metallic blue knot'), color: 0x2563eb, metalness: 0.55, roughness: 0.28 }),
    );
    knot.name = this.tr('simpul', 'knot');
    knot.position.y = 1.25;
    const core = new Mesh(
      new IcosahedronGeometry(0.34, 0),
      new MeshStandardMaterial({ name: this.tr('Inti amber', 'Amber core'), color: 0xf59e0b, metalness: 0.2, roughness: 0.35, flatShading: true }),
    );
    core.name = this.tr('inti', 'core');
    core.position.y = 1.25;
    const ring = new Group();
    ring.name = this.tr('cincin', 'ring');
    ring.position.y = 1.25;
    const ballGeo = new SphereGeometry(0.13, 32, 24);
    const colors = [0xf43f5e, 0x10b981, 0x8b5cf6, 0x06b6d4, 0xec4899, 0x84cc16, 0xf97316, 0x3b82f6];
    colors.forEach((color, i) => {
      const ball = new Mesh(ballGeo, new MeshStandardMaterial({
        name: `${this.tr('Bola', 'Ball')} ${i + 1}`, color, metalness: 0.35, roughness: 0.3,
      }));
      ball.name = `${this.tr('bola', 'ball')}-${i + 1}`;
      const a = (i / colors.length) * Math.PI * 2;
      ball.position.set(Math.cos(a) * 1.55, Math.sin(a * 2) * 0.18, Math.sin(a) * 1.55);
      ring.add(ball);
    });
    const pedestal = new Mesh(
      new CylinderGeometry(1.05, 1.25, 0.22, 48),
      new MeshStandardMaterial({ name: this.tr('Alas grafit', 'Graphite base'), color: 0x334155, metalness: 0.4, roughness: 0.5 }),
    );
    pedestal.name = this.tr('alas', 'base');
    pedestal.position.y = 0.11;
    group.add(knot, core, ring, pedestal);
    const clips = [
      new AnimationClip(this.tr('Cincin berputar + simpul melayang', 'Spinning ring + floating knot'), 8, [
        new NumberKeyframeTrack(`${ring.name}.rotation[y]`, [0, 8], [0, Math.PI * 2]),
        new NumberKeyframeTrack(`${knot.name}.position[y]`, [0, 2, 4, 6, 8], [1.25, 1.45, 1.25, 1.45, 1.25]),
        new NumberKeyframeTrack(`${knot.name}.rotation[x]`, [0, 8], [0, Math.PI * 2]),
      ]),
      new AnimationClip(this.tr('Inti berdenyut', 'Pulsing core'), 2.4, [
        new NumberKeyframeTrack(`${core.name}.scale[x]`, [0, 1.2, 2.4], [1, 1.35, 1]),
        new NumberKeyframeTrack(`${core.name}.scale[y]`, [0, 1.2, 2.4], [1, 1.35, 1]),
        new NumberKeyframeTrack(`${core.name}.scale[z]`, [0, 1.2, 2.4], [1, 1.35, 1]),
        new NumberKeyframeTrack(`${core.name}.rotation[y]`, [0, 2.4], [0, Math.PI * 2]),
      ]),
    ];
    return this.adoptModel(group, clips, this.tr('Contoh prosedural', 'Procedural sample'), 'contoh', 0, [
      this.tr(
        'Model contoh dibuat prosedural di kode (tanpa berkas aset) supaya panggung tidak kosong — jatuhkan modelmu untuk menggantinya.',
        'This sample model is built procedurally in code (no asset files) so the stage is not empty — drop your own model to replace it.',
      ),
    ]);
  }

  async loadFiles(files: File[]): Promise<InspectorData> {
    const grouped = groupFiles(files.map((f) => ({ name: f.name, size: f.size })), this.locale);
    if (!grouped.ok) throw new Error(grouped.error);
    const byName = new Map(files.map((f) => [f.name, f]));
    const main = byName.get(grouped.main.name)!;
    const companions = grouped.companions.map((c) => byName.get(c.name)!);
    const notes: string[] = [];
    const missing = new Set<string>();

    // Peta berkas pendamping -> blob URL; rujukan eksternal glTF/OBJ
    // (mis. scene.bin, tekstur.png) diselesaikan lokal dari jatuhan ini.
    const manager = new LoadingManager();
    const companionUrls = new Map<string, string>();
    for (const c of companions) {
      const url = URL.createObjectURL(c);
      this.blobUrls.push(url);
      companionUrls.set(c.name.toLowerCase(), url);
    }
    manager.setURLModifier((url) => {
      if (/^(blob:|data:)/.test(url)) return url;
      const base = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() ?? '').toLowerCase();
      const found = companionUrls.get(base);
      if (found) return found;
      missing.add(base || url);
      // Tekstur hilang -> piksel transparan agar model tetap tampil;
      // berkas data hilang -> blob kosong, loader akan gagal berpesan.
      if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(extOf(base))) {
        return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      }
      const empty = URL.createObjectURL(new Blob([]));
      this.blobUrls.push(empty);
      return empty;
    });

    const buffer = await main.arrayBuffer();
    let object: Object3D;
    let clips: AnimationClip[] = [];
    try {
      if (grouped.format === 'glb' || grouped.format === 'gltf') {
        const info = grouped.format === 'glb'
          ? parseGlbInfo(buffer, this.locale)
          : parseGltfInfo(new TextDecoder().decode(buffer), this.locale);
        if (!info) throw new Error(this.tr(`Berkas ${main.name} bukan ${grouped.format === 'glb' ? 'GLB' : 'glTF'} yang valid (header/JSON tidak terbaca).`, `File ${main.name} is not a valid ${grouped.format === 'glb' ? 'GLB' : 'glTF'} (header/JSON unreadable).`));
        if (info.unsupported.length) {
          throw new Error(this.tr(`Model ini memakai ${info.unsupported.join(' dan ')}, yang belum didukung viewer v1 (decoder-nya sengaja tidak dibundel demi ukuran chunk). Ekspor ulang tanpa kompresi tersebut — misalnya glTF/GLB standar dari Blender — lalu jatuhkan lagi.`, `This model uses ${info.unsupported.join(' and ')}, which viewer v1 does not support yet (the decoders are deliberately not bundled, to keep the chunk small). Re-export without that compression — for example a standard glTF/GLB from Blender — then drop it again.`));
        }
        const loader = new GLTFLoader(manager);
        const gltf = await loader.parseAsync(
          grouped.format === 'glb' ? buffer : new TextDecoder().decode(buffer), '',
        );
        object = gltf.scene;
        clips = gltf.animations ?? [];
        if (grouped.format === 'gltf' && !companions.length) {
          notes.push(this.tr('glTF JSON tanpa pendamping: bila model merujuk .bin/tekstur eksternal, jatuhkan berkas-berkas itu bersamaan. GLB satu berkas selalu paling aman.', 'glTF JSON without companions: if the model references an external .bin/textures, drop those files together with it. A single-file GLB is always safest.'));
        }
      } else if (grouped.format === 'stl') {
        const geometry = new STLLoader().parse(buffer);
        if (!geometry.getAttribute('position')?.count) {
          throw new Error(this.tr('STL ini tidak memuat segitiga yang terbaca (berkas kosong atau rusak).', 'This STL contains no readable triangles (empty or damaged file).'));
        }
        const mesh = new Mesh(geometry, new MeshStandardMaterial({
          name: this.tr('Material STL bawaan', 'Default STL material'), color: 0xb8c4ce, metalness: 0.15,
          roughness: 0.55, side: DoubleSide,
        }));
        mesh.name = main.name.replace(/\.stl$/i, '');
        object = mesh;
        notes.push(this.tr('STL hanya menyimpan geometri: tanpa material, tekstur, warna per-bagian, dan animasi — warna abu bawaan viewer yang dipakai. Satuan STL tidak dinyatakan di berkas; dimensi ditampilkan apa adanya.', 'STL stores geometry only: no materials, textures, per-part colors, or animation — the viewer default gray is used. STL units are not declared in the file; dimensions are shown as-is.'));
      } else {
        const text = new TextDecoder().decode(buffer);
        const loader = new OBJLoader(manager);
        const mtlFile = companions.find((c) => extOf(c.name) === 'mtl');
        if (mtlFile) {
          const creator = new MTLLoader(manager).parse(await mtlFile.text(), '');
          creator.preload();
          loader.setMaterials(creator);
        } else {
          notes.push(this.tr('OBJ tanpa berkas .mtl pendamping: material/warna/tekstur tidak tersedia, jadi warna bawaan viewer yang dipakai. Jatuhkan .obj + .mtl + teksturnya bersamaan untuk tampilan penuh.', 'OBJ without a companion .mtl file: materials/colors/textures are unavailable, so the viewer default color is used. Drop the .obj + .mtl + textures together for the full look.'));
        }
        object = loader.parse(text);
        object.traverse((o) => {
          const mesh = o as Mesh;
          if (mesh.isMesh) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) if (m) m.side = DoubleSide;
          }
        });
        notes.push(this.tr('OBJ tidak menyimpan animasi; satuan tidak dinyatakan di berkas sehingga dimensi ditampilkan apa adanya.', 'OBJ stores no animation; units are not declared in the file, so dimensions are shown as-is.'));
      }
    } catch (err) {
      if (missing.size) {
        throw new Error(this.tr(`Berkas pendamping yang dirujuk model tidak ikut dijatuhkan: ${[...missing].join(', ')}. Jatuhkan berkas utama bersama semua pendampingnya (.bin/.mtl/tekstur) sekaligus.`, `Companion files referenced by the model were not dropped with it: ${[...missing].join(', ')}. Drop the main file together with all its companions (.bin/.mtl/textures) at once.`));
      }
      throw err instanceof Error ? err : new Error(this.tr('Model gagal dibaca.', 'The model could not be read.'));
    }
    if (missing.size) {
      notes.push(this.tr(`Pendamping tidak ditemukan dan diganti kosong: ${[...missing].join(', ')}. Jatuhkan berkas itu bersama model untuk tampilan lengkap.`, `Companions not found and replaced with empty placeholders: ${[...missing].join(', ')}. Drop those files with the model for a complete view.`));
    }
    return this.adoptModel(object, clips, main.name, grouped.format, grouped.totalBytes, notes);
  }

  // ---------- tampilan & kontrol ----------

  resetView() {
    this.userMoved = false;
    const dist = fitDistance(this.radius, this.camera.fov, this.camera.aspect || 1);
    const dir = new Vector3(0.85, 0.55, 1).normalize();
    this.camera.position.copy(this.center).addScaledVector(dir, dist);
    this.camera.near = Math.max(dist / 1000, 1e-5);
    this.camera.far = dist * 100;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(this.center);
    this.controls.update();
  }

  zoomBy(factor: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.multiplyScalar(factor);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  orbitBy(dAzimuth: number, dPolar: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const radius = offset.length();
    let theta = Math.atan2(offset.x, offset.z) + dAzimuth;
    let phi = Math.acos(Math.min(1, Math.max(-1, offset.y / radius))) + dPolar;
    phi = Math.min(Math.PI - 0.05, Math.max(0.05, phi));
    theta = theta % (Math.PI * 2);
    this.camera.position.set(
      this.controls.target.x + radius * Math.sin(phi) * Math.sin(theta),
      this.controls.target.y + radius * Math.cos(phi),
      this.controls.target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    this.controls.update();
  }

  panBy(dx: number, dy: number) {
    const right = new Vector3().setFromMatrixColumn(this.camera.matrix, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrix, 1);
    const step = this.radius * 0.12;
    const delta = right.multiplyScalar(dx * step).add(up.multiplyScalar(dy * step));
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.update();
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
    this.controls.autoRotateSpeed = 1.6;
  }

  setMode(mode: ViewMode) {
    this.mode = mode;
    this.applyMode();
  }

  setWireframe(on: boolean) {
    this.wireframe = on;
    this.applyMode();
  }

  private applyMode() {
    this.scene.overrideMaterial = this.mode === 'normals' ? this.normalOverride
      : this.mode === 'xray' ? this.xrayOverride : null;
    this.normalOverride.wireframe = this.wireframe;
    this.xrayOverride.wireframe = this.wireframe;
    this.model?.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) if (m && 'wireframe' in m) (m as MeshStandardMaterial).wireframe = this.wireframe;
    });
  }

  setExposure(v: number) { this.renderer.toneMappingExposure = v; }
  setSunIntensity(v: number) { this.sun.intensity = v; }
  setHemiIntensity(v: number) { this.hemi.intensity = v; }
  setBackground(css: string) { (this.scene.background as Color).set(css); }
  setGridVisible(on: boolean) { if (this.grid) this.grid.visible = on; }
  setShadows(on: boolean) {
    this.renderer.shadowMap.enabled = on;
    if (this.ground) this.ground.visible = on;
    this.model?.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) if (m) m.needsUpdate = true;
      }
    });
  }

  highlightMesh(index: number | null) {
    if (this.highlight) { this.scene.remove(this.highlight); this.highlight = null; }
    this.highlightTarget = index === null ? null : this.meshObjects[index] ?? null;
    if (this.highlightTarget) {
      this.highlight = new Box3Helper(new Box3().setFromObject(this.highlightTarget), 0xf59e0b);
      this.scene.add(this.highlight);
    }
  }

  // ---------- animasi ----------

  private emitAnim() {
    const clip = this.clips[this.clipIndex];
    const action = this.actions[this.clipIndex];
    this.onAnim?.({
      clipIndex: this.clipIndex,
      playing: this.playing,
      time: action ? action.time % (clip?.duration || 1) : 0,
      duration: clip?.duration ?? 0,
    });
  }

  selectClip(index: number, autoplay = false) {
    if (!this.actions.length) return;
    this.actions.forEach((a) => a.stop());
    this.clipIndex = Math.min(Math.max(index, 0), this.actions.length - 1);
    const action = this.actions[this.clipIndex];
    action.reset();
    action.play();
    action.paused = !autoplay;
    this.playing = autoplay;
    this.mixer?.update(0);
    this.emitAnim();
  }

  setPlaying(on: boolean) {
    const action = this.actions[this.clipIndex];
    if (!action) return;
    action.paused = !on;
    this.playing = on;
    this.clock.getDelta();
    this.emitAnim();
  }

  scrubTo(time: number) {
    const action = this.actions[this.clipIndex];
    const clip = this.clips[this.clipIndex];
    if (!action || !clip) return;
    action.time = Math.min(Math.max(time, 0), clip.duration);
    this.mixer?.update(0);
    this.emitAnim();
  }

  // ---------- ekspor ----------

  screenshot(): Promise<Blob> {
    this.renderer.render(this.scene, this.camera);
    return new Promise((resolve, reject) => {
      this.canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(this.tr('Tangkapan layar gagal dibuat.', 'The screenshot could not be created.')));
      }, 'image/png');
    });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.clearModel();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
