// Mesin Studio 3D — chunk LAZY three.js 0.187.0 (MIT), hanya halaman
// studio-3d. Dokumen scene (studio-3d.ts) adalah sumber kebenaran;
// mesin ini membangun Object3D darinya, gizmo TransformControls,
// seleksi raycast, bahan PBR, lampu, render PNG/WebP, ekspor GLB.
// Boolean TIDAK di sini: Wasm Sculta jalan di workers/sculta-worker.ts.
// Semua berkas lokal (ArrayBuffer/blob URL) — zero-upload, CSP 'self'.
import {
  ACESFilmicToneMapping, AnimationClip, AnimationMixer, Box3, Box3Helper,
  BoxGeometry, BufferGeometry, CanvasTexture, Euler, Float32BufferAttribute,
  Quaternion, QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, DoubleSide, EquirectangularReflectionMapping,
  ExtrudeGeometry, GridHelper, Group, HemisphereLight, LatheGeometry,
  LoadingManager, Matrix4, Mesh, MeshBasicMaterial, MeshMatcapMaterial,
  MeshStandardMaterial, NeutralToneMapping, NoToneMapping, Path,
  PerspectiveCamera, Plane, PlaneGeometry, RingGeometry,
  PMREMGenerator, Raycaster, RepeatWrapping, Scene, ShadowMaterial, Shape,
  SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry,
  TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { Material, Object3D, Texture } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { groupFiles, parseGlbInfo, parseGltfInfo, unsupportedExtensions } from './model-3d';
import {
  applyPaintDab, applySculptDab, clampPrimitiveParams, computeMeshNormals,
  decimateTriangles, defaultEnvironment, envPresetById, glyphRuns,
  latheProfile, materialPresetById, MAX_SCULPT_TRIANGLES, meshAdjacency,
  motionDuration, normalizeView, partialMeshNormals, remeshMesh,
  roofProfile, sampleMotion, stairSteps, styleById, tubeCurvePoints,
  weldMesh,
} from './studio-3d';
import type {
  EnvPresetDef, HotspotDoc, MeshData, MotionState, ObjectDoc,
  ObjectMeshInfo, PaintToolId, PrimitiveKind, ProceduralTexture,
  SceneDoc, SculptBrushId,
} from './studio-3d';

export interface SurfaceHit {
  objectId: string;
  /** Titik permukaan koordinat lokal objek dokumen. */
  local: [number, number, number];
  /** Normal permukaan koordinat lokal (untuk redup penanda). */
  normal: [number, number, number];
}

export type GizmoMode = 'translate' | 'rotate' | 'scale';

export interface StudioCallbacks {
  onPick: (id: string | null) => void;
  /** Mode hotspot Fase 7: ketukan permukaan jadi titik hotspot. */
  onSurfacePick?: (hit: SurfaceHit | null) => void;
  onTransformLive: (id: string, pos: [number, number, number],
    rot: [number, number, number], scale: [number, number, number]) => void;
  onTransformCommit: () => void;
}

const DEG = Math.PI / 180;
const parametricKinds = new Set<PrimitiveKind>([
  'teks-3d', 'lathe', 'tube', 'kubus-bevel', 'tangga', 'atap', 'plakat',
]);

function primitiveGeometry(kind: PrimitiveKind) {
  switch (kind) {
    case 'bola': return new SphereGeometry(0.5, 40, 28);
    case 'silinder': return new CylinderGeometry(0.5, 0.5, 1, 40);
    case 'kerucut': return new ConeGeometry(0.5, 1, 40);
    case 'torus': return new TorusGeometry(0.38, 0.14, 20, 48);
    case 'kapsul': return new CapsuleGeometry(0.32, 0.5, 8, 24);
    case 'piramida': {
      const g = new ConeGeometry(0.72, 1, 4);
      g.rotateY(Math.PI / 4);
      return g;
    }
    case 'bidang': return new BoxGeometry(1, 1, 1);
    default: return new BoxGeometry(1, 1, 1);
  }
}

/**
 * Geometri primitif parametrik Fase 4 dari ObjectDoc.params (sudah
 * dijepit registry). Teks = ekstrusi run glif balok kode sendiri;
 * plakat = ekstrusi papan membulat dengan lubang lingkaran asli.
 */
function parametricObject(o: ObjectDoc): Object3D {
  const kind = o.primitive!;
  const v = clampPrimitiveParams(kind, o.params ?? {});
  const num = (id: string) => Number(v[id]);
  if (kind === 'teks-3d') {
    const { runs, width } = glyphRuns(String(v.teks));
    const shapes = runs.map((r) => {
      const shape = new Shape();
      const x = r.x - width / 2;
      const y = r.y - 3.5;
      shape.moveTo(x, y);
      shape.lineTo(x + r.w, y);
      shape.lineTo(x + r.w, y + 1);
      shape.lineTo(x, y + 1);
      shape.closePath();
      return shape;
    });
    const depth = num('kedalaman');
    const geo = shapes.length
      ? new ExtrudeGeometry(shapes, { depth, bevelEnabled: false })
      : new BoxGeometry(0.1, 0.1, depth);
    geo.translate(0, 0, -depth / 2);
    return new Mesh(geo);
  }
  if (kind === 'lathe') {
    const pts = latheProfile(String(v.profil), num('lengkung'))
      .map(([r, y]) => new Vector2(Math.max(0.001, r), y));
    return new Mesh(new LatheGeometry(pts, 44));
  }
  if (kind === 'tube') {
    const pts = tubeCurvePoints(String(v.bentuk), num('lilitan'))
      .map(([x, y, z]) => new Vector3(x, y, z));
    const curve = new CatmullRomCurve3(pts);
    return new Mesh(new TubeGeometry(curve, 96, num('radius'), 14, false));
  }
  if (kind === 'kubus-bevel') {
    return new Mesh(new RoundedBoxGeometry(1, 1, 1, 4, num('radius')));
  }
  if (kind === 'tangga') {
    const group = new Group();
    for (const step of stairSteps(num('anak'))) {
      const mesh = new Mesh(new BoxGeometry(step.w, step.h, step.d));
      mesh.position.set(step.x, step.y, step.z);
      group.add(mesh);
    }
    return group;
  }
  if (kind === 'atap') {
    const profile = roofProfile(num('kemiringan'));
    const shape = new Shape();
    shape.moveTo(profile[0][0], profile[0][1] - 0.45);
    shape.lineTo(profile[1][0], profile[1][1] - 0.45);
    shape.lineTo(profile[2][0], profile[2][1] - 0.45);
    shape.lineTo(0.68, -0.45);
    shape.lineTo(-0.68, -0.45);
    shape.closePath();
    const geo = new ExtrudeGeometry(shape, { depth: 1.4, bevelEnabled: false });
    geo.translate(0, 0, -0.7);
    return new Mesh(geo);
  }
  // plakat: papan 2,2 x 1,1 membulat + lubang asli di kiri-tengah.
  const w = 2.2; const h = 1.1; const r = Math.min(num('sudut'), h / 2 - 0.01);
  const shape = new Shape();
  const x0 = -w / 2; const y0 = -h / 2;
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x0 + w - r, y0); shape.absarc(x0 + w - r, y0 + r, r, -Math.PI / 2, 0);
  shape.lineTo(x0 + w, y0 + h - r); shape.absarc(x0 + w - r, y0 + h - r, r, 0, Math.PI / 2);
  shape.lineTo(x0 + r, y0 + h); shape.absarc(x0 + r, y0 + h - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(x0, y0 + r); shape.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5);
  const hole = new Path();
  hole.absarc(x0 + 0.32, 0, num('lubang') / 2, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const depth = num('ketebalan');
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 });
  geo.translate(0, 0, -depth / 2);
  return new Mesh(geo);
}

/**
 * Kasar/logam per-verteks Fase 9 lewat atribut aRough/aMetal + injeksi
 * chunk shader standar. Hanya tampilan studio/render: GLTFExporter
 * mengabaikan atribut asing, jadi GLB tetap jujur tanpa keduanya.
 */
function injectPaintPbr(mat: MeshStandardMaterial): void {
  if (mat.userData.paintPbr) return;
  mat.userData.paintPbr = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',
        '#include <common>\nattribute float aRough;\nattribute float aMetal;\nvarying vec2 vPaintRM;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvPaintRM = vec2(aRough, aMetal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPaintRM;')
      .replace('#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(vPaintRM.x, 0.0, 1.0);')
      .replace('#include <metalnessmap_fragment>',
        'float metalnessFactor = clamp(vPaintRM.y, 0.0, 1.0);');
  };
  mat.customProgramCacheKey = () => 'studio-paint-pbr';
}

export interface SculptSessionInfo {
  triangles: number; vertices: number; meshes: number;
  hasUv: boolean; paintedVerts: number; maskedVerts: number;
}

export interface SculptGestureResult {
  glb: ArrayBuffer; triangles: number; vertices: number;
  painted: boolean; base: [number, number, number];
  rough: Float32Array | null; metal: Float32Array | null;
}

export class StudioEngine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private orbit: OrbitControls;
  private gizmo: TransformControls;
  private root = new Group();
  private objects = new Map<string, Object3D>();
  private doc: SceneDoc | null = null;
  private selectedId: string | null = null;
  private highlight: Box3Helper | null = null;
  private hemi = new HemisphereLight(0xffffff, 0x445566, 0.9);
  private sun = new DirectionalLight(0xffffff, 2.2);
  private grid: GridHelper;
  private ground: Mesh;
  private raf = 0;
  private visible = true;
  private observer: IntersectionObserver;
  private textureUrls: string[] = [];
  private downAt: { x: number; y: number; t: number } | null = null;
  private pmrem: PMREMGenerator;
  private envCache = new Map<string, { bg: Texture; env: Texture }>();
  private hdrCache: { blob: Blob; bg: Texture; env: Texture } | null = null;
  private procTexCache = new Map<string, Texture>();
  private matcapCache = new Map<string, Texture>();
  /** Pratinjau belajar cahaya: pengali IBL sementara (null = ikuti dokumen). */
  private iblPreview: number | null = null;
  /** Clip animasi bawaan model impor per id objek (Fase 5). */
  private importedClips = new Map<string, AnimationClip[]>();
  private mixers = new Map<string, AnimationMixer>();
  private lastFrameAt = performance.now();
  /** Kamera sebelum gerak diterapkan, untuk dipulihkan persis. */
  private motionCamera: { pos: Vector3; target: Vector3 } | null = null;
  multiPick = false;
  /** Spark Fase 8: dimuat dinamis hanya bila scene berisi splat. */
  private spark: { renderer: Object3D & { dispose(): void };
    SplatMesh: new (opts: Record<string, unknown>) => Object3D & {
      opacity: number; initialized: Promise<unknown>;
      packedSplats?: { numSplats: number };
      splats?: { getNumSplats(): number };
      dispose(): void;
    } } | null = null;
  /** SplatMesh per id objek: dipakai ulang antar-rebuild dokumen. */
  private splatCache = new Map<string, { blob: Blob; mesh: Object3D & { opacity: number; dispose(): void } }>();
  /** Mode tambah hotspot: ketukan panggung = titik permukaan, bukan pilih. */
  hotspotMode = false;
  /** Mode sculpt/cat Fase 9: seret = kuas, bukan pilih/orbit satu jari. */
  sculptMode = false;
  private sculpt: {
    id: string; node: Object3D; mesh: Mesh; data: MeshData;
    normals: Float32Array;
    adjacency: { neighbors: number[][]; vertTris: number[][] };
    proxy: Mesh; diag: number; meshes: number; hasUv: boolean;
    baseColor: [number, number, number];
    lastDab: [number, number, number] | null;
    dragPlane: Plane | null; dragLast: Vector3 | null;
  } | null = null;
  private brushRing: Mesh | null = null;

  /**
   * Mode hotspot: gizmo + highlight dilepas agar ketukan permukaan di
   * mana pun (termasuk dekat pusat objek terpilih) jadi titik hotspot,
   * bukan drag transform. Keluar mode: seleksi dipulihkan.
   */
  setHotspotMode(on: boolean): void {
    this.hotspotMode = on;
    if (on) {
      this.gizmo.detach();
      if (this.highlight) this.highlight.visible = false;
    } else {
      this.applySelection();
    }
  }
  private tr(id: string, enText: string): string { return this.locale === 'en' ? enText : id; }

  constructor(private canvas: HTMLCanvasElement, private cb: StudioCallbacks, private locale: 'id' | 'en' = 'id') {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.camera = new PerspectiveCamera(45, 1, 0.01, 500);
    this.camera.position.set(4.6, 3.4, 6.2);
    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.target.set(0, 0.8, 0);
    this.gizmo = new TransformControls(this.camera, canvas);
    this.gizmo.setSize(1.15);
    this.gizmo.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !(e as unknown as { value: boolean }).value;
    });
    this.gizmo.addEventListener('objectChange', () => {
      const obj = this.selectedId ? this.objects.get(this.selectedId) : null;
      if (!obj || !this.selectedId) return;
      this.cb.onTransformLive(this.selectedId,
        [obj.position.x, obj.position.y, obj.position.z],
        [obj.rotation.x / DEG, obj.rotation.y / DEG, obj.rotation.z / DEG],
        [obj.scale.x, obj.scale.y, obj.scale.z]);
    });
    this.gizmo.addEventListener('mouseUp', () => this.cb.onTransformCommit());
    this.scene.add(this.gizmo.getHelper());
    this.pmrem = new PMREMGenerator(this.renderer);
    this.sun.position.set(5, 8, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -8; this.sun.shadow.camera.right = 8;
    this.sun.shadow.camera.top = 8; this.sun.shadow.camera.bottom = -8;
    this.grid = new GridHelper(12, 24, 0x64748b, 0x334155);
    this.grid.position.y = 0.001;
    this.ground = new Mesh(
      new PlaneGeometry(60, 60),
      new ShadowMaterial({ opacity: 0.28 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.hemi, this.sun, this.grid, this.ground, this.root);
    this.scene.background = new Color(0x11151c);

    canvas.addEventListener('pointerdown', (e) => {
      this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!this.downAt) return;
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y);
      const quick = performance.now() - this.downAt.t < 450;
      this.downAt = null;
      if (moved > 7 || !quick || this.gizmo.dragging || this.sculptMode) return;
      this.pick(e);
    });
    this.observer = new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true;
    });
    this.observer.observe(canvas);
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (!this.visible || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastFrameAt) / 1000);
      this.lastFrameAt = now;
      for (const mixer of this.mixers.values()) mixer.update(dt);
      this.orbit.update();
      if (this.highlight && this.selectedId) {
        const obj = this.objects.get(this.selectedId);
        if (obj?.userData.studioSplat || this.sculptMode || this.hotspotMode) {
          this.highlight.visible = false;
        } else if (obj) this.highlight.visible = true;
        if (obj) { this.highlight.box.setFromObject(obj); this.highlight.box.expandByScalar(0.03); }
      }
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.gizmo.dispose();
    this.orbit.dispose();
    this.clearRoot();
    for (const entry of this.splatCache.values()) entry.mesh.dispose();
    this.splatCache.clear();
    this.spark?.renderer.dispose();
    for (const t of this.envCache.values()) { t.bg.dispose(); t.env.dispose(); }
    if (this.hdrCache) { this.hdrCache.bg.dispose(); this.hdrCache.env.dispose(); }
    for (const t of this.procTexCache.values()) t.dispose();
    for (const t of this.matcapCache.values()) t.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }

  resize(width: number, height: number): void {
    if (width < 10 || height < 10) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private clearRoot(): void {
    this.gizmo.detach();
    if (this.highlight) { this.scene.remove(this.highlight); this.highlight = null; }
    const seenMat = new Set<Material>();
    const seenTex = new Set<Texture>();
    this.root.traverse((o) => {
      if (o.userData.studioSplat) return; // milik splatCache, bukan dibuang
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const all = [mesh.material, mesh.userData.studioOriginalMaterial].filter(Boolean);
      const mats = all.flatMap((m) => Array.isArray(m) ? m : [m]) as Material[];
      for (const m of mats) {
        if (!m || seenMat.has(m)) continue;
        seenMat.add(m);
        for (const v of Object.values(m as unknown as Record<string, unknown>)) {
          const tex = v as Texture;
          if (tex && tex.isTexture && !seenTex.has(tex)
            && ![...this.procTexCache.values(), ...this.matcapCache.values()].includes(tex)) {
            seenTex.add(tex); tex.dispose();
          }
        }
        m.dispose();
      }
    });
    this.root.clear();
    this.objects.clear();
    this.importedClips.clear();
    this.mixers.clear();
    this.motionCamera = null;
    for (const url of this.textureUrls) URL.revokeObjectURL(url);
    this.textureUrls = [];
  }

  /** Bangun ulang scene dari dokumen (sumber kebenaran). */
  async setDoc(doc: SceneDoc): Promise<void> {
    this.doc = doc;
    this.clearRoot();
    const splatIds = new Set(doc.objects.filter((o) => o.kind === 'splat').map((o) => o.id));
    for (const [id, entry] of this.splatCache) {
      if (!splatIds.has(id)) { entry.mesh.dispose(); this.splatCache.delete(id); }
    }
    await this.applyLook(doc);
    this.camera.fov = doc.fov;
    this.camera.updateProjectionMatrix();

    const built = new Map<string, Object3D>();
    for (const o of doc.objects) built.set(o.id, await this.buildObject(o));
    for (const o of doc.objects) {
      const obj = built.get(o.id)!;
      const parent = o.parentId ? built.get(o.parentId) : null;
      (parent ?? this.root).add(obj);
      this.objects.set(o.id, obj);
    }
    this.applyViewOverride();
    this.applySelection();
    for (const o of doc.objects) {
      if (o.clip) this.playImportedClip(o.id, o.clip);
    }
  }

  private async buildObject(o: ObjectDoc): Promise<Object3D> {
    let obj: Object3D;
    if (o.kind === 'splat' && o.splat?.blob) {
      obj = await this.buildSplat(o);
    } else if (o.kind === 'group') {
      obj = new Group();
    } else if (o.kind === 'primitive' && o.primitive) {
      obj = o.params !== undefined || parametricKinds.has(o.primitive)
        ? parametricObject(o)
        : new Mesh(primitiveGeometry(o.primitive));
    } else if (o.glb) {
      const gltf = await new GLTFLoader().parseAsync(o.glb.slice(0), '');
      obj = gltf.scene;
      if (gltf.animations.length) this.importedClips.set(o.id, gltf.animations);
    } else {
      obj = new Group();
    }
    obj.name = o.name;
    obj.userData.studioId = o.id;
    obj.position.set(...o.position);
    obj.rotation.set(o.rotation[0] * DEG, o.rotation[1] * DEG, o.rotation[2] * DEG);
    obj.scale.set(...o.scale);
    obj.visible = o.visible;
    if (o.kind !== 'splat') obj.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      // Extras GLB asing (mis. ekspor lama) bukan material sungguhan.
      delete mesh.userData.studioOriginalMaterial;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (o.material.custom !== false && o.kind !== 'group') {
        mesh.material = this.makeMaterial(o);
        const std = mesh.material as MeshStandardMaterial;
        // Warna verteks hasil cat Fase 9 (atau bawaan model) tampil apa adanya.
        if (mesh.geometry.attributes.color) std.vertexColors = true;
        const verts = mesh.geometry.attributes.position?.count ?? 0;
        if (o.sculpt?.rough && o.sculpt.metal
          && o.sculpt.rough.length === verts && o.sculpt.metal.length === verts) {
          mesh.geometry.setAttribute('aRough',
            new Float32BufferAttribute(o.sculpt.rough, 1));
          mesh.geometry.setAttribute('aMetal',
            new Float32BufferAttribute(o.sculpt.metal, 1));
          injectPaintPbr(std);
        }
      }
    });
    if (o.role === 'lubang') {
      obj.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as MeshStandardMaterial;
          if ('transparent' in std) { std.transparent = true; std.opacity = Math.min(std.opacity, 0.45); }
          if ('color' in std) std.color = new Color(0xef4444);
        }
      });
    }
    return obj;
  }

  /**
   * Splat Gaussian Fase 8 via Spark 2.4.0 (MIT, World Labs), chunk lazy
   * terpisah yang hanya dimuat saat splat pertama masuk scene.
   * fileBytes = berkas lokal pengguna, zero-upload. Worker Spark memakai
   * data: URL — pengecualian CSP per-path halaman studio saja (lihat
   * public/_headers). Splat hanya ditampilkan + transform + opasitas;
   * bukan mesh, tidak ikut ekspor GLB/STL.
   */
  private async buildSplat(o: ObjectDoc): Promise<Object3D> {
    const sp = o.splat!;
    const cached = this.splatCache.get(o.id);
    if (cached && cached.blob === sp.blob) {
      cached.mesh.opacity = sp.opacity;
      cached.mesh.removeFromParent();
      return cached.mesh;
    }
    if (cached) { cached.mesh.dispose(); this.splatCache.delete(o.id); }
    if (!this.spark) {
      const mod = await import('@sparkjsdev/spark');
      const renderer = new mod.SparkRenderer({ renderer: this.renderer });
      renderer.userData.studioSparkRenderer = true;
      this.scene.add(renderer);
      this.spark = { renderer, SplatMesh: mod.SplatMesh as never };
    }
    const fileType = sp.format === 'sog' ? 'pcsogszip' : sp.format;
    const mesh = new this.spark.SplatMesh({
      fileBytes: await sp.blob!.arrayBuffer(),
      fileType, fileName: sp.fileName, raycastable: false,
    });
    mesh.userData.studioSplat = true;
    mesh.opacity = sp.opacity;
    await mesh.initialized;
    sp.count = mesh.packedSplats?.numSplats ?? mesh.splats?.getNumSplats() ?? null;
    this.splatCache.set(o.id, { blob: sp.blob!, mesh });
    return mesh;
  }

  private makeMaterial(o: ObjectDoc): MeshStandardMaterial {
    const m = o.material;
    const mat = new MeshStandardMaterial({
      color: new Color(m.color),
      roughness: m.roughness,
      metalness: m.metalness,
      transparent: m.opacity < 1,
      opacity: m.opacity,
      emissive: new Color(m.emissive),
      emissiveIntensity: m.emissiveIntensity,
      side: DoubleSide,
    });
    const proc = !m.texture && m.presetId
      ? materialPresetById(m.presetId)?.texture : undefined;
    if (proc) mat.map = this.proceduralTexture(proc);
    if (m.texture) {
      const url = URL.createObjectURL(m.texture);
      this.textureUrls.push(url);
      new TextureLoader().load(url, (tex) => {
        tex.colorSpace = 'srgb';
        mat.map = tex;
        mat.needsUpdate = true;
      });
    }
    return mat;
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.applySolo();
    this.applySelection();
  }

  private applySelection(): void {
    if (this.highlight) { this.scene.remove(this.highlight); this.highlight = null; }
    this.gizmo.detach();
    if (!this.selectedId || !this.doc) return;
    const obj = this.objects.get(this.selectedId);
    const docObj = this.doc.objects.find((o) => o.id === this.selectedId);
    if (!obj || !docObj) return;
    const selBox = new Box3().setFromObject(obj);
    selBox.expandByScalar(0.03);
    this.highlight = new Box3Helper(selBox, 0x38bdf8);
    const hlMat = this.highlight.material as { depthTest: boolean; transparent: boolean };
    hlMat.depthTest = false;
    hlMat.transparent = true;
    this.highlight.renderOrder = 999;
    this.scene.add(this.highlight);
    if (this.hotspotMode) this.highlight.visible = false;
    if (!docObj.locked && !this.hotspotMode) this.gizmo.attach(obj);
  }

  private pick(e: PointerEvent): void {
    if (this.hotspotMode && this.cb.onSurfacePick) {
      this.cb.onSurfacePick(this.pickSurface(e.clientX, e.clientY));
      return;
    }
    this.cb.onPick(this.pickAt(e.clientX, e.clientY));
  }

  private raycastAt(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new Raycaster();
    ray.setFromCamera(pointer, this.camera);
    return ray.intersectObjects(this.root.children, true)
      .filter((h) => {
        let n: Object3D | null = h.object;
        while (n) { if (!n.visible) return false; n = n.parent; }
        return true;
      });
  }

  private docNodeOf(node: Object3D | null): Object3D | null {
    let n = node;
    while (n && !n.userData.studioId) n = n.parent;
    return n;
  }

  /** Id objek di titik layar (untuk menu konteks klik kanan). */
  pickAt(clientX: number, clientY: number): string | null {
    const hits = this.raycastAt(clientX, clientY);
    if (!hits.length) return null;
    return this.docNodeOf(hits[0].object)?.userData.studioId ?? null;
  }

  /**
   * Titik permukaan di titik layar (Fase 7 hotspot): id objek dokumen +
   * titik & normal dalam koordinat lokal objek itu, agar penanda ikut
   * saat objek digeser/diputar/diubah ukurannya.
   */
  pickSurface(clientX: number, clientY: number): SurfaceHit | null {
    const hits = this.raycastAt(clientX, clientY);
    if (!hits.length) return null;
    const hit = hits[0];
    const docNode = this.docNodeOf(hit.object);
    if (!docNode) return null;
    docNode.updateWorldMatrix(true, false);
    const local = docNode.worldToLocal(hit.point.clone());
    let normal = new Vector3(0, 1, 0);
    if (hit.face) {
      normal = hit.face.normal.clone()
        .transformDirection(hit.object.matrixWorld);
      // Arah dunia -> lokal dokumen (tanpa translasi, dinormalisasi).
      const inv = docNode.matrixWorld.clone().invert();
      normal.transformDirection(inv).normalize();
    }
    return {
      objectId: docNode.userData.studioId as string,
      local: [local.x, local.y, local.z],
      normal: [normal.x, normal.y, normal.z],
    };
  }

  /** Bounds dunia satu objek dokumen (dimensi hotspot Fase 7). */
  objectBounds(id: string): { min: [number, number, number]; max: [number, number, number] } | null {
    const obj = this.objects.get(id);
    if (!obj || obj.userData.studioSplat) return null;
    const box = new Box3().setFromObject(obj);
    if (box.isEmpty()) return null;
    return {
      min: [box.min.x, box.min.y, box.min.z],
      max: [box.max.x, box.max.y, box.max.z],
    };
  }

  /**
   * Proyeksi penanda hotspot ke piksel CSS relatif kanvas (Fase 7).
   * `ratio` opsional = rasio poster (lebar/tinggi) untuk posisi penanda
   * di paket presentasi; tanpa ratio memakai aspek panggung kini.
   * facing=false saat normal permukaan membelakangi kamera (diredukan).
   */
  projectHotspots(
    hotspots: Pick<HotspotDoc, 'objectId' | 'local' | 'normal'>[],
    ratio?: number,
  ): { x: number; y: number; xPct: number; yPct: number; visible: boolean; facing: boolean }[] {
    const rect = this.canvas.getBoundingClientRect();
    const prevAspect = this.camera.aspect;
    if (ratio) {
      this.camera.aspect = ratio;
      this.camera.updateProjectionMatrix();
    }
    this.root.updateMatrixWorld(true);
    const camPos = this.camera.position;
    const out = hotspots.map((h) => {
      const obj = this.objects.get(h.objectId);
      if (!obj || !obj.visible) {
        return { x: 0, y: 0, xPct: 50, yPct: 50, visible: false, facing: false };
      }
      const world = obj.localToWorld(new Vector3(...h.local));
      let facing = true;
      if (h.normal) {
        const n = new Vector3(...h.normal).transformDirection(obj.matrixWorld);
        facing = n.dot(camPos.clone().sub(world).normalize()) > -0.05;
      }
      const projected = world.clone().project(this.camera);
      const xPct = (projected.x * 0.5 + 0.5) * 100;
      const yPct = (-projected.y * 0.5 + 0.5) * 100;
      return {
        x: (xPct / 100) * rect.width,
        y: (yPct / 100) * rect.height,
        xPct, yPct,
        visible: projected.z < 1 && xPct > -5 && xPct < 105 && yPct > -5 && yPct < 105,
        facing,
      };
    });
    if (ratio) {
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
    }
    return out;
  }

  /** Jarak kamera ke target orbit (bukti dolly zoom benar-benar bergerak). */
  cameraDistance(): number {
    return this.camera.position.distanceTo(this.orbit.target);
  }

  setGizmoMode(mode: GizmoMode): void { this.gizmo.setMode(mode); }
  setGizmoSpace(space: 'world' | 'local'): void { this.gizmo.setSpace(space); }
  setSnap(on: boolean): void {
    this.gizmo.setTranslationSnap(on ? 0.25 : null);
    this.gizmo.setRotationSnap(on ? 15 * DEG : null);
    this.gizmo.setScaleSnap(on ? 0.1 : null);
  }

  orbitBy(dAzimuth: number, dPolar: number): void {
    const offset = this.camera.position.clone().sub(this.orbit.target);
    const r = offset.length();
    const theta = Math.atan2(offset.x, offset.z) + dAzimuth;
    let phi = Math.acos(Math.min(1, Math.max(-1, offset.y / r))) + dPolar;
    phi = Math.min(Math.PI - 0.05, Math.max(0.05, phi));
    this.camera.position.set(
      this.orbit.target.x + r * Math.sin(phi) * Math.sin(theta),
      this.orbit.target.y + r * Math.cos(phi),
      this.orbit.target.z + r * Math.sin(phi) * Math.cos(theta),
    );
    this.orbit.update();
  }

  zoomBy(factor: number): void {
    const offset = this.camera.position.clone().sub(this.orbit.target);
    offset.multiplyScalar(factor);
    if (offset.length() < 0.4 || offset.length() > 120) return;
    this.camera.position.copy(this.orbit.target).add(offset);
    this.orbit.update();
  }

  /** Jarak pas agar bola pembatas scene muat di FOV vertikal/horizontal. */
  private fitDistance(radius: number): number {
    const vFov = this.camera.fov * DEG;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(this.camera.aspect, 0.2));
    return (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 1.02;
  }

  frameAll(): void {
    const box = new Box3();
    for (const child of this.root.children) {
      if (!child.userData.studioSplat) box.expandByObject(child);
    }
    if (box.isEmpty()) { this.orbit.target.set(0, 0.8, 0); return; }
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const radius = Math.max((size.length() / 2) * 0.82, 0.5);
    this.orbit.target.copy(center);
    const dir = this.camera.position.clone().sub(center).normalize();
    if (dir.lengthSq() < 0.5) dir.set(1, 0.7, 1).normalize();
    this.camera.position.copy(center).addScaledVector(dir, this.fitDistance(radius));
    this.orbit.update();
  }

  cameraPreset(name: 'depan' | 'samping' | 'atas' | 'isometrik'): void {
    const box = new Box3().setFromObject(this.root);
    const center = box.isEmpty() ? new Vector3(0, 0.8, 0) : box.getCenter(new Vector3());
    const size = box.isEmpty() ? new Vector3(2, 2, 2) : box.getSize(new Vector3());
    const dist = this.fitDistance(Math.max((size.length() / 2) * 0.82, 1));
    const dirs = {
      depan: new Vector3(0, 0.25, 1), samping: new Vector3(1, 0.25, 0),
      atas: new Vector3(0, 1, 0.12), isometrik: new Vector3(1, 0.75, 1),
    };
    this.orbit.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dirs[name].normalize(), dist);
    this.orbit.update();
  }

  /** Selisih Y agar dasar objek menyentuh lantai y=0. */
  floorDelta(id: string): number {
    const obj = this.objects.get(id);
    if (!obj) return 0;
    const box = new Box3().setFromObject(obj);
    return box.isEmpty() ? 0 : -box.min.y;
  }

  stats(): { objects: number; triangles: number } {
    let triangles = 0;
    this.root.traverse((o) => {
      if (o.userData.studioSplat) return;
      const mesh = o as Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const g = mesh.geometry;
      const count = g.index ? g.index.count : g.attributes.position?.count ?? 0;
      triangles += Math.floor(count / 3);
    });
    return { objects: this.doc?.objects.length ?? 0, triangles };
  }

  /**
   * Ukur mesh nyata per objek dokumen untuk analyzer Fase 6: segitiga,
   * verteks, mesh/draw call perkiraan, tekstur unik, normal, segitiga
   * degenerate, watertight (tepi manifold: tiap tepi dipakai tepat dua
   * segitiga sesudah verteks seposisi dilas), dan bounds dunia.
   * Di atas batas ukur segitiga per objek, watertight = 'tidak-terukur'
   * (jujur, tidak diklaim baik) agar HP tidak membeku mengukur.
   */
  analyze(): ObjectMeshInfo[] {
    const MAX_MEASURE_TRIANGLES = 200000;
    const seenTextures = new Set<Texture>();
    const out: ObjectMeshInfo[] = [];
    if (!this.doc) return out;
    this.root.updateMatrixWorld(true);
    for (const docObj of this.doc.objects) {
      if (docObj.kind === 'splat') continue; // bukan mesh, tidak diukur
      const obj = this.objects.get(docObj.id);
      const info: ObjectMeshInfo = {
        id: docObj.id, triangles: 0, vertices: 0, meshes: 0, drawCalls: 0,
        textureCount: 0, textureBytes: 0, maxTextureDim: 0, hasNormals: true,
        degenerateTriangles: 0, watertight: 'ya', openEdges: 0, bounds: null,
      };
      if (!obj) { info.watertight = 'tidak-terukur'; out.push(info); continue; }
      const meshes: Mesh[] = [];
      const walk = (node: Object3D, isSelf: boolean) => {
        if (!isSelf && node.userData.studioId && node.userData.studioId !== docObj.id) return; // objek dokumen bersarang dihitung sendiri
        const mesh = node as Mesh;
        if (mesh.isMesh) meshes.push(mesh);
        for (const child of node.children) walk(child, false);
      };
      walk(obj, true);
      let measuredTriangles = 0;
      let unmeasured = false;
      for (const mesh of meshes) {
        const g = mesh.geometry;
        const pos = g.attributes.position;
        if (!pos) continue;
        const triCount = Math.floor((g.index ? g.index.count : pos.count) / 3);
        info.triangles += triCount;
        info.vertices += pos.count;
        info.meshes += 1;
        info.drawCalls += 1;
        if (!g.attributes.normal) info.hasNormals = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as MeshStandardMaterial;
          for (const tex of [std.map, std.normalMap, std.roughnessMap,
            std.metalnessMap, std.emissiveMap, std.aoMap, std.alphaMap, std.bumpMap]) {
            if (!tex || seenTextures.has(tex)) continue;
            seenTextures.add(tex);
            const img = tex.image as { width?: number; height?: number } | undefined;
            const w = img?.width ?? 0;
            const h = img?.height ?? 0;
            if (w > 0 && h > 0) {
              info.textureCount += 1;
              info.textureBytes += w * h * 4;
              info.maxTextureDim = Math.max(info.maxTextureDim, w, h);
            }
          }
        }
        if (measuredTriangles + triCount > MAX_MEASURE_TRIANGLES) {
          unmeasured = true;
          continue;
        }
        measuredTriangles += triCount;
        // Las verteks seposisi (kuantisasi relatif ukuran geometri), lalu
        // hitung pemakaian tiap tepi tak berarah + segitiga degenerate.
        if (!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox!;
        const diag = Math.hypot(
          bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1;
        const quant = diag / 100000;
        const weld = new Map<string, number>();
        const welded = new Int32Array(pos.count);
        for (let v = 0; v < pos.count; v++) {
          const key = `${Math.round(pos.getX(v) / quant)},${Math.round(pos.getY(v) / quant)},${Math.round(pos.getZ(v) / quant)}`;
          let id = weld.get(key);
          if (id === undefined) { id = weld.size; weld.set(key, id); }
          welded[v] = id;
        }
        const edgeUse = new Map<string, number>();
        const at = (t: number, c: number) => (g.index ? g.index.getX(t * 3 + c) : t * 3 + c);
        const epsCross = diag * diag * 1e-12;
        for (let t = 0; t < triCount; t++) {
          const ia = at(t, 0); const ib = at(t, 1); const ic = at(t, 2);
          const ax = pos.getX(ia); const ay = pos.getY(ia); const az = pos.getZ(ia);
          const ux = pos.getX(ib) - ax; const uy = pos.getY(ib) - ay; const uz = pos.getZ(ib) - az;
          const vx = pos.getX(ic) - ax; const vy = pos.getY(ic) - ay; const vz = pos.getZ(ic) - az;
          const cx = uy * vz - uz * vy; const cy = uz * vx - ux * vz; const cz = ux * vy - uy * vx;
          if (Math.hypot(cx, cy, cz) <= epsCross) info.degenerateTriangles += 1;
          const w = [welded[ia], welded[ib], welded[ic]];
          for (let e = 0; e < 3; e++) {
            const a = w[e]; const b2 = w[(e + 1) % 3];
            if (a === b2) continue;
            const key = a < b2 ? `${a}_${b2}` : `${b2}_${a}`;
            edgeUse.set(key, (edgeUse.get(key) ?? 0) + 1);
          }
        }
        for (const count of edgeUse.values()) {
          if (count !== 2) info.openEdges += 1;
        }
      }
      if (!meshes.length) info.watertight = 'tidak-terukur';
      else if (info.openEdges > 0) info.watertight = 'tidak';
      else if (unmeasured) info.watertight = 'tidak-terukur';
      const box = new Box3().setFromObject(obj);
      if (!box.isEmpty()) {
        info.bounds = {
          min: [box.min.x, box.min.y, box.min.z],
          max: [box.max.x, box.max.y, box.max.z],
        };
      }
      out.push(info);
    }
    return out;
  }

  /**
   * Reduksi segitiga satu objek impor/boolean (Fase 6): clustering
   * verteks murni per mesh, normal dihitung ulang, UV/peta tekstur
   * dilepas (dinyatakan di pratinjau UI), hasil GLB lokal tanpa
   * transform dokumen (transform tetap milik ObjectDoc). Skinned/morph
   * ditolak berpesan — bukan dihancurkan diam-diam.
   */
  async decimateObject(id: string, targetRatio = 0.5): Promise<{
    glb: ArrayBuffer; before: number; after: number;
  }> {
    return this.withOriginalMaterials(async () => {
      const obj = this.objects.get(id);
      if (!obj) throw new Error(this.tr('Objek tidak ditemukan di panggung.', 'Object not found on the stage.'));
      const clone = obj.clone(true);
      this.stripExportUserData(clone);
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.scale.set(1, 1, 1);
      clone.visible = true;
      // Buang subpohon objek dokumen bersarang: mereka objek sendiri.
      const prune = (node: Object3D) => {
        for (const child of [...node.children]) {
          if (child.userData.studioId && child.userData.studioId !== id) node.remove(child);
          else prune(child);
        }
      };
      prune(clone);
      let before = 0;
      let after = 0;
      const meshes: Mesh[] = [];
      clone.traverse((node) => {
        const mesh = node as Mesh;
        if (mesh.isMesh) { mesh.visible = true; meshes.push(mesh); }
      });
      for (const mesh of meshes) {
        if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh
          || mesh.geometry.morphAttributes.position?.length) {
          throw new Error(this.tr(
            'Objek ini memakai skinning/morph — reduksi segitiga studio belum aman untuknya, jadi tidak diubah.',
            'This object uses skinning/morphs — studio triangle reduction is not safe for it yet, so it was left unchanged.'));
        }
        const g = mesh.geometry;
        const pos = g.attributes.position;
        if (!pos) continue;
        const result = decimateTriangles(
          pos.array as ArrayLike<number>,
          g.index ? (g.index.array as ArrayLike<number>) : null,
          targetRatio);
        before += result.before;
        after += result.after;
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(result.positions, 3));
        geo.setIndex([...result.index]);
        geo.computeVertexNormals();
        mesh.geometry = geo;
        // Geometri baru tanpa grup: satu bahan pertama, peta tekstur lepas.
        const first = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material)
          .clone() as MeshStandardMaterial;
        first.map = null; first.normalMap = null; first.roughnessMap = null;
        first.metalnessMap = null; first.emissiveMap = null; first.aoMap = null;
        first.alphaMap = null; first.bumpMap = null;
        first.needsUpdate = true;
        mesh.material = first;
      }
      if (!before || after >= before) {
        throw new Error(this.tr(
          'Reduksi tidak mengurangi segitiga objek ini secara berarti — tidak diubah.',
          'Reduction did not meaningfully lower this object’s triangles — left unchanged.'));
      }
      const wrap = new Group();
      wrap.add(clone);
      const glb = await new GLTFExporter().parseAsync(wrap, { binary: true }) as ArrayBuffer;
      return { glb, before, after };
    });
  }

  /** Impor berkas model -> GLB ternormalisasi untuk dokumen scene. */
  async importFiles(files: File[]): Promise<{ glb: ArrayBuffer; name: string; notes: string[]; clips: { name: string; duration: number }[] }> {
    const grouped = groupFiles(files, this.locale);
    if (!grouped.ok) throw new Error(grouped.error);
    const main = files.find((f) => f.name === grouped.main.name)!;
    const companions = files.filter((f) => f !== main);
    const notes: string[] = [];
    let importedAnimations: AnimationClip[] = [];
    let object: Object3D;
    if (grouped.format === 'glb' || grouped.format === 'gltf') {
      const buffer = await main.arrayBuffer();
      const info = grouped.format === 'glb'
        ? parseGlbInfo(buffer, this.locale)
        : parseGltfInfo(new TextDecoder().decode(buffer), this.locale);
      const bad = info ? unsupportedExtensions([...info.extensionsUsed, ...info.extensionsRequired], this.locale) : [];
      if (bad.length) {
        throw new Error(this.tr(`Model memakai ${bad.join(', ')} yang belum didukung studio. Ekspor ulang tanpa kompresi itu, lalu impor lagi.`, `The model uses ${bad.join(', ')}, which the studio does not support yet. Re-export without that compression, then import again.`));
      }
      const urls = new Map<string, string>();
      for (const c of companions) urls.set(c.name.toLowerCase(), URL.createObjectURL(c));
      const manager = new LoadingManager();
      manager.setURLModifier((url) => {
        const base = decodeURIComponent(url.split('/').pop() ?? '').toLowerCase();
        return urls.get(base) ?? url;
      });
      try {
        const gltf = grouped.format === 'glb'
          ? await new GLTFLoader(manager).parseAsync(buffer, '')
          : await new GLTFLoader(manager).parseAsync(new TextDecoder().decode(buffer), '');
        object = gltf.scene;
        importedAnimations = gltf.animations;
        if (gltf.animations.length) notes.push(this.tr(
          `Model membawa ${gltf.animations.length} clip animasi — dipertahankan; pilih dan mainkan di tab Gerak.`,
          `The model carries ${gltf.animations.length} animation clip(s) — preserved; pick and play them in the Motion tab.`));
      } finally {
        for (const url of urls.values()) URL.revokeObjectURL(url);
      }
    } else if (grouped.format === 'stl') {
      const geometry = new STLLoader().parse(await main.arrayBuffer());
      geometry.computeVertexNormals();
      object = new Mesh(geometry, new MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.55 }));
      notes.push(this.tr('STL tidak membawa warna/bahan; bahan studio bisa diterapkan sesudah impor.', 'STL carries no colors/materials; studio materials can be applied after import.'));
    } else {
      const text = await main.text();
      const mtlFile = companions.find((f) => f.name.toLowerCase().endsWith('.mtl'));
      const loader = new OBJLoader();
      if (mtlFile) {
        const urls = new Map<string, string>();
        for (const c of companions) urls.set(c.name.toLowerCase(), URL.createObjectURL(c));
        const manager = new LoadingManager();
        manager.setURLModifier((url) => {
          const base = decodeURIComponent(url.split('/').pop() ?? '').toLowerCase();
          return urls.get(base) ?? url;
        });
        const materials = new MTLLoader(manager).parse(await mtlFile.text(), '');
        materials.preload();
        loader.setMaterials(materials);
        object = loader.parse(text);
        for (const url of urls.values()) URL.revokeObjectURL(url);
      } else {
        object = loader.parse(text);
        notes.push(this.tr('OBJ tanpa .mtl memakai warna bawaan; jatuhkan .mtl + teksturnya bersamaan untuk bahan asli.', 'OBJ without .mtl uses the default color; drop the .mtl + textures together for the original materials.'));
      }
    }
    // Pusatkan di atas lantai agar langsung terlihat dan bisa diedit.
    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const wrap = new Group();
    object.position.set(-center.x, -box.min.y, -center.z);
    wrap.add(object);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 6) wrap.scale.setScalar(6 / maxDim);
    if (maxDim > 0 && maxDim < 0.2) wrap.scale.setScalar(1 / maxDim);
    const glb = await new GLTFExporter().parseAsync(wrap, {
      binary: true,
      ...(importedAnimations.length ? { animations: importedAnimations } : {}),
    }) as ArrayBuffer;
    return {
      glb, name: main.name.replace(/\.[a-z0-9]+$/i, ''), notes,
      clips: importedAnimations.map((c) => ({ name: c.name, duration: c.duration })),
    };
  }

  /**
   * Buang userData internal studio dari clone ekspor: GLTFExporter
   * menulisnya sebagai extras, dan studioOriginalMaterial yang kembali
   * sebagai objek polos merusak material saat GLB dimuat ulang.
   */
  private stripExportUserData(root: Object3D): void {
    root.traverse((node) => {
      delete node.userData.studioId;
      delete node.userData.studioOriginalMaterial;
    });
  }

  /** GLB satu objek dengan transform dunia terpanggang (operand boolean). */
  async exportObjectGlb(id: string): Promise<ArrayBuffer> {
    return this.withOriginalMaterials(() => this.exportObjectGlbInner(id));
  }

  private async exportObjectGlbInner(id: string): Promise<ArrayBuffer> {
    const obj = this.objects.get(id);
    if (!obj) throw new Error(this.tr('Objek boolean tidak ditemukan di panggung.', 'Boolean object not found on the stage.'));
    obj.updateWorldMatrix(true, true);
    const clone = obj.clone(true);
    this.stripExportUserData(clone);
    clone.traverse((c) => { c.visible = true; });
    const pos = new Vector3();
    const quat = obj.quaternion.clone() as Quaternion;
    const scale = new Vector3();
    obj.matrixWorld.decompose(pos, quat, scale);
    clone.position.copy(pos);
    clone.quaternion.copy(quat);
    clone.scale.copy(scale);
    const wrap = new Group();
    wrap.add(clone);
    return await new GLTFExporter().parseAsync(wrap, { binary: true }) as ArrayBuffer;
  }

  /**
   * GLB seluruh scene terlihat (grid/lampu/helper tidak ikut). Dengan
   * `animated`, gerak state objek dipanggang jadi track glTF (sampel
   * 12 fps dari sampleMotion yang sama dengan pratinjau — kurva/spring/
   * busur ikut), clip impor terpilih ikut; gerak kamera tidak ikut GLB
   * (ikut video WebM) — dinyatakan jujur di UI.
   */
  async exportSceneGlb(animated = false): Promise<ArrayBuffer> {
    return this.withOriginalMaterials(async () => {
    const wrap = new Group();
    const usedNames = new Set<string>();
    const exportName = new Map<string, string>();
    for (const child of this.root.children) {
      if (!child.visible || child.userData.studioSplat) continue; // splat bukan mesh
      const clone = child.clone(true);
      this.stripExportUserData(clone);
      const id = child.userData.studioId as string | undefined;
      if (animated && id) {
        let name = (clone.name || 'Objek').replace(/[.]/g, '_');
        let n = 2;
        while (usedNames.has(name)) name = `${clone.name.replace(/[.]/g, '_')} (${n++})`;
        usedNames.add(name);
        clone.name = name;
        exportName.set(id, name);
      }
      wrap.add(clone);
    }
    if (!wrap.children.length) throw new Error(this.tr('Scene kosong atau semua objek disembunyikan — tidak ada yang diekspor.', 'The scene is empty or every object is hidden — nothing to export.'));
    const animations: AnimationClip[] = [];
    if (animated && this.doc) {
      const states = (this.doc.states ?? []).filter((st) => st.target !== 'kamera'
        && exportName.has(st.target));
      if (states.length) {
        const total = Math.max(0.1, motionDuration(states));
        const steps = Math.min(241, Math.max(2, Math.ceil(total * 12) + 1));
        const times = Array.from({ length: steps }, (_, i) =>
          Math.min(total, (i / (steps - 1)) * total));
        const tracks = [];
        for (const st of states) {
          const node = exportName.get(st.target)!;
          const pos: number[] = []; const quat: number[] = []; const scl: number[] = [];
          for (const t of times) {
            const manual = (t - st.delay) / st.duration;
            const tr = sampleMotion(st, t, manual);
            pos.push(...tr.position);
            const q = new Quaternion().setFromEuler(new Euler(
              tr.rotation[0] * DEG, tr.rotation[1] * DEG, tr.rotation[2] * DEG));
            quat.push(q.x, q.y, q.z, q.w);
            scl.push(...tr.scale);
          }
          tracks.push(new VectorKeyframeTrack(`${node}.position`, times, pos));
          tracks.push(new QuaternionKeyframeTrack(`${node}.quaternion`, times, quat));
          tracks.push(new VectorKeyframeTrack(`${node}.scale`, times, scl));
        }
        animations.push(new AnimationClip(
          this.tr('Gerak Studio 3D', 'Studio 3D Motion'), total, tracks));
      }
      for (const o of this.doc.objects) {
        if (!o.clip || !exportName.has(o.id)) continue;
        const clip = this.importedClips.get(o.id)?.find((c) => c.name === o.clip);
        if (clip) animations.push(clip);
      }
    }
    return await new GLTFExporter().parseAsync(wrap, {
      binary: true, onlyVisible: true,
      ...(animations.length ? { animations } : {}),
    }) as ArrayBuffer;
    });
  }


  /**
   * STL biner scene terlihat untuk cetak 3D. Skala x10: 1 satuan scene
   * = 1 cm, sehingga slicer (mm) membaca ukuran sentimeter yang masuk
   * akal. STL tanpa warna/bahan — dinyatakan jujur di UI.
   */
  async exportSceneStl(scale = 10): Promise<ArrayBuffer> {
    return this.withOriginalMaterials(async () => {
      const wrap = new Group();
      for (const child of this.root.children) {
        if (!child.visible || child.userData.studioSplat) continue; // splat bukan mesh
        const clone = child.clone(true);
        this.stripExportUserData(clone);
        wrap.add(clone);
      }
      if (!wrap.children.length) throw new Error(this.tr('Scene kosong atau semua objek disembunyikan — tidak ada yang diekspor.', 'The scene is empty or every object is hidden — nothing to export.'));
      wrap.scale.setScalar(scale);
      wrap.updateMatrixWorld(true);
      const out = new STLExporter().parse(wrap, { binary: true }) as unknown as DataView;
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
    });
  }

  // --- Paket rasa Fase 2 ---------------------------------------------------

  /**
   * Terapkan environment/style/mode tanpa membangun ulang objek —
   * jalur cepat ganti preset (terukur di smoke Fase 2).
   */
  async applyLook(doc: SceneDoc): Promise<void> {
    this.doc = doc;
    const env = doc.environment ?? defaultEnvironment();
    const view = normalizeView(doc.view);
    const def = envPresetById(env.preset);
    let textures: { bg: Texture; env: Texture } | null = null;
    if (env.preset === 'hdr-pengguna' && doc.hdr) {
      textures = await this.hdrTextures(doc.hdr);
    } else if (def) {
      textures = this.envTextures(def);
    }
    this.scene.environment = textures?.env ?? null;
    this.scene.environmentIntensity = env.intensity * (this.iblPreview ?? 1);
    this.scene.environmentRotation.set(0, env.rotation * DEG, 0);
    this.scene.backgroundRotation.set(0, env.rotation * DEG, 0);
    this.scene.background = doc.transparentBg
      ? null
      : env.skybox && textures ? textures.bg : new Color(doc.background);
    this.renderer.toneMapping = env.toneMapping === 'standard'
      ? NoToneMapping
      : env.toneMapping === 'pbr-neutral' ? NeutralToneMapping : ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = doc.exposure;
    this.sun.intensity = doc.sunIntensity;
    this.hemi.intensity = doc.hemiIntensity;
    if (def) {
      this.sun.color.set(def.sun.color);
      const az = (def.sun.azimuth + env.rotation) * DEG;
      const el = def.sun.elevation * DEG;
      this.sun.position.set(
        Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el),
      ).multiplyScalar(11);
    }
    this.grid.visible = doc.grid;
    this.ground.visible = doc.shadows;
    this.sun.castShadow = doc.shadows;
    void view;
    this.applyViewOverride();
    this.applySolo();
  }

  /** Mode belajar cahaya: 0 = tanpa IBL, 1 = IBL penuh dokumen. */
  setIblPreview(factor: number | null): void {
    this.iblPreview = factor;
    const env = this.doc?.environment ?? defaultEnvironment();
    this.scene.environmentIntensity = env.intensity * (factor ?? 1);
  }

  private envTextures(def: EnvPresetDef): { bg: Texture; env: Texture } {
    const cached = this.envCache.get(def.id);
    if (cached) return cached;
    const bg = new CanvasTexture(this.paintEnvironment(def));
    bg.mapping = EquirectangularReflectionMapping;
    bg.colorSpace = SRGBColorSpace;
    const env = this.pmrem.fromEquirectangular(bg).texture;
    const out = { bg, env };
    this.envCache.set(def.id, out);
    return out;
  }

  private async hdrTextures(blob: Blob): Promise<{ bg: Texture; env: Texture }> {
    if (this.hdrCache?.blob === blob) return this.hdrCache;
    const url = URL.createObjectURL(blob);
    try {
      const bg = await new HDRLoader().loadAsync(url);
      bg.mapping = EquirectangularReflectionMapping;
      const env = this.pmrem.fromEquirectangular(bg).texture;
      if (this.hdrCache) { this.hdrCache.bg.dispose(); this.hdrCache.env.dispose(); }
      this.hdrCache = { blob, bg, env };
      return this.hdrCache;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Lukis equirect 1024x512 dari data preset (gradien + softbox + glow). */
  private paintEnvironment(def: EnvPresetDef): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, def.sky[0]);
    grad.addColorStop(0.52, def.sky[1]);
    grad.addColorStop(0.58, def.sky[2]);
    grad.addColorStop(1, def.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    const hexA = (hex: string, a: number) => {
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    };
    for (const b of def.boxes ?? []) {
      // Softbox: inti terang + tepi memudar (tanpa ctx.filter, aman Safari).
      for (let i = 6; i >= 0; i--) {
        const grow = i * 14;
        ctx.fillStyle = hexA(b.color, b.alpha * (i === 0 ? 1 : 0.1));
        for (const dx of [-1024, 0, 1024]) {
          ctx.fillRect(
            b.u * 1024 - (b.w * 1024) / 2 - grow + dx,
            b.v * 512 - (b.h * 512) / 2 - grow,
            b.w * 1024 + grow * 2, b.h * 512 + grow * 2,
          );
        }
      }
    }
    for (const g of def.glow ?? []) {
      for (const dx of [-1024, 0, 1024]) {
        const r = g.r * 1024;
        const rg = ctx.createRadialGradient(g.u * 1024 + dx, g.v * 512, 0, g.u * 1024 + dx, g.v * 512, r);
        rg.addColorStop(0, hexA(g.color, g.alpha));
        rg.addColorStop(0.25, hexA(g.color, g.alpha * 0.55));
        rg.addColorStop(1, hexA(g.color, 0));
        ctx.fillStyle = rg;
        ctx.fillRect(g.u * 1024 + dx - r, g.v * 512 - r, r * 2, r * 2);
      }
    }
    if (def.dots) {
      let seed = 20261224;
      const rand = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      const warna = ['#ffd28a', '#fff3d6', '#9fd8ff', '#ff9ec4'];
      for (let i = 0; i < def.dots; i++) {
        const x = rand() * 1024;
        const y = 258 + rand() * 70;
        ctx.fillStyle = hexA(warna[Math.floor(rand() * warna.length)], 0.35 + rand() * 0.65);
        ctx.fillRect(x, y, 2 + rand() * 5, 2 + rand() * 4);
      }
    }
    return c;
  }

  private matcapTexture(kind: 'clay' | 'matcap'): Texture {
    const cached = this.matcapCache.get(kind);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(96, 84, 8, 128, 128, 150);
    if (kind === 'clay') {
      g.addColorStop(0, '#f2f3f5'); g.addColorStop(0.55, '#b9bec7'); g.addColorStop(1, '#565d68');
    } else {
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffd9a0');
      g.addColorStop(0.7, '#7aa2c9'); g.addColorStop(1, '#1d2735');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    this.matcapCache.set(kind, tex);
    return tex;
  }

  /** Override bahan tampilan: clay/matcap/xray/blueprint; dokumen tak berubah. */
  private applyViewOverride(): void {
    if (!this.doc) return;
    const view = normalizeView(this.doc.view);
    const blueprint = this.doc.style ? styleById(this.doc.style)?.blueprint : false;
    const mode = view.xray ? 'xray' : blueprint ? 'blueprint' : view.mode;
    this.root.traverse((o) => {
      if (o.userData.studioSplat) return; // splat selalu tampil apa adanya
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      if (!mesh.userData.studioOriginalMaterial) {
        mesh.userData.studioOriginalMaterial = mesh.material;
      }
      const original = mesh.userData.studioOriginalMaterial as Material | Material[];
      if (mode === 'pbr') {
        if (mesh.material !== original) {
          (mesh.material as Material).dispose();
          mesh.material = original;
        }
        return;
      }
      const lama = mesh.material;
      if (mode === 'clay' || mode === 'matcap') {
        mesh.material = new MeshMatcapMaterial({ matcap: this.matcapTexture(mode) });
      } else if (mode === 'xray') {
        mesh.material = new MeshStandardMaterial({
          color: 0x67e8f9, transparent: true, opacity: 0.22,
          roughness: 0.15, metalness: 0, depthWrite: false, side: DoubleSide,
        });
      } else {
        mesh.material = new MeshStandardMaterial({
          color: 0x2f6fd0, roughness: 0.85, metalness: 0, side: DoubleSide,
        });
      }
      if (lama !== original) (lama as Material).dispose();
    });
  }

  private applySolo(): void {
    if (!this.doc) return;
    const solo = normalizeView(this.doc.view).solo && !!this.selectedId;
    const keep = new Set<string>();
    if (solo) {
      keep.add(this.selectedId!);
      const walk = (parent: string) => {
        for (const o of this.doc!.objects) {
          if (o.parentId === parent) { keep.add(o.id); walk(o.id); }
        }
      };
      walk(this.selectedId!);
      let parent = this.doc.objects.find((o) => o.id === this.selectedId)?.parentId;
      while (parent) {
        keep.add(parent);
        parent = this.doc.objects.find((o) => o.id === parent)?.parentId;
      }
    }
    for (const o of this.doc.objects) {
      const obj = this.objects.get(o.id);
      if (obj) obj.visible = o.visible && (!solo || keep.has(o.id));
    }
  }

  /** Ekspor/boolean selalu memakai bahan asli, bukan override tampilan. */
  private async withOriginalMaterials<T>(fn: () => Promise<T>): Promise<T> {
    const swapped: [Mesh, Material | Material[]][] = [];
    this.root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const original = mesh.userData.studioOriginalMaterial as Material | Material[] | undefined;
      if (original && mesh.material !== original) {
        swapped.push([mesh, mesh.material as Material | Material[]]);
        mesh.material = original;
      }
    });
    const soloWas = this.doc ? normalizeView(this.doc.view).solo : false;
    if (soloWas && this.doc) {
      for (const o of this.doc.objects) {
        const obj = this.objects.get(o.id);
        if (obj) obj.visible = o.visible;
      }
    }
    try {
      return await fn();
    } finally {
      for (const [mesh, mat] of swapped) mesh.material = mat;
      if (soloWas) this.applySolo();
    }
  }

  /** Tekstur prosedural kecil (256px) per jenis; di-cache dan dipakai ulang. */
  private proceduralTexture(kind: ProceduralTexture): Texture {
    const cached = this.procTexCache.get(kind);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d')!;
    let seed = 987654321;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    if (kind === 'serat-kayu') {
      ctx.fillStyle = '#e8e2d8'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i++) {
        const y = rand() * 256;
        ctx.strokeStyle = `rgba(90,60,35,${0.12 + rand() * 0.3})`;
        ctx.lineWidth = 0.6 + rand() * 2.2;
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const yy = y + Math.sin((x / 256) * Math.PI * 2 + i) * 3;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    } else if (kind === 'anyaman') {
      const cell = 32;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const over = (x + y) % 2 === 0;
        ctx.fillStyle = over ? '#f0e6d2' : '#c9b18a';
        ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.fillStyle = 'rgba(90,65,35,0.35)';
        if (over) ctx.fillRect(x * cell, y * cell + cell - 4, cell, 4);
        else ctx.fillRect(x * cell + cell - 4, y * cell, 4, cell);
      }
    } else if (kind === 'bambu') {
      ctx.fillStyle = '#efe8d2'; ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 64) {
        const g = ctx.createLinearGradient(x, 0, x + 64, 0);
        g.addColorStop(0, 'rgba(110,90,40,0.45)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(110,90,40,0.45)');
        ctx.fillStyle = g; ctx.fillRect(x, 0, 64, 256);
        ctx.fillStyle = 'rgba(90,70,30,0.7)'; ctx.fillRect(x, 0, 3, 256);
      }
      for (let y = 42; y < 256; y += 86) {
        ctx.fillStyle = 'rgba(90,70,30,0.55)'; ctx.fillRect(0, y, 256, 5);
      }
    } else if (kind === 'batik') {
      ctx.fillStyle = '#274268'; ctx.fillRect(0, 0, 256, 256);
      const motif = (cx: number, cy: number, r: number, warna: string) => {
        ctx.fillStyle = warna;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.34, r * 0.18, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2); ctx.fill();
      };
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const cx = x * 64 + 32 + (y % 2 ? 16 : -16);
        const cy = y * 64 + 32;
        motif(cx, cy, 26, '#e8dcc0');
        motif(cx, cy, 13, '#b45309');
      }
      ctx.fillStyle = 'rgba(232,220,192,0.8)';
      for (let i = 0; i < 220; i++) ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    } else if (kind === 'beton') {
      ctx.fillStyle = '#e4e4e2'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) {
        const v = 120 + Math.floor(rand() * 110);
        ctx.fillStyle = `rgba(${v},${v},${v},${0.25 + rand() * 0.4})`;
        ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, 1 + rand() * 3);
      }
    } else if (kind === 'kulit') {
      ctx.fillStyle = '#e9ded2'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) {
        ctx.strokeStyle = `rgba(100,65,40,${0.15 + rand() * 0.25})`;
        ctx.lineWidth = 0.7;
        const x = rand() * 256; const y = rand() * 256;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 26, y + (rand() - 0.5) * 26); ctx.stroke();
      }
    } else if (kind === 'kain') {
      ctx.fillStyle = '#f2ecdf'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 3) {
        ctx.fillStyle = i % 6 === 0 ? 'rgba(120,105,80,0.28)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(i, 0, 1.5, 256);
        ctx.fillRect(0, i, 256, 1.5);
      }
    } else { // marmer
      ctx.fillStyle = '#fbfbfa'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = `rgba(110,118,130,${0.18 + rand() * 0.35})`;
        ctx.lineWidth = 0.6 + rand() * 1.8;
        ctx.beginPath();
        let x = rand() * 256; let y = 0;
        ctx.moveTo(x, y);
        while (y < 256) { y += 18; x += (rand() - 0.5) * 42; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
    const tex = new CanvasTexture(c);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    this.procTexCache.set(kind, tex);
    return tex;
  }


  // --- Gerak Fase 5 ---------------------------------------------------------

  cameraSnapshot(): { position: [number, number, number]; target: [number, number, number] } {
    return {
      position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [this.orbit.target.x, this.orbit.target.y, this.orbit.target.z],
    };
  }

  /**
   * Terapkan gerak pada waktu garis waktu (pratinjau/scrub/rekam).
   * Dokumen tidak diubah — hanya Object3D/kamera; restoreMotion()
   * memulihkan persis dari dokumen + kamera sebelum gerak.
   */
  applyMotion(states: MotionState[], time: number, manual: Map<string, number>): void {
    if (!this.motionCamera) {
      this.motionCamera = { pos: this.camera.position.clone(), target: this.orbit.target.clone() };
    }
    for (const st of states) {
      const tr = sampleMotion(st, time, manual.get(st.id) ?? 0);
      if (st.target === 'kamera') {
        this.camera.position.set(...tr.position);
        this.orbit.target.set(...tr.rotation);
        this.orbit.update();
        continue;
      }
      const obj = this.objects.get(st.target);
      if (!obj) continue;
      obj.position.set(...tr.position);
      obj.rotation.set(tr.rotation[0] * DEG, tr.rotation[1] * DEG, tr.rotation[2] * DEG);
      obj.scale.set(...tr.scale);
    }
  }

  restoreMotion(): void {
    if (this.doc) {
      for (const o of this.doc.objects) {
        const obj = this.objects.get(o.id);
        if (!obj) continue;
        obj.position.set(...o.position);
        obj.rotation.set(o.rotation[0] * DEG, o.rotation[1] * DEG, o.rotation[2] * DEG);
        obj.scale.set(...o.scale);
      }
    }
    if (this.motionCamera) {
      this.camera.position.copy(this.motionCamera.pos);
      this.orbit.target.copy(this.motionCamera.target);
      this.orbit.update();
      this.motionCamera = null;
    }
  }

  /** Mainkan clip animasi bawaan model impor (null = berhenti). */
  playImportedClip(objectId: string, clipName: string | null): void {
    const obj = this.objects.get(objectId);
    this.mixers.delete(objectId);
    if (!obj || !clipName) return;
    const clip = this.importedClips.get(objectId)?.find((c) => c.name === clipName);
    if (!clip) return;
    const mixer = new AnimationMixer(obj);
    mixer.clipAction(clip).play();
    this.mixers.set(objectId, mixer);
  }

  /**
   * Rekam video WebM dari canvas lokal sambil gerak diputar sekali
   * (MediaRecorder + captureStream; probe Fase 5 lolos Chromium).
   * Resolusi = ukuran panggung kini; dinyatakan jujur di UI.
   */
  async recordWebm(states: MotionState[], durationSec: number): Promise<Blob> {
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
    if (!mime || typeof this.canvas.captureStream !== 'function') {
      throw new Error(this.tr(
        'Browser ini tidak mendukung rekam video WebM dari canvas. Ekspor GLB beranimasi tetap bisa.',
        'This browser cannot record WebM video from the canvas. Animated GLB export still works.'));
    }
    const duration = Math.min(15, Math.max(0.5, durationSec));
    const gridWas = this.grid.visible;
    const gizmoWas = this.gizmo.getHelper().visible;
    const highlightWas = this.highlight?.visible ?? false;
    this.grid.visible = false;
    this.gizmo.getHelper().visible = false;
    if (this.highlight) this.highlight.visible = false;
    try {
      const stream = this.canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
      recorder.start(120);
      const t0 = performance.now();
      await new Promise<void>((resolve) => {
        const tick = () => {
          const t = (performance.now() - t0) / 1000;
          const manual = new Map(states.map((st) => [st.id, (t - st.delay) / st.duration]));
          this.applyMotion(states, Math.min(t, duration), manual);
          this.renderer.render(this.scene, this.camera);
          if (t < duration) requestAnimationFrame(tick);
          else resolve();
        };
        tick();
      });
      // Minta data terakhir eksplisit: di perangkat/headless lambat,
      // chunk timeslice bisa belum terkirim saat stop dipanggil.
      try { recorder.requestData(); } catch { /* abaikan */ }
      await new Promise((r) => setTimeout(r, 180));
      recorder.stop();
      await stopped;
      const blob = new Blob(chunks, { type: 'video/webm' });
      if (!blob.size) throw new Error(this.tr('Rekaman WebM kosong — coba lagi.', 'The WebM recording came out empty — try again.'));
      return blob;
    } finally {
      this.grid.visible = gridWas;
      this.gizmo.getHelper().visible = gizmoWas;
      if (this.highlight) this.highlight.visible = highlightWas;
      this.restoreMotion();
    }
  }


  // --- Sculpt ringan + paint vertex Fase 9 --------------------------------
  // Sesi: mesh objek terpilih dilas jadi satu MeshData lokal; dab murni
  // dari studio-3d.ts; raycast ke proksi ±6 rb segitiga (probe: raycast
  // penuh 55 rb = 17-23 ms throttle 4x, proksi 2,2 ms); normal parsial
  // wilayah kuas (2,7 ms vs 18-30 ms penuh). Akhir gestur: GLB sesi
  // diserahkan ke UI untuk jadi dokumen (undo per gestur di UI).

  setOrbitEnabled(on: boolean): void { this.orbit.enabled = on; }

  private sculptMeshesOf(node: Object3D, id: string): Mesh[] {
    const meshes: Mesh[] = [];
    const walk = (n: Object3D, isSelf: boolean) => {
      if (!isSelf && n.userData.studioId && n.userData.studioId !== id) return;
      const mesh = n as Mesh;
      if (mesh.isMesh) meshes.push(mesh);
      for (const child of n.children) walk(child, false);
    };
    walk(node, true);
    return meshes;
  }

  async beginSculpt(id: string): Promise<SculptSessionInfo> {
    const node = this.objects.get(id);
    const docObj = this.doc?.objects.find((o) => o.id === id);
    if (!node || !docObj) throw new Error(this.tr(
      'Objek tidak ditemukan di panggung.', 'Object not found on the stage.'));
    const meshes = this.sculptMeshesOf(node, id);
    if (!meshes.length) throw new Error(this.tr(
      'Objek ini tidak punya permukaan mesh untuk di-sculpt.',
      'This object has no mesh surface to sculpt.'));
    for (const mesh of meshes) {
      if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh
        || mesh.geometry.morphAttributes.position?.length) {
        throw new Error(this.tr(
          'Objek ini memakai skinning/morph — sculpt studio belum aman untuknya, jadi tidak diubah.',
          'This object uses skinning/morphs — studio sculpting is not safe for it yet, so it was left unchanged.'));
      }
    }
    this.root.updateMatrixWorld(true);
    const invNode = node.matrixWorld.clone().invert();
    const posParts: number[] = [];
    const idxParts: number[] = [];
    const colParts: number[] = [];
    let hasUv = false;
    let offset = 0;
    const baseColor = docObj.sculpt?.base
      ? new Color(...docObj.sculpt.base)
      : new Color(docObj.material.custom === false
        ? '#ffffff' : docObj.material.color);
    for (const mesh of meshes) {
      const geo = mesh.geometry.clone();
      geo.applyMatrix4(new Matrix4().multiplyMatrices(invNode, mesh.matrixWorld));
      const pos = geo.attributes.position;
      const col = geo.attributes.color;
      if (geo.attributes.uv) hasUv = true;
      for (let v = 0; v < pos.count; v++) {
        posParts.push(pos.getX(v), pos.getY(v), pos.getZ(v));
        if (col) colParts.push(col.getX(v), col.getY(v), col.getZ(v));
        else colParts.push(baseColor.r, baseColor.g, baseColor.b);
      }
      const triCount = Math.floor((geo.index ? geo.index.count : pos.count) / 3);
      for (let t = 0; t < triCount; t++) {
        for (let c = 0; c < 3; c++) {
          idxParts.push(offset + (geo.index ? geo.index.getX(t * 3 + c) : t * 3 + c));
        }
      }
      offset += pos.count;
      geo.dispose();
    }
    const data = weldMesh(posParts, idxParts, colParts);
    const triangles = data.index.length / 3;
    if (triangles > MAX_SCULPT_TRIANGLES) {
      throw new Error(this.tr(
        `Objek ini ${triangles.toLocaleString('id-ID')} segitiga — di atas batas sculpt ${MAX_SCULPT_TRIANGLES.toLocaleString('id-ID')}. Reduksi dulu di tab Periksa, lalu sculpt.`,
        `This object has ${triangles.toLocaleString('en-US')} triangles — above the sculpt limit of ${MAX_SCULPT_TRIANGLES.toLocaleString('en-US')}. Reduce it in the Check tab first, then sculpt.`));
    }
    const verts = data.positions.length / 3;
    if (docObj.sculpt?.rough?.length === verts && docObj.sculpt.metal?.length === verts) {
      data.rough = new Float32Array(docObj.sculpt.rough);
      data.metal = new Float32Array(docObj.sculpt.metal);
    }
    // Ganti isi node dengan mesh sesi; keluar mode = setDoc dari dokumen.
    for (const child of [...node.children]) {
      child.traverse((n) => {
        const m = n as Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
      node.remove(child);
    }
    const material = this.makeMaterial({
      ...docObj,
      material: { ...docObj.material, texture: null, presetId: undefined },
    });
    material.color = new Color(0xffffff);
    material.vertexColors = true;
    const mesh = new Mesh(new BufferGeometry(), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    node.add(mesh);
    const box = new Box3().setFromBufferAttribute(
      new Float32BufferAttribute(data.positions, 3));
    const size = box.getSize(new Vector3());
    this.sculpt = {
      id, node, mesh, data,
      normals: computeMeshNormals(data.positions, data.index),
      adjacency: meshAdjacency(data.index, verts),
      proxy: new Mesh(new BufferGeometry(), new MeshBasicMaterial()),
      diag: Math.max(size.length(), 0.001),
      meshes: meshes.length, hasUv,
      baseColor: [baseColor.r, baseColor.g, baseColor.b],
      lastDab: null, dragPlane: null, dragLast: null,
    };
    this.syncSculptGeometry(true);
    this.rebuildSculptProxy();
    this.sculptMode = true;
    this.gizmo.detach();
    if (this.highlight) this.highlight.visible = false;
    this.orbit.enabled = false;
    return this.sculptInfo();
  }

  sculptInfo(): SculptSessionInfo {
    const s = this.sculpt!;
    const verts = s.data.positions.length / 3;
    let paintedVerts = 0;
    let maskedVerts = 0;
    for (let v = 0; v < verts; v++) {
      const c = s.data.colors;
      if (c && (Math.abs(c[v * 3] - s.baseColor[0]) > 0.02
        || Math.abs(c[v * 3 + 1] - s.baseColor[1]) > 0.02
        || Math.abs(c[v * 3 + 2] - s.baseColor[2]) > 0.02)) paintedVerts += 1;
      if (s.data.mask && s.data.mask[v] > 0.05) maskedVerts += 1;
    }
    return {
      triangles: s.data.index.length / 3, vertices: verts,
      meshes: s.meshes, hasUv: s.hasUv, paintedVerts, maskedVerts,
    };
  }

  private syncSculptGeometry(full = false): void {
    const s = this.sculpt!;
    const geo = s.mesh.geometry;
    const data = s.data;
    if (full || !geo.attributes.position
      || geo.attributes.position.count !== data.positions.length / 3) {
      geo.setAttribute('position', new Float32BufferAttribute(data.positions, 3));
      geo.setAttribute('normal', new Float32BufferAttribute(s.normals, 3));
      if (data.colors) geo.setAttribute('color', new Float32BufferAttribute(data.colors, 3));
      geo.setIndex([...data.index]);
      geo.deleteAttribute('uv');
    } else {
      (geo.attributes.position as Float32BufferAttribute).array = data.positions;
      geo.attributes.position.needsUpdate = true;
      (geo.attributes.normal as Float32BufferAttribute).array = s.normals;
      geo.attributes.normal.needsUpdate = true;
      if (data.colors) {
        if (!geo.attributes.color) {
          geo.setAttribute('color', new Float32BufferAttribute(data.colors, 3));
        } else {
          (geo.attributes.color as Float32BufferAttribute).array = data.colors;
          geo.attributes.color.needsUpdate = true;
        }
      }
    }
    // Kasar/logam per-verteks: kedua atribut selalu berpasangan.
    if (data.rough && data.metal) {
      const mat = s.mesh.material as MeshStandardMaterial;
      const had = Boolean(geo.attributes.aRough);
      geo.setAttribute('aRough', new Float32BufferAttribute(data.rough, 1));
      geo.setAttribute('aMetal', new Float32BufferAttribute(data.metal, 1));
      injectPaintPbr(mat);
      if (!had) mat.needsUpdate = true;
    }
  }

  private rebuildSculptProxy(): void {
    const s = this.sculpt!;
    const proxyData = remeshMesh(
      { ...s.data, colors: null, rough: null, metal: null, mask: null }, 6000).mesh;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(proxyData.positions, 3));
    geo.setIndex([...proxyData.index]);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    s.proxy.geometry.dispose();
    s.proxy.geometry = geo;
  }

  /** Raycast proksi -> titik+normal lokal node dokumen. */
  private sculptHit(clientX: number, clientY: number):
    { local: [number, number, number]; normal: [number, number, number]; world: Vector3 } | null {
    const s = this.sculpt;
    if (!s) return null;
    s.node.updateWorldMatrix(true, false);
    s.proxy.position.setFromMatrixPosition(s.node.matrixWorld);
    s.proxy.quaternion.setFromRotationMatrix(s.node.matrixWorld);
    s.proxy.scale.setFromMatrixScale(s.node.matrixWorld);
    s.proxy.updateMatrixWorld(true);
    const rect = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const hits = ray.intersectObject(s.proxy, false);
    if (!hits.length) return null;
    const hit = hits[0];
    const local = s.node.worldToLocal(hit.point.clone());
    let normal = new Vector3(0, 1, 0);
    if (hit.face) {
      normal = hit.face.normal.clone().transformDirection(s.proxy.matrixWorld);
      const inv = s.node.matrixWorld.clone().invert();
      normal.transformDirection(inv).normalize();
    }
    return { local: [local.x, local.y, local.z], normal: [normal.x, normal.y, normal.z], world: hit.point.clone() };
  }

  private showBrushRing(hit: { local: [number, number, number]; normal: [number, number, number] } | null,
    radiusLocal: number): void {
    const s = this.sculpt;
    if (!s) return;
    if (!this.brushRing) {
      this.brushRing = new Mesh(
        new RingGeometry(0.92, 1, 48),
        new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9,
          depthTest: false, side: DoubleSide }),
      );
      this.brushRing.renderOrder = 1000;
      this.scene.add(this.brushRing);
    }
    if (!hit) { this.brushRing.visible = false; return; }
    s.node.updateWorldMatrix(true, false);
    const world = s.node.localToWorld(new Vector3(...hit.local));
    const worldNormal = new Vector3(...hit.normal).transformDirection(s.node.matrixWorld);
    const scale = s.node.getWorldScale(new Vector3());
    const avgScale = (Math.abs(scale.x) + Math.abs(scale.y) + Math.abs(scale.z)) / 3;
    this.brushRing.position.copy(world).addScaledVector(worldNormal, 0.01);
    this.brushRing.lookAt(world.clone().add(worldNormal));
    this.brushRing.scale.setScalar(Math.max(radiusLocal * avgScale, 0.001));
    this.brushRing.visible = true;
  }

  /** Hover kuas (desktop): cincin radius mengikuti permukaan. */
  sculptHover(clientX: number, clientY: number, radiusFrac: number): boolean {
    const s = this.sculpt;
    if (!s) return false;
    const hit = this.sculptHit(clientX, clientY);
    this.showBrushRing(hit, radiusFrac * s.diag);
    return Boolean(hit);
  }

  /**
   * Satu dab dari pointer. radiusFrac = fraksi diagonal objek;
   * intensity 0..1. Dab berurutan terlalu rapat dilewati (spacing
   * radius*0,3) kecuali tarik yang mengikuti vektor seret bidang kamera.
   */
  sculptDab(clientX: number, clientY: number, opts: {
    tool: SculptBrushId | PaintToolId; radiusFrac: number; intensity: number;
    symmetry: boolean; color?: string; value?: number; strokeStart?: boolean;
  }): { hit: boolean; affected: number } {
    const s = this.sculpt;
    if (!s) return { hit: false, affected: 0 };
    const hit = this.sculptHit(clientX, clientY);
    const radius = Math.max(opts.radiusFrac * s.diag, 0.001);
    this.showBrushRing(hit, radius);
    if (!hit) { s.dragLast = null; return { hit: false, affected: 0 }; }
    if (opts.strokeStart) { s.lastDab = null; s.dragPlane = null; s.dragLast = null; }
    const isPaint = ['warna', 'kasar', 'logam', 'hapus-cat', 'masker'].includes(opts.tool);
    // Vektor seret tarik: proyeksi ray ke bidang tegak lurus kamera.
    let drag: [number, number, number] = [0, 0, 0];
    if (opts.tool === 'tarik') {
      const rect = this.canvas.getBoundingClientRect();
      const pointer = new Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new Raycaster();
      ray.setFromCamera(pointer, this.camera);
      if (!s.dragPlane) {
        const camDir = new Vector3();
        this.camera.getWorldDirection(camDir);
        s.dragPlane = new Plane().setFromNormalAndCoplanarPoint(camDir, hit.world);
        s.dragLast = hit.world.clone();
      }
      const point = new Vector3();
      if (ray.ray.intersectPlane(s.dragPlane, point) && s.dragLast) {
        const inv = s.node.matrixWorld.clone().invert();
        const a = s.dragLast.clone().applyMatrix4(inv);
        const b = point.clone().applyMatrix4(inv);
        drag = [b.x - a.x, b.y - a.y, b.z - a.z];
        s.dragLast = point;
      }
    }
    if (opts.tool !== 'tarik' && s.lastDab) {
      const moved = Math.hypot(
        hit.local[0] - s.lastDab[0], hit.local[1] - s.lastDab[1],
        hit.local[2] - s.lastDab[2]);
      if (moved < radius * 0.3) return { hit: true, affected: 0 };
    }
    s.lastDab = hit.local;
    const docObj = this.doc?.objects.find((o) => o.id === s.id);
    const defaults = {
      rough: docObj?.material.roughness ?? 0.45,
      metal: docObj?.material.metalness ?? 0.05,
    };
    const centers: { center: [number, number, number]; normal: [number, number, number]; drag: [number, number, number] }[] = [
      { center: hit.local, normal: hit.normal, drag },
    ];
    if (opts.symmetry) {
      centers.push({
        center: [-hit.local[0], hit.local[1], hit.local[2]],
        normal: [-hit.normal[0], hit.normal[1], hit.normal[2]],
        drag: [-drag[0], drag[1], drag[2]],
      });
    }
    let affected = 0;
    const collect: number[] = [];
    for (const c of centers) {
      if (isPaint) {
        const col = opts.color ? new Color(opts.color) : null;
        affected += applyPaintDab(s.data, {
          tool: opts.tool as PaintToolId, center: c.center, radius,
          strength: 0.25 + opts.intensity * 0.75,
          color: col ? [col.r, col.g, col.b] : undefined,
          value: opts.value, defaults,
        });
        // Pasangan kasar/logam selalu lengkap untuk shader.
        if (s.data.rough && !s.data.metal) {
          s.data.metal = new Float32Array(s.data.positions.length / 3).fill(defaults.metal);
        }
        if (s.data.metal && !s.data.rough) {
          s.data.rough = new Float32Array(s.data.positions.length / 3).fill(defaults.rough);
        }
      } else {
        const strength = opts.tool === 'kembungkan'
          ? opts.intensity * radius * 0.18
          : 0.15 + opts.intensity * 0.75;
        affected += applySculptDab(s.data, s.adjacency, {
          brush: opts.tool as SculptBrushId, center: c.center, normal: c.normal,
          radius, strength, drag: c.drag, collect,
        });
      }
    }
    if (!isPaint && collect.length) {
      partialMeshNormals(s.data.positions, s.data.index,
        s.adjacency.vertTris, collect, s.normals);
    }
    this.syncSculptGeometry();
    return { hit: true, affected };
  }

  /** Akhir gestur: GLB sesi untuk dokumen + proksi diperbarui. */
  async sculptGestureEnd(): Promise<SculptGestureResult> {
    const s = this.sculpt!;
    s.lastDab = null;
    s.dragPlane = null;
    s.dragLast = null;
    this.rebuildSculptProxy();
    const docObj = this.doc?.objects.find((o) => o.id === s.id);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(s.data.positions, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(s.normals, 3));
    if (s.data.colors) geo.setAttribute('color', new Float32BufferAttribute(s.data.colors, 3));
    geo.setIndex([...s.data.index]);
    const mat = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: docObj?.material.roughness ?? 0.45,
      metalness: docObj?.material.metalness ?? 0.05,
      vertexColors: Boolean(s.data.colors),
      side: DoubleSide,
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = docObj?.name ?? 'Mesh';
    const wrap = new Group();
    wrap.add(mesh);
    const glb = await new GLTFExporter().parseAsync(wrap, { binary: true }) as ArrayBuffer;
    geo.dispose();
    mat.dispose();
    const info = this.sculptInfo();
    const hasPaintPbr = Boolean(s.data.rough && s.data.metal
      && (s.data.rough.some((v) => Math.abs(v - (docObj?.material.roughness ?? 0.45)) > 0.01)
        || s.data.metal.some((v) => Math.abs(v - (docObj?.material.metalness ?? 0.05)) > 0.01)));
    return {
      glb, triangles: info.triangles, vertices: info.vertices,
      painted: info.paintedVerts > 0, base: s.baseColor,
      rough: hasPaintPbr ? new Float32Array(s.data.rough!) : null,
      metal: hasPaintPbr ? new Float32Array(s.data.metal!) : null,
    };
  }

  /** Remesh sesi menuju target; geometri+adjacency+proksi dibangun ulang. */
  sculptRemesh(targetTriangles: number): { before: number; after: number } {
    const s = this.sculpt!;
    const result = remeshMesh(s.data, targetTriangles);
    s.data = result.mesh;
    if (!s.data.colors) {
      s.data.colors = new Float32Array(s.data.positions.length).fill(1);
    }
    s.normals = computeMeshNormals(s.data.positions, s.data.index);
    s.adjacency = meshAdjacency(s.data.index, s.data.positions.length / 3);
    const box = new Box3().setFromBufferAttribute(
      new Float32BufferAttribute(s.data.positions, 3));
    s.diag = Math.max(box.getSize(new Vector3()).length(), 0.001);
    this.syncSculptGeometry(true);
    this.rebuildSculptProxy();
    return { before: result.before, after: result.after };
  }

  /** Bersihkan semua cat (warna putih, kasar/logam bahan) di sesi. */
  sculptClearPaint(): void {
    const s = this.sculpt!;
    s.data.colors = new Float32Array(s.data.positions.length).fill(1);
    s.baseColor = [1, 1, 1];
    s.data.rough = null;
    s.data.metal = null;
    const geo = s.mesh.geometry;
    geo.deleteAttribute('aRough');
    geo.deleteAttribute('aMetal');
    const mat = s.mesh.material as MeshStandardMaterial;
    mat.onBeforeCompile = () => {};
    mat.customProgramCacheKey = () => 'studio-plain';
    delete mat.userData.paintPbr;
    mat.needsUpdate = true;
    this.syncSculptGeometry(true);
  }

  sculptClearMask(): void {
    const s = this.sculpt!;
    s.data.mask = null;
  }

  /** Keluar mode sculpt; pemanggil membangun ulang scene dari dokumen. */
  endSculpt(): void {
    this.sculptMode = false;
    if (this.brushRing) this.brushRing.visible = false;
    if (this.sculpt) {
      this.sculpt.proxy.geometry.dispose();
      (this.sculpt.proxy.material as Material).dispose();
      this.sculpt = null;
    }
    this.orbit.enabled = true;
  }

  /** Render gambar pada resolusi/rasio pilihan, lalu pulihkan panggung. */
  async renderImage(opts: {
    width: number; ratio: number; format: 'png' | 'webp' | 'jpeg'; transparent: boolean;
  }): Promise<Blob> {
    const width = Math.round(opts.width);
    const height = Math.max(1, Math.round(width / opts.ratio));
    const prevSize = new Vector2();
    this.renderer.getSize(prevSize);
    const prevRatio = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;
    const prevBg = this.scene.background;
    const gridWas = this.grid.visible;
    const gizmoWas = this.gizmo.getHelper().visible;
    const highlightWas = this.highlight?.visible ?? false;
    try {
      this.grid.visible = false;
      this.gizmo.getHelper().visible = false;
      if (this.highlight) this.highlight.visible = false;
      if (opts.transparent) this.scene.background = null;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      const blob = await new Promise<Blob | null>((resolve) =>
        this.canvas.toBlob(resolve,
          opts.format === 'webp' ? 'image/webp'
            : opts.format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92));
      if (!blob) throw new Error(this.tr('Browser gagal membuat gambar render pada ukuran ini. Coba resolusi lebih kecil.', 'The browser could not create a render image at this size. Try a smaller resolution.'));
      return blob;
    } finally {
      this.grid.visible = gridWas;
      this.gizmo.getHelper().visible = gizmoWas;
      if (this.highlight) this.highlight.visible = highlightWas;
      this.scene.background = prevBg;
      this.renderer.setPixelRatio(prevRatio);
      this.renderer.setSize(prevSize.x, prevSize.y, false);
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
    }
  }
}
