import {
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
  Color,
  CatmullRomCurve3,
  TubeGeometry,
  OctahedronGeometry,
} from "three";
import type { Mix } from "./domain";
const tau = 2 * Math.PI;
type Section = [number, number];
type Surface =
  "glass" | "metal" | "matte" | "fruit" | "shell" | "pine" | "wood" | "cut";
const profiles: Record<Mix["flask"], Section[]> = {
  Конус: [
    [0, 0.147],
    [0.012, 0.166],
    [0.03, 0.169],
    [0.055, 0.156],
    [0.187, 0.074],
    [0.215, 0.055],
    [0.234, 0.05],
    [0.264, 0.05],
  ],
  Капля: [
    [0, 0.09],
    [0.014, 0.121],
    [0.03, 0.137],
    [0.062, 0.153],
    [0.086, 0.156],
    [0.11, 0.151],
    [0.137, 0.137],
    [0.166, 0.11],
    [0.208, 0.065],
    [0.232, 0.051],
    [0.264, 0.05],
  ],
  Колокол: [
    [0, 0.171],
    [0.015, 0.182],
    [0.04, 0.163],
    [0.085, 0.112],
    [0.129, 0.098],
    [0.17, 0.097],
    [0.19, 0.09],
    [0.226, 0.052],
    [0.264, 0.05],
  ],
  Ёлка: [
    [0, 0.15],
    [0.017, 0.164],
    [0.038, 0.17],
    [0.106, 0.108],
    [0.109, 0.14],
    [0.126, 0.143],
    [0.178, 0.082],
    [0.181, 0.106],
    [0.202, 0.098],
    [0.239, 0.05],
    [0.264, 0.05],
  ],
};
export const tableOffset = new Vector3(-0.185, -0.138, 0);
// One indexed mesh shared by the close-up and the selected table, in local coordinates.
export function hookah(m: Mix) {
  const pos: number[] = [],
    col: number[] = [],
    tri: number[] = [];
  const base = new Color();
  function tint(c: string) {
    base.setStyle(c).convertLinearToSRGB();
  }
  function paint(light: number, spec = 0, rim = 0) {
    col.push(
      base.r * light + spec + rim,
      base.g * light + spec + rim * 0.14,
      base.b * light + spec + rim * 0.49,
    );
  }
  function lathe(
    rows: Section[],
    c: string,
    surface: Surface = "matte",
    n = 48,
  ) {
    tint(c);
    const start = pos.length / 3;
    const polish = surface === "glass" || surface === "metal";
    for (const [j, [y, r]] of rows.entries()) {
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          cos = Math.cos(a),
          sin = Math.sin(a);
        const noise = Math.sin(i * 197 + j * 97) * Math.sin(i * 11 + j * 7);
        let radius = r;
        let light = 0.65 + 0.34 * (cos * 0.62 - sin * 0.78);
        let spec = 0;
        if (polish) {
          const reflection = Math.cos(a + 0.59) ** 38;
          const stripe = Math.cos(a - 0.98) ** 20;
          light =
            0.42 + 0.39 * (1 + Math.sin(a * 4 + y * 4)) + 0.1 * Math.cos(a * 8);
          spec = 0.72 * reflection + 0.34 * stripe + 0.1 * Math.cos(y * 74);
          if (surface === "glass") {
            spec += 0.12 * Math.sin(y * 36);
            light += 0.14 * Math.sin(16 * a);
          }
        } else if (surface === "shell") {
          light += 0.18 * noise + 0.12 * Math.sin(41 * a + 21 * y);
          radius += 0.002 * noise;
        } else if (surface === "pine") {
          const scale =
            Math.cos(13 * a + (j % 6 < 3 ? 0 : Math.PI)) *
            Math.cos((j * Math.PI) / 3);
          radius += 0.006 * scale;
          light += scale * 0.35 + noise * 0.1;
        } else if (surface === "wood") {
          light += 0.16 * Math.sin(13 * a + Math.sin(y * 27) * 1.2);
        } else if (surface === "fruit") {
          light += noise * 0.075;
          spec =
            0.28 *
            Math.cos(a + 0.65) ** 20 *
            Math.cos((j / rows.length - 0.55) * 3) ** 8;
        } else if (surface === "cut") {
          light += 0.18 * Math.cos(10 * a);
        }
        pos.push(radius * sin, y, radius * cos);
        paint(light, spec, 0.3 * Math.max(0, sin) ** 6);
        if (j) {
          const k = start + (j - 1) * n + i,
            l = start + (j - 1) * n + ((i + 1) % n);
          tri.push(k, l, k + n, k + n, l, l + n);
        }
      }
    }
  }
  const band = (
    y: number,
    r: number,
    h: number,
    c: string,
    s: Surface = "metal",
  ) =>
    lathe(
      [
        [y, 0],
        [y, r * 0.96],
        [y + 0.002, r],
        [y + h - 0.002, r],
        [y + h, r * 0.965],
        [y + h, 0],
      ],
      c,
      s,
    );
  function add(g: BufferGeometry, c: string) {
    const offset = pos.length / 3,
      a = g.attributes.position,
      b = g.attributes.normal;
    tint(c);
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      paint(0.74 + 0.4 * b.getY(i) - 0.31 * b.getX(i) + 0.17 * b.getZ(i));
      if (!g.index) tri.push(offset + i);
    }
    if (g.index) for (const k of g.index.array) tri.push(k + offset);
    g.dispose();
  }
  const gold = "#ebaf58",
    steel = "#b5c2cf",
    black = "#272439";
  const accent =
    m.shaft === "Сталь" ? steel : m.shaft === "Карбон" ? "#dd3480" : gold;
  const glass = { Вода: "#488b9f", Чай: "#ad5f21", Сок: "#b03263" }[m.base];
  const profile = profiles[m.flask];
  band(0.001, profile[0][1] + 0.012, 0.005, "#332124", "matte");
  lathe(profile, glass, "glass", 80);
  band(0.01, profile[1][1] + 0.002, 0.008, accent);
  band(0.245, 0.058, 0.012, accent);
  band(0.257, 0.064, 0.05, black);
  band(0.268, 0.065, 0.01, accent);
  band(0.301, 0.058, 0.015, accent);
  band(0.31, 0.021, 0.344, steel);
  switch (m.shaft) {
    case "Сталь":
      lathe(
        [
          [0.318, 0.028],
          [0.335, 0.042],
          [0.357, 0.043],
          [0.377, 0.036],
          [0.418, 0.025],
          [0.536, 0.025],
          [0.58, 0.039],
          [0.589, 0.04],
          [0.6, 0.027],
        ],
        steel,
        "metal",
      );
      for (let i = 0; i < 6; i++) band(0.419 + i * 0.019, 0.027, 0.007, black);
      break;
    case "Карбон":
      band(0.321, 0.044, 0.282, "#29253a");
      for (let k = 0; k < 22; k++)
        band(
          0.33 + 0.012 * k,
          0.045,
          0.005,
          k % 7 === 0 ? accent : "#434051",
          "matte",
        );
      break;
    case "Орех":
      lathe(
        [
          [0.32, 0.031],
          [0.342, 0.052],
          [0.374, 0.055],
          [0.501, 0.032],
          [0.584, 0.048],
          [0.602, 0.031],
        ],
        "#af5e32",
        "wood",
        64,
      );
      for (const y of [0.345, 0.578]) band(y, 0.054, 0.01, gold);
      break;
    case "Латунь":
      for (let k = 0; k < 3; k++) {
        const y = 0.316 + k * 0.095;
        lathe(
          [
            [y, 0.023],
            [y + 0.016, 0.041],
            [y + 0.038, 0.057],
            [y + 0.059, 0.057],
            [y + 0.083, 0.036],
            [y + 0.095, 0.024],
          ],
          gold,
          "metal",
          12,
        );
        band(y + 0.039, 0.059, 0.014, black);
      }
  }
  band(0.606, 0.033, 0.019, accent);
  lathe(
    [
      [0.62, 0.023],
      [0.636, 0.052],
      [0.648, 0.157],
      [0.66, 0.173],
      [0.67, 0.174],
      [0.672, 0.165],
      [0.657, 0.148],
      [0.655, 0.02],
    ],
    black,
    "metal",
  );
  band(0.665, 0.174, 0.006, accent);
  band(0.66, 0.042, 0.045, accent);
  let top = 0.837;
  if (m.bowl === "Фанел") {
    lathe(
      [
        [0.688, 0.043],
        [0.706, 0.05],
        [0.753, 0.035],
        [0.776, 0.092],
        [0.796, 0.112],
        [top, 0.114],
        [top, 0.083],
      ],
      "#13a69f",
      "metal",
    );
    band(0.814, 0.115, 0.009, gold);
  } else if (m.bowl === "Турка") {
    lathe(
      [
        [0.69, 0.04],
        [0.747, 0.039],
        [0.762, 0.075],
        [0.784, 0.091],
        [top, 0.099],
        [top, 0.077],
      ],
      "#ce6843",
    );
    for (let k = 0; k < 3; k++)
      band(0.795 + k * 0.013, 0.101, 0.006, "#863d28", "matte");
  } else if (m.bowl === "Рельефная" || m.bowl === "Киллер") {
    const relief = m.bowl === "Рельефная";
    band(0.693, 0.043, 0.059, black);
    band(0.75, 0.111, 0.087, relief ? "#8346a2" : "#242031");
    for (let k = 0; k < (relief ? 5 : 1); k++)
      band(0.759 + k * 0.016, 0.116, 0.01, relief ? "#c67ae5" : "#ed246d");
  } else {
    const pine = m.bowl === "Ананас",
      coco = m.bowl === "Кокос",
      apple = m.bowl === "Яблоко",
      grape = m.bowl === "Грейпфрут";
    const r = pine ? 0.137 : coco ? 0.145 : grape ? 0.139 : 0.122;
    top = pine ? 0.907 : 0.863;
    const rows: Section[] = [];
    for (let j = 0; j <= 24; j++) {
      const f = j / 24;
      const radius = pine
        ? 0.78 + 0.22 * Math.sin(f * 2.84)
        : coco
          ? Math.sqrt(0.16 + 0.84 * f * (2 - f))
          : Math.sqrt(0.12 + 0.88 * Math.sin(f * 2.52));
      rows.push([0.688 + f * (top - 0.688), radius * r]);
    }
    const skin = pine
      ? "#ecaa31"
      : coco
        ? "#945233"
        : apple
          ? "#f8323c"
          : grape
            ? "#ffa256"
            : "#ff7705";
    lathe(rows, skin, pine ? "pine" : coco ? "shell" : "fruit", 80);
    const rim = rows[24][1];
    band(top - 0.004, rim, 0.009, coco ? "#fff8ec" : "#ffedb0", "matte");
    if (!coco)
      band(
        top + 0.004,
        rim * 0.91,
        0.006,
        apple ? "#ffedca" : grape ? "#f84b69" : pine ? "#ffdb39" : "#ff9b12",
        "cut",
      );
    if (pine || apple)
      for (let i = 0; i < (pine ? 11 : 1); i++) {
        const a = (tau * i) / 11;
        const leaf = new OctahedronGeometry(1).scale(
          0.021,
          pine ? 0.062 : 0.049,
          0.006,
        );
        leaf
          .rotateX(pine ? 0.62 : 1.1)
          .rotateY(a)
          .translate(
            (r + 0.008) * Math.sin(a),
            pine ? 0.745 : 0.813,
            (r + 0.008) * Math.cos(a),
          );
        add(leaf, i % 2 ? "#80b83f" : "#348339");
      }
    top += 0.009;
  }
  const foil = m.heat === "Фольга",
    chimney = m.heat === "Камин";
  band(top, 0.087, foil ? 0.011 : 0.041, foil ? "#e4effb" : steel);
  if (!foil)
    for (let k = 0; k < 2; k++)
      band(top + 0.009 + k * 0.015, 0.088, 0.006, black);
  const height = top + (foil ? 0.012 : 0.042);
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3;
    const coal = new OctahedronGeometry(1, 1)
      .scale(0.037, 0.023, 0.032)
      .translate(0.045 * Math.sin(a), height + 0.015, 0.045 * Math.cos(a));
    add(coal, i === 1 ? "#bd391a" : "#f35827");
  }
  if (chimney) band(height, 0.016, 0.105, steel);
  const hose = [
    new Vector3(0.036, 0.284, 0),
    new Vector3(0.196, 0.292, 0.026),
    new Vector3(0.322, 0.209, 0.078),
    new Vector3(0.372, 0.077, 0.102),
    new Vector3(0.302, 0.024, 0.218),
    new Vector3(0.06, 0.023, 0.307),
    new Vector3(-0.248, 0.023, 0.233),
  ];
  add(
    new TubeGeometry(new CatmullRomCurve3(hose), 60, 0.018, 10, false),
    "#282139",
  );
  const start = hose[hose.length - 1],
    end = new Vector3(-0.398, 0.027, -0.107);
  add(
    new TubeGeometry(
      new CatmullRomCurve3([start, start.clone().lerp(end, 0.5), end]),
      4,
      0.021,
      12,
      false,
    ),
    accent,
  );
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(tri);
  return g;
}
