import { elements, longitude, projectTube } from "./optics";
import type { Mix } from "./domain";
import glass from "./assets/glass.webp";
import stems from "./assets/stems.webp";
import heads from "./assets/heads.webp";
type Piece = ReturnType<typeof elements>[number];
const assets = new Map<string, Promise<HTMLImageElement>>();
export function photo(url: string) {
  let load = assets.get(url);
  if (!load) {
    const img = new Image();
    img.src = url;
    load = img
      .decode()
      .then(() => img)
      .catch((e) => {
        assets.delete(url);
        throw e;
      });
    assets.set(url, load);
  }
  return load;
}
export async function loadParts() {
  const [a, b, c] = await Promise.all([
    photo(glass),
    photo(stems),
    photo(heads),
  ]);
  return { glass: a, stems: b, heads: c };
}
type Atlas = Awaited<ReturnType<typeof loadParts>>;
type Brush = CanvasRenderingContext2D;
function prepare(p: Piece, image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, p.x, p.y, p.w, p.h, 0, 0, p.w, p.h);
  const texture = ctx.getImageData(0, 0, p.w, p.h),
    frame = ctx.createImageData(p.w, p.h);
  const rows: { lo: number; hi: number }[] = [];
  const normals = new Float32Array(p.w * p.h);
  const data = texture.data;
  const width = p.w;
  const start = p.asset === "heads" ? 0.33 : p.asset === "stems" ? 0.17 : 0;
  const end = p.asset === "stems" ? 0.73 : 1;
  // Cache the surface normals once for all subsequent frames.
  for (let y = Math.ceil(start * p.h); y < Math.floor(end * p.h); y++) {
    let l = 0,
      r = width - 1;
    while (l < r && data[4 * (y * width + l) + 3] < 185) l++;
    while (r > l && data[4 * (y * width + r) + 3] < 185) r--;
    if (r - l < 6) continue;
    const lo = y * width + l,
      hi = y * width + r;
    rows.push({ lo, hi });
    for (let j = lo + 1; j < hi; j++)
      normals[j] = longitude(((j - lo) * 2) / (hi - lo) - 1, 0, -1);
  }
  let last = 0;
  function rotate(a: number) {
    if (a === last) return;
    last = a;
    if (!a) {
      ctx.putImageData(texture, 0, 0);
      return;
    }
    const ca = Math.cos(a),
      sa = Math.sin(a);
    const amt = p.asset === "heads" ? 0.91 : p.asset === "glass" ? 0.2 : 0.32;
    const pixels = frame.data;
    pixels.set(data);
    for (const { lo, hi } of rows) {
      const radius = (hi - lo) * 0.5;
      const first = lo + radius * (1 - ca);
      for (let j = lo + 1; j < hi; j++) {
        const idx = j * 4,
          z = normals[j];
        const id = 4 * Math.round(first + (j - lo) * ca - z * radius * sa);
        if (data[id + 3] < 172 || data[idx + 3] < 180) continue;
        const factor = amt * Math.min(1, z * 3);
        for (let c = 0; c < 3; c++)
          pixels[idx + c] =
            data[idx + c] * (1 - factor) + data[id + c] * factor;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }
  return { p, canvas, rotate };
}
function tube(
  ctx: Brush,
  path: ReturnType<typeof projectTube>,
  front: boolean,
  m: Mix,
) {
  const accent = {
    Сталь: "#c7cedd",
    Карбон: "#d23c81",
    Орех: "#965033",
    Латунь: "#e5a457",
  }[m.shaft];
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1],
      b = path[k];
    if (a.depth >= 0 !== front) continue;
    const metal = k > 72 || k < 7;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 1;
    const r = metal ? 0.014 : 0.011;
    const nx = (r * dy) / len,
      ny = (-r * dx) / len;
    const grad = ctx.createLinearGradient(
      a.x - nx,
      a.y - ny,
      a.x + nx,
      a.y + ny,
    );
    grad.addColorStop(0, "#0d0813");
    grad.addColorStop(0.31, metal ? accent : "#322635");
    grad.addColorStop(0.41, metal ? "#ffe5d2" : "#63506b");
    grad.addColorStop(0.7, metal ? "#482f33" : "#1e1423");
    grad.addColorStop(1, "#120d15");
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = 2 * r;
    ctx.strokeStyle = grad;
    ctx.lineCap = "round";
    ctx.stroke();
  }
}
function shadow(
  ctx: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  center: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, center);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
export class Product {
  private pieces: ReturnType<typeof prepare>[] = [];
  private last: Mix | undefined;
  constructor(private atlas: Atlas) {}
  draw(
    ctx: Brush,
    m: Mix,
    x: number,
    foot: number,
    size: number,
    angle: number,
  ) {
    if (
      !this.last ||
      this.last.bowl !== m.bowl ||
      this.last.flask !== m.flask ||
      this.last.shaft !== m.shaft
    ) {
      const previous = this.pieces;
      this.pieces = elements(m).map((p, i) => {
        const old = previous[i];
        return old?.p.x === p.x && old.p.y === p.y
          ? old
          : prepare(p, this.atlas[p.asset]);
      });
      this.last = m;
    }
    ctx.save();
    ctx.translate(x, foot - size);
    ctx.scale(size, size);
    shadow(ctx, 0.041, 0.997, 0.34, 0.047, "#16050ee6");
    shadow(ctx, 0, 0.998, 0.165, 0.021, "#0f070c");
    const path = projectTube(angle);
    tube(ctx, path, false, m);
    for (const { canvas, p, rotate } of this.pieces) {
      rotate(angle);
      const scale = p.height / p.h;
      const left = -p.c * scale;
      ctx.save();
      if (p.asset === "glass" && m.base !== "Вода")
        ctx.filter =
          m.base === "Чай"
            ? "sepia(.9) saturate(2)"
            : "hue-rotate(106deg) saturate(1.5)";
      ctx.drawImage(canvas, left, p.top, canvas.width * scale, p.height);
      ctx.restore();
      if (p.asset === "heads") {
        const top = p.top + 0.18 * p.height;
        if (m.heat === "Фольга") {
          const foil = ctx.createLinearGradient(-0.073, 0, 0.073, 0);
          for (let i = 0; i <= 30; i++)
            foil.addColorStop(
              i / 30,
              i % 3 === 0 ? "#f4e6dc" : i % 2 ? "#6f7386" : "#aba4ae",
            );
          ctx.fillStyle = foil;
          ctx.fillRect(-p.height * 0.3, top, p.height * 0.6, 0.144 * p.height);
        }
        if (m.heat === "Камин") {
          const shaft = ctx.createLinearGradient(-0.009, 0, 0.009, 0);
          shaft.addColorStop(0, "#241619");
          shaft.addColorStop(0.4, "#d2c6bf");
          shaft.addColorStop(1, "#342332");
          ctx.fillStyle = shaft;
          ctx.fillRect(-0.009, top - 0.057, 0.018, 0.066);
        }
        ctx.globalCompositeOperation = "screen";
        shadow(ctx, -0.032, top - 0.014, 0.082, 0.052, "#ff38004a");
        ctx.globalCompositeOperation = "source-over";
      }
    }
    tube(ctx, path, true, m);
    ctx.restore();
  }
}
