import { useState } from "react";
import {
  details,
  active,
  day,
  hour,
  duration,
  statuses,
  type Guest,
  type View,
} from "./domain";
import { type Common, Visit } from "./Guest";
import { Options, MixInfo } from "./ui";
const tabs = ["Все", "Брони", "В зале", "Подарки"] as const;
function RecordPanel({ g, data, send, loading }: { g: Guest } & Common) {
  const [note, set] = useState(g.note ?? ""),
    [confirm, ask] = useState(false);
  const visits = data.bookings.filter((b) => b.user === g.id);
  const expired = visits.some((b) => b.status === "done");
  const tastes = g.mixes.flatMap((x) => x.flavors);
  const hits = [...new Set(tastes)].sort(
    (a, b) =>
      tastes.filter((f) => f === b).length -
      tastes.filter((f) => f === a).length,
  );
  return (
    <section className="panel stack">
      <div>
        <h3>{g.name}</h3>
        <small>
          ID {g.id} · Визитов —{" "}
          {visits.filter((b) => b.status === "done").length}
        </small>
      </div>
      <strong>Предпочтения</strong>
      <p>{hits.slice(0, 5).join(" · ") || "Вкусы пока неизвестны"}</p>
      {g.mixes.length > 0 && (
        <details>
          <summary>Все миксы ({g.mixes.length})</summary>
          {g.mixes.map((m) => (
            <MixInfo key={JSON.stringify(m)} mix={m} />
          ))}
        </details>
      )}
      {g.code &&
        (g.used ? (
          <p>Чай выдан</p>
        ) : expired ? (
          <p>Срок подарка истёк</p>
        ) : (
          <div className="row wrap">
            <strong>{g.code}</strong>
            <button
              className="soft"
              disabled={loading}
              onClick={() =>
                confirm
                  ? send({ type: "redeem", id: g.id, code: g.code! })
                  : ask(true)
              }
            >
              {confirm ? "Подтвердить выдачу" : "Выдать чай"}
            </button>
          </div>
        ))}
      <label>
        Заметка для команды
        <textarea
          placeholder="Например, предпочитает тихий стол"
          maxLength={500}
          value={note}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button
        className="soft"
        disabled={loading || note === (g.note ?? "")}
        onClick={() => send({ type: "note", id: g.id, note })}
      >
        Сохранить заметку
      </button>
      <h3>История бронирований</h3>
      {!visits.length && <p>Броней нет</p>}
      {visits.map((b) => (
        <Visit key={b.id} {...{ b, send, loading }} admin />
      ))}
    </section>
  );
}
export function CRM(props: Common) {
  const { guests, bookings }: View = props.data;
  const [q, search] = useState(""),
    [tab, set] = useState<(typeof tabs)[number]>("Все"),
    [id, select] = useState("");
  const [date, choose] = useState(0);
  const days = Array.from({ length: 14 }, (_, i) => Date.now() + 86400000 * i);
  const agenda = bookings
    .filter(
      (b) =>
        day(b.time) === day(days[date]) &&
        active(b.status) &&
        b.time + duration > Date.now(),
    )
    .sort((a, b) => a.time - b.time);
  const list = guests.filter(
    (g) =>
      (
        g.name +
        " " +
        g.id +
        " " +
        (g.code ?? "") +
        " " +
        g.mixes.flatMap((m) => [...m.flavors, details(m)]).join(" ")
      )
        .toLowerCase()
        .includes(q.toLowerCase().trim()) &&
      (tab === "Все" ||
        (tab === "Подарки"
          ? g.code &&
            !g.used &&
            !bookings.some((b) => b.user === g.id && b.status === "done")
          : bookings.some(
              (b) =>
                b.user === g.id &&
                b.status === (tab === "Брони" ? "booked" : "arrived"),
            ))),
  );
  const g = list.find((x) => x.id === id) ?? list[0];
  return (
    <>
      <section className="panel agenda">
        <div className="split">
          <h3>Расписание</h3>
          <select
            aria-label="Дата визита"
            value={date}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {days.map((t, i) => (
              <option key={i} value={i}>
                {i === 0 ? "Сегодня · " : ""}
                {day(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="dates">
          {agenda.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                search("");
                set("Все");
                select(b.user);
              }}
              aria-pressed={b.user === id}
            >
              <strong>
                {hour(b.time)} · №{b.table}
              </strong>
              {guests.find((x) => x.id === b.user)?.name}
              <small>
                {statuses[b.status]} · {b.count} чел.
              </small>
            </button>
          ))}
          {!agenda.length && <p>На эту дату нет активных броней.</p>}
        </div>
      </section>
      <div className="columns">
        <div className="panel stack">
          <div className="split">
            <strong>Гостей · {guests.length}</strong>
            <small>
              Активных броней ·{" "}
              {
                bookings.filter(
                  (b) => active(b.status) && b.time + 7200000 > Date.now(),
                ).length
              }
            </small>
          </div>
          <input
            aria-label="Поиск гостей"
            placeholder="Имя, код, вкус или деталь"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <Options list={tabs} current={tab} change={set} />
          <div className="stack people">
            {list.map((x) => (
              <button
                key={x.id}
                aria-pressed={g === x}
                onClick={() => select(x.id)}
              >
                {x.name}
                <small>{x.mixes[0]?.flavors.join(" + ") ?? "Нет миксов"}</small>
              </button>
            ))}
            {!list.length && <p>Гостей не найдено</p>}
          </div>
        </div>
        {g && <RecordPanel g={g} {...props} key={g.id} />}
      </div>
    </>
  );
}
