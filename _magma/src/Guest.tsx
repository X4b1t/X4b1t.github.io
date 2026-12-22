import { useState } from "react";
import { Check, Gift, Sparkles, ArrowRight, Bookmark } from "lucide-react";
import {
  type Mix,
  type View,
  type Booking,
  type Action,
  flavors,
  strengths,
  bowls,
  heats,
  bases,
  price,
  when,
  statuses,
} from "./domain";
import { Options, Art, MixInfo } from "./ui";
import { advise, message } from "./api";
import { live } from "./telegram";
import type { Suggestion } from "./sommelier";
export type Common = {
  data: View;
  send: (a: Action) => Promise<boolean>;
  loading: boolean;
};
type Edit = { edit: (m: Mix) => void };
export function Builder({
  mix,
  change,
  save,
  ask,
  loading,
}: {
  mix: Mix;
  change: (m: Mix) => void;
  save: (book: boolean) => void;
  ask: () => void;
  loading: boolean;
}) {
  const [warning, warn] = useState("");
  const update = (f: Mix["flavors"][number]) => {
    const arr = mix.flavors.includes(f)
      ? mix.flavors.filter((x) => x !== f)
      : [...mix.flavors, f];
    if (!arr.length || arr.length > 3)
      return warn("Выберите от одного до трёх вкусов");
    warn("");
    change({ ...mix, flavors: arr });
  };
  return (
    <div className="columns reverse">
      <div className="panel stack">
        <div>
          <div className="split">
            <h3>Вкусы · {mix.flavors.length}/3</h3>
            <button className="link" onClick={ask}>
              <Sparkles size={18} />
              Сомелье
            </button>
          </div>
          <div className="options">
            {flavors.map((f) => (
              <button
                key={f}
                aria-pressed={mix.flavors.includes(f)}
                onClick={() => update(f)}
              >
                {mix.flavors.includes(f) && <Check size={15} />}
                {f}
              </button>
            ))}
          </div>
          {warning && <small role="alert">{warning}</small>}
        </div>
        <div>
          <h3>Крепость</h3>
          <Options
            list={strengths}
            current={mix.strength}
            change={(strength) => change({ ...mix, strength })}
          />
        </div>
        <div>
          <h3>Чаша</h3>
          <Options
            list={bowls}
            current={mix.bowl}
            change={(bowl) => change({ ...mix, bowl })}
          />
        </div>
        <div>
          <h3>Управление жаром</h3>
          <Options
            list={heats}
            current={mix.heat}
            change={(heat) => change({ ...mix, heat })}
          />
        </div>
        <div>
          <h3>В колбе</h3>
          <Options
            list={bases}
            current={mix.base}
            change={(base) => change({ ...mix, base })}
          />
        </div>
      </div>
      <div className="panel stack center">
        <Art n={0} />
        <MixInfo mix={mix} />
        <button
          className="primary"
          disabled={loading}
          onClick={() => save(true)}
        >
          К бронированию · {price(mix)} ₽<ArrowRight />
        </button>
        <button className="soft" disabled={loading} onClick={() => save(false)}>
          <Bookmark size={18} />
          Сохранить в профиль
        </button>
      </div>
    </div>
  );
}
export function Sommelier({ data, edit }: { data: View } & Edit) {
  const [q, set] = useState(""),
    [answer, result] = useState<Suggestion>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const mixes = data.me.mixes;
  async function ask(text: string) {
    wait(true);
    fail("");
    set(text);
    try {
      result(await advise(text, mixes));
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel stack narrow center">
      <Art n={1} />
      <h3>Какой вкус хочется сегодня?</h3>
      <div className="options">
        {[
          "Ягодный с кислинкой",
          "Тропики без мяты",
          "Сладкий десерт",
          "Лёгкий и свежий",
          ...(mixes.length ? ["В моём вкусе"] : []),
        ].map((x) => (
          <button key={x} disabled={busy} onClick={() => ask(x)}>
            {x}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q.trim());
        }}
      >
        <input
          aria-label="Ваши пожелания"
          value={q}
          onChange={(e) => set(e.target.value)}
          maxLength={220}
          placeholder="Например, цитрусы без мяты"
        />
        <button
          className="primary"
          disabled={!q.trim() || busy}
          aria-label="Подобрать"
        >
          <ArrowRight />
        </button>
      </form>
      {error && <div role="alert">{error}</div>}
      {busy ? (
        <p>Подбираю сочетание…</p>
      ) : answer ? (
        <div className="stack answer" aria-live="polite">
          <small>{answer.source}</small>
          <MixInfo mix={answer.mix} />
          <p>{answer.reason}</p>
          <button className="primary" onClick={() => edit(answer.mix)}>
            Открыть в конструкторе
          </button>
        </div>
      ) : (
        <small>
          {live
            ? "Для подбора передаются пожелания и вкусы. Не указывайте личные данные."
            : "В демо подбор работает по каталогу и сохранённым вкусам."}
        </small>
      )}
    </div>
  );
}
export function Present({ data: { me, bookings }, send, loading }: Common) {
  if (
    !me.used &&
    bookings.some((b: Booking) => b.user === me.id && b.status === "done")
  )
    return (
      <div className="panel narrow">
        Предложение закончилось после первого визита
      </div>
    );
  return (
    <div className="panel stack center narrow">
      <Art n={me.code ? 3 : 2} />
      <h3>Чайник чая за первый визит</h3>
      <p>
        Жасминовый, чёрный или ягодный — выберите на месте. Покажите
        персональный код администратору до конца первого визита.
      </p>
      {me.used ? (
        <strong>Подарок получен</strong>
      ) : me.code ? (
        <strong className="code">{me.code}</strong>
      ) : (
        <button
          disabled={loading}
          className="primary"
          onClick={() => send({ type: "gift" })}
        >
          <Gift />
          Получить код
        </button>
      )}
      {!live && <small>Демо · код действует только в тестовой CRM</small>}
    </div>
  );
}
export function Visit({
  b,
  send,
  admin = false,
  loading,
}: Pick<Common, "send" | "loading"> & { b: Booking; admin?: boolean }) {
  const [check, ask] = useState(false);
  return (
    <div className="visit stack">
      <div>
        <strong>
          Стол №{b.table} · {when(b.time)}
        </strong>
        <small>
          {statuses[b.status]} · Гостей — {b.count}
        </small>
      </div>
      {b.mix && <MixInfo mix={b.mix} />}
      <div className="row wrap">
        {admin && b.status === "booked" && (
          <button
            className="soft"
            disabled={loading}
            onClick={() =>
              send({ type: "status", id: b.id, status: "arrived" })
            }
          >
            Гости пришли
          </button>
        )}
        {admin && b.status === "arrived" && (
          <button
            className="soft"
            disabled={loading}
            onClick={() => send({ type: "status", id: b.id, status: "done" })}
          >
            Завершить визит
          </button>
        )}
        {b.status === "booked" &&
          (admin || b.time > Date.now()) &&
          (check ? (
            <>
              <button
                className="link"
                disabled={loading}
                onClick={() =>
                  send({ type: "status", id: b.id, status: "cancelled" })
                }
              >
                Да, отменить
              </button>
              <button onClick={() => ask(false)}>Оставить</button>
            </>
          ) : (
            <button className="link" onClick={() => ask(true)}>
              Отменить бронь
            </button>
          ))}
      </div>
    </div>
  );
}
export function Profile({
  data,
  send,
  loading,
  edit,
  gift,
  book,
  crm,
}: Common & Edit & { gift: () => void; book: () => void; crm: () => void }) {
  const { me } = data;
  const mine = data.bookings.filter((b) => b.user === me.id);
  return (
    <div className="columns">
      <div className="panel stack">
        <h3>{me.name}</h3>
        <button className="soft" onClick={gift}>
          <Gift size={19} />
          Мой подарок
        </button>
        {data.admin && (
          <button className="soft" onClick={crm}>
            Открыть CRM
          </button>
        )}
        <h3>Мои брони</h3>
        {!mine.length && <p>У вас пока нет бронирований</p>}
        {mine.map((b) => (
          <Visit key={b.id} {...{ b, send, loading }} />
        ))}
        <button className="primary" onClick={book}>
          Забронировать стол
        </button>
      </div>
      <div className="panel stack">
        <h3>Любимые миксы</h3>
        {!me.mixes.length && <p>Здесь появятся сохранённые сочетания</p>}
        {me.mixes.map((m) => (
          <button
            key={JSON.stringify(m)}
            className="split visit"
            onClick={() => edit(m)}
          >
            <MixInfo mix={m} />
            <ArrowRight />
          </button>
        ))}
      </div>
    </div>
  );
}
