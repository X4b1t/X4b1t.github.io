import {
  BoxGeometry,
  Shape,
  ExtrudeGeometry,
  CatmullRomCurve3,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Vector3,
  Float32BufferAttribute,
  Color,
  Quaternion,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { tables } from "./domain";

// Approximate metres, looking from the entrance towards the bar (-Z).
// The table IDs stay stable across the CRM, model and illustrative close-ups.
export const seats = [
  [5.98, -2.86],
  [3.28, -2.86],
  [5.87, 1.75],
  [3.12, 1.48],
  [-5.42, -2.52],
  [-5.42, 2.39],
  [-1.98, 3.04],
  [-1.53, 0.012],
].map(([x, z]) => new Vector3(x, 1.04, z));
export const zones = [
  new Vector3(4.6, 1, -0.56),
  new Vector3(-5.45, 1, 0),
  new Vector3(-1, 1, -1.32),
];
export const lowView = (part: BufferGeometry) => !!part.userData.interior;
// Bake lighting into vertex colours once. Both renderers use the same indexed meshes.
export function buildLounge() {
  const parts: BufferGeometry[] = [];
  let pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function finish(name: string, interior = false) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.name = name;
    g.userData.interior = interior;
    parts.push(g);
    pos = [];
    colors = [];
    indices = [];
  }
  const cube = new BoxGeometry();
  const leafGeo = new BufferGeometry();
  // Curved, folded blades with a central rib.
  leafGeo.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        0, -1, 0, -0.87, -0.42, 0, 0, -0.39, 1, 0.87, -0.42, 0, -0.67, 0.36, 3,
        0, 0.37, 4, 0.67, 0.36, 3, 0, 1, 10,
      ],
      3,
    ),
  );
  const front = [
    0, 2, 1, 0, 3, 2, 1, 2, 4, 4, 2, 5, 2, 3, 5, 5, 3, 6, 4, 5, 7, 5, 6, 7,
  ];
  leafGeo.setIndex([...front, ...front.slice().reverse()]);
  leafGeo.setAttribute(
    "normal",
    new Float32BufferAttribute(
      [
        0, 0, 1, -0.6, 0.3, 0.74, 0, 0.1, 1, 0.6, 0.3, 0.74, -0.56, 0.29, 0.79,
        0, 0.31, 0.95, 0.56, 0.29, 0.79, 0, 0.72, 0.69,
      ],
      3,
    ),
  );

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
      h * 0.071,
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
      let dist = 99;
      for (const t of seats)
        dist = Math.min(dist, (X - t.x) ** 2 + (Z - t.z) ** 2);
      const warm = Math.max(0, 1 - dist * 0.28);
      const bar = Math.max(
        0,
        1 - Math.abs(Z + 3.3) * 0.65 - Math.abs(X + 0.68) * 0.16,
      );
      const pink =
        Math.max(0, 1 - ((X + 1) ** 2 + (Z - 4.8) ** 2) * 0.069) +
        0.66 * bar * Math.max(0, 1 - Math.abs(Y - 2.5));
      const violet =
        Math.max(0, 1 - Math.abs(X + 7.8) * 0.5) * 0.8 +
        Math.max(0, 1 - Math.abs(Z + 4.8) * 0.6 - Math.abs(X + 0.68) * 0.15);
      const light =
        0.52 +
        0.15 * n.z -
        0.13 * n.x +
        0.27 * n.y +
        0.136 * Math.min(Y, 1) +
        0.36 * warm +
        0.24 * bar;
      const ao =
        Y < 0.035
          ? (1 - 0.52 * Math.min(1, Math.max(0, 2.8 - dist))) *
            Math.min(
              1,
              0.48 + 0.5 * Math.min(7.95 - Math.abs(X), 4.98 - Math.abs(Z)),
            )
          : 1;
      colors.push(
        Math.max(
          0,
          (base.r * (light + 0.13 * warm) + pink * 0.49 + violet * 0.064) * ao,
        ),
        Math.max(0, (base.g * light + pink * 0.028 + violet * 0.085) * ao),
        Math.max(
          0,
          (base.b * (light - 0.12 * warm) + pink * 0.25 + violet * 0.44) * ao,
        ),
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
    const key = t * 10000 + sides;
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
    const dir = z > 0 ? -1 : 1;
    const v = (u: number, v: number) =>
      new Vector3(x + dir * (u - 36) * s, 2.52 + (30 - v) * s, z);
    const points = [v(4, 55), v(39, 5), v(28, 43), v(65, 6), v(48, 49)];
    for (let i = 1; i < points.length; i++) {
      line(points[i - 1], points[i], s * 3.6, "!#ff1687");
      line(
        points[i - 1].clone().add(new Vector3(0, 0, dir * s * 1.7)),
        points[i].clone().add(new Vector3(0, 0, dir * s * 1.7)),
        s * 2,
        "!#ffd8ef",
      );
    }
    box(
      x + dir * s * 30,
      2.52 - s * 15,
      z,
      s * 7,
      s * 7,
      s * 6,
      "!#ff72b9",
      s * 3,
    );
  }
  const pi = Math.PI,
    graphite = "#222126",
    bronze = "#b76131",
    led = "!#fff1bb",
    ink = "#171619",
    oak = "#c38d58";
  let seed = 4841;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function plant(x: number, y: number, z: number, size: number, trail = false) {
    const count = trail ? 13 : 26;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        r = (0.21 + rand() * 0.36) * size;
      const len = (0.52 + rand() * 0.7) * size;
      const u = Math.sin(a),
        v = Math.cos(a);
      const color = ["#548421", "#8bac3f", "#2f662b", "#35672c", "#b5b837"][
        i % 5
      ];
      if (trail) {
        for (let j = 0; j < 5; j++) {
          const d = r + j * 0.023;
          leaf(
            x + u * d,
            y + 0.13 - j * 0.232 * len,
            z + v * d,
            0.067,
            0.143,
            a + 0.4 * j,
            0.29 - j * 0.14,
            color,
          );
        }
      } else {
        line(
          new Vector3(x, y, z),
          new Vector3(x + u * r, y + len * 0.78, z + v * r),
          0.015,
          "#476126",
        );
        leaf(
          x + u * r,
          y + len * 0.84,
          z + v * r,
          size * 0.082,
          size * 0.47,
          a,
          0.08 + rand() * 1.12,
          color,
        );
      }
    }
  }
  function palm(x: number, z: number, size = 0.96) {
    drum(x, 0.275, z, 0.26, 0.55, "#bcb8ae", 1.23);
    drum(x, 0.556, z, 0.3, 0.017, ink);
    plant(x, 0.56, z, size);
  }
  // Slab, concrete tiles and the window wall.
  box(0, -0.17, 0, 16.05, 0.32, 10.04, graphite);
  box(0, -0.11, 0, 16.066, 0.022, 10.057, bronze);
  const tile = new BoxGeometry(0.993, 0.022, 0.993, 4, 1, 4);
  for (let i = -8; i < 8; i++)
    for (let j = -5; j < 5; j++)
      shape(
        tile,
        i + 0.5,
        -0.011,
        j + 0.5,
        1,
        1,
        1,
        rand() > 0.52 ? "#817974" : "#7b7370",
      );
  shape(
    new BoxGeometry(16, 3.65, 0.14, 48, 6, 1),
    0,
    1.825,
    -4.95,
    1,
    1,
    1,
    "#87796d",
  );
  for (let i = 0; i < 4; i++) {
    const z = i * 2.45 - 3.68;
    box(7.91, 1.8, z, 0.15, 3.6, 2.465, "#957d66");
    box(7.815, 1.85, z, 0.11, 2.36, 1.15, graphite);
    box(7.748, 1.85, z, 0.04, 2.21, 1.02, "!#78aecb");
    box(7.719, 0.82, z, 0.028, 0.092, 1, "!#beebff");
    box(7.72, 0.68, z, 0.29, 0.06, 1.25, oak);
  }
  // Blackened timber wall and the blue-lit plant niches.
  box(-7.93, 1.83, 0, 0.14, 3.66, 10, ink);
  for (let j = 0; j < 54; j++)
    box(
      -7.812,
      1.75,
      -4.89 + j * 0.184,
      0.155,
      3.5,
      0.171,
      j % 2 ? "#36353a" : "#2b2b30",
    );
  for (const z of [-2.52, 2.39]) {
    box(-7.66, 1.89, z, 0.2, 2.16, 2.1, ink);
    for (let i = 0; i < 3; i++) {
      const y = 0.9 + i * 0.68;
      box(-7.52, y, z, 0.37, 0.065, 2.1, graphite);
      box(-7.53, y + 0.61, z, 0.13, 0.045, 1.96, "!#919aff");
      for (let j = -1; j <= 1; j++) {
        drum(-7.45, y + 0.13, z + j * 0.61, 0.128, 0.23, ink, 1.36);
        plant(-7.45, y + 0.23, z + j * 0.61, 0.36);
      }
    }
    palm(-7.23, z + 1.7);
  }
  finish("01 • Concrete, timber and windows");
  // The counter has a rounded end, rough stone relief and a continuous light reveal.
  const cx = -0.67;
  for (const [y, h, r, c] of [
    [0.56, 1.08, 0.55, "#9a8f84"],
    [1.095, 0.028, 0.625, led],
    [1.203, 0.18, 0.676, "#5d5550"],
  ] as const) {
    // One continuous slab avoids overlapping caps and flickering at the rounded ends.
    const outline = new Shape();
    outline.absarc(1.725, 0, r, -pi / 2, pi / 2, false);
    outline.absarc(-1.725, 0, r, pi / 2, pi * 1.5, false);
    outline.closePath();
    const slab = new ExtrudeGeometry(outline, {
      depth: h,
      curveSegments: 12,
      bevelEnabled: false,
    });
    slab.rotateX(-pi / 2);
    shape(slab, cx, y - h / 2, -3.22, 1, 1, 1, c);
    slab.dispose();
  }
  for (let i = 0; i < 44; i++) {
    const x = cx - 1.64 + i * 0.076;
    const top = 0.63 + 0.28 * Math.sin(x * 2.3);
    line(
      new Vector3(x - 0.125, 0.055, -2.666),
      new Vector3(x + 0.145, top, -2.666),
      0.064 + rand() * 0.033,
      i % 3 ? "#ab9f8f" : "#988c81",
    );
  }
  box(cx, 1.76, -4.735, 5.57, 3.5, 0.19, "#211d23");
  for (let i = 0; i < 3; i++) {
    const y = 1.13 + i * 0.59;
    box(cx, y, -4.48, 5.48, 0.067, 0.47, "#3c3336");
    box(cx, y + 0.055, -4.56, 5.37, 0.036, 0.15, "!#544aff");
    for (let k = 0; k < 29; k++) {
      const x = cx - 2.54 + k * 0.18,
        h = 0.16 + rand() * 0.157;
      const c = ["#61818c", "#b4945b", "#ad6847", "#618562", "#d1d4e6"][
        Math.floor(rand() * 5)
      ];
      drum(x, y + h / 2 + 0.04, -4.418, 0.055, h, c, 0.92, 7);
      drum(x, y + 0.072 + h, -4.418, 0.023, 0.104, c, 1, 7);
      drum(
        x,
        y + 0.044 + h * 0.49,
        -4.418,
        0.056,
        0.085,
        k % 3 ? "#e6d6bf" : ink,
        1,
        7,
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = cx + (i - 2) * 0.87,
      z = -2.012;
    drum(x, 0.81, z, 0.322, 0.16, "#bdb1a0", 1.02, 24);
    box(x, 1.02, z + 0.261, 0.601, 0.35, 0.157, "#b8afa0", 0.075);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        line(
          new Vector3(x + a * 0.221, 0, z + b * 0.23),
          new Vector3(x + a * 0.161, 0.77, z + b * 0.16),
          0.038,
          ink,
        );
        line(
          new Vector3(x + a * 0.2, 0.28, z + b * 0.2),
          new Vector3(x - b * 0.2, 0.28, z + a * 0.2),
          0.019,
          graphite,
        );
      }
  }
  finish("02 • Stone bar, shelves and stools");
  // Curtains and smoked fluted partitions. Lower their profile in the cutaway.
  for (const isHigh of [false, true]) {
    const h = isHigh ? 2.36 : 1.04,
      y = isHigh ? 2.22 : 0.52;
    for (const z of [-0.072, 4.79]) {
      box(-5.52, y, z, 4.63, h, 0.09, graphite);
      for (let j = 0; j < 33; j++)
        box(
          -7.69 + 0.135 * j,
          y,
          z,
          0.114,
          h,
          0.117,
          j % 2 ? "#3e3435" : "#443c3e",
        );
    }
    for (const z of [-2.52, 2.39]) {
      for (const sign of [-1, 1]) {
        const zz = z + sign * 1.48;
        box(-3.183, y, zz, 0.085, h, 1.56, "#3d363d");
        for (let k = -9; k <= 9; k++)
          box(-3.128, y, zz + k * 0.078, 0.027, h, 0.031, "#63535b");
        for (const dir of [-1, 1])
          box(-3.18, y, zz + 0.76 * dir, 0.15, h, 0.068, ink);
        if (isHigh) box(-3.18, 2.86, zz, 0.157, 0.063, 1.53, ink);
      }
      for (let j = 0; j < 9; j++)
        drum(
          -3.042 + (j % 2) * 0.052,
          y,
          z + 0.62 + j * 0.061,
          0.065,
          h,
          "#938078",
          1,
          9,
        );
    }
    finish(
      isHigh
        ? "04 • Private rooms, upper screens"
        : "03 • Private rooms, sills",
      isHigh,
    );
  }
  // Lounge seating. The sightline from the near sofa always crosses its table.
  function sofa(
    x: number,
    z: number,
    width: number,
    side: number,
    tone: string,
  ) {
    box(x, 0.185, z, width - 0.24, 0.28, 0.75, "#3d312e", 0.046);
    box(x, 0.324, z, width, 0.28, 0.92, tone, 0.085);
    box(
      x,
      0.627,
      z + side * 0.405,
      width,
      0.81,
      0.236,
      tone,
      0.11,
      -side * 0.089,
    );
    const sections = Math.max(1, Math.round((width - 0.3) / 0.91)),
      w = (width - 0.32) / sections;
    for (let j = 0; j < sections; j++) {
      const u = x + (j - (sections - 1) * 0.5) * w;
      box(u, 0.482, z - side * 0.119, w - 0.011, 0.196, 0.67, tone, 0.079);
      box(
        u,
        0.82,
        z + side * 0.226,
        w - 0.014,
        0.548,
        0.192,
        tone,
        0.092,
        -side * 0.15,
      );
    }
    if (width > 1.33)
      box(
        x + side * (width * 0.5 - 0.478),
        0.788,
        z - side * 0.033,
        0.472,
        0.455,
        0.153,
        "#d49a38",
        0.074,
        -side * 0.281,
        0.19,
        side * 0.194,
      );
    for (const d of [-1, 1])
      box(
        x + d * (width / 2 - 0.095),
        0.596,
        z,
        0.186,
        0.507,
        0.914,
        tone,
        0.086,
      );
  }
  for (const [i, { x, z }] of seats.entries()) {
    const cap = tables[i].capacity,
      w = [1.56, 1.56, 1.92, 0.84, 2.27, 2.85, 0.91, 1.51][i];
    for (const side of [-1, 1])
      sofa(
        x,
        z + side * (i >= 6 ? 0.974 : 1.262),
        w + 0.36,
        side,
        i === 6 ? "#969f81" : i === 4 || i === 5 ? "#77757a" : "#a09b94",
      );
    if (cap === 2) {
      drum(x, 0.048, z, 0.343, 0.067, ink);
      drum(x, 0.45, z, 0.072, 0.839, ink);
      drum(x, 0.861, z, 0.554, 0.078, oak, 1, 36);
    } else {
      for (const side of [-1, 1])
        box(
          x + side * (w / 2 - 0.202),
          0.418,
          z,
          0.094,
          0.836,
          0.855,
          "#946139",
          0.013,
        );
      for (let k = 0; k < 6; k++)
        box(
          x,
          0.859,
          z + (k - 2.5) * (i >= 6 ? 0.137 : 0.176),
          w,
          0.082,
          i >= 6 ? 0.136 : 0.175,
          k % 2 ? "#dca975" : "#d9a372",
          0.008,
        );
    }
    const u = x + w * 0.316;
    drum(u, 0.916, z - 0.138, 0.114, 0.027, "#584439");
    drum(u, 1.005, z - 0.138, 0.069, 0.167, "#c69055");
    drum(u, 1.092, z - 0.138, 0.053, 0.023, led);
    box(
      x - w * 0.23,
      0.919,
      z + 0.19,
      0.182,
      0.021,
      0.255,
      "#372824",
      0.009,
      0,
      0.21,
    );
    finish("Table " + (i + 1) + " • Lounge seating");
  }
  // Entry signage, columns and planters.
  for (const [x, z] of [
    [0.91, 1.16],
    [2.005, -4.6],
    [-3.18, 0.008],
  ]) {
    box(x, 1.79, z, 0.469, 3.58, 0.459, "#a29c91");
    box(x, 0.051, z, 0.48, 0.102, 0.47, graphite);
    if (z > 0) palm(x + 0.31, z + 0.52, 1.04);
  }
  palm(7.27, -0.48);
  palm(2.52, -0.52);
  palm(7.22, 4.057);
  palm(-2.61, -4.21);
  drum(0.47, 0.007, 4.208, 0.718, 0.012, "#8e2a4e", 1, 40);
  for (let k = 0; k < 4; k++)
    drum(
      0.47,
      0.015 + k * 0.003,
      4.208,
      0.63 - k * 0.124,
      0.003,
      k % 2 ? "#9b2c50" : "#d59769",
      1,
      40,
    );
  finish("11 • Entrance and columns");
  box(-3.86, 1.8, 4.946, 8.02, 3.6, 0.13, graphite);
  box(4.59, 1.8, 4.946, 6.83, 3.6, 0.13, "#776558");
  box(0.656, 3.141, 4.946, 1.885, 0.923, 0.13, ink);
  box(0.656, 1.338, 4.946, 1.051, 2.676, 0.076, "#472139");
  box(0.187, 1.301, 4.887, 0.043, 0.54, 0.083, bronze);
  neon(-1.49, 4.762, 0.029);
  finish("12 • Entry wall", true);
  // Ceiling raft, ductwork and curved copper bands traced after the second clip.
  box(0, 3.69, 0, 16, 0.18, 10, "#111116");
  for (const x of [-5.21, 1.32, 6.78])
    shape(
      new CylinderGeometry(0.192, 0.192, 9.82, 14),
      x,
      3.376,
      0,
      1,
      1,
      1,
      graphite,
      new Quaternion().setFromEuler(new Euler(pi / 2, 0, 0)),
    );
  function ribbon(path: number[][], y: number, h: number, c: string) {
    const spline = new CatmullRomCurve3(
      path.map(([x, z]) => new Vector3(x, y, z)),
      true,
    );
    const points = spline.getPoints(path.length * 8);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const angle = Math.atan2(a.z - b.z, b.x - a.x);
      const span = a.distanceTo(b) + 0.01;
      box((a.x + b.x) / 2, y, (a.z + b.z) / 2, span, h, 0.056, c, 0, 0, angle);
      box(
        (a.x + b.x) / 2,
        y + h * 0.5,
        (a.z + b.z) / 2,
        span,
        0.034,
        0.075,
        led,
        0,
        0,
        angle,
      );
    }
  }
  ribbon(
    [
      [-2.8, -4.18],
      [1.19, -4.04],
      [2.82, -1.27],
      [4.96, -0.78],
      [7.2, -3.9],
      [7.16, 0.72],
      [5.33, 3.98],
      [2.88, 3.86],
      [3.9, 1.8],
      [1.86, 1.63],
      [0.64, 3.71],
      [-2.52, 4.1],
      [-1.7, 1.7],
      [0.65, -0.61],
      [-2.49, -1.47],
    ],
    3.026,
    0.314,
    bronze,
  );
  ribbon(
    [
      [0.9, -4.4],
      [3.72, -4.42],
      [5.39, -3.27],
      [4.22, -1.39],
      [2.762, -2.92],
    ],
    3.372,
    0.25,
    "#a43e26",
  );
  finish("13 • Copper ceiling ribbons and ductwork", true);
  for (const [i, { x, z }] of seats.entries()) {
    if (i === 6 || i === 7) {
      for (let j = -1; j < 2; j++) {
        const v = x + j * 0.374,
          y = 2.536 + j * 0.14;
        drum(v, (3.52 + y) * 0.5, z, 0.014, 3.54 - y, ink);
        drum(v, y, z, 0.184, 0.302, "!#ffb63d", 0.683);
        drum(v, y - 0.128, z, 0.152, 0.086, led);
      }
      continue;
    }
    drum(x, 3.097, z, 0.021, 1.039, bronze);
    drum(x, 2.64, z, 0.505, 0.349, bronze, 1, 36);
    drum(x, 2.451, z, 0.49, 0.026, led, 1, 36);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094;
      plant(x + 0.44 * Math.cos(a), 2.755, z + 0.44 * Math.sin(a), 0.52, true);
    }
  }
  // Oval metal canopy and neon monogram.
  for (let i = 0; i < 64; i++) {
    const a = (i * pi) / 32,
      u = cx + 2.43 * Math.sin(a),
      v = -3.248 + 0.766 * Math.cos(a);
    const len =
      (Math.hypot(2.43 * Math.cos(a), 0.766 * Math.sin(a)) * pi) / 32 + 0.013;
    const angle = Math.atan2(0.766 * Math.sin(a), 2.43 * Math.cos(a));
    box(
      u,
      2.55,
      v,
      len,
      0.961,
      0.062,
      i % 2 ? "#aaa292" : "#898575",
      0,
      0,
      angle,
    );
    box(u, 2.059, v, len, 0.034, 0.077, led, 0, 0, angle);
    box(u, 3.047, v, len, 0.061, 0.08, graphite, 0, 0, angle);
  }
  neon(cx, -2.413, 0.017);
  for (const dx of [-1.57, 1.57]) {
    drum(cx + dx, 3.298, -3.167, 0.04, 0.621, ink);
    plant(cx + dx, 3.086, -2.64, 0.85, true);
  }
  finish("14 • Pendant lights and neon bar canopy", true);
  return parts;
}
