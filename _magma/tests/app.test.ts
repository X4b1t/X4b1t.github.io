import { test } from "node:test";
import assert from "node:assert/strict";
import { sign } from "@tma.js/init-data-node";
import { once } from "node:events";
import { createApi, authenticate } from "../server/api";
import { openStore } from "../server/store";
import { advise } from "../server/ai";
import {
  calendar,
  transact,
  initial,
  duration,
  price,
  type State,
  type Action,
} from "../src/domain";
import { suggest } from "../src/sommelier";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const token = "12345:fixture";
const signed = (id: number, age = 0) =>
  "tma " +
  sign(
    { user: { id, first_name: "Guest" } },
    token,
    new Date(Date.now() - age),
  );
const guest = { id: "19", name: "Тест", admin: false };
const admin = { ...guest, id: "40", admin: true };
const slot = {
  type: "reserve",
  time: calendar()[1][4],
  table: 1,
  count: 3,
} as const;
test("Telegram authentication and role checks", () => {
  assert.equal(authenticate(signed(19), token, ["40"]).admin, false);
  assert.equal(authenticate(signed(40), token, ["40"]).admin, true);
  assert.throws(() => authenticate(signed(19, 3660000), token, []));
  assert.throws(() =>
    authenticate(signed(19).replace("Guest", "Edited"), token, []),
  );
  assert.throws(() => authenticate(signed(19) + "&user={}", token, []));
});
test("Invalid capacity, past times, invalid mix and price", () => {
  const s: State = { bookings: [], guests: [] };
  const act = (a: Action) => transact(s, guest, a);
  assert.throws(() => act({ ...slot, count: 5 }));
  assert.throws(() => act({ ...slot, time: 0 }));
  assert.throws(() =>
    act({ type: "mix", mix: { ...initial, flavors: ["Манго", "Манго"] } }),
  );
  assert.equal(price({ ...initial, base: "Сок" }), 2100);
});
test("Guest views and cancellation do not leak private notes or other guests", () => {
  const store = openStore(":memory:");
  const a = store.run(guest, slot);
  const other = { ...guest, id: "21" };
  const id = a.bookings[0].id;
  store.run(admin, { type: "note", id: guest.id, note: "private" });
  assert.equal(store.run(guest, { type: "view" }).me.note, undefined);
  assert.throws(() =>
    store.run(other, { type: "status", id, status: "cancelled" }),
  );
  assert.throws(() =>
    store.run(other, { type: "note", id: guest.id, note: "write" }),
  );
  const { guests, busy, bookings } = store.run(other, { type: "view" });
  assert.deepEqual(guests, []);
  assert.deepEqual(bookings, []);
  assert.deepEqual(busy, [{ time: slot.time, table: 1 }]);
  assert.throws(() => store.run(other, { ...slot, time: slot.time + 1800000 }));
  store.run(other, { ...slot, time: slot.time + duration });
  store.run(guest, { type: "status", id, status: "cancelled" });
  store.run(other, slot);
  store.close();
});
test("Bot and CRM share a single redeemed gift and saved mixes across restarts", () => {
  const dir = mkdtempSync(join(tmpdir(), "magma-"));
  try {
    const store = openStore(join(dir, "test.db"));
    const code = store.run(guest, { type: "gift" }).me.code!;
    assert.ok(code);
    assert.equal(store.run(guest, { type: "gift" }).me.code, code);
    const redeem = { type: "redeem", id: guest.id, code } as const;
    assert.throws(() => store.run(guest, redeem));
    store.run(admin, redeem);
    assert.throws(() => store.run(admin, redeem));
    const b = store.run(guest, { ...slot, mix: initial }).bookings[0];
    store.run(admin, { type: "status", id: b.id, status: "arrived" });
    store.run(admin, { type: "status", id: b.id, status: "done" });
    store.close();
    const saved = openStore(join(dir, "test.db"));
    const view = saved.run(guest, { type: "view" });
    assert.equal(view.me.used, true);
    assert.equal(view.bookings[0].status, "done");
    assert.deepEqual(view.me.mixes, [initial]);
    saved.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Parallel API reservations for the same table result in one success", async () => {
  const store = openStore(":memory:");
  const server = createApi(store, token, []).listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    const call = (auth: string) =>
      fetch("http://127.0.0.1:" + addr.port + "/api/action", {
        method: "POST",
        headers: { Authorization: auth, "Content-Type": "application/json" },
        body: JSON.stringify(slot),
      });
    assert.equal((await call("bad")).status, 401);
    const r = await Promise.all([call(signed(20)), call(signed(21))]);
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
  } finally {
    server.close();
    store.close();
  }
});
test("Sommelier respects history, excludes mint and falls back locally", async () => {
  const history = [
    { ...initial, flavors: ["Вишня", "Мята"] } satisfies typeof initial,
  ];
  assert.ok(suggest("В моём вкусе", history).mix.flavors.includes("Вишня"));
  assert.ok(!suggest("Свежий без мяты", history).mix.flavors.includes("Мята"));
  delete process.env.AI_KEY;
  assert.equal((await advise("Манго", [])).source, "Подбор по каталогу");
});
test("Model adapter validates the catalog without sending Telegram identifiers", async (t) => {
  process.env.AI_URL = "https://example.invalid";
  process.env.AI_MODEL = "test";
  process.env.AI_KEY = "test";
  const answer = {
    choices: [
      {
        message: {
          content: JSON.stringify({
            flavors: ["Малина"],
            strength: "Средняя",
            reason: "Мягкая ягода",
          }),
        },
      },
    ],
  };
  const provider = t.mock.method(globalThis, "fetch", async () =>
    Response.json(answer),
  );
  assert.equal((await advise("Ягоды", [])).source, "AI-сомелье");
  assert.ok(
    !String(provider.mock.calls[0].arguments[1]?.body).includes("initData"),
  );
  answer.choices[0].message.content = "{}";
  assert.equal((await advise("Ягоды", [])).source, "Подбор по каталогу");
});
