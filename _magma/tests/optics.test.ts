import test from "node:test";
import assert from "node:assert/strict";
import { bowls, flasks, shafts, initial, tables } from "../src/domain";
import { layouts } from "../src/layout";
import { elements, projectTube, longitude } from "../src/optics";
test("Each table starts on a different interior view and has three more directions", () => {
  assert.equal(layouts.length, tables.length);
  assert.deepEqual(layouts.map((l) => l.view).sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  for (const { id, room } of tables) {
    const { view, sides, x, y } = layouts[id - 1];
    assert.equal(new Set([view, ...sides]).size, 4);
    assert.ok(sides.every((n) => n >= 0 && n < 8));
    assert.equal(x < 804 ? 0 : y < 409 ? 1 : 2, room);
  }
});
test("All 144 sets have overlapping joints and valid source rectangles", () => {
  let count = 0;
  for (const flask of flasks)
    for (const shaft of shafts)
      for (const bowl of bowls) {
        const [base, stem, head] = elements({ ...initial, flask, shaft, bowl });
        assert.ok(
          stem.top + stem.height > base.top &&
            head.top + head.height > stem.top,
        );
        for (const p of [base, stem, head]) {
          assert.ok(
            p.x >= 0 && p.y >= 0 && p.x + p.w <= 1254 && p.y + p.h <= 1254,
          );
          assert.ok(p.top > 0 && p.top + p.height <= 1 && p.c > 0 && p.c < p.w);
        }
        count++;
      }
  assert.equal(count, 144);
});
test("Orbit preserves hose radius and maps samples inside each texture row", () => {
  const start = projectTube(0);
  for (let a = 0; a <= 2 * Math.PI; a += Math.PI / 24) {
    const path = projectTube(a);
    path.forEach(({ x, depth }, i) =>
      assert.ok(
        Math.abs(
          Math.hypot(x, depth) - Math.hypot(start[i].x, start[i].depth),
        ) < 1e-8,
      ),
    );
    for (let i = -100; i <= 100; i++)
      assert.ok(
        Math.abs(longitude(i / 100, Math.cos(a), Math.sin(a))) <= 1 + 1e-8,
      );
  }
});
