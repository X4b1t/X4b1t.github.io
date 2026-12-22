import { lazy, Suspense, useState } from "react";
import { CalendarDays, Box, Minus, Plus, Check } from "lucide-react";
import {
  calendar,
  conflict,
  tables,
  rooms,
  day,
  hour,
  when,
  type Mix,
  type View,
  type Action,
} from "./domain";
import { useButtons, live } from "./telegram";
import { Title, MixInfo, Room } from "./ui";
const Hall = lazy(() => import("./Hall"));
type Props = {
  data: View;
  room?: number;
  mix?: Mix;
  back: () => void;
  done: () => void;
  send: (a: Action) => Promise<boolean>;
  loading: boolean;
};
export default function Reserve({
  data,
  room,
  mix,
  back,
  done,
  send,
  loading,
}: Props) {
  const [days] = useState(() => calendar());
  const start = days[0].length < 3 && hour(days[0][0]) < "02:00" ? 1 : 0;
  const [d, date] = useState(start),
    [time, pick] = useState(
      () => days[start].find((t) => hour(t) >= "19:00") ?? days[start][0],
    );
  const [count, guests] = useState(2),
    [choice, select] = useState(0),
    [confirm, review] = useState(false),
    [attach, setMix] = useState(mix);
  const disabled = tables
    .filter((t) => t.capacity < count || conflict(data.busy, t.id, time))
    .map((t) => t.id);
  const table =
    tables.find((t) => t.id === choice && !disabled.includes(t.id)) ??
    tables.find(
      (t) =>
        !disabled.includes(t.id) && (room === undefined || room === t.room),
    ) ??
    tables.find((t) => !disabled.includes(t.id));
  const exit = () => (confirm ? review(false) : back());
  const book = async () => {
    if (
      table &&
      (await send({
        type: "reserve",
        count,
        time,
        table: table.id,
        mix: attach,
      }))
    )
      done();
  };
  const verifying = confirm && table?.id === choice;
  useButtons(exit, verifying && !loading ? book : undefined);
  const chosen = table && (
    <div className="selected">
      <Room n={table.room} />
      <h3>
        {rooms[table.room]} · Стол №{table.id}
      </h3>
      <small>
        {when(time)} · Гостей — {count}
      </small>
    </div>
  );
  return (
    <>
      <Title name={verifying ? "Подтверждение" : "Бронирование"} back={exit} />
      {verifying ? (
        <div className="panel narrow stack">
          {chosen}
          {attach && <MixInfo mix={attach} />}
          <p>
            Стол на 2 часа. Отменить бронь можно в профиле до начала визита.
          </p>
          {!live && (
            <p className="hint">
              Тестовая бронь сохранится только на этом устройстве. Заведение её
              не получит.
            </p>
          )}
          <button disabled={loading} className="primary" onClick={book}>
            <Check />
            Подтвердить бронь
          </button>
          <button className="soft" onClick={exit}>
            Изменить
          </button>
        </div>
      ) : (
        <div className="columns booking">
          <div className="panel stack">
            <div className="split">
              <h3>Гости</h3>
              <div className="row">
                <button
                  className="circle"
                  aria-label="Уменьшить"
                  disabled={count <= 1}
                  onClick={() => guests(count - 1)}
                >
                  <Minus />
                </button>
                {count}
                <button
                  className="circle"
                  aria-label="Увеличить"
                  disabled={count >= 8}
                  onClick={() => guests(count + 1)}
                >
                  <Plus />
                </button>
              </div>
            </div>
            <div>
              <h3>Дата</h3>
              <div className="dates">
                {days.map(([t], i) => (
                  <button
                    key={t}
                    aria-pressed={i === d}
                    onClick={() => {
                      date(i);
                      pick(days[i].find((x) => hour(x) === hour(time)) ?? t);
                    }}
                  >
                    <small>{day(t, { weekday: "short" })}</small>
                    {day(t, { day: "numeric" })}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3>Время · {day(time)} по Москве</h3>
              <div className="times">
                {days[d].map((t) => (
                  <button
                    key={t}
                    aria-pressed={time === t}
                    onClick={() => pick(t)}
                  >
                    {hour(t)}
                  </button>
                ))}
              </div>
              <small>
                Бронь на 2 часа · все слоты относятся к выбранной дате
              </small>
            </div>
            {data.me.mixes.length > 0 && (
              <div>
                <h3>Кальян к визиту</h3>
                <select
                  aria-label="Выберите микс"
                  value={JSON.stringify(attach) ?? ""}
                  onChange={(e) =>
                    setMix(
                      e.target.value ? JSON.parse(e.target.value) : undefined,
                    )
                  }
                >
                  <option value="">Без микса</option>
                  {data.me.mixes.map((m) => (
                    <option key={JSON.stringify(m)} value={JSON.stringify(m)}>
                      {m.flavors.join(" + ")} · {m.strength} · {m.bowl} ·{" "}
                      {m.heat} · {m.base}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="panel stack">
            <h3 className="row">
              <Box />
              Выберите стол
            </h3>
            <Suspense fallback={<div className="hall">Загрузка 3D-зала…</div>}>
              <Hall
                selected={table?.id ?? 0}
                disabled={disabled}
                select={select}
              />
            </Suspense>
            <div className="tables">
              {tables.map((t) => (
                <button
                  key={t.id}
                  disabled={disabled.includes(t.id)}
                  aria-pressed={t === table}
                  onClick={() => select(t.id)}
                >
                  №{t.id} · {t.capacity} чел.
                  <small>
                    {t.capacity < count
                      ? "Мало мест"
                      : disabled.includes(t.id)
                        ? "Занят"
                        : rooms[t.room]}
                  </small>
                </button>
              ))}
            </div>
            {table ? (
              <div>
                <h3>
                  {rooms[table.room]} · Стол №{table.id}
                </h3>
                <small>{when(time)}</small>
              </div>
            ) : (
              <p>Подходящих столов нет. Выберите другое время.</p>
            )}
            <button
              disabled={!table}
              className="primary"
              onClick={() => {
                if (table) {
                  select(table.id);
                  review(true);
                  window.scrollTo(0, 0);
                }
              }}
            >
              <CalendarDays />
              Продолжить
            </button>
          </div>
        </div>
      )}
    </>
  );
}
