import { test } from "node:test";
import assert from "node:assert/strict";
import { advise } from "../server/ai";
import { bookCommand } from "../server/reading";
import { library, topics, sources, stories, type Topic } from "../src/library";
import { another, intent, reading } from "../src/conversation";
import { initial } from "../src/domain";
test("Every topic is retrievable, sourced and connected to a further reading", () => {
  const refs = new Set();
  for (const key of topics) {
    const e = library[key];
    assert.equal(intent(e.title), key);
    assert.ok(e.refs.length && library[e.next]);
    assert.notEqual(e.next, key);
    for (const ref of e.refs) {
      assert.equal(new URL(sources[ref][1]).protocol, "https:");
      refs.add(ref);
    }
  }
  assert.equal(refs.size, Object.keys(sources).length);
});
test("Ask a question in Russian, follow up or request a different story", () => {
  for (const [q, id] of Object.entries({
    "Почему кальян называют наргиле?": "coconut",
    "Что почитать про кальян?": "read",
    "Подбери книги про кальяны": "read",
    "Кто изобрёл кальян?": "origin",
    "Расскажи про историю кальяна": "origin",
    "Что такое калауд и зачем он нужен?": "heat",
    "В чем разница между фаннелом и туркой": "bowl",
    "Что курила гусеница Кэрролла?": "alice",
    "О чем говорили в кофейнях?": "coffee",
    "Почему мята даёт холод?": "mint",
    "Что ты знаешь про кальян?": "coconut",
    "Почему дым булькает?": "names",
    "Что такое маассель?": "modern",
    "Как устроен кальян?": "parts",
    "Чем вкус отличается от запаха?": "aroma",
    "Очищает ли вода дым?": "filtration",
    "Вреден ли фруктовый кальян?": "risks",
    "Мне плохо, тошнит, посоветуй микс": "symptoms",
    "Вреден ли кальян без табака": "herbal",
  }))
    assert.equal(intent(q), id, q);
  assert.equal(intent("А дальше?", ["coconut"]), "gourd");
  assert.equal(intent("Еще", ["coconut"]), "museum");
  const visited: Topic[] = [];
  for (let i = 0; i < stories.length; i++) visited.push(another(visited));
  assert.equal(new Set(visited).size, stories.length);
  assert.notEqual(another(visited), visited.at(-1));
});
test("Unknown questions don't create a mix, original taste prompts still work", async () => {
  delete process.env.AI_KEY;
  for (const q of [
    "Тропики без мяты",
    "В моём вкусе",
    "Ягодный с кислинкой",
    "Сладкий десерт",
    "Лёгкий и свежий",
    "Хочу манго без мяты",
  ])
    assert.equal(intent(q), "mix", q);
  assert.deepEqual(await advise("Сколько колец у Сатурна?", []), reading(null));
  assert.deepEqual(await advise("Кто изобрёл кальян?", []), reading("origin"));
});
test("Lookup accepts only a known editorial topic and never sends guest history", async (t) => {
  process.env.AI_URL = "https://example.invalid";
  process.env.AI_MODEL = "mock";
  process.env.AI_KEY = "fixture";
  let topic = "museum";
  const provider = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ topic, url: "https://invalid.example" }),
          },
        },
      ],
    }),
  );
  const lookup = () => advise("Где увидеть старый сосуд с цветами?", [initial]);
  assert.deepEqual(await lookup(), reading("museum"));
  const payload = JSON.parse(String(provider.mock.calls[0].arguments[1]?.body));
  assert.deepEqual(JSON.parse(payload.messages[1].content), {
    query: "Где увидеть старый сосуд с цветами?",
  });
  for (topic of ["constructor", "__proto__", "fake", "symptoms"])
    assert.deepEqual(await lookup(), reading(null));
  const before = provider.mock.calls.length;
  assert.deepEqual(await advise("Мне стало плохо", []), reading("symptoms"));
  assert.equal(provider.mock.calls.length, before);
});
test("Bot can tell stories and cite a specified article locally", () => {
  assert.match(bookCommand("/ask", "Как устроен кальян?", 0), /who.int/);
  assert.match(bookCommand("/ask", "Почему мята холодит?", 0), /TRPM8/);
  assert.notEqual(bookCommand("/fact", "", 0), bookCommand("/fact", "", 1));
  assert.match(bookCommand("/ask", "", 0), /Задай вопрос/);
});
