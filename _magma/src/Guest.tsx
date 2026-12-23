import { membership, target } from "./loyalty";
import { WalletCards, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Gift, ArrowRight, Bookmark } from "lucide-react";
import {
  type Mix,
  type View,
  type Booking,
  type Action,
  price,
  when,
  statuses,
} from "./domain";
import { Kit, Display, RecipeControls } from "./Kit";
import { Art, MixInfo } from "./ui";
import { live } from "./telegram";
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
  return (
    <div className="columns builder">
      <div className="model-card">
        <Display mix={mix} />
        <Kit mix={mix} change={change} />
      </div>
      <div className="panel stack">
        <RecipeControls {...{ mix, change, ask }} />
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
  club,
}: Common &
  Edit & {
    gift: () => void;
    book: () => void;
    crm: () => void;
    club: () => void;
  }) {
  const { me } = data;
  const { progress, open } = membership(me, data.bookings);
  const mine = data.bookings.filter((b) => b.user === me.id);
  return (
    <div className="columns">
      <div className="panel stack">
        <h3>{me.name}</h3>
        <button className="my-club split" onClick={club}>
          <WalletCards />
          <span>
            Карта лояльности
            <small>
              Визиты · {progress} из {target}　Призы · {open.length}
            </small>
          </span>
          <ChevronRight />
        </button>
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
