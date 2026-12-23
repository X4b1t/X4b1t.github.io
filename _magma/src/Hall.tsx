import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { ChevronRight, UsersRound } from "lucide-react";
import { rooms, tables, type Mix } from "./domain";
import { center, layouts, groups } from "./layout";
import floor from "./assets/floor.webp";
import Seat from "./Seat";
const Geometric = lazy(() => import("./Geometric"));
type Props = {
  zone: number;
  table: number;
  preview?: boolean;
  studio?: boolean;
  disabled: number[];
  choose: (zone: number, table: number) => void;
  reset: number;
  count: number;
  mix?: Mix;
};
type Camera = {
  x: number;
  y: number;
  angle: number;
  pitch: number;
  scale: number;
};
const bounds = [
  [780, 820],
  [654, 400],
  [503, 415],
];
export default function Hall(props: Props) {
  const [fallback, setFallback] = useState(false);
  const fail = useCallback(() => setFallback(true), []);
  if (fallback)
    return (
      <Suspense fallback={<div className="plan-error">Загрузка 3D…</div>}>
        <Geometric {...props} />
      </Suspense>
    );
  return (
    <div className={"tour real" + (props.table ? " at-seat" : "")}>
      {!props.studio && <MapView {...props} fail={fail} />}
      {!!props.table && <Seat key={props.table} {...props} fail={fail} />}
    </div>
  );
}
function MapView({
  zone,
  table,
  choose,
  count,
  disabled,
  reset,
  fail,
}: Props & { fail: () => void }) {
  const root = useRef<HTMLDivElement>(null),
    plane = useRef<HTMLDivElement>(null);
  const saved = useRef<Camera | null>(null);
  const latest = useRef({ disabled, choose });
  latest.current = { disabled, choose };
  useLayoutEffect(() => {
    const wrap = root.current!,
      model = plane.current!;
    const pins = Array.from(
      wrap.querySelectorAll<HTMLButtonElement>("[data-pin]"),
    );
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      drag = false,
      x = 0,
      y = 0,
      dx = 0,
      dy = 0,
      turn = 0,
      tilt = 0,
      frame = 0,
      moved = false;
    const origin = table ? layouts[table - 1] : center(zone);
    function target(): Camera {
      const portrait = w < h * 1.03;
      const [width, height] = bounds[zone] ?? [1536, 936];
      const angle = (portrait && zone !== 0 ? -Math.PI / 2 : 0) + turn;
      const pitch = Math.min(
        0.84,
        Math.max(0.04, (zone < 0 ? 0.31 : 0.45) + tilt),
      );
      const ca = Math.abs(Math.cos(angle)),
        sa = Math.abs(Math.sin(angle));
      const scale = Math.min(
        w / (width * ca + height * sa),
        h / (Math.cos(pitch) * (width * sa + height * ca)),
      );
      return {
        ...origin,
        scale: table ? Math.max(w, h) / 240 : scale * 0.922,
        pitch: table ? 0.89 : pitch,
        angle,
      };
    }
    function draw(cam: Camera) {
      saved.current = cam;
      const { angle, pitch, scale, x, y } = cam;
      model.style.transform =
        "rotateX(" +
        pitch +
        "rad) rotateZ(" +
        angle +
        "rad) scale3d(" +
        scale +
        "," +
        scale +
        "," +
        scale +
        ") translate3d(" +
        -x +
        "px," +
        -y +
        "px,0)";
      const ca = Math.cos(angle),
        sa = Math.sin(angle);
      const pos = pins.map((el) => {
        const v = (zone < 0 ? groups : layouts)[Number(el.dataset.pin)];
        const px = (v.x - x) * scale,
          py = (v.y - y) * scale;
        const u = px * ca - py * sa,
          b = px * sa + py * ca;
        const ratio =
          1 /
          (1 -
            (b * Math.sin(pitch) + 16 * scale * Math.cos(pitch)) /
              (Math.max(w, h) * 4));
        return {
          x: w / 2 + u * ratio,
          y:
            h / 2 +
            (b * Math.cos(pitch) - 16 * scale * Math.sin(pitch)) * ratio,
        };
      });
      const compact = pos.some((a, i) =>
        pos
          .slice(i + 1)
          .some(
            (b) =>
              Math.abs(a.x - b.x) < (zone < 0 ? 154 : 108) &&
              Math.abs(a.y - b.y) < 74,
          ),
      );
      wrap.classList.toggle("compact-pins", compact);
      pins.forEach((btn, i) => {
        const gap = compact ? 24 : zone < 0 ? 77 : 52;
        btn.style.left = Math.max(gap, Math.min(w - gap, pos[i].x)) + "px";
        btn.style.top =
          Math.max(
            compact ? 26 : 38,
            Math.min(h - 28, pos[i].y - (compact ? 0 : 32)),
          ) + "px";
      });
    }
    function move(animate: boolean) {
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      if (!w || !h) return;
      wrap.style.perspective = Math.max(w, h) * 4 + "px";
      const dest = target();
      const from = saved.current ?? {
        ...dest,
        scale: dest.scale * 0.83,
        angle: dest.angle - 0.105,
      };
      const t0 = performance.now(),
        duration = reduced.matches || !animate ? 0 : table ? 820 : 690;
      cancelAnimationFrame(frame);
      wrap.classList.add("flying");
      function step(now: number) {
        const f = duration
            ? Math.max(0, Math.min(1, (now - t0) / duration))
            : 1,
          t = f * f * (3 - 2 * f);
        const d = dest.angle - from.angle;
        draw({
          x: from.x + (dest.x - from.x) * t,
          y: from.y + (dest.y - from.y) * t,
          angle: from.angle + Math.atan2(Math.sin(d), Math.cos(d)) * t,
          pitch: from.pitch + (dest.pitch - from.pitch) * t,
          scale: from.scale * Math.pow(dest.scale / from.scale, t),
        });
        if (f < 1) frame = requestAnimationFrame(step);
        else {
          frame = 0;
          wrap.classList.remove("flying");
        }
      }
      step(t0);
    }
    move(true);
    const ro = new ResizeObserver(() => {
      if (w !== wrap.clientWidth || h !== wrap.clientHeight) move(false);
    });
    ro.observe(wrap);
    wrap.onpointerdown = (e) => {
      if (frame || table || drag || (e.target as HTMLElement).closest("button"))
        return;
      x = e.clientX;
      y = e.clientY;
      drag = true;
      moved = false;
      wrap.setPointerCapture(e.pointerId);
    };
    wrap.onpointermove = (e) => {
      if (!drag || !wrap.hasPointerCapture(e.pointerId)) return;
      dx = e.clientX - x;
      dy = e.clientY - y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      x = e.clientX;
      y = e.clientY;
      moved = true;
      turn += dx * 0.006;
      tilt += dy * 0.004;
      draw(target());
    };
    wrap.onpointerup = (e) => {
      if (!drag || moved || !saved.current) return;
      const rect = wrap.getBoundingClientRect();
      const { x, y, angle, pitch, scale } = saved.current;
      const cy = e.clientY - rect.top - h / 2;
      const z =
        cy / (Math.cos(pitch) + (cy * Math.sin(pitch)) / (Math.max(w, h) * 4));
      const u =
        (e.clientX - rect.left - w / 2) *
        (1 - (z * Math.sin(pitch)) / (Math.max(w, h) * 4));
      const px = x + (u * Math.cos(angle) + z * Math.sin(angle)) / scale,
        py = y + (z * Math.cos(angle) - u * Math.sin(angle)) / scale;
      if (px < 30 || px > 1510 || py < 62 || py > 951) return;
      if (zone === -1)
        latest.current.choose(px < 804 ? 0 : py < 409 ? 1 : 2, 0);
      else {
        const id =
          layouts.findIndex(
            (l, i) =>
              tables[i].room === zone &&
              Math.abs(l.x - px) < 144 &&
              Math.abs(l.y - py) < (zone === 2 ? 94 : 123),
          ) + 1;
        if (id && !latest.current.disabled.includes(id))
          latest.current.choose(zone, id);
      }
    };
    wrap.onlostpointercapture = () => {
      drag = false;
    };
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [zone, table, reset]);
  return (
    <div className="plan-scene" ref={root}>
      <div className="floor-model" ref={plane}>
        <img draggable={false} src={floor} alt="" onError={fail} />
        {layouts.map(({ x, y }, i) => {
          const round = i >= 6,
            W = round ? 87 : i >= 4 ? 55 : 61,
            H = round ? 87 : i >= 4 ? 165 : 171;
          return (
            <div
              className="oak"
              key={i}
              style={{
                left: x - W / 2,
                top: y - H / 2,
                width: W,
                height: H,
                borderRadius: round ? "50%" : "3px",
                backgroundPosition: -(x - W / 2) + "px " + -(y - H / 2) + "px",
              }}
            />
          );
        })}
      </div>
      {!table &&
        (zone < 0
          ? rooms.map((name, i) => {
              const free = tables.filter(
                (t) => t.room === i && !disabled.includes(t.id),
              ).length;
              return (
                <button
                  className="pin section-pin"
                  key={name}
                  data-pin={i}
                  aria-label={name}
                  onClick={() => choose(i, 0)}
                >
                  <span>
                    {name}
                    <small>{free ? "Свободно · " + free : "Нет мест"}</small>
                  </span>
                  <ChevronRight size={16} />
                  <b>{["Зал", "VIP", "Бар"][i]}</b>
                </button>
              );
            })
          : tables
              .filter((t) => t.room === zone)
              .map((t) => (
                <button
                  className="pin table-pin"
                  key={t.id}
                  data-pin={t.id - 1}
                  aria-label={"Стол №" + t.id}
                  disabled={disabled.includes(t.id)}
                  onClick={() => choose(zone, t.id)}
                >
                  <b>{t.id}</b>
                  <span>
                    {t.capacity < count ? (
                      "Мало мест"
                    ) : disabled.includes(t.id) ? (
                      "Занят"
                    ) : (
                      <>
                        <UsersRound size={14} />
                        {t.capacity}
                      </>
                    )}
                  </span>
                </button>
              )))}
    </div>
  );
}
