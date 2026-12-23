import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { type View, type Mix } from "./domain";
import { advise, message } from "./api";
import { Art, MixInfo } from "./ui";
import { live } from "./telegram";
import { intent, reading, type Reply } from "./conversation";
import { isTopic, library, sources, topics, type Topic } from "./library";
import "./reader.css";

const categories = Array.from(
  new Set(topics.map((id) => library[id].category)),
).reverse();
function Note({ id, go }: { id: Topic; go: (id: Topic) => void }) {
  const entry = library[id];
  return (
    <article className="note stack">
      <span className="note-label">
        <BookOpen size={16} />
        {entry.category}
      </span>
      <h3>{entry.title}</h3>
      <p>{entry.body}</p>
      <section className="citations" aria-label="Источники">
        <small>{entry.refs.length === 1 ? "Источник" : "Источники"}</small>
        {entry.refs.map((key) => {
          const [title, url] = sources[key];
          return (
            <a key={key} href={url} target="_blank" rel="noopener noreferrer">
              {title}
              <ArrowUpRight size={15} />
            </a>
          );
        })}
      </section>
      {id !== "symptoms" && (
        <button className="next-note" onClick={() => go(entry.next)}>
          {library[entry.next].title}
          <ChevronRight size={17} />
        </button>
      )}
    </article>
  );
}
export default function Sommelier({
  data,
  edit,
}: {
  data: View;
  edit: (m: Mix) => void;
}) {
  const [q, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [trail, update] = useState<Reply[]>([]);
  const [index, browse] = useState(false);
  const seen = trail.flatMap((r) => ("topic" in r && r.topic ? [r.topic] : []));
  const current = trail.at(-1);
  const here = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  function focusAnswer() {
    requestAnimationFrame(() => {
      const el = here.current;
      if (el && el.getBoundingClientRect().top > window.innerHeight * 0.38)
        el.scrollIntoView({ block: "start" });
      else if (el && el.getBoundingClientRect().top < 0)
        el.scrollIntoView({ block: "start" });
    });
  }
  function show(reply: Reply) {
    update((prev) => [...prev.slice(-39), reply]);
    browse(false);
    set("");
    fail("");
    focusAnswer();
  }
  async function ask(value: string) {
    const text = value.trim();
    if (!text || busy) return;
    input.current?.blur();
    const id = intent(text, seen);
    if (id && id !== "mix") {
      show(reading(id));
      return;
    }
    wait(true);
    fail("");
    browse(false);
    try {
      const reply = await advise(text, data.me.mixes);
      show("topic" in reply && !isTopic(reply.topic) ? reading(null) : reply);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  const mixPrompts = [
    "Ягодный с кислинкой",
    "Тропики без мяты",
    "Сладкий десерт",
    "Лёгкий и свежий",
    ...(data.me.mixes.length ? ["В моём вкусе"] : []),
  ];
  const go = (id: Topic) => show(reading(id));
  const prompts: Topic[] = ["origin", "mint", "bowl", "read"];
  return (
    <div className="reader stack panel">
      <div className="reader-head row">
        <Art n={1} />
        <div>
          <h3>О чём поговорим?</h3>
          <small>
            Подберу вкус или расскажу о кальянах со ссылками на источники.
          </small>
        </div>
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input
          ref={input}
          aria-label="Вопрос или пожелания"
          value={q}
          disabled={busy}
          onChange={(e) => set(e.target.value)}
          maxLength={220}
          placeholder="Вопрос или пожелания"
          enterKeyHint="send"
        />
        <button
          className="primary"
          aria-label="Спросить"
          disabled={!q.trim() || busy}
        >
          <ArrowRight />
        </button>
      </form>
      <div className="read-actions row">
        <button disabled={busy} onClick={() => ask("Ещё факт")}>
          <Shuffle size={17} />
          {seen.length ? "Ещё факт" : "Удиви меня"}
        </button>
        <button
          disabled={busy}
          aria-expanded={index}
          onClick={() => {
            browse(!index);
            fail("");
            focusAnswer();
          }}
        >
          <BookOpen size={17} />
          Библиотека
        </button>
      </div>
      <div ref={here} className="response" aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {busy ? (
          <p role="status">Ищу ответ…</p>
        ) : index ? (
          <section className="shelf">
            <div className="split">
              <strong>Библиотека</strong>
              <small>Тем · {topics.length}</small>
            </div>
            {categories.map((group) => (
              <details key={group}>
                <summary>{group}</summary>
                {topics
                  .filter((id) => library[id].category === group)
                  .map((id) => (
                    <button key={id} onClick={() => go(id)}>
                      {library[id].title}
                      <ChevronRight size={17} />
                    </button>
                  ))}
              </details>
            ))}
          </section>
        ) : current ? (
          <div className="stack">
            {"mix" in current ? (
              <div className="stack answer">
                <small>{current.source}</small>
                <MixInfo mix={current.mix} />
                <p>{current.reason}</p>
                <button className="primary" onClick={() => edit(current.mix)}>
                  Открыть в конструкторе
                </button>
              </div>
            ) : current.topic ? (
              <Note id={current.topic} go={go} />
            ) : (
              <div className="answer">
                На этот вопрос у меня пока нет проверенного ответа. Выбери тему
                в библиотеке или уточни, что интересует.
              </div>
            )}
            <button
              className="read-back"
              onClick={() => {
                update(trail.slice(0, -1));
                fail("");
                focusAnswer();
              }}
            >
              <ChevronLeft size={16} />
              {trail.length > 1 ? "Предыдущий ответ" : "К вопросам"}
            </button>
          </div>
        ) : null}
      </div>
      {!index && !busy && (
        <div className="reader-suggestions">
          <section className="shelf">
            <div className="note-label">
              <BookOpen size={16} />
              Спросить сомелье
            </div>
            {prompts.map((id) => (
              <button key={id} onClick={() => go(id)}>
                {library[id].title}
                <ChevronRight size={17} />
              </button>
            ))}
          </section>
          <section>
            <div className="note-label">
              <Sparkles size={16} />
              Подобрать вкус
            </div>
            <div className="options">
              {mixPrompts.map((x) => (
                <button key={x} onClick={() => ask(x)}>
                  {x}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      <small>
        {live
          ? "Для подбора модель может получить пожелания и вкусы, для поиска по библиотеке — вопрос. Не вводи личные данные."
          : "В демо я отвечаю по библиотеке и подбираю вкусы по каталогу."}
      </small>
    </div>
  );
}
