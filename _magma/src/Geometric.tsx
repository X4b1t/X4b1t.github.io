import { useEffect, useRef, useState } from "react";
import { SoftwareRenderer } from "./software";
import {
  Mesh,
  Scene,
  PerspectiveCamera,
  ShaderMaterial,
  WebGLRenderer,
  Vector3,
} from "three";
import { buildLounge, seats, zones, lowView } from "./lounge";
import { apply, frame, interpolate, type Viewpoint } from "./camera";
import { ChevronRight, UsersRound } from "lucide-react";
import { hookah, tableOffset } from "./hookah";
import { tables, rooms, type Mix } from "./domain";

type Props = Viewpoint & {
  disabled: number[];
  choose: (zone: number, table: number) => void;
  reset: number;
  count: number;
  mix?: Mix;
};

export default function Hall(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const refresh = useRef(() => {});
  const sync = useRef<(reset: boolean) => void>(() => {});
  const state = useRef(props);
  const [failed, fail] = useState(false);
  const { zone, table, choose, disabled, count } = props;
  useEffect(() => {
    const root = host.current!;
    let canvas = document.createElement("canvas");
    const camera = new PerspectiveCamera(45, 1, 0.035, 130);
    const parts = buildLounge();
    const scene = new Scene();
    const material = new ShaderMaterial({
      vertexColors: true,
      uniforms: {
        lamps: { value: seats.map((t) => new Vector3(t.x, 2.29, t.z)) },
      },
      vertexShader:
        "varying vec3 tint;varying vec3 wp;void main(){wp=position;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
        varying vec3 tint;
        varying vec3 wp;
        uniform vec3 lamps[8];
        float grain(vec3 p){
          p=fract(p*.1031);
          p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        float pool(vec2 offset,float radius) {
          return exp(-dot(offset,offset)*radius);
        }
        void main(){
          vec3 rgb=tint;
          float d=length(cameraPosition-wp);
          float fibre=grain(floor(wp*240.))-.5;
          float band=grain(floor(wp*vec3(3.,5.,189.)))-.5;
          if(wp.y>.816 && wp.y<.904 && tint.r>1.2*tint.b) rgb*=1.+band*.093;
          rgb*=1.+fibre*.11/(1.+d*.25);
          // Warm pools under each shade, reflected blue from the shelves.
          vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
          if(cameraPosition.y<2.46 && max(rgb.r,rgb.b)<.985){
            vec3 V=normalize(cameraPosition-wp);
            float diff=0.;
            float spec=0.;
            for(int i=0;i<8;i++){
              vec3 L=lamps[i]-wp;
              float w=1./(.7+dot(L,L));
              vec3 H=normalize(normalize(L)+V);
              diff+=w*max(0.,dot(N,normalize(L)));
              spec+=w*pow(max(dot(N,H),0.),25.);
            }
            float ao=.77+.23*smoothstep(.0,.28,wp.y);
            rgb*=ao*(vec3(.64,.62,.68)+diff*vec3(1.06,.92,.73));
            rgb+=vec3(1.,.74,.49)*spec*.39;
            rgb+=vec3(.26,.032,.115)*pool(wp.xy-vec2(-.67,2.5),2.8)*pool(vec2(wp.z+2.42,0.),.91);
            rgb+=vec3(.066,.084,.34)*pool(wp.yz-vec2(1.28,-4.52),1.24)*pool(vec2(wp.x+.67,0.),.17);
            rgb+=vec3(.47,.052,.18)*pool(wp.xz-vec2(-1.45,4.89),.18);
          }
          gl_FragColor=vec4(rgb,1.);
        }`,
    });
    const meshes = parts.map((part) => new Mesh(part, material));
    scene.add(...meshes);
    let gl: WebGLRenderer | undefined, soft: SoftwareRenderer | undefined;
    try {
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
      });
      if (context) gl = new WebGLRenderer({ canvas, context, alpha: true });
    } catch {
      canvas = document.createElement("canvas");
    }
    if (gl) gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    else
      try {
        soft = new SoftwareRenderer(canvas);
      } catch {
        fail(true);
        return;
      }
    canvas.setAttribute("aria-label", "Интерактивная 3D-модель Магмы");
    root.prepend(canvas);
    const halos = document.createElement("canvas");
    halos.className = "halos";
    canvas.after(halos);
    const brush = halos.getContext("2d");
    function lighting() {
      if (!brush) return;
      const ctx = brush;
      ctx.clearRect(0, 0, w, h);
      const light = (
        x: number,
        y: number,
        z: number,
        color: string,
        size: number,
      ) => {
        const v = new Vector3(x, y, z).project(camera);
        if (
          v.z >= 1 ||
          v.z <= 0 ||
          Math.abs(v.x) > 1.38 ||
          Math.abs(v.y) > 1.38
        )
          return;
        const u = ((1 + v.x) * w) / 2,
          l = ((1 - v.y) * h) / 2;
        const r = Math.min(
          h * 0.5,
          ((1 - v.z) * h * size * camera.projectionMatrix.elements[5]) / 0.14,
        );
        const gradient = ctx.createRadialGradient(u, l, 0, u, l, r);
        gradient.addColorStop(0, color + "a3");
        gradient.addColorStop(0.21, color + "54");
        gradient.addColorStop(1, color + "00");
        ctx.fillStyle = gradient;
        ctx.fillRect(u - r, l - r, 2 * r, 2 * r);
      };
      for (const { x, z } of seats) {
        light(x + 0.41, 1.07, z - 0.138, "#ffab3e", 0.31);
        if (camera.position.y < 2.46) light(x, 2.45, z, "#ffa344", 1.08);
      }
      if (camera.position.y < 2.46) {
        light(-0.67, 2.55, -2.38, "#ff0074", 1.64);
        light(-1.49, 2.55, 4.7, "#ff0074", 1.95);
      }
    }
    const lost = () => fail(true);
    canvas.addEventListener("webglcontextlost", lost);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      animation = 0,
      yaw = 0,
      pitch = 0;
    let pose: ReturnType<typeof frame> | undefined;
    let dragging = false,
      x = 0,
      y = 0,
      hasMoved = false;
    let focused = -1;
    let model: Mesh | undefined,
      spin = 0,
      rotation = 0;
    const pivot = new Vector3();
    function updateModel() {
      if (model) {
        scene.remove(model);
        model.geometry.dispose();
        model = undefined;
      }
      spin = 0;
      const { mix, table } = state.current;
      if (!mix || !table) return;
      pivot.copy(seats[table - 1]).add(tableOffset);
      model = new Mesh(
        hookah(mix).rotateY(rotation).translate(pivot.x, pivot.y, pivot.z),
        material,
      );
      scene.add(model);
    }
    updateModel();
    sync.current = (reset = false) => {
      if (reset) rotation = 0;
      updateModel();
      if (pose && !animation) draw(pose);
    };
    const target = () => {
      if (state.current.preview) {
        const bounds = root.getBoundingClientRect();
        const controls = root
          .parentElement!.querySelector(".kit-overlay")
          ?.getBoundingClientRect();
        const top = controls
          ? root
              .parentElement!.querySelector(".tour-top")!
              .getBoundingClientRect().bottom + 8
          : 28;
        const bottom =
          controls && controls.left < bounds.right
            ? Math.max(0, bounds.bottom - controls.top)
            : 10;
        const pad = Math.min(h * 0.69, top + bottom);
        return frame(
          state.current,
          w,
          h,
          0,
          0,
          pad,
          Math.max(-0.58, (top - bottom) / h),
        );
      }
      const top =
        root.parentElement!.querySelector(".tour-top")!.getBoundingClientRect()
          .bottom + 10;
      const bottom =
        h -
        root
          .parentElement!.querySelector(".tour-bottom")!
          .getBoundingClientRect().top +
        8;
      return frame(
        state.current,
        w,
        h,
        yaw,
        pitch,
        Math.min(top + bottom, h * 0.52),
        (top - bottom) / h,
      );
    };
    function draw(p: ReturnType<typeof frame>, fast = false) {
      pose = p;
      apply(camera, p, w / h);
      for (const m of meshes)
        m.visible = !lowView(m.geometry) || p.eye.y < 2.46;
      if (model && spin) {
        model.geometry
          .translate(-pivot.x, -pivot.y, -pivot.z)
          .rotateY(spin)
          .translate(pivot.x, pivot.y, pivot.z);
        rotation = (rotation + spin) % (2 * Math.PI);
        spin = 0;
      }
      const visible = parts.filter((_, i) => meshes[i].visible);
      if (model) visible.push(model.geometry);
      if (gl) gl.render(scene, camera);
      else
        soft!.render(
          visible,
          camera,
          w,
          h,
          fast && !state.current.preview,
          !!(state.current.preview && model && (!fast || dragging)),
        );
      if (state.current.preview) brush?.clearRect(0, 0, w, h);
      else lighting();
      if (state.current.table || (root.classList.contains("flying") && fast))
        return;
      const pins = Array.from(root.querySelectorAll<HTMLElement>("[data-pin]"));
      const centers: Vector3[] = [];
      root.classList.remove("compact-pins");
      const widths = pins.map((el) => el.offsetWidth);
      pins.forEach((el, i) => {
        const k = Number(el.dataset.pin);
        const v = (state.current.zone === -1 ? zones[k] : seats[k])
          .clone()
          .project(camera);
        const x = Math.min(
          w - widths[i] / 2 - 5,
          Math.max(widths[i] / 2 + 5, ((1 + v.x) * w) / 2),
        );
        const center = new Vector3(x, ((1 - v.y) * h) / 2, 0);
        if (
          centers.some(
            (c, j) =>
              Math.abs(c.x - x) < (widths[i] + widths[j]) / 2 + 5 &&
              Math.abs(c.y - center.y) < 65,
          )
        )
          root.classList.add("compact-pins");
        centers.push(center);
        el.style.left = x + "px";
        el.style.top = (1 - v.y) * 50 + "%";
      });
    }
    function move() {
      if (!w || !h) return;
      yaw = pitch = 0;
      cancelAnimationFrame(animation);
      const next = target();
      const from = pose ?? {
        ...next,
        eye: next.eye.clone().multiplyScalar(1.18),
        yaw: next.yaw + 0.095,
      };
      const duration =
        reduce.matches ||
        (!pose &&
          (state.current.preview ||
            state.current.walk != null ||
            state.current.table))
          ? 0
          : !pose
            ? 620
            : state.current.preview
              ? 480
              : state.current.table
                ? 1150
                : 900;
      const start = performance.now();
      root.classList.add("flying");
      dragging = false;
      const step = (now: number) => {
        const f = duration
          ? Math.min(1, Math.max(0, (now - start) / duration))
          : 1;
        if (f < 1) {
          draw(interpolate(from, next, f), true);
          animation = requestAnimationFrame(step);
        } else {
          draw(next);
          root.classList.remove("flying");
          animation = 0;
        }
      };
      step(start);
    }
    refresh.current = move;
    const size = new ResizeObserver(() => {
      w = root.clientWidth;
      h = root.clientHeight;
      if (!w || !h) return;
      halos.width = w;
      halos.height = h;
      gl?.setSize(w, h, false);
      if (!pose) move();
      else {
        cancelAnimationFrame(animation);
        animation = 0;
        root.classList.remove("flying");
        draw(target());
      }
    });
    size.observe(root);
    function hit(e: PointerEvent) {
      if (
        !pose ||
        state.current.walk != null ||
        state.current.table ||
        animation
      )
        return -1;
      const bounds = root.getBoundingClientRect();
      const dir = new Vector3(
        (2 * (e.clientX - bounds.left)) / w - 1,
        1 - (2 * (e.clientY - bounds.top)) / h,
        0.5,
      )
        .unproject(camera)
        .sub(pose.eye);
      if (dir.y >= 0) return -1;
      const p = pose.eye
        .clone()
        .addScaledVector(dir, (0.9 - pose.eye.y) / dir.y);
      if (Math.abs(p.z) > 4.86 || Math.abs(p.x) > 8) return -1;
      if (state.current.zone === -1)
        return p.x < -3.13 ? 1 : p.x > 2.02 ? 0 : 2;
      let best = -1,
        distance = 3.4;
      for (const [i, seat] of seats.entries()) {
        const d = seat.distanceToSquared(p);
        if (tables[i].room === state.current.zone && d < distance) {
          distance = d;
          best = i;
        }
      }
      return state.current.disabled.includes(best + 1) ? -1 : best;
    }
    canvas.onpointermove = (e) => {
      if (!dragging) {
        const i = hit(e);
        if (focused !== i) {
          focused = i;
          root
            .querySelectorAll<HTMLElement>("[data-pin]")
            .forEach((el) =>
              el.classList.toggle("hovered", Number(el.dataset.pin) === i),
            );
          canvas.style.cursor = i < 0 ? "grab" : "pointer";
        }
        return;
      }
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - x,
        dy = e.clientY - y;
      if (!hasMoved && Math.hypot(dx, dy) < 4) return;
      hasMoved = true;
      x = e.clientX;
      y = e.clientY;
      if (state.current.preview) {
        spin += dx * 0.016;
        if (!animation)
          animation = requestAnimationFrame(() => {
            draw(target(), true);
            animation = 0;
          });
        return;
      }
      const seated = !!state.current.table || state.current.walk != null;
      yaw += dx * (seated ? 0.006 : -0.006);
      pitch = Math.min(
        seated ? 0.59 : 0.4,
        Math.max(seated ? -0.81 : -0.41, pitch + dy * 0.005),
      );
      if (!animation)
        animation = requestAnimationFrame(() => {
          draw(target(), true);
          animation = 0;
        });
    };
    canvas.onlostpointercapture = (e) => {
      if (!dragging) return;
      dragging = false;
      if (hasMoved) {
        cancelAnimationFrame(animation);
        animation = 0;
        draw(target());
      }
    };
    canvas.onpointerup = (e) => {
      if (!dragging || hasMoved) return;
      const k = hit(e);
      if (k >= 0)
        state.current.choose(
          state.current.zone < 0 ? k : state.current.zone,
          state.current.zone < 0 ? 0 : k + 1,
        );
    };
    return () => {
      cancelAnimationFrame(animation);
      size.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      parts.forEach((g) => g.dispose());
      model?.geometry.dispose();
      material.dispose();
      gl?.dispose();
      canvas.remove();
      halos.remove();
    };
  }, []);
  useEffect(() => {
    const prev = state.current;
    state.current = props;
    if (
      prev.table !== table ||
      prev.mix !== props.mix ||
      prev.reset !== props.reset
    )
      sync.current(prev.reset !== props.reset);
    if (
      prev.preview !== props.preview ||
      prev.table !== table ||
      prev.zone !== zone ||
      prev.walk !== props.walk ||
      (!props.preview && prev.reset !== props.reset)
    )
      refresh.current();
  }, [props]);
  return failed ? (
    <div className="plan-error">
      {props.preview
        ? "3D недоступно. Выберите детали ниже."
        : "3D недоступно. Откройте список столов."}
    </div>
  ) : (
    <div className="tour" ref={host}>
      {props.walk == null &&
        !table &&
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
