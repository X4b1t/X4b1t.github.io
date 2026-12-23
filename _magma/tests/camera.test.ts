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

import { viewpoints } from "../src/layout";
import { lowView } from "../src/lounge";
test("Each table is in the correct part of the cutaway and seats face its surface", () => {
  const parts = buildLounge();
  assert.ok(parts.some(lowView));
  for (const t of tables) {
    const mesh = parts.find((p) => p.name.startsWith("Table " + t.id + " "))!;
    assert.ok(mesh && !lowView(mesh));
    mesh.computeBoundingBox();
    const seat = seats[t.id - 1];
    assert.ok(mesh.boundingBox!.containsPoint(seat));
    assert.equal(seat.x < -3.13 ? 1 : seat.x > 2.02 ? 0 : 2, t.room);
  }
  for (const [walk, v] of viewpoints.entries()) {
    const pose = frame({ zone: -1, table: 0, walk }, 390, 844);
    assert.deepEqual(pose.eye.toArray(), [v.x, 1.56, v.z]);
    const turned = frame({ zone: -1, table: 0, walk }, 390, 844, Math.PI);
    assert.ok(pose.eye.equals(turned.eye));
    assert.ok(Math.abs(turned.yaw - pose.yaw - Math.PI) < 1e-6);
  }
});
