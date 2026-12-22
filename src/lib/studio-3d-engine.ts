// Mesin Studio 3D — chunk LAZY three.js 0.187.0 (MIT), hanya halaman
// studio-3d. Dokumen scene (studio-3d.ts) adalah sumber kebenaran;
// mesin ini membangun Object3D darinya, gizmo TransformControls,
// seleksi raycast, bahan PBR, lampu, render PNG/WebP, ekspor GLB.
// Boolean TIDAK di sini: Wasm Sculta jalan di workers/sculta-worker.ts.
// Semua berkas lokal (ArrayBuffer/blob URL) — zero-upload, CSP 'self'.
import {
  ACESFilmicToneMapping, Box3, Box3Helper, BoxGeometry, CapsuleGeometry,
  Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
  GridHelper, Group, HemisphereLight, LoadingManager, Mesh,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Raycaster, Scene, ShadowMaterial, SphereGeometry, TextureLoader,
  TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { Material, Object3D, Quaternion, Texture } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { groupFiles, parseGlbInfo, parseGltfInfo, unsupportedExtensions } from './model-3d';
import type { ObjectDoc, PrimitiveKind, SceneDoc } from './studio-3d';

export type GizmoMode = 'translate' | 'rotate' | 'scale';

export interface StudioCallbacks {
  onPick: (id: string | null) => void;
  onTransformLive: (id: string, pos: [number, number, number],
    rot: [number, number, number], scale: [number, number, number]) => void;
  onTransformCommit: () => void;
}

const DEG = Math.PI / 180;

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
  multiPick = false;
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
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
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
      if (moved > 7 || !quick || this.gizmo.dragging) return;
      this.pick(e);
    });
    this.observer = new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true;
    });
    this.observer.observe(canvas);
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (!this.visible || document.hidden) return;
      this.orbit.update();
      if (this.highlight && this.selectedId) {
        const obj = this.objects.get(this.selectedId);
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
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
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
    });
    this.root.clear();
    this.objects.clear();
    for (const url of this.textureUrls) URL.revokeObjectURL(url);
    this.textureUrls = [];
  }

  /** Bangun ulang scene dari dokumen (sumber kebenaran). */
  async setDoc(doc: SceneDoc): Promise<void> {
    this.doc = doc;
    this.clearRoot();
    this.scene.background = doc.transparentBg ? null : new Color(doc.background);
    this.renderer.toneMappingExposure = doc.exposure;
    this.sun.intensity = doc.sunIntensity;
    this.hemi.intensity = doc.hemiIntensity;
    this.grid.visible = doc.grid;
    this.ground.visible = doc.shadows;
    this.sun.castShadow = doc.shadows;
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
    this.applySelection();
  }

  private async buildObject(o: ObjectDoc): Promise<Object3D> {
    let obj: Object3D;
    if (o.kind === 'group') {
      obj = new Group();
    } else if (o.kind === 'primitive' && o.primitive) {
      obj = new Mesh(primitiveGeometry(o.primitive));
    } else if (o.glb) {
      const gltf = await new GLTFLoader().parseAsync(o.glb.slice(0), '');
      obj = gltf.scene;
    } else {
      obj = new Group();
    }
    obj.name = o.name;
    obj.userData.studioId = o.id;
    obj.position.set(...o.position);
    obj.rotation.set(o.rotation[0] * DEG, o.rotation[1] * DEG, o.rotation[2] * DEG);
    obj.scale.set(...o.scale);
    obj.visible = o.visible;
    obj.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (o.material.custom !== false && o.kind !== 'group') {
        mesh.material = this.makeMaterial(o);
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
    if (!docObj.locked) this.gizmo.attach(obj);
  }

  private pick(e: PointerEvent): void {
    this.cb.onPick(this.pickAt(e.clientX, e.clientY));
  }

  /** Id objek di titik layar (untuk menu konteks klik kanan). */
  pickAt(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const hits = ray.intersectObjects(this.root.children, true)
      .filter((h) => h.object.visible);
    if (!hits.length) return null;
    let node: Object3D | null = hits[0].object;
    while (node && !node.userData.studioId) node = node.parent;
    return node?.userData.studioId ?? null;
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
    const box = new Box3().setFromObject(this.root);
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
      const mesh = o as Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const g = mesh.geometry;
      const count = g.index ? g.index.count : g.attributes.position?.count ?? 0;
      triangles += Math.floor(count / 3);
    });
    return { objects: this.doc?.objects.length ?? 0, triangles };
  }

  /** Impor berkas model -> GLB ternormalisasi untuk dokumen scene. */
  async importFiles(files: File[]): Promise<{ glb: ArrayBuffer; name: string; notes: string[] }> {
    const grouped = groupFiles(files, this.locale);
    if (!grouped.ok) throw new Error(grouped.error);
    const main = files.find((f) => f.name === grouped.main.name)!;
    const companions = files.filter((f) => f !== main);
    const notes: string[] = [];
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
        if (gltf.animations.length) notes.push(this.tr('Animasi model tidak dipertahankan di studio v1; geometri dan bahan dasar yang diimpor.', 'Model animation is not preserved in studio v1; geometry and base materials are imported.'));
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
    const glb = await new GLTFExporter().parseAsync(wrap, { binary: true }) as ArrayBuffer;
    return { glb, name: main.name.replace(/\.[a-z0-9]+$/i, ''), notes };
  }

  /** GLB satu objek dengan transform dunia terpanggang (operand boolean). */
  async exportObjectGlb(id: string): Promise<ArrayBuffer> {
    const obj = this.objects.get(id);
    if (!obj) throw new Error(this.tr('Objek boolean tidak ditemukan di panggung.', 'Boolean object not found on the stage.'));
    obj.updateWorldMatrix(true, true);
    const clone = obj.clone(true);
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

  /** GLB seluruh scene terlihat (grid/lampu/helper tidak ikut). */
  async exportSceneGlb(): Promise<ArrayBuffer> {
    const wrap = new Group();
    for (const child of this.root.children) {
      if (!child.visible) continue;
      wrap.add(child.clone(true));
    }
    if (!wrap.children.length) throw new Error(this.tr('Scene kosong atau semua objek disembunyikan — tidak ada yang diekspor.', 'The scene is empty or every object is hidden — nothing to export.'));
    return await new GLTFExporter().parseAsync(wrap, { binary: true, onlyVisible: true }) as ArrayBuffer;
  }

  /** Render gambar pada resolusi/rasio pilihan, lalu pulihkan panggung. */
  async renderImage(opts: {
    width: number; ratio: number; format: 'png' | 'webp'; transparent: boolean;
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
        this.canvas.toBlob(resolve, opts.format === 'webp' ? 'image/webp' : 'image/png', 0.92));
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
