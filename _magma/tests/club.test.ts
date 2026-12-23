import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../server/store";
import {
  calendar,
  flavors,
  initial,
  transact,
  type State,
} from "../src/domain";
import { membership, milestone, prizes } from "../src/loyalty";
import { chatReply, refinements, tastePhoto, type Turn } from "../src/chat";
import { suggest } from "../src/sommelier";
const guest = { id: "1234", name: "Гость", admin: false };
const admin = { id: "5678", name: "Администратор", admin: true };
test("Карта, чай и колесо независимы. Нельзя назначить или повторно получить приз", () => {
  const state: State = { guests: [], bookings: [] };
  const { me } = transact(state, guest, { type: "gift" });
  assert.match(me.card!, /^C-[A-F0-9]{12}$/);
  assert.match(me.code!, /^M-/);
  assert.throws(() =>
    transact(state, guest, { type: "spin", turn: 0, title: "Морс" } as any),
  );
  const award = transact(state, guest, { type: "spin", turn: 0 }).me
    .rewards![0];
  assert.match(award.code, /^W-[A-F0-9]{12}$/);
  assert.ok(prizes.some((p) => p === award.title));
  assert.throws(
    () => transact(state, guest, { type: "spin", turn: 0 }),
    /учтено/,
  );
  assert.throws(
    () => transact(state, guest, { type: "spin", turn: 1 }),
    /после визита/,
  );
  const claim = { type: "claim", id: guest.id, code: award.code } as const;
  assert.throws(() => transact(state, guest, claim), /администратора/);
  assert.throws(
    () => transact(state, admin, { ...claim, id: admin.id }),
    /неверный/,
  );
  transact(state, admin, claim);
  assert.throws(() => transact(state, admin, claim), /уже выдан/);
  const result = transact(state, guest, { type: "view" });
  assert.equal(result.me.used, undefined);
  assert.equal(membership(result.me, result.bookings).available, 0);
  assert.deepEqual(result.guests, []);
});
test("SQLite сохраняет приз и его выдачу. Только завершённые визиты дают отметку", () => {
  const folder = mkdtempSync(join(tmpdir(), "magma-club-"));
  const file = join(folder, "test.db");
  let db = openStore(file);
  try {
    const read = () => {
      const v = db.run(guest, { type: "view" });
      return membership(v.me, v.bookings);
    };
    const book = (i: number) =>
      db.run(guest, {
        type: "reserve",
        count: 2,
        table: 1,
        time: calendar()[i + 1][5],
      }).bookings[0].id;
    const id = book(0);
    db.run(guest, { type: "status", status: "cancelled", id });
    assert.equal(read().available, 1);
    const card = db.run(guest, { type: "spin", turn: 0 }).me.card;
    for (let i = 1; i <= 10; i++) {
      const id = book(i);
      assert.throws(() =>
        db.run(guest, { type: "status", id, status: "arrived" }),
      );
      db.run(admin, { type: "status", id, status: "arrived" });
      assert.equal(read().available, i - 1);
      db.run(admin, { type: "status", id, status: "done" });
      assert.throws(() =>
        db.run(admin, { type: "status", id, status: "done" }),
      );
      const m = read();
      assert.equal(m.available, i);
      assert.equal(m.progress, i % 5);
      assert.equal(
        m.open.filter((r) => r.title === milestone).length,
        Math.floor(i / 5),
      );
    }
    const g = db
      .run(admin, { type: "view" })
      .guests.find((g) => g.id === guest.id)!;
    const code = g.rewards![0].code;
    db.run(admin, { type: "claim", id: g.id, code });
    db.close();
    db = openStore(file);
    assert.equal(db.run(guest, { type: "view" }).me.card, card);
    assert.equal(read().open.length, 2);
    assert.equal(read().rewards.length, 3);
    assert.throws(
      () => db.run(admin, { type: "claim", id: g.id, code }),
      /уже выдан/,
    );
    assert.equal(
      db.run(guest, { type: "spin", turn: 1 }).me.rewards!.length,
      4,
    );
  } finally {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
test("Чат помнит микс и исключения после уточнения и благодарности", () => {
  const q = "Тропики без мяты";
  const thread: Turn[] = [{ q, answer: suggest(q, []) }];
  function reply(q: string) {
    const answer = chatReply(q, thread);
    assert.ok(answer);
    thread.push({ q, answer });
    return answer;
  }
  reply("Спасибо!");
  const strong = reply("Покрепче");
  assert.ok("mix" in strong);
  assert.equal(strong.mix.strength, "Крепкая");
  assert.deepEqual(strong.mix.flavors, ["Манго", "Маракуйя"]);
  assert.ok(!refinements(strong.mix).includes("Без мяты"));
  reply("Без манго");
  const other = reply("Без маракуйи");
  assert.ok("mix" in other);
  assert.ok(
    other.mix.flavors.every((f) => !["Мята", "Манго", "Маракуйя"].includes(f)),
  );
  assert.equal(other.mix.strength, "Крепкая");
  assert.ok("text" in reply("Подбери микс"));
  assert.ok("topic" in reply("Вреден ли кальян?"));
  for (const f of flavors) {
    const mix = { ...initial, flavors: [f] };
    assert.ok(Number.isInteger(tastePhoto(mix)));
    const change = chatReply(refinements(mix)[2], [
      { q: "микс", answer: { mix, reason: "", source: "" } },
    ]);
    assert.ok(change && "mix" in change && !change.mix.flavors.includes(f), f);
  }
});
