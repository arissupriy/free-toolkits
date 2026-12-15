// LAB-1: filesystem virtual + jaringan internal virtual.
// Traversal adalah perilaku target rentan yang dimodelkan eksplisit
// per misi (rentan vs ditambal), bukan kebocoran VFS itu sendiri.

export class Vfs {
  files; constructor(files: Record<string, string>) { this.files=files; }
  static normalize(path: string): string {
    const out: string[] = [];
    for (const p of path.split('/')) {
      if (p === '..') out.pop();
      else if (p && p !== '.') out.push(p);
    }
    return '/' + out.join('/');
  }
  read(path: string): string | undefined { return this.files[Vfs.normalize(path)]; }
  list(prefix: string): string[] {
    return Object.keys(this.files).filter((f) => f.startsWith(prefix)).sort();
  }
  /** Baca lewat webroot: mode rentan membiarkan ../ keluar, mode tambal menolak. */
  readWebroot(webroot: string, nama: string, rentan: boolean):
    { isi: string; path: string; keluar: boolean } | null {
    const path = Vfs.normalize(webroot + '/' + nama);
    const keluar = !path.startsWith(webroot + '/');
    if (keluar && !rentan) return null;
    const isi = this.files[path];
    return isi === undefined ? null : { isi, path, keluar };
  }
}

export interface InternalService { host: string; ip: string; respons: string }
/** Layanan internal hanya terjangkau via SSRF dari aplikasi target. */
export class InternalNetwork {
  services; constructor(services: InternalService[]) { this.services=services; }
  dns(host: string): string | null {
    const s = this.services.find((x) => x.host === host);
    return s ? `${host}. 300 IN A ${s.ip}` : null;
  }
  isInternal(host: string) { return this.services.some((s) => s.host === host); }
  /** Dipanggil aplikasi target saat mengambil URL (titik SSRF). */
  fetchFromApp(url: string): string | null {
    let u: URL; try { u = new URL(url); } catch { return null; }
    return this.services.find((s) => s.host === u.hostname)?.respons ?? null;
  }
}
