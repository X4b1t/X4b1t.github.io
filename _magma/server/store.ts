import { DatabaseSync } from "node:sqlite";
import {
  transact,
  type Actor,
  type Action,
  type Guest,
  type Booking,
} from "../src/domain";
export function openStore(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS guest (id TEXT PRIMARY KEY, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS visit (id TEXT PRIMARY KEY, guest TEXT REFERENCES guest(id), time INTEGER, data TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS visits_user ON visit(guest);
 CREATE INDEX IF NOT EXISTS visits_time ON visit(time);`);
  const get = (query: string, ...args: (string | number)[]) =>
    db
      .prepare(query)
      .all(...args)
      .map((r) => JSON.parse(String(r.data)));
  const putGuest = db.prepare(
    "INSERT INTO guest VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
  );
  const putBooking = db.prepare(
    "INSERT INTO visit VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
  );
  function run(actor: Actor, action: Action) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const guests: Guest[] = actor.admin
        ? get("SELECT data FROM guest")
        : get("SELECT data FROM guest WHERE id=?", actor.id);
      const bookings: Booking[] = actor.admin
        ? get("SELECT data FROM visit ORDER BY time DESC")
        : get(
            "SELECT data FROM visit WHERE guest=? OR time>? ORDER BY time DESC",
            actor.id,
            Date.now() - 7200000,
          );
      const before = guests.find((g) => g.id === actor.id);
      const fresh = !before?.card;
      const prior = before?.rewards?.length;
      const completedGuest =
        action.type === "status" && action.status === "done"
          ? bookings.find((b) => b.id === action.id)?.user
          : undefined;
      const result = transact({ guests, bookings }, actor, action);
      for (const g of guests)
        if (
          (g.id === actor.id &&
            (fresh || prior !== g.rewards?.length || action.type !== "view")) ||
          g.id === completedGuest ||
          ((action.type === "note" ||
            action.type === "claim" ||
            action.type === "redeem") &&
            g.id === action.id)
        )
          putGuest.run(g.id, JSON.stringify(g));
      const b =
        action.type === "reserve"
          ? bookings[0]
          : action.type === "status"
            ? bookings.find((b) => b.id === action.id)
            : undefined;
      if (b) putBooking.run(b.id, b.user, b.time, JSON.stringify(b));
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  return { run, close: () => db.close() };
}
