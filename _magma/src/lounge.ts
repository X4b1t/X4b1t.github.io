import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  Euler,
  Vector3,
  Float32BufferAttribute,
  Color,
  Quaternion,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { tables } from "./domain";

export const seats = tables.map(
  ({ id }) =>
    new Vector3(
      [-6, -2, -6, -2, 2, 2, 6, 6][id - 1],
      1.04,
      [1, 2, 5, 7].includes(id) ? -2 : 2.37,
    ),
);
export const zones = [-4, 2, 6].map((x) => new Vector3(x, 1, 0));
const pi = Math.PI;
// Bake lighting into vertex colours once. Both renderers use the same indexed meshes.
export function buildLounge() {
  const parts: BufferGeometry[] = [];
  let pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    parts.push(g);
    pos = [];
    colors = [];
    indices = [];
  }
  const cube = new BoxGeometry();
  const leafGeo = new OctahedronGeometry(1);
  function leaf(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a: number,
    tilt: number,
    c: string,
  ) {
    shape(
      leafGeo,
      x,
      y,
      z,
      w,
      h,
      0.017,
      c,
      new Quaternion().setFromEuler(new Euler(tilt, a, 0, "YXZ")),
    );
  }
  const cylinders = new Map<number, BufferGeometry>();
  const soft = new Map<string, BufferGeometry>();
  const p = new Vector3(),
    n = new Vector3(),
    base = new Color();
  function shape(
    geo: BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    q?: Quaternion,
  ) {
    const offset = pos.length / 3;
    const a = geo.attributes.position,
      b = geo.attributes.normal;
    const glow = c[0] === "!";
    base.setStyle(glow ? c.slice(1) : c).convertLinearToSRGB();
    for (let k = 0; k < a.count; k++) {
      p.fromBufferAttribute(a, k).multiply({ x: w, y: h, z: d });
      n.fromBufferAttribute(b, k);
      if (q) {
        p.applyQuaternion(q);
        n.applyQuaternion(q);
      }
      const X = p.x + x,
        Y = p.y + y,
        Z = p.z + z;
      pos.push(X, Y, Z);
      if (glow) {
        colors.push(base.r, base.g, base.b);
        continue;
      }
      const dx = X - (Math.floor((X + 8) / 4) * 4 - 6);
      const dz = Z - (Z < 0 ? -2 : 2.37);
      const warm = Math.max(0, 1 - 0.25 * dx * dx - 0.27 * dz * dz);
      const pink =
        Math.max(0, 1 - Math.abs(Z + 4.7) * 0.39) *
        (0.6 + 0.4 * Math.cos(1.57 * (X + 2)));
      const violet = Math.max(
        0,
        1 - Math.min(Math.abs(X), Math.abs(X - 4), Math.abs(X + 8)) * 0.62,
      );
      const light =
        0.43 +
        0.17 * n.z -
        0.12 * n.x +
        0.32 * n.y +
        0.145 * Math.min(Y, 1) +
        warm * 0.34;
      const ao =
        Y < 0.03 && Math.abs(dx) < 1.49 && Math.abs(dz) < 1.63 ? 0.46 : 1;
      colors.push(
        (base.r * (light + 0.12 * warm) + pink * 0.34 + violet * 0.052) * ao,
        (base.g * light + pink * 0.04 + violet * 0.036) * ao,
        (base.b * (light - 0.08 * warm) + pink * 0.16 + violet * 0.185) * ao,
      );
    }
    if (geo.index) for (const i of geo.index.array) indices.push(offset + i);
    else for (let k = 0; k < a.count; k++) indices.push(offset + k);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    r = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const q =
      rx || ry || rz
        ? new Quaternion().setFromEuler(new Euler(rx, ry, rz))
        : undefined;
    if (!r) return shape(cube, x, y, z, w, h, d, c, q);
    const key = [w, h, d, r].join("/");
    if (!soft.has(key)) soft.set(key, new RoundedBoxGeometry(w, h, d, 1, r));
    shape(soft.get(key)!, x, y, z, 1, 1, 1, c, q);
  }
  function drum(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: string,
    t = 1,
    sides = 16,
  ) {
    const key = t * 100 + sides;
    if (!cylinders.has(key))
      cylinders.set(key, new CylinderGeometry(t, 1, 1, sides));
    shape(cylinders.get(key)!, x, y, z, r, h, r, c);
  }
  function line(a: Vector3, b: Vector3, r: number, c: string) {
    const delta = b.clone().sub(a);
    const q = new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      delta.clone().normalize(),
    );
    shape(
      cube,
      a.x + delta.x / 2,
      a.y + delta.y / 2,
      a.z + delta.z / 2,
      r,
      delta.length(),
      r,
      c,
      q,
    );
  }
  function neon(x: number, z: number, s: number) {
    const v = (u: number, v: number) =>
      new Vector3(x + (u - 36) * s, 2.52 + (30 - v) * s, z);
    const points = [v(4, 55), v(39, 5), v(28, 43), v(65, 6), v(48, 49)];
    for (let i = 1; i < points.length; i++) {
      line(points[i - 1], points[i], s * 3.6, "!#ff1687");
      line(
        points[i - 1].clone().add(new Vector3(0, 0, s * 1.7)),
        points[i].clone().add(new Vector3(0, 0, s * 1.7)),
        s * 2,
        "!#ffd8ef",
      );
    }
    box(x + s * 30, 2.52 - s * 15, z, s * 7, s * 7, s * 6, "!#ff72b9", s * 3);
  }
  const led = "!#ff3285",
    gold = "!#ffcf87",
    dark = "#231922";
  box(0, -0.22, 0, 16.2, 0.4, 10.2, dark);
  box(0, -0.14, 0, 16.22, 0.034, 10.22, led);
  // Slabs and ribbed rear wall
  for (let i = 0; i < 20; i++)
    shape(
      new BoxGeometry(16, 0.025, 0.494, 64, 1, 2),
      0,
      -0.013,
      i * 0.5 - 4.75,
      1,
      1,
      1,
      i % 2 ? "#514042" : "#574649",
    );
  shape(
    new BoxGeometry(16, 3.8, 0.18, 64, 5, 1),
    0,
    1.9,
    -4.9,
    1,
    1,
    1,
    "#30232c",
  );
  for (let i = -39; i <= 39; i++)
    box(i * 0.2, 1.88, -4.78, 0.16, 3.74, 0.064, "#35252a");
  for (let h of [0.12, 3.66]) box(0, h, -4.71, 16, 0.035, 0.045, led);
  for (const x of [-2, 6]) neon(x, -4.61, 0.033);
  for (const x of [-6, 2]) {
    box(x, 2.42, -4.67, 2.96, 2.51, 0.1, "#131628");
    for (let j = 0; j < 3; j++) {
      const y = 1.41 + 0.79 * j;
      box(x, y, -4.53, 2.85, 0.052, 0.31, "#574039");
      box(x, y + 0.032, -4.52, 2.82, 0.027, 0.24, "!#927dff");
      for (let i = 0; i < 7; i++) {
        const u = x + (i - 3) * 0.38;
        for (let k = 0; k < 8; k++) {
          const a = k * 2.4 + i;
          leaf(
            u + 0.158 * Math.sin(a),
            y + 0.24,
            -4.36 + 0.12 * Math.cos(a),
            0.089,
            0.3,
            a,
            0.87,
            "#248653",
          );
        }
      }
    }
  }
  for (const x of [-7.92, 0, 4, 7.92]) {
    for (const z of [-2.67, 2.67]) {
      box(x, 0.46, z, 0.14, 0.94, 4.36, "#2c2737");
      box(x, 0.95, z, 0.13, 0.045, 4.37, gold);
      for (const sign of [-1, 1])
        box(x + sign * 0.073, 0.24, z, 0.02, 0.042, 4.33, "!#895bff");
    }
  }
  for (const x of [-7.48, -4, 0.37, 3.58, 7.44])
    for (const z of [-4.18, 0.03, 4.45]) {
      drum(x, 0.335, z, 0.22, 0.67, "#796051", 1.24, 10);
      drum(x, 0.654, z, 0.28, 0.058, "#cd884d", 1, 10);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          L = 0.87 + (i % 5) * 0.14,
          tilt = 0.15 + (i % 6) * 0.134;
        const R = Math.sin(tilt) * L * 0.5;
        leaf(
          x + Math.sin(a) * R,
          0.68 + Math.cos(tilt) * L * 0.5,
          z + Math.cos(a) * R,
          0.09,
          L * 0.59,
          a,
          tilt,
          ["#458353", "#21593c", "#5b8a4d"][i % 3],
        );
      }
    }
  // Backlit bar
  box(6, 0.56, -4.24, 3.56, 1.1, 0.82, "#62372e");
  box(6, 1.16, -4.24, 3.67, 0.105, 0.92, "#ce8e59");
  box(6, 1.08, -3.81, 3.57, 0.04, 0.04, led);
  for (let i = 0; i < 18; i++) {
    const x = 4.47 + i * 0.18;
    drum(
      x,
      1.38,
      -4.45,
      0.069,
      0.35,
      ["#9a3f40", "#418377", "#bc703c"][i % 3],
      1,
      8,
    );
    drum(x, 1.61, -4.45, 0.032, 0.12, gold, 1, 8);
  }
  for (const [index, { x, z }] of seats.entries()) {
    const room = tables[index].room;
    const cloth = ["#a18472", "#724e84", "#924254"][room];
    const pillow = ["#cd7e34", "#c578a1", "#d29b56"][room];
    for (const s of [-1, 1]) {
      const az = z + s * 1.14;
      box(x, 0.18, az, 2.93, 0.34, 0.96, "#38262a", 0.06);
      for (const k of [-1, 0, 1]) {
        box(x + k * 0.871, 0.46, az, 0.863, 0.26, 0.89, cloth, 0.079);
        box(
          x + k * 0.871,
          0.865,
          z + s * 1.54,
          0.862,
          0.87,
          0.31,
          cloth,
          0.092,
          -s * 0.104,
        );
      }
      for (const k of [-1, 1]) {
        box(x + k * 1.4, 0.56, az, 0.22, 0.73, 1, cloth, 0.075);
        box(
          x + k * 1.042,
          0.85,
          z + s * 1.2,
          0.51,
          0.54,
          0.204,
          k === s ? pillow : "#49333c",
          0.089,
          -s * 0.28,
          -s * k * 0.34,
          -k * 0.19,
        );
      }
      box(x + s * 0.85, 0.4, z, 0.13, 0.8, 0.81, "#42232a");
    }
    box(x, 0.776, z, 2.38, 0.084, 1.12, "#b4723c");
    for (let i = -3; i <= 3; i++) {
      shape(
        new BoxGeometry(2.48, 0.089, 0.156, 18, 1, 1),
        x,
        0.855,
        z + i * 0.158,
        1,
        1,
        1,
        ["#ac7244", "#af7951", "#a66e48"][(i + 3) % 3],
      );
      for (let j = 0; j < 3; j++)
        box(
          x + 0.52 * Math.cos(j * 32 + i),
          0.9,
          z + i * 0.158 + 0.053 * (j - 1),
          0.46 + 0.25 * Math.sin(i + j),
          0.001,
          0.0023,
          "#845834",
        );
    }
    // Glass vessel, shaft, coals, hose and a tea light
    const u = x - 0.43;
    drum(u, 0.905, z, 0.172, 0.009, "#46312b");
    drum(u, 0.94, z, 0.153, 0.074, "#294553");
    drum(u, 1.024, z, 0.151, 0.107, "#3e7783", 0.84);
    drum(u, 1.11, z, 0.127, 0.09, "#87b1ad", 0.48);
    for (let i = 0; i < 5; i++)
      drum(u, 0.949 + i * 0.016, z, 0.155 - i * 0.002, 0.004, "#95bcb0");
    drum(u, 1.151, z, 0.069, 0.016, "#27232a");
    drum(u, 1.18, z, 0.074, 0.06, "#d2914a");
    drum(u, 1.39, z, 0.032, 0.39, "#302934");
    for (let i = 0; i < 9; i++)
      drum(u, 1.23 + i * 0.038, z, 0.036, 0.008, i % 4 ? "#493b39" : "#d19d5c");
    drum(u, 1.55, z, 0.059, 0.039, "#97704a", 1.8);
    drum(u, 1.598, z, 0.144, 0.011, "#251d26");
    drum(u, 1.58, z, 0.15, 0.035, "#b27d48");
    drum(u, 1.65, z, 0.054, 0.112, "#783429", 1.62);
    drum(u, 1.72, z, 0.086, 0.034, "#24161b");
    drum(u, 1.735, z, 0.09, 0.011, "#9f7958");
    drum(u, 1.75, z, 0.055, 0.026, "!#ff633e");
    let last = new Vector3(u, 1.19, z);
    for (let i = 1; i <= 16; i++) {
      const t = i / 16,
        pt = new Vector3(
          u + 0.72 * t,
          1.19 - 0.26 * Math.sin(t * pi * 0.5),
          z + 0.336 * Math.sin(t * 2.3),
        );
      line(last, pt, 0.033, "#27222a");
      last = pt;
    }
    line(last, new Vector3(x + 0.65, 0.932, z + 0.04), 0.043, "#ce915b");
    drum(x + 0.41, 0.907, z - 0.138, 0.105, 0.01, "#493233");
    drum(x + 0.41, 0.952, z - 0.138, 0.087, 0.104, "#e39d4b");
    for (let i = 0; i < 3; i++)
      drum(x + 0.41, 0.918 + i * 0.036, z - 0.138, 0.089, 0.008, "#774b38");
    drum(x + 0.41, 1.036, z - 0.138, 0.078, 0.072, "!#fff1bc", 0.75);
  }
  finish();
  // Only show the enclosing walls, lighting and ceiling below the roof line.
  box(0, 3.98, 0, 16.1, 0.16, 10.1, "#271d23");
  box(0, 1.95, 4.96, 16, 3.9, 0.13, "#503432");
  for (const s of [-1, 1]) {
    box(s * 8, 1.95, 0, 0.14, 3.9, 10, "#56383a");
    for (let z = -4; z <= 4; z += 2)
      box(s * 7.9, 2.19, z, 0.04, 2.55, 0.1, gold);
  }
  for (let i = -15; i <= 15; i++)
    box(i * 0.5, 1.95, 4.85, 0.12, 3.9, 0.095, "#332a38");
  for (const y of [0.25, 3.5]) box(0, y, 4.76, 16, 0.04, 0.03, "!#cc419a");
  for (const { x, z } of seats) {
    drum(x, 3.52, z, 0.022, 1, "#bb8859");
    drum(x, 2.824, z, 0.68, 0.454, "#9b5826", 1, 48);
    drum(x, 3.041, z, 0.69, 0.021, "#e3954f", 1, 48);
    drum(x, 2.603, z, 0.69, 0.021, "#eeab67", 1, 48);
    drum(x, 2.578, z, 0.67, 0.042, "!#ffe8af", 1, 32);
    drum(x, 2.55, z, 0.581, 0.022, "#7c4c2f", 1, 32);
    drum(x, 2.52, z, 0.14, 0.046, "!#ffedc7");
    for (let i = 0; i < 13; i++) {
      const a = i * 0.095 + 1.05;
      const u = x + 0.69 * Math.sin(a),
        v = z + 0.69 * Math.cos(a),
        len = 5 + (i % 5);
      line(
        new Vector3(u, 3.04, v),
        new Vector3(u, 3.03 - len * 0.099, v),
        0.009,
        "#39603b",
      );
      for (let k = 0; k < len; k++) {
        leaf(
          u + 0.052 * Math.cos(k * 3),
          3.03 - k * 0.1,
          v + 0.024 * Math.cos(k * 5),
          0.066,
          0.13,
          a + k * 2.34,
          0.51,
          k % 2 ? "#427842" : "#6f944a",
        );
      }
    }
  }
  finish();
  return parts;
}
