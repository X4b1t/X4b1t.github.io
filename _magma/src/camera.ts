import { PerspectiveCamera, Vector3, MathUtils } from "three";
import { viewpoints } from "./layout";
import { seats, zones } from "./lounge";
import { tableOffset } from "./hookah";
export type Viewpoint = {
  zone: number;
  table: number;
  preview?: boolean;
  walk?: number;
};
type Pose = {
  eye: Vector3;
  yaw: number;
  pitch: number;
  fov: number;
  distance: number;
  shift: number;
};
const pi = Math.PI;
export function frame(
  view: Viewpoint,
  w: number,
  h: number,
  yawOffset = 0,
  pitchOffset = 0,
  padding = 0,
  shift = 0,
): Pose {
  const { table, zone } = view,
    aspect = w / (h - padding);
  const walk = viewpoints[view.walk ?? -1];
  if (walk)
    return {
      eye: new Vector3(walk.x, 1.56, walk.z),
      yaw: walk.yaw + yawOffset,
      pitch: walk.pitch + pitchOffset,
      distance: 1.21,
      shift: 0,
      fov: MathUtils.clamp(86 / Math.sqrt(w / h), 55, 96),
    };
  if (table) {
    const center = seats[table - 1];
    if (view.preview) {
      const distance = 1.17,
        pitch = 0.126,
        yaw = 0.275;
      const eye = center
        .clone()
        .add(tableOffset)
        .add(
          new Vector3()
            .setFromSphericalCoords(distance, pi / 2 - pitch, yaw)
            .add(new Vector3(0, 0.456, 0)),
        );
      const available = Math.min(w / 0.94, h - padding);
      return {
        eye,
        yaw,
        pitch,
        distance,
        shift,
        fov: (360 / pi) * Math.atan((h * 0.645) / (available * distance)),
      };
    }
    return {
      eye: center
        .clone()
        .add(new Vector3(0.1, 0.415, table >= 7 ? 0.937 : 1.201)),
      distance: 1.21,
      shift: 0,
      yaw: yawOffset + 0.085,
      pitch: MathUtils.clamp(0.13 + pitchOffset, -0.68, 0.72),
      fov: MathUtils.clamp(92 / (w / h) ** 0.5, 60, 98),
    };
  }
  const all = zone < 0,
    portrait = aspect < 0.94,
    slim = zone > 0;
  const pivot = all ? new Vector3(0, 0.83, 0) : zones[zone];
  const yaw =
    (all && portrait
      ? 1.545
      : slim && !portrait
        ? 1.1
        : all
          ? -0.075
          : slim
            ? 0.115
            : -0.19) + yawOffset;
  const pitch = MathUtils.clamp((all ? 1.087 : 0.86) + pitchOffset, 0.61, 1.42);
  const fov = all ? 37 : 42;
  const back = new Vector3().setFromSphericalCoords(1, pi / 2 - pitch, yaw);
  const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const up = back.clone().cross(right);
  // Fit all corners at their projected depths, including rotated portrait layouts.
  const scale = 1 / Math.tan((fov * pi) / 360);
  let distance = 0;
  const half = all ? 8.02 : zone === 1 ? 2.04 : zone === 2 ? 2.66 : 3.02;
  const depth = all ? 4.93 : zone === 2 ? 4.98 : 4.19;
  for (const x of [-half, half])
    for (const z of [-depth, depth])
      for (const y of [-0.95, 1.84]) {
        const v = new Vector3(x, y, z);
        distance = Math.max(
          distance,
          v.dot(back) +
            scale *
              Math.max(
                Math.abs(v.dot(right)) / (aspect * 0.932),
                Math.abs(v.dot(up)) / 0.92,
              ),
        );
      }
  return {
    eye: pivot.clone().addScaledVector(back, distance),
    distance,
    shift,
    yaw,
    pitch,
    fov:
      (360 / pi) * Math.atan((Math.tan((fov * pi) / 360) * h) / (h - padding)),
  };
}
export function interpolate(from: Pose, to: Pose, f: number): Pose {
  const t = f * f * (3 - 2 * f);
  const back = (yaw: number, pitch: number) =>
    new Vector3().setFromSphericalCoords(1, pi / 2 - pitch, yaw);
  const focus = (p: Pose) =>
    p.eye.clone().addScaledVector(back(p.yaw, p.pitch), -p.distance);
  const d = to.yaw - from.yaw;
  const yaw = from.yaw + t * Math.atan2(Math.sin(d), Math.cos(d));
  const pitch = MathUtils.lerp(from.pitch, to.pitch, t);
  const distance = from.distance * (to.distance / from.distance) ** t;
  const eye = focus(from)
    .lerp(focus(to), t)
    .addScaledVector(back(yaw, pitch), distance);
  // Rise above sofa backs while travelling between seats.
  if (Math.max(from.distance, to.distance) < 2)
    eye.y +=
      Math.sin(f * pi) * Math.min(0.8, from.eye.distanceTo(to.eye) * 0.2);
  return {
    eye,
    yaw,
    pitch,
    distance,
    shift: MathUtils.lerp(from.shift, to.shift, t),
    fov: MathUtils.lerp(from.fov, to.fov, t),
  };
}
export function apply(camera: PerspectiveCamera, pose: Pose, aspect: number) {
  camera.position.copy(pose.eye);
  camera.rotation.set(-pose.pitch, pose.yaw, 0, "YXZ");
  camera.aspect = aspect;
  camera.fov = pose.fov;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9] = pose.shift;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}
