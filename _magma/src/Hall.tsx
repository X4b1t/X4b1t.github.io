import { useEffect, useRef, useState } from "react";
import { SoftwareRenderer } from "./software";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RotateCcw, Move3d } from "lucide-react";
import { tables } from "./domain";
type Props = {
  selected: number;
  disabled: number[];
  select: (id: number) => void;
};
export default function Hall({ selected, disabled, select }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const reset = useRef(() => {});
  const [failed, fail] = useState(false);
  useEffect(() => {
    const wrap = host.current!;
    let renderer: T.WebGLRenderer | SoftwareRenderer;
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", {
        antialias: true,
        alpha: true,
      });
      renderer = context
        ? new T.WebGLRenderer({ canvas, context, alpha: true })
        : new SoftwareRenderer();
      if (renderer instanceof SoftwareRenderer && !renderer.ctx) {
        fail(true);
        return;
      }
    } catch {
      renderer = new SoftwareRenderer();
    }
    const canvas = renderer.domElement;
    wrap.prepend(canvas);
    canvas.addEventListener("webglcontextlost", () => fail(true));
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    const camera = new T.OrthographicCamera(-9, 9, 6, -6, 0.1, 100);
    const scene = new T.Scene();
    const geo = new Map<string, T.BufferGeometry>(),
      mat = new Map<string, T.Material>();
    function box(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      c: string,
      r = 0,
    ) {
      const key = [w, h, d, r].join("/");
      if (!geo.has(key))
        geo.set(
          key,
          r
            ? new RoundedBoxGeometry(w, h, d, 2, r)
            : new T.BoxGeometry(w, h, d),
        );
      if (!mat.has(c))
        mat.set(
          c,
          c.startsWith("!")
            ? new T.MeshBasicMaterial({ color: c.slice(1) })
            : new T.MeshStandardMaterial({ color: c }),
        );
      const obj = new T.Mesh(geo.get(key), mat.get(c));
      obj.userData = {
        w,
        h,
        d,
        layer:
          y < 0 ? -3 : y === 0 ? -2 : d > 9 || w > 12 ? -1 : y > 0.75 ? 1 : 0,
      };
      obj.position.set(x, y, z);
      scene.add(obj);
      return obj;
    }
    scene.add(new T.HemisphereLight(0xffeddc, 0x847288, 1.65));
    const sun = new T.DirectionalLight(0xffe2bc, 2.1);
    sun.position.set(-4, 8, 5);
    scene.add(sun);
    for (const x of [-5, 4]) {
      const light = new T.PointLight(x < 0 ? 0xff1f84 : 0x985bff, 65, 11);
      light.position.set(x, 2, -3);
      scene.add(light);
    }
    box(0, -0.23, 0, 16, 0.44, 10, "#40353b", 0.2);
    for (let i = -9; i < 10; i++)
      box(0, 0, i * 0.5, 15.95, 0.012, 0.015, "#201924");
    box(0, 1, -4.85, 16, 2, 0.25, "#332735");
    box(0, 1.82, -4.68, 15.97, 0.06, 0.09, "!#ff4b98");
    for (const x of [-7.85, 7.85, 0, 4]) {
      box(x, 0.57, 0, 0.17, 1.15, 9.6, "#29242e");
      box(x, 1.18, 0, 0.1, 0.04, 9.5, "!#f8b477");
    }
    box(5.95, 0.52, -4.2, 3.55, 1, 1, "#6e463e", 0.12);
    box(5.95, 1.06, -4.2, 3.6, 0.09, 1, "!#ff4b94");
    const positions = tables.map(({ id, room }) => {
      const x = [-6, -2, -6, -2, 2, 2, 6, 6][id - 1],
        z = [1, 2, 5, 7].includes(id) ? -2.03 : 2.4;
      const c = ["#91757e", "#634a76", "#784053"][room];
      for (const sign of [-1, 1]) {
        box(x, 0.36, z + sign * 1.12, 2.8, 0.62, 0.82, c, 0.16);
        box(x, 0.84, z + sign * 1.47, 2.8, 0.95, 0.28, c, 0.12);
        for (const side of [-1, 1])
          box(x + side * 1.31, 0.69, z + sign * 1.08, 0.23, 0.56, 0.9, c, 0.09);
      }
      box(x, 0.37, z, 1.35, 0.74, 0.6, "#3a2f35");
      box(x, 0.79, z, 2.48, 0.15, 1.13, "#bd8456", 0.065);
      box(x - 0.94, 0.99, z, 0.2, 0.25, 0.2, "!#ffd093", 0.05);
      return new T.Vector3(x, 1.16, z);
    });
    for (const x of [-7.55, -4, 0.39, 3.55, 7.47])
      for (const z of [-4.05, 0.12, 4.33]) {
        box(x, 0.34, z, 0.54, 0.7, 0.54, "#403749", 0.08);
        for (let a = 0; a < 7; a++)
          box(
            x + Math.sin(a) * 0.16,
            0.98 + (a % 3) * 0.12,
            z + Math.cos(a) * 0.16,
            0.19,
            1,
            0.16,
            a % 2 ? "#428865" : "#235842",
            0.07,
          ).rotation.set(Math.cos(a) * 0.6, a, Math.sin(a) * 0.6);
      }
    const markers = wrap.querySelectorAll<HTMLElement>(".marker");
    let angle = 0.21,
      tilt = 0.92;
    function draw() {
      const w = wrap.clientWidth,
        h = wrap.clientHeight;
      if (!w || !h) return;
      const ratio = w / h;
      const half = Math.max(
        (8.55 * Math.abs(Math.cos(angle)) + 5.6 * Math.abs(Math.sin(angle))) /
          ratio,
        (8.55 * Math.abs(Math.sin(angle)) + 5.6 * Math.abs(Math.cos(angle))) *
          Math.sin(tilt) +
          1.6,
      );
      Object.assign(camera, {
        left: -half * ratio,
        right: half * ratio,
        top: half,
        bottom: -half,
      });
      camera.position.setFromSphericalCoords(30, Math.PI / 2 - tilt, angle);
      camera.lookAt(0, 0.6, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      markers.forEach((el, i) => {
        const p = positions[i].clone().project(camera);
        el.style.left = (p.x + 1) * 50 + "%";
        el.style.top = (1 - p.y) * 50 + "%";
      });
    }
    reset.current = () => {
      angle = 0.21;
      tilt = 0.92;
      draw();
    };
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        angle -= e.movementX * 0.008;
        tilt = T.MathUtils.clamp(tilt + e.movementY * 0.006, 0.58, 1.45);
        draw();
      }
    };
    const ro = new ResizeObserver(() => {
      renderer.setSize(wrap.clientWidth, wrap.clientHeight);
      draw();
    });
    ro.observe(wrap);
    return () => {
      ro.disconnect();
      geo.forEach((g) => g.dispose());
      mat.forEach((m) => m.dispose());
      renderer.dispose();
      canvas.remove();
    };
  }, []);
  return failed ? (
    <p>3D недоступно. Выберите стол из списка ниже.</p>
  ) : (
    <div className="hall" ref={host}>
      {tables.map((t) => (
        <button
          className="marker"
          key={t.id}
          aria-label={"Стол №" + t.id}
          disabled={disabled.includes(t.id)}
          aria-pressed={selected === t.id}
          onClick={() => select(t.id)}
        >
          {t.id}
        </button>
      ))}
      <button
        className="circle reset"
        aria-label="Вернуть ракурс"
        onClick={() => reset.current()}
      >
        <RotateCcw size={17} />
      </button>
      <small>
        <Move3d size={17} /> Вращайте зал пальцем
      </small>
    </div>
  );
}
