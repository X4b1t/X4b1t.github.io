import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import { frame, apply, interpolate } from "../src/camera";
import { seats, zones, buildLounge } from "../src/lounge";
import { tables } from "../src/domain";
test("Each camera lands at its table and all visible markers stay on-screen", () => {
  const camera = new PerspectiveCamera(45, 1, 0.035, 130);
  for (const [w, h] of [
    [320, 568],
    [390, 820],
    [844, 390],
    [1440, 900],
  ]) {
    for (const t of tables) {
      const at = (zone: number, table = 0) =>
        frame({ zone, table }, w, h, 0, 0, h > 500 ? 215 : 115, -0.06);
      const wide = at(-1),
        group = at(t.room),
        seat = at(t.room, t.id);
      for (const [pose, target] of [
        [wide, zones[t.room]],
        [group, seats[t.id - 1]],
        [seat, seats[t.id - 1]],
      ] as const) {
        apply(camera, pose, w / h);
        const v = target.clone().project(camera);
        assert.ok(
          Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95 && Math.abs(v.z) < 1,
        );
      }
      for (const [from, to] of [
        [wide, group],
        [group, seat],
        [seat, group],
        [group, wide],
      ]) {
        assert.ok(interpolate(from, to, 0).eye.distanceTo(from.eye) < 1e-6);
        assert.ok(interpolate(from, to, 1).eye.distanceTo(to.eye) < 1e-6);
        for (let k = 0; k <= 20; k++)
          assert.ok(interpolate(from, to, k / 20).eye.y > 1.2);
      }
    }
  }
});
test("Geometry contains valid positions, vertex colours and triangle indices", () => {
  for (const g of buildLounge()) {
    const { position, color } = g.attributes;
    assert.equal(position.count, color.count);
    assert.ok(
      position.array.every(Number.isFinite) &&
        color.array.every(Number.isFinite),
    );
    assert.ok(g.index!.array.every((i) => i < position.count));
  }
});
