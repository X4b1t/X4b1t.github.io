import { useRef, useEffect, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { photo, Product, loadParts } from "./product";

import type { Mix } from "./domain";
import views from "./assets/views.webp";
import views2 from "./assets/views2.webp";
import smoke from "./assets/smoke.webp";

type Props = {
  table: number;
  mix?: Mix;
  preview?: boolean;
  studio?: boolean;
  reset: number;
  fail: () => void;
};
// Each table starts on its own photograph. Beyond the front view,
// adjacent directions blend into a sequence of views of the same lounge.
import { layouts } from "./layout";
export default function Seat({
  table,
  mix,
  preview,
  studio,
  reset,
  fail,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [detail, zoom] = useState(false);
  const [ready, loaded] = useState(false);
  const state = useRef({ mix, preview, detail });
  const paint = useRef(() => {});
  const home = useRef(() => {});
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) {
      fail();
      return;
    }
    let disposed = false,
      request = 0,
      settle = 0,
      pan = 0,
      tilt = 0,
      spin = 0,
      drag = false,
      startX = 0,
      startY = 0;
    let observed: Element | null = null;
    let bg: HTMLImageElement[], product: Product | undefined;
    const resize = new ResizeObserver(schedule);
    const root = canvas.closest(".booking-tour");
    resize.observe(canvas);

    function schedule() {
      if (!request && !disposed) request = requestAnimationFrame(render);
    }
    function render() {
      request = 0;
      if (!bg || !ctx || disposed) return;
      const { mix, preview, detail } = state.current;
      const {
        width: w,
        height: h,
        top,
        right,
      } = canvas.getBoundingClientRect();
      if (!w || !h) return;
      const scale = Math.min(
        devicePixelRatio || 1,
        drag ? 1 : 2,
        Math.sqrt(2250000 / (w * h)),
      );
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingQuality = drag ? "low" : "high";
      const panel = root?.querySelector(".kit-overlay,.tour-bottom") ?? null;
      if (panel !== observed) {
        if (observed) resize.unobserve(observed);
        if (panel) resize.observe(panel);
        observed = panel;
      }
      const controls = panel?.getBoundingClientRect();
      const head =
        (root?.querySelector(".tour-top")?.getBoundingClientRect().bottom ??
          0) - top;
      const end = controls && controls.left < right ? controls.top - top : h;
      let x = w * 0.5,
        foot = 0.89 * h,
        size = Math.min(h * 0.802, w * 1.09);
      if (studio) {
        ctx.drawImage(bg[0], 0, 0, w, h);
        if (detail) {
          size = Math.min(w * 2.68, h * 2.82);
          foot = 0.075 * h + size * 0.986;
        }
      } else {
        foot = Math.min(h * 0.84, end - (mix ? 17 : 0));
        const roomH = Math.max(foot / 0.88, (h - end) * 0.4);
        const roomW = Math.max(roomH * 1.5, w * 1.06);
        const v = preview ? 0 : pan,
          idx = Math.floor(v + 0.5);
        const angle = v - idx;
        const { view, sides } = layouts[table - 1];
        const seq = [view, ...sides];
        const dir = (index: number) => seq[((index % 4) + 4) % 4];
        const panorama = (i: number, delta: number) => {
          const id = dir(i),
            tile = id % 4;
          const image = bg[id >> 2],
            iw = image.width * 0.5,
            ih = image.height * 0.5;
          const sx = (tile % 2) * iw + 3,
            sy = (tile >> 1) * ih + 3;
          const shift = (roomW - w) * Math.sin(delta * Math.PI) * 0.5;
          const dx = (w - roomW) / 2 + shift,
            dy = preview ? 0 : tilt * roomH;
          const edge = dy + roomH;
          ctx.drawImage(image, sx, sy, iw - 6, ih - 6, dx, dy, roomW, roomH);
          if (edge < h)
            ctx.drawImage(
              image,
              sx,
              sy + ih * 0.927,
              iw - 6,
              ih * 0.05,
              dx,
              edge - 1,
              roomW,
              h - edge + 1,
            );
        };
        panorama(idx, angle);
        if (Math.abs(angle) > 0.34) {
          ctx.globalAlpha = (Math.abs(angle) - 0.34) / 0.32;
          panorama(idx + Math.sign(angle), angle - Math.sign(angle));
          ctx.globalAlpha = 1;
        }
        const shadow = ctx.createLinearGradient(0, h * 0.54, 0, h);
        shadow.addColorStop(0, "#0d000500");
        shadow.addColorStop(1, "#09040ade");
        ctx.fillStyle = shadow;
        ctx.fillRect(0, 0, w, h);
        const available = foot - head - 17;
        size = Math.min(w * 1.02, available * (preview ? 0.962 : 0.795));
        foot += preview ? 0 : tilt * roomH;
        const offset = v - Math.round(v / 4) * 4;
        x += Math.max(roomW, w * 1.9) * offset;
        if (!preview) x -= Math.min(size * 0.09, w * 0.052);
      }
      if (product && mix && x + size * 0.55 > 0 && x - size * 0.55 < w)
        product.draw(ctx, mix, x, foot, size, spin);
      loaded(true);
    }
    let pending = !!state.current.mix;
    Promise.all([
      studio
        ? Promise.all([photo(smoke)])
        : Promise.all([photo(views), photo(views2)]),
      pending ? loadParts() : undefined,
    ])
      .then(([images, atlas]) => {
        if (disposed) return;
        bg = images;
        if (atlas) product = new Product(atlas);
        schedule();
      })
      .catch(() => {
        if (!disposed) fail();
      });
    paint.current = () => {
      if (state.current.mix && !product && !pending) {
        pending = true;
        loadParts()
          .then((a) => {
            if (!disposed) {
              product = new Product(a);
              schedule();
            }
          })
          .catch(() => {
            if (!disposed) fail();
          });
      }
      schedule();
    };
    home.current = () => {
      cancelAnimationFrame(settle);
      spin = pan = tilt = 0;
      schedule();
    };
    canvas.onpointerdown = (e) => {
      if (drag) return;
      cancelAnimationFrame(settle);
      canvas.setPointerCapture(e.pointerId);
      drag = true;
      startX = e.clientX;
      startY = e.clientY;
    };
    canvas.onpointermove = (e) => {
      if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - startX,
        dy = e.clientY - startY;
      if (state.current.preview) spin += dx * 0.015;
      else {
        pan += dx / Math.max(380, canvas.clientWidth * 0.85);
        tilt = Math.max(-0.12, Math.min(0, tilt + dy / canvas.clientHeight));
      }
      startX = e.clientX;
      startY = e.clientY;
      schedule();
    };
    canvas.onlostpointercapture = () => {
      drag = false;
      schedule();
      // Do not leave a double exposure at the seam between two views.
      const goal = Math.round(pan);
      if (state.current.preview || Math.abs(goal - pan) <= 0.34) return;
      const start = pan,
        since = performance.now();
      const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 240;
      function finish(now: number) {
        const t = duration
          ? Math.min(1, Math.max(0, (now - since) / duration))
          : 1;
        pan = goal + (start - goal) * (1 - t) ** 3;
        schedule();
        if (t < 1) settle = requestAnimationFrame(finish);
      }
      finish(since);
    };
    return () => {
      disposed = true;
      resize.disconnect();
      cancelAnimationFrame(request);
      cancelAnimationFrame(settle);
    };
  }, [table, studio, fail]);
  useEffect(() => {
    state.current = { mix, preview, detail };
    paint.current();
  }, [mix, preview, detail]);
  useEffect(() => {
    home.current();
  }, [reset, preview]);
  return (
    <div
      className={"lens" + (studio ? " studio" : "") + (ready ? " ready" : "")}
    >
      {!ready && <div className="plan-error">Загружаем ракурс…</div>}
      <canvas
        ref={ref}
        aria-label={studio ? "Кальян в сборе" : "Вид из-за стола №" + table}
      />
      {studio && (
        <button className="macro" onClick={() => zoom(!detail)}>
          {detail ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
          {detail ? "Весь кальян" : "Чаша крупно"}
        </button>
      )}
    </div>
  );
}
