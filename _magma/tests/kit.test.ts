import { test } from "node:test";
import assert from "node:assert/strict";
import {
  flasks,
  shafts,
  bowls,
  initial,
  price,
  recipe,
  heats,
  transact,
  type State,
  calendar,
} from "../src/domain";
import { hookah, tableOffset } from "../src/hookah";
import { seats } from "../src/lounge";
import { apply, frame } from "../src/camera";
import { PerspectiveCamera, Vector3 } from "three";
import { suggest } from "../src/sommelier";
test("Every equipment combination has a price and valid table geometry", () => {
  let checked = 0;
  for (const flask of flasks)
    for (const shaft of shafts)
      for (const bowl of bowls) {
        const mix = recipe.parse({
          ...initial,
          flask,
          shaft,
          bowl,
          heat: heats[checked % heats.length],
        });
        assert.ok(Number.isFinite(price(mix)) && price(mix) >= 1800);
        const g = hookah(mix);
        const { position, color } = g.attributes;
        assert.ok(
          position.count === color.count &&
            position.array.every(Number.isFinite) &&
            color.array.every(Number.isFinite),
        );
        assert.ok(g.index!.array.every((i) => i < position.count));
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!;
        assert.ok(min.y >= 0 && max.y > 0.8 && max.y < 1.1);
        for (let i = 0; i < position.count; i++)
          if (Math.hypot(position.getX(i), position.getZ(i)) > 0.546)
            assert.fail("Hose would cross the edge");
        checked++;
        g.dispose();
      }
  assert.equal(checked, 144);
});
test("Camera frames the tallest bowl at every table", () => {
  const camera = new PerspectiveCamera();
  for (const [width, height, top, bottom] of [
    [320, 568, 65, 213],
    [390, 820, 78, 310],
    [1365, 936, 90, 319],
    [330, 303, 28, 10],
  ]) {
    for (let i = 0; i < 8; i++) {
      const view = frame(
        { table: i + 1, zone: -1, preview: true },
        width,
        height,
        0,
        0,
        top + bottom,
        (top - bottom) / height,
      );
      apply(camera, view, width / height);
      for (const y of [0, 1.03]) {
        const v = seats[i]
          .clone()
          .add(tableOffset)
          .add(new Vector3(0, y, 0))
          .project(camera);
        const pixel = ((1 - v.y) * height) / 2;
        assert.ok(
          pixel >= top && pixel <= height - bottom && Math.abs(v.x) < 0.01,
        );
      }
    }
  }
});
test("Old recipes remain valid and new equipment is validated and retained", () => {
  const { flask, shaft, ...legacy } = initial;
  assert.deepEqual(recipe.parse(legacy), initial);
  assert.throws(() => recipe.parse({ ...initial, shaft: "invalid" }));
  assert.throws(() => recipe.parse({ ...initial, flask: "invalid" }));
  const mix = recipe.parse({
    ...initial,
    flask: "Капля",
    shaft: "Карбон",
    bowl: "Ананас",
  });
  assert.equal(price(mix), 2850);
  const actor = { name: "Тест", id: "157", admin: false };
  const state: State = { guests: [], bookings: [] };
  const view = transact(state, actor, {
    type: "reserve",
    table: 6,
    time: calendar()[1][6],
    count: 3,
    mix,
  });
  assert.deepEqual(view.me.mixes[0], mix);
  assert.deepEqual(
    transact(state, { ...actor, admin: true }, { type: "view" }).bookings[0]
      .mix,
    mix,
  );
  const next = suggest("ягоды", view.me.mixes).mix;
  assert.equal(next.bowl, mix.bowl);
  assert.equal(next.flask, mix.flask);
  assert.equal(next.shaft, mix.shaft);
});
