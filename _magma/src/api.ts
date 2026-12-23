import {
  type State,
  type Action,
  type Mix,
  type View,
  calendar,
  initial,
  transact,
} from "./domain";
import type { Reply } from "./conversation";
import { live, tg } from "./telegram";
export const demoKey = "magma:demo:2";
function seed(): State {
  const times = calendar();
  const guests = [
    "Анна Смирнова",
    "Никита Орлов",
    "Алиса Мельник",
    "Артём Власов",
  ].map((name, i) => ({
    id: String(i),
    name,
    mixes: [
      {
        ...initial,
        flavors: (
          [
            ["Вишня", "Лайм"],
            ["Мята", "Лёд"],
            ["Черника", "Ваниль"],
            ["Груша", "Лайм"],
          ] as Mix["flavors"][]
        )[i],
      },
    ],
  }));
  return {
    guests,
    bookings: guests.map(({ id, mixes }, i) => ({
      id,
      user: id,
      mix: mixes[0],
      status: "booked",
      count: i === 3 ? 2 : 4,
      table: [3, 5, 2, 7][i],
      time: [
        times[0][0],
        times[0].find((t) => new Date(t).getUTCHours() === 16) ?? times[0][0],
        times[1][4],
        times[1][8],
      ][i],
    })),
  };
}
async function post<T>(path: string, data: unknown): Promise<T> {
  if (!tg) throw Error("Откройте приложение через Telegram-бота");
  const res = await fetch("/api/" + path, {
    method: "POST",
    signal: AbortSignal.timeout(18000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "tma " + tg.initData,
    },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error ?? "Не удалось выполнить запрос");
  return json;
}
export async function request(a: Action): Promise<View> {
  if (live) return post("action", a);
  const run = () => {
    const data = localStorage.getItem(demoKey);
    const state: State = data ? JSON.parse(data) : seed();
    const self = state.guests.find((g) => g.id === "demo");
    const before = JSON.stringify(self);
    const view = transact(
      state,
      { id: "demo", name: "Максим Крылов", admin: true },
      a,
    );
    if (!data || a.type !== "view" || before !== JSON.stringify(self))
      localStorage.setItem(demoKey, JSON.stringify(state));
    return view;
  };
  return navigator.locks ? navigator.locks.request(demoKey, run) : run();
}
export async function advise(query: string, mixes: Mix[]): Promise<Reply> {
  if (live) return post("advice", { query });
  const { intent, reading } = await import("./conversation");
  const id = intent(query);
  return id === "mix"
    ? (await import("./sommelier")).suggest(query, mixes)
    : reading(id);
}
export function message(e: unknown) {
  return e instanceof Error && /[а-я]/i.test(e.message)
    ? e.message
    : "Не удалось загрузить данные. Проверьте подключение и повторите.";
}
