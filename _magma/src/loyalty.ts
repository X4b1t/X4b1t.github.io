import type { Booking, Guest } from "./domain";

export const prizes = [
  "Лимонад",
  "Брауни",
  "Эспрессо",
  "Морс",
  "Макарон",
  "Какао",
  "Сорбет",
  "Печенье",
] as const;
export const milestone = "Десерт на двоих";
export const target = 5;
export type Reward = {
  code: string;
  title: (typeof prizes)[number] | typeof milestone;
  issued: number;
  redeemed?: number;
};
export const bonusCode = (prefix: string) =>
  prefix +
  "-" +
  crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
export function membership(g: Guest, bookings: Booking[]) {
  const visits = bookings
    .filter((b) => b.user === g.id && b.status === "done")
    .sort((a, b) => b.time - a.time);
  const rewards = g.rewards ?? [];
  const turns = rewards.filter((r) => r.title !== milestone).length;
  return {
    visits,
    progress: visits.length % target,
    turns,
    available: Math.max(0, 1 + visits.length - turns),
    rewards,
    open: rewards.filter((r) => !r.redeemed),
  };
}
// Eight equal sectors. Only the transaction handler chooses the prize.
export function drawReward(now: number): Reward {
  const i = crypto.getRandomValues(new Uint32Array(1))[0] % prizes.length;
  return { code: bonusCode("W"), title: prizes[i], issued: now };
}
export function credit(g: Guest, bookings: Booking[], now: number) {
  const { rewards, visits } = membership(g, bookings);
  let issued = rewards.filter((r) => r.title === milestone).length;
  while (issued < Math.floor(visits.length / target)) {
    (g.rewards ??= []).unshift({
      code: bonusCode("V"),
      title: milestone,
      issued: now,
    });
    issued++;
  }
}
