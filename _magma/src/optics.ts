import { Vector3, CatmullRomCurve3 } from "three";
import { bowls, flasks, shafts, type Mix } from "./domain";
// Atlas coordinates include the connector at each end. The heights overlap
// slightly so that changing a component never leaves the joint exposed.
export function elements(mix: Mix) {
  const head = bowls.indexOf(mix.bowl),
    stem = shafts.indexOf(mix.shaft),
    base = flasks.indexOf(mix.flask);
  const [x0, x1, cx] = [
    [15, 422, 221],
    [424, 826, 623],
    [829, 1247, 1031],
  ][head % 3];
  const [y0, y1] = [
    [13, 410],
    [427, 823],
    [841, 1241],
  ][Math.floor(head / 3)];
  const h = head < 4 ? 0.206 : head === 5 ? 0.258 : 0.235;
  return [
    {
      asset: "glass",
      x: (base % 2) * 627 + 13,
      y: Math.floor(base / 2) * 627 + 9,
      w: 600,
      h: 597,
      c: base % 2 ? 302 : 308,
      top: 0.674,
      height: 0.326,
    },
    {
      asset: "stems",
      x: (stem % 2) * 627 + 68,
      y: Math.floor(stem / 2) * 627 + 11,
      w: 490,
      h: 593,
      c: 245,
      top: 0.252,
      height: 0.451,
    },
    {
      asset: "heads",
      x: x0,
      y: y0,
      w: x1 - x0,
      h: y1 - y0,
      c: cx - x0,
      top: 0.279 - h,
      height: h,
    },
  ] as const;
}
// Local 3D curve, including the connector, silicone hose and mouthpiece.
const curve = new CatmullRomCurve3(
  [
    [0.072, 0.609, 0],
    [0.121, 0.572, 0],
    [0.221, 0.571, 0.022],
    [0.316, 0.666, 0.045],
    [0.363, 0.925, 0.083],
    [0.321, 0.979, 0.211],
    [0.123, 0.979, 0.306],
    [-0.17, 0.979, 0.288],
    [-0.303, 0.979, 0.212],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
);
const hose = curve.getPoints(72);
for (let k = 1; k <= 16; k++)
  hose.push(
    new Vector3(-0.303 - (0.11 * k) / 16, 0.979, 0.212 - (0.33 * k) / 16),
  );
export function projectTube(angle: number) {
  const ca = Math.cos(angle),
    sa = Math.sin(angle);
  return hose.map(({ x, y, z }) => {
    const depth = z * ca - x * sa;
    return { x: x * ca + z * sa, y: y + depth * 0.151, depth };
  });
}
// Each silhouette scanline is a circular cross-section. The front hemisphere
// is sampled by inverse orthographic projection, with a mirrored rear texture.
export function longitude(u: number, ca: number, sa: number) {
  return u * ca - Math.sqrt(Math.max(0, 1 - u * u)) * sa;
}
