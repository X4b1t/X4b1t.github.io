import { BufferGeometry, Matrix4, PerspectiveCamera } from "three";
type Vertex = {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
};
const point = (): Vertex => ({ x: 0, y: 0, z: 0, r: 0, g: 0, b: 0 });
function blend(a: Vertex, b: Vertex, f: number, p: Vertex) {
  p.x = a.x + f * (b.x - a.x);
  p.y = a.y + f * (b.y - a.y);
  p.z = a.z + f * (b.z - a.z);
  p.r = a.r + f * (b.r - a.r);
  p.g = a.g + f * (b.g - a.g);
  p.b = a.b + f * (b.b - a.b);
  return p;
}
// Scanline renderer for Telegram WebViews without WebGL2. Reuse projected vertices,
// depth and pixel storage. Clip near-plane crossings before perspective division.
export class SoftwareRenderer {
  // The room and camera remain static while the user spins the last mesh.
  private backdrop?: {
    pixels: Uint8ClampedArray;
    depth: Float32Array;
    key: string;
  };
  private ctx: CanvasRenderingContext2D;
  private depth = new Float32Array(0);
  private image!: ImageData;
  private flags = new Uint8Array(0);
  private vertices: Vertex[] = [];
  private temp = [point(), point()];
  private left = point();
  private right = point();
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    if (!this.ctx) throw new Error("Canvas unavailable");
  }
  private triangle(a: Vertex, b: Vertex, c: Vertex) {
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0) return;
    if (a.y > b.y) [a, b] = [b, a];
    if (b.y > c.y) [b, c] = [c, b];
    if (a.y > b.y) [a, b] = [b, a];
    const { width: w, height: h, data } = this.image;
    const until = Math.min(h, c.y);
    for (let y = Math.max(0, Math.ceil(a.y)); y < until; y++) {
      const u = y < b.y ? a : b,
        v = y < b.y ? b : c;
      let l = blend(a, c, (y - a.y) / (c.y - a.y), this.left);
      let r = blend(u, v, (y - u.y) / (v.y - u.y), this.right);
      if (l.x > r.x) [l, r] = [r, l];
      const dx = 1 / (r.x - l.x),
        end = Math.min(w, r.x);
      for (let x = Math.max(0, Math.ceil(l.x)); x < end; x++) {
        const t = (x - l.x) * dx,
          iz = l.z + t * (r.z - l.z),
          index = y * w + x;
        if (iz <= this.depth[index]) continue;
        this.depth[index] = iz;
        const i = index * 4;
        data[i] = l.r + t * (r.r - l.r);
        data[i + 1] = l.g + t * (r.g - l.g);
        data[i + 2] = l.b + t * (r.b - l.b);
        data[i + 3] = 255;
      }
    }
  }
  render(
    parts: BufferGeometry[],
    camera: PerspectiveCamera,
    w: number,
    h: number,
    fast: boolean,
    fixedRoom = false,
  ) {
    const scale = Math.min(
      fast ? 1 : devicePixelRatio,
      Math.sqrt((fast ? 290000 : 1750000) / (w * h)),
      2,
    );
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    if (!this.image || this.image.width !== w || this.image.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.image = this.ctx.createImageData(w, h);
      this.depth = new Float32Array(w * h);
    }

    const m = new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ).elements;
    const key = fixedRoom ? [w, h, ...m].join("/") : "";
    if (fixedRoom && this.backdrop?.key === key) {
      this.image.data.set(this.backdrop.pixels);
      this.depth.set(this.backdrop.depth);
      parts = parts.slice(-1);
    } else {
      this.backdrop = undefined;
      this.image.data.fill(0);
      this.depth.fill(0);
    }
    const { near } = camera;
    function divide(v: Vertex) {
      v.z = 1 / v.z;
      v.x = ((1 + v.x * v.z) * w) / 2;
      v.y = ((1 - v.y * v.z) * h) / 2;
      return v;
    }
    function clip(a: Vertex, b: Vertex, p: Vertex) {
      // a is still in homogeneous coordinates, b has been projected already
      const t = (near - a.z) / (1 / b.z - a.z);
      blend(a, b, t, p);
      p.x = a.x * (1 - t) + (((b.x * 2) / w - 1) / b.z) * t;
      p.y = a.y * (1 - t) + ((1 - (b.y * 2) / h) / b.z) * t;
      p.z = near;
      return divide(p);
    }
    for (const g of parts) {
      if (fixedRoom && !this.backdrop && g === parts.at(-1)) {
        this.backdrop = {
          pixels: this.image.data.slice(),
          depth: this.depth.slice(),
          key,
        };
      }
      const xyz = g.attributes.position.array,
        col = g.attributes.color.array,
        ids = g.index!.array;
      const verts = this.vertices;
      if (this.flags.length < xyz.length / 3)
        this.flags = new Uint8Array(xyz.length / 3);
      const flags = this.flags;
      for (let i = 0, j = 0; i < xyz.length; i += 3, j++) {
        const v = (verts[j] ??= point());
        const x = xyz[i],
          y = xyz[i + 1],
          z = xyz[i + 2];
        v.x = m[0] * x + m[4] * y + m[8] * z + m[12];
        v.y = m[1] * x + m[5] * y + m[9] * z + m[13];
        v.z = m[3] * x + m[7] * y + m[11] * z + m[15];
        v.r = col[i] * 255;
        v.g = col[i + 1] * 255;
        v.b = col[i + 2] * 255;
        flags[j] =
          (v.z < near ? 1 : 0) |
          (v.x < -v.z ? 2 : 0) |
          (v.x > v.z ? 4 : 0) |
          (v.y < -v.z ? 8 : 0) |
          (v.y > v.z ? 16 : 0);
        if (v.z >= near) divide(v);
      }
      for (let j = 0; j < ids.length; j += 3) {
        let i = ids[j],
          k = ids[j + 1],
          l = ids[j + 2];
        if (flags[i] & flags[k] & flags[l]) continue;
        if (!((flags[i] | flags[k] | flags[l]) & 1)) {
          this.triangle(verts[i], verts[k], verts[l]);
          continue;
        }
        while (!(flags[i] & 1) || flags[l] & 1) [i, k, l] = [k, l, i];
        const a = verts[i],
          b = verts[k],
          c = verts[l],
          v = clip(a, c, this.temp[0]);
        if (flags[k] & 1) this.triangle(v, clip(b, c, this.temp[1]), c);
        else {
          this.triangle(v, clip(a, b, this.temp[1]), b);
          this.triangle(v, b, c);
        }
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }
}
