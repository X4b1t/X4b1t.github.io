import { intent, reading, type Reply } from "./conversation";
import { library, type Topic } from "./library";
import { suggest } from "./sommelier";
import type { Mix } from "./domain";
export type Response = Reply | { text: string };
export type Turn = { q: string; answer: Response };
export function chatReply(q: string, thread: Turn[]): Response | undefined {
  const seen = thread.flatMap((t) =>
    "topic" in t.answer && t.answer.topic ? [t.answer.topic] : [],
  );
  const id = intent(q, seen);
  const text = q
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[.,!?]/g, "")
    .trim();
  const last = thread
    .slice()
    .reverse()
    .find((t) => "mix" in t.answer)?.answer;
  if (id && id !== "mix" && library[id].category === "Здоровье")
    return reading(id);
  if (
    /^(привет|здравствуй(те)?|ку|добрый (день|вечер)|что (ты )?умеешь|помощь|кто ты)$/.test(
      text,
    )
  )
    return {
      text: "Привет! Могу подобрать микс по твоим пожеланиям, объяснить разницу между чашами или рассказать историю. Что тебе интересно?",
    };
  if (/^(благодарю|спасибо|спасибо большое|круто|супер)$/.test(text))
    return {
      text: "Рад помочь! Если захочешь что-то поменять в миксе, просто напиши.",
    };
  if (
    /^(подбери( мне)?( микс| вкус| кальян)?|хочу (что[ -]нибудь|кальян)|посоветуй что[ -]нибудь|что посоветуешь|помоги выбрать|как выбрать вкус)$/.test(
      text,
    )
  )
    return {
      text: "Что тебе ближе — свежие цитрусы, ягоды с кислинкой или сладкий десерт? Напиши и о том, чего точно не хочется.",
    };
  if (/какие (есть |у вас )?вкусы/.test(text))
    return {
      text: "В меню есть манго, маракуйя, малина, черника, лайм, мята, ваниль, персик, грейпфрут, вишня, груша и лёд. Что взять за основу?",
    };
  if (last && "mix" in last) {
    const prev = last.mix;
    if (
      /^(а |сделай |давай )?(полегче|помягче|покрепче|средн(юю|яя)( крепость)?|легче|крепче)$/.test(
        text,
      )
    ) {
      const strength = /крепче/.test(text)
        ? "Крепкая"
        : /средн/.test(text)
          ? "Средняя"
          : "Лёгкая";
      return {
        ...last,
        source: "По твоему сообщению",
        mix: { ...prev, strength },
        reason:
          "Оставил те же вкусы. Крепость теперь " +
          strength.toLowerCase() +
          ".",
      };
    }
    if (
      /^(а |тогда |только |давай |можно )?(без |убери |исключи |не хочу |не люблю )/.test(
        text,
      )
    ) {
      const exclusions = [text.replace(/убери /, "без ")];
      for (let i = thread.length - 1; i >= 0; i--) {
        const t = thread[i];
        const prior = t.q
          .toLowerCase()
          .replaceAll("ё", "е")
          .replace(/убери /, "без ");
        if (/без |не хочу |не люблю |исключи /.test(prior))
          exclusions.push(prior);
        if (
          "mix" in t.answer &&
          !/^(а |тогда |только |давай |можно )?(без |исключи |не хочу |не люблю )/.test(
            prior,
          ) &&
          t.answer.source !== "По твоему сообщению"
        )
          break;
      }
      const query = exclusions
        .map((x) => x.match(/(?:без |не хочу |не люблю |исключи ).+/)?.[0])
        .filter(Boolean)
        .join(", ");
      const candidate = suggest(prev.flavors.join(", ") + ", " + query, [prev]);
      if (
        candidate.mix.flavors.every((f) => prev.flavors.includes(f)) &&
        candidate.mix.flavors.length === prev.flavors.length
      )
        return {
          text: "В этом миксе уже нет такой ноты. Если хочешь заменить вкус, напиши, например, «Хочу манго с лаймом».",
        };
      return candidate;
    }
  }
  if (id && id !== "mix") return reading(id);
}
export function tastePhoto(mix: Mix) {
  return {
    Манго: 0,
    Маракуйя: 0,
    Малина: 1,
    Вишня: 1,
    Черника: 1,
    Мята: 2,
    Лёд: 2,
    Груша: 3,
    Персик: 3,
    Ваниль: 3,
    Лайм: 4,
    Грейпфрут: 4,
  }[mix.flavors[0]];
}
export const topicPhotos: Partial<Record<Topic, number>> = {
  mint: 2,
  fruit: 0,
  aroma: 3,
  bowl: 5,
  heat: 5,
  museum: 6,
  design: 6,
  glass: 6,
  travel: 7,
  coffee: 7,
  tea: 7,
  origin: 7,
  names: 8,
  coconut: 8,
  gourd: 8,
};

const genitive = {
  Манго: "манго",
  Маракуйя: "маракуйи",
  Малина: "малины",
  Черника: "черники",
  Лайм: "лайма",
  Мята: "мяты",
  Ваниль: "ванили",
  Персик: "персика",
  Грейпфрут: "грейпфрута",
  Вишня: "вишни",
  Груша: "груши",
  Лёд: "льда",
};
export function refinements(mix: Mix) {
  return [
    mix.strength === "Лёгкая" ? "Средняя крепость" : "Полегче",
    mix.strength === "Крепкая" ? "Средняя крепость" : "Покрепче",
    ...mix.flavors.map((f) => "Без " + genitive[f]),
    "Удиви меня",
  ];
}
