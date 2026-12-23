import { library, stories, topics, type Topic } from "./library";
import type { Suggestion } from "./sommelier";
export type Reading = { topic: Topic | null; source: "Библиотека" };
export type Reply = Suggestion | Reading;
export function reading(topic: Topic | null): Reading {
  return { topic, source: "Библиотека" };
}

function norm(q: string) {
  return q
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^a-zа-я0-9]+/g, " ")
    .trim();
}
export function another(seen: Topic[]): Topic {
  const fresh = stories.filter((t) => !seen.includes(t));
  if (fresh.length) return fresh[0];
  return (
    stories.find(
      (t) => t !== seen.at(-1) && !seen.slice(-stories.length + 1).includes(t),
    ) ?? stories[0]
  );
}
// A null topic is an unanswered question. Only an explicit taste request
// goes to the recipe engine. Never offer a recipe in response to a risk.
export function intent(text: string, seen: Topic[] = []): Topic | "mix" | null {
  const q = norm(text),
    last = seen.at(-1);
  if (!q) return null;
  const exact = topics.find((id) => norm(library[id].title) === q);
  if (exact) return exact;
  if (library.symptoms.match.test(q)) return "symptoms";
  if (/вред|опасн|риск|здоров/.test(q)) {
    if (library.herbal.match.test(q)) return "herbal";
    if (library.passive.match.test(q)) return "passive";
    if (library.filtration.match.test(q)) return "filtration";
    if (library.charcoal.match.test(q)) return "charcoal";
    return "risks";
  }
  const urgent = topics.find(
    (id) => library[id].category === "Здоровье" && library[id].match.test(q),
  );
  if (urgent) return urgent;
  if (
    /^(еще|а еще|расскажи еще|давай еще|еще один|еще факт|еще историю|другой факт|что еще|расскажи что нибудь|удиви меня|интересный факт|факт|что нибудь интересное)$/.test(
      q,
    )
  )
    return another(seen);
  if (
    last &&
    /^(дальше|подробнее|продолжай|да|расскажи подробнее|давай|а дальше|почему|продолжи|и что дальше)$/.test(
      q,
    )
  )
    return library[last].next;
  if (
    last &&
    /^(источники|источник|откуда знаешь|где прочитать|откуда информация)$/.test(
      q,
    )
  )
    return last;
  if (
    /факт|что нибудь интересн|интересн.{0,10}истори/.test(q) &&
    !/(книг|гусениц|музе|мят|кокос|кофе)/.test(q)
  )
    return another(seen);
  if (
    /^(посоветуй|подбери|порекомендуй).*(книг|литератур|почита|стать)/.test(q)
  )
    return "read";
  if (/почему.{0,15}(наргил|кокос)|что значит наргил/.test(q)) return "coconut";
  if (
    /^(кто|в какой стране|когда|откуда|где).*(изобрет|изобрел|придум|появи|родом|пришел).*(кальян|шиша)/.test(
      q,
    )
  )
    return "origin";
  if (
    /что такое (маассел|муассел|моассел|табак для кальяна)|каким был табак/.test(
      q,
    )
  )
    return "modern";
  const taste =
    /(манго|мараку|ягод|десерт|тропик|слад|свеж|кисл|цитрус|мят|малин|черник|груш|персик|лайм|грейп|ванил|вишн|прохлад|фрукт|микс|холод|в моем вкусе|легкий|крепкий|покрепче|сливоч|лед)/.test(
      q,
    );
  const question =
    /^(а )?(почему|зачем|где|расскажи|как |когда|истори|объясни|что такое|кто|сколько|что значит|чем отлич|в чем|откуда|правда)/.test(
      q,
    );
  if (
    !question &&
    (/подбер|подобра|посоветуй (микс|вкус|кальян)|порекомендуй микс|что сочета|с чем (сочета|смешать)|смешай/.test(
      q,
    ) ||
      (taste && /хочу|мне |без |люблю|дай |сделай|посоветуй/.test(q)))
  )
    return "mix";
  if (
    /какие (есть |у вас )?вкусы|как выбрать вкус|посоветуй что|хочу кальян/.test(
      q,
    )
  )
    return "mix";
  if (
    /(вода|воду|воды|водой)/.test(q) &&
    /(зачем|для чего|что делает|роль)/.test(q)
  )
    return "parts";
  if (/(откуда|происхожд).{0,12}(слов|назван)/.test(q) && !/наргил/.test(q))
    return "names";
  if (/(чаш|турк).{0,14}фан|фанн?ел|калауд|коллауд|фольга|лотус|hmd/.test(q))
    return library.bowl.match.test(q) ? "bowl" : "heat";
  if (
    /истори.{0,15}кальян/.test(q) &&
    !/(книг|музе|наргил|происхожд.{0,5}слов)/.test(q)
  )
    return "origin";
  if (/расскажи.{0,10}(про |о )?табак/.test(q)) return "modern";
  if (/что (знаешь|ты знаешь) (о|про) (кальян|кальяны|кальянах)$/.test(q))
    return another(seen);
  const found = topics.find((id) => library[id].match.test(q));
  if (found) return found;
  if (/^(кальян|кальяны|про кальян|что такое кальяны)$/.test(q))
    return "origin";
  if (
    /(расскажи|знаешь|поведай|что нибудь|историю).*(о |про )?кальян(ы|е|ах)?$/.test(
      q,
    )
  )
    return another(seen);
  if (
    /^(расскажи|расскажи что нибудь|давай историю|удиви|расскажи что то|расскажи мне что нибудь|расскажи интересное)$/.test(
      q,
    )
  )
    return another(seen);
  return taste && !question ? "mix" : null;
}
