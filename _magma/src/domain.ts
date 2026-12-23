import {
  bonusCode,
  credit,
  drawReward,
  membership,
  type Reward,
} from "./loyalty";
import { z } from "zod";
export const rooms = ["Основной зал", "VIP-зона", "У бара"];
export const tables = [4, 4, 6, 2, 6, 8, 2, 4].map((capacity, i) => ({
  id: i + 1,
  capacity,
  room: i < 4 ? 0 : i < 6 ? 1 : 2,
}));
export const flavors = [
  "Манго",
  "Маракуйя",
  "Малина",
  "Черника",
  "Лайм",
  "Мята",
  "Ваниль",
  "Персик",
  "Грейпфрут",
  "Вишня",
  "Груша",
  "Лёд",
] as const;
export const bowls = [
  "Фанел",
  "Турка",
  "Рельефная",
  "Киллер",
  "Апельсин",
  "Ананас",
  "Кокос",
  "Яблоко",
  "Грейпфрут",
] as const;
export const flasks = ["Конус", "Капля", "Колокол", "Ёлка"] as const;
export const shafts = ["Сталь", "Карбон", "Орех", "Латунь"] as const;
export const equipment = { flask: flasks, shaft: shafts, bowl: bowls };
export type Part = keyof typeof equipment;
export const extras: Record<(typeof equipment)[Part][number], number> = {
  Конус: 0,
  Капля: 100,
  Колокол: 150,
  Ёлка: 150,
  Сталь: 0,
  Карбон: 250,
  Орех: 200,
  Латунь: 300,
  Фанел: 0,
  Турка: 100,
  Рельефная: 200,
  Киллер: 150,
  Апельсин: 350,
  Ананас: 700,
  Кокос: 600,
  Яблоко: 300,
  Грейпфрут: 450,
};
export const heats = ["Калауд", "Фольга", "Камин"] as const;
export const strengths = ["Лёгкая", "Средняя", "Крепкая"] as const;
export const bases = ["Вода", "Чай", "Сок"] as const;
export const recipe = z.object({
  flavors: z
    .array(z.enum(flavors))
    .min(1)
    .max(3)
    .refine((a) => new Set(a).size === a.length),
  flask: z.enum(flasks).default("Конус"),
  shaft: z.enum(shafts).default("Сталь"),
  bowl: z.enum(bowls),
  heat: z.enum(heats),
  base: z.enum(bases),
  strength: z.enum(strengths),
});
export type Mix = z.infer<typeof recipe>;
export const initial: Mix = {
  flavors: ["Манго", "Маракуйя"],
  flask: "Конус",
  shaft: "Сталь",
  bowl: "Фанел",
  heat: "Калауд",
  base: "Вода",
  strength: "Лёгкая",
};
export const price = (m: Mix) =>
  1800 +
  extras[m.bowl] +
  extras[m.flask] +
  extras[m.shaft] +
  [0, 0, 150][heats.indexOf(m.heat)] +
  [0, 200, 300][bases.indexOf(m.base)];
export const details = (m: Mix) =>
  [m.flask, m.shaft, m.bowl, m.heat, m.base, m.strength].join(" · ");
export const duration = 2 * 3600000;
export const hour = (t: number) =>
  new Date(t + 10800000).toISOString().slice(11, 16);
export function day(
  t: number,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  return new Date(t).toLocaleDateString("ru-RU", {
    ...options,
    timeZone: "Europe/Moscow",
  });
}
export function calendar(now = Date.now()) {
  const first = new Date(now + 10800000);
  first.setUTCHours(0, 0, 0, 0);
  const midnight = first.getTime() - 10800000;
  const minutes = [
    0,
    30,
    60,
    ...Array.from({ length: 20 }, (_, n) => 14 * 60 + n * 30),
  ];
  return Array.from({ length: 15 }, (_, i) =>
    minutes
      .map((m) => midnight + i * 86400000 + m * 60000)
      .filter((t) => t >= now + 900000),
  )
    .filter((a) => a.length)
    .slice(0, 14);
}
export const when = (t: number) =>
  day(t) + " · " + hour(t) + "–" + hour(t + duration);
export const statuses = {
  booked: "Забронировано",
  arrived: "В зале",
  done: "Завершено",
  cancelled: "Отменено",
};
export type Status = keyof typeof statuses;
export const active = (s: Status) => s === "booked" || s === "arrived";
export type Guest = {
  id: string;
  name: string;
  mixes: Mix[];
  code?: string;
  used?: boolean;
  card?: string;
  rewards?: Reward[];
  note?: string;
};
export type Slot = { time: number; table: number };
export type Booking = Slot & {
  id: string;
  user: string;
  count: number;
  mix?: Mix;
  status: Status;
};
export type State = { guests: Guest[]; bookings: Booking[] };
export type View = State & { me: Guest; busy: Slot[]; admin: boolean };
export const conflict = (a: Slot[], table: number, t: number) =>
  a.some((x) => x.table === table && Math.abs(x.time - t) < duration);
const id = z.string().min(1).max(64);
export const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("view") }),
  z.object({ type: z.literal("gift") }),
  z
    .object({ type: z.literal("spin"), turn: z.number().int().nonnegative() })
    .strict(),
  z.object({ type: z.literal("claim"), id, code: id }).strict(),
  z.object({ type: z.literal("mix"), mix: recipe }),
  z.object({
    type: z.literal("reserve"),
    count: z.number().int().min(1).max(8),
    time: z.number().int(),
    table: z.number().int(),
    mix: recipe.optional(),
  }),
  z.object({
    type: z.literal("status"),
    id,
    status: z.enum(["arrived", "done", "cancelled"]),
  }),
  z.object({ type: z.literal("note"), id, note: z.string().trim().max(500) }),
  z.object({ type: z.literal("redeem"), id, code: id }),
]);
export type Action = z.infer<typeof schema>;
export type Actor = { id: string; name: string; admin: boolean };
export class Problem extends Error {}
function requireRule(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Problem(msg);
}
function normalize(m: Mix) {
  return m.flask && m.shaft ? m : recipe.parse(m);
}
export function transact(
  state: State,
  user: Actor,
  input: Action,
  now = Date.now(),
): View {
  const a = schema.parse(input);
  // Records from before the 3D builder have no flask or shaft.
  for (const g of state.guests) g.mixes = g.mixes.map(normalize);
  for (const b of state.bookings) if (b.mix) b.mix = normalize(b.mix);
  let me = state.guests.find((x) => x.id === user.id);
  if (!me) {
    me = { id: user.id, name: user.name, mixes: [] };
    state.guests.push(me);
  }
  me.card ??= bonusCode("C");
  credit(me, state.bookings, now);
  if (a.type === "spin") {
    const { turns, available } = membership(me, state.bookings);
    requireRule(a.turn === turns, "Вращение уже учтено. Обновили карту.");
    requireRule(available > 0, "Следующее вращение откроется после визита");
    (me.rewards ??= []).unshift(drawReward(now));
  }
  if (a.type === "claim") {
    requireRule(user.admin, "Нужны права администратора");
    const r = state.guests
      .find((g) => g.id === a.id)
      ?.rewards?.find((x) => x.code === a.code);
    requireRule(r && !r.redeemed, "Приз уже выдан или код неверный");
    r.redeemed = now;
  }
  const save = (m: Mix) => {
    me.mixes = [
      m,
      ...me.mixes.filter((x) => JSON.stringify(x) !== JSON.stringify(m)),
    ].slice(0, 12);
  };
  const occupied = () =>
    state.bookings.filter((x) => active(x.status) && x.time + duration > now);
  if (a.type === "gift") {
    if (!me.code) {
      requireRule(
        !state.bookings.some((x) => x.user === me.id && x.status === "done"),
        "Подарок доступен до конца первого визита",
      );
      do {
        me.code =
          "M-" +
          crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
      } while (state.guests.some((g) => g.id !== me.id && g.code === me.code));
    }
  }
  if (a.type === "mix") save(a.mix);
  if (a.type === "reserve") {
    const table = tables.find((x) => x.id === a.table);
    requireRule(table && table.capacity >= a.count, "Выберите стол побольше");
    requireRule(
      calendar(now).flat().includes(a.time),
      "Это время уже недоступно",
    );
    requireRule(
      !conflict(occupied(), a.table, a.time),
      "Стол уже занят. Выберите другой",
    );
    const mine = occupied().filter((x) => x.user === me.id);
    requireRule(mine.length < 3, "Доступно до трёх активных броней");
    requireRule(
      !mine.some((x) => Math.abs(x.time - a.time) < duration),
      "У вас уже есть бронь на это время",
    );
    if (a.mix) save(a.mix);
    state.bookings.unshift({
      id: crypto.randomUUID(),
      user: me.id,
      count: a.count,
      time: a.time,
      table: a.table,
      status: "booked",
      mix: a.mix,
    });
  }
  if (a.type === "status") {
    const b = state.bookings.find((x) => x.id === a.id);
    requireRule(
      b &&
        (user.admin ||
          (b.user === me.id && a.status === "cancelled" && b.time > now)),
      "Действие недоступно",
    );
    requireRule(
      (b.status === "booked" && a.status !== "done") ||
        (b.status === "arrived" && a.status === "done"),
      "Статус уже изменился",
    );
    b.status = a.status;
    if (b.status === "done") {
      const guest = state.guests.find((g) => g.id === b.user);
      requireRule(guest, "Гость не найден");
      credit(guest, state.bookings, now);
    }
  }
  if (a.type === "note" || a.type === "redeem") {
    const g = state.guests.find((x) => x.id === a.id);
    requireRule(user.admin && g, "Нужны права администратора");
    if (a.type === "note") g.note = a.note;
    else {
      requireRule(
        !state.bookings.some((b) => b.user === g.id && b.status === "done"),
        "Первый визит уже завершён",
      );
      requireRule(
        !g.used && g.code === a.code,
        "Код неверный или уже использован",
      );
      g.used = true;
    }
  }
  const { note, ...publicMe } = me;
  return {
    admin: user.admin,
    me: publicMe,
    guests: user.admin ? state.guests : [],
    bookings: user.admin
      ? state.bookings
      : state.bookings.filter((b) => b.user === me.id),
    busy: occupied().map(({ table, time }) => ({ table, time })),
  };
}
