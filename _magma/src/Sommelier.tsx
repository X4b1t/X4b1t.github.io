import { useState, useRef, useLayoutEffect } from "react";
import {
  BookOpen,
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  X,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { type View, type Mix } from "./domain";
import { advise, message } from "./api";
import { MixInfo, Art } from "./ui";
import { live } from "./telegram";
import { isTopic, library, sources, topics, type Topic } from "./library";
import {
  chatReply,
  refinements,
  tastePhoto,
  topicPhotos,
  type Turn,
  type Response,
} from "./chat";
import "./reader.css";

const groups = [
  "История",
  "Книги и искусство",
  "Устройство",
  "Вкус",
  "Здоровье",
];
const captions = [
  "Манго и маракуйя",
  "Лесные ягоды",
  "Лайм, мята и лёд",
  "Десертные ноты",
  "Цитрусы",
  "Фанел и турка",
  "Колба с инкрустацией",
  "Восточная кофейня",
  "Кокос и кальян",
];
function Photo({ n }: { n?: number }) {
  if (n === undefined) return null;
  return (
    <div className="photo-frame">
      <div
        className="chat-photo"
        role="img"
        aria-label={"Иллюстрация · " + captions[n]}
        style={{
          backgroundPosition:
            (n % 3) * 50 + "% " + Math.floor(n / 3) * 50 + "%",
        }}
      />
    </div>
  );
}
function Answer({
  answer,
  edit,
}: {
  answer: Response;
  edit: (m: Mix) => void;
}) {
  if ("text" in answer) return <>{answer.text}</>;
  if ("mix" in answer)
    return (
      <>
        <Photo n={tastePhoto(answer.mix)} />
        <MixInfo mix={answer.mix} />
        <p>{answer.reason}</p>
        <button className="primary" onClick={() => edit(answer.mix)}>
          Открыть в конструкторе
          <ArrowRight size={17} />
        </button>
      </>
    );
  if (!isTopic(answer.topic))
    return (
      <>
        Пока не нашёл проверенного ответа. Попробуй уточнить вопрос или загляни
        в библиотеку.
      </>
    );
  const entry = library[answer.topic];
  return (
    <>
      <Photo n={topicPhotos[answer.topic]} />
      <b>{entry.title}</b>
      <p>{entry.body}</p>
      <details className="refs">
        <summary>Источники · {entry.refs.length}</summary>
        {entry.refs.map((key) => (
          <a
            key={key}
            href={sources[key][1]}
            target="_blank"
            rel="noopener noreferrer"
          >
            {sources[key][0]} <ArrowUpRight size={15} />
          </a>
        ))}
      </details>
    </>
  );
}
// Keep the last conversation in this app instance only, separate from the CRM.
let memory: { guest: string; turns: Turn[] } | undefined;
export default function Sommelier({
  data,
  edit,
}: {
  data: View;
  edit: (m: Mix) => void;
}) {
  const guest = data.me.id;
  const [thread, setThread] = useState<Turn[]>(() =>
    memory?.guest === guest ? memory.turns : [],
  );
  const [pending, wait] = useState(""),
    [q, set] = useState(""),
    [error, fail] = useState("");
  const log = useRef<HTMLDivElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const [clear, confirm] = useState(false);
  const last = thread.at(-1)?.answer;
  const busy = !!pending;
  useLayoutEffect(() => {
    const el = log.current;
    if (!el) return;
    const latest = el.lastElementChild as HTMLElement | null;
    if (latest)
      el.scrollTop = Math.min(
        el.scrollHeight - el.clientHeight,
        latest.offsetTop - 12,
      );
  }, [thread, pending, error]);
  function save(turns: Turn[]) {
    memory = { guest, turns };
    setThread(turns);
  }
  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    modal.current?.close();
    confirm(false);
    set("");
    wait(text);
    fail("");
    try {
      const answer =
        chatReply(text, thread) ?? (await advise(text, data.me.mixes));
      save([...thread.slice(-39), { q: text, answer }]);
    } catch (e) {
      set(text);
      fail(message(e));
    } finally {
      wait("");
    }
  }
  const topic =
    last && "topic" in last && isTopic(last.topic) ? last.topic : undefined;
  const picks =
    topic === "symptoms"
      ? []
      : last && "mix" in last
        ? refinements(last.mix)
        : topic
          ? [library[library[topic].next].title, "Ещё факт", "Подбери микс"]
          : [
              "Тропики без мяты",
              "Удиви меня",
              "Ягодный с кислинкой",
              "Сладкий десерт",
              "Лёгкий и свежий",
              ...(data.me.mixes.length ? ["В моём вкусе"] : []),
            ];
  const choose = (id: Topic) => ask(library[id].title);
  return (
    <div className="chat">
      <header className="chat-header row">
        <Art n={1} />
        <div className="chat-name">
          <b>Сомелье Магмы</b>
          <small>
            {busy
              ? "Печатает…"
              : live
                ? "В чате"
                : "Демо · каталог и библиотека"}
          </small>
        </div>
        <button
          className="shelf-toggle"
          disabled={busy}
          aria-label="Библиотека"
          onClick={() => modal.current?.showModal()}
        >
          <BookOpen size={18} />
          <span>Библиотека</span>
        </button>
        {!!thread.length && (
          <button
            className="chat-clear"
            aria-label="Очистить чат"
            disabled={busy}
            onClick={() => confirm(!clear)}
          >
            <Trash2 size={17} />
          </button>
        )}
      </header>
      {clear && (
        <div className="clear-prompt row">
          Очистить историю?
          <button
            onClick={() => {
              save([]);
              confirm(false);
              fail("");
              set("");
            }}
          >
            Очистить
          </button>
          <button onClick={() => confirm(false)}>Отмена</button>
        </div>
      )}
      <div
        className="chat-log"
        role="log"
        aria-label="Диалог с сомелье"
        ref={log}
      >
        <div className="dialog-turn">
          <div className="bubble welcome">
            <Photo n={7} />
            <b>Привет, {data.me.name.split(" ")[0]}!</b>
            <p>
              Я сомелье «Магмы». Что тебе сегодня по вкусу? Можешь описать
              настроение или спросить, например, чем фанел отличается от турки.
            </p>
          </div>
        </div>
        {thread.map((turn, i) => (
          <div className="dialog-turn" key={i + "-" + turn.q}>
            <div className="bubble outgoing">{turn.q}</div>
            <div className="bubble">
              <Answer answer={turn.answer} edit={edit} />
            </div>
          </div>
        ))}
        {pending && (
          <div className="dialog-turn">
            <div className="bubble outgoing">{pending}</div>
            <div className="bubble dots-typing">Подбираю ответ…</div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <section className="composer">
        {!!picks.length && (
          <div className="quick-replies" key={thread.length}>
            {picks.map((text) => (
              <button key={text} disabled={busy} onClick={() => ask(text)}>
                {text === "Удиви меня" && <Sparkles size={14} />}
                {text}
              </button>
            ))}
          </div>
        )}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
        >
          <input
            aria-label="Вопрос или пожелания"
            autoComplete="off"
            value={q}
            onChange={(e) => set(e.target.value)}
            placeholder="Написать сомелье…"
            maxLength={220}
            enterKeyHint="send"
            disabled={busy}
          />
          <button aria-label="Отправить" disabled={!q.trim() || busy}>
            <ArrowUp size={23} />
          </button>
        </form>
        {live && (
          <small>
            Вопрос или вкусы могут передаваться модели. Не вводите личные
            данные.
          </small>
        )}
      </section>
      <dialog className="bookcase" ref={modal}>
        <div className="split">
          <h3>Библиотека</h3>
          <button
            className="circle"
            aria-label="Закрыть библиотеку"
            onClick={() => modal.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        <small>Выберите вопрос, и я отвечу в чате</small>
        {groups.map((group) => (
          <details key={group}>
            <summary>{group}</summary>
            {topics
              .filter((id) => library[id].category === group)
              .map((id) => (
                <button key={id} onClick={() => choose(id)}>
                  {library[id].title}
                  <ChevronRight size={16} />
                </button>
              ))}
          </details>
        ))}
      </dialog>
    </div>
  );
}
