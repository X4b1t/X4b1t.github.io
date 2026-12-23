import { flavors, initial, type Mix } from "./domain";
export type Suggestion = { mix: Mix; reason: string; source: string };
const profiles = [
  ["манг", "троп", "слад", "фрукт"],
  ["мараку", "троп", "кисл", "экзот"],
  ["малин", "ягод", "слад"],
  ["черник", "ягод", "лесн"],
  ["лайм", "кисл", "цитрус", "свеж"],
  ["мят", "свеж", "трав", "холод"],
  ["ванил", "десерт", "слад", "слив"],
  ["персик", "фрукт", "слад", "десерт"],
  ["грейп", "горь", "цитрус", "кисл"],
  ["вишн", "кисл", "ягод"],
  ["груш", "фрукт", "десерт"],
  ["лед", "льда", "прохлад", "холод", "свеж"],
];
export function suggest(query: string, history: Mix[]): Suggestion {
  const q = query.toLowerCase().replaceAll("ё", "е");
  const excluded: string[] = [];
  const positive = q.replace(
    /(?:без |не хочу |не люблю |исключи |не надо |не )([^,.]+?)(?=,|\.| но | а | с |$)/g,
    (_, s: string) => {
      excluded.push(s);
      return "";
    },
  );
  const prev = history[0] ?? initial;
  const ranked = flavors
    .map((f, i) => ({
      f,
      score:
        profiles[i].reduce(
          (n, k, j) => n + (positive.includes(k) ? (j === 0 ? 12 : 4) : 0),
          0,
        ) +
        history
          .slice(0, 5)
          .reduce(
            (s, m, j) => s + (m.flavors.includes(f) ? 2 / (j + 1) : 0),
            0,
          ) +
        (i === 0 || i === 1 ? 0.2 : 0),
      skip: profiles[i].some((k) => excluded.some((x) => x.includes(k))),
    }))
    .filter((x) => !x.skip)
    .sort((a, b) => b.score - a.score);
  const chosen = ranked.slice(0, 2).map((x) => x.f);
  if (!chosen.length) throw Error("Уточните, какой вкус оставить");
  const mix: Mix = {
    ...prev,
    flavors: chosen,
    strength: /легк|мягк/.test(positive)
      ? "Лёгкая"
      : /крепк|покреп/.test(positive)
        ? "Крепкая"
        : /средн/.test(positive)
          ? "Средняя"
          : prev.strength,
  };
  const notes = [
    "сладкая тропическая основа",
    "яркая кислинка",
    "сочная ягодная нота",
    "мягкая лесная нота",
    "цитрусовая свежесть",
    "травяная прохлада",
    "сливочное послевкусие",
    "спелая сладость",
    "лёгкая горчинка",
    "ягодная кислинка",
    "мягкая фруктовая основа",
    "холодное послевкусие",
  ];
  return {
    mix,
    reason:
      chosen.map((f) => f + " — " + notes[flavors.indexOf(f)]).join(". ") + ".",
    source: "Подбор по каталогу",
  };
}
