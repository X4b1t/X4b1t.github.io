import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Minus,
  Plus,
  Check,
  X,
  UsersRound,
  RotateCcw,
  List,
  SlidersHorizontal,
  View as Panorama,
  Move3d,
  ArrowRight,
} from "lucide-react";
import {
  calendar,
  initial,
  price,
  details,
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
import { useButtons, live, tg } from "./telegram";
import { Kit, RecipeControls } from "./Kit";
import { MixInfo } from "./ui";
import { layouts, viewpoints } from "./layout";
import views from "./assets/views.webp";
import views2 from "./assets/views2.webp";
function SeatImage({ id }: { id: number }) {
  const { view } = layouts[id - 1];
  return (
    <div
      className="room"
      style={{
        backgroundImage: "url(" + (view < 4 ? views : views2) + ")",
        backgroundSize: "200% 200%",
        backgroundPosition:
          (view % 2 ? "right" : "left") +
          " " +
          (view % 4 < 2 ? "top" : "bottom"),
      }}
    />
  );
}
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
  const [days, dates] = useState(() => calendar());
  const [time, pick] = useState(
    () => days[0].find((t) => hour(t) >= "19:00") ?? days[0][0],
  );
  const [count, guests] = useState(2),
    [attach, setMix] = useState(mix);
  const [zone, setZone] = useState(room ?? -1),
    [choice, select] = useState(0);
  const [draft, edit] = useState<Mix>();
  const [panel, open] = useState<"visit" | "list" | "review" | "recipe" | null>(
    null,
  );
  const options =
    attach &&
    !data.me.mixes.some((m) => JSON.stringify(m) === JSON.stringify(attach))
      ? [attach, ...data.me.mixes]
      : data.me.mixes;

  const [walk, look] = useState<number | undefined>(() =>
    new URLSearchParams(location.search).has("tour") ? 0 : undefined,
  );
  const [geometry, showModel] = useState(false);
  const [reset, recenter] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const d = days.findIndex((group) => group.includes(time));
  const disabled = tables
    .filter(
      (t) => d < 0 || t.capacity < count || conflict(data.busy, t.id, time),
    )
    .map((t) => t.id);
  const available = tables.filter((t) => !disabled.includes(t.id));
  const table = available.find((t) => t.id === choice);
  const group = available.filter((t) => zone < 0 || t.room === zone);
  const here = table ? available.indexOf(table) : -1;
  const exit = () => {
    if (loading) return;
    if (panel) open(null);
    else if (walk != null) look(undefined);
    else if (draft) edit(undefined);
    else if (choice) select(0);
    else if (zone >= 0) setZone(-1);
    else back();
  };
  function choose(z: number, id: number) {
    if (disabled.includes(id)) return;
    if (tg?.isVersionAtLeast("6.1")) tg.HapticFeedback.selectionChanged();
    look(undefined);
    setZone(z);
    select(id);
    open(null);
  }
  function browse(direction: number) {
    const t =
      available[(here + direction + available.length) % available.length];
    choose(t.room, t.id);
  }
  useEffect(() => {
    const update = () => dates(calendar());
    const timer = setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  useEffect(() => {
    if (choice && !table) {
      select(0);
      edit(undefined);
      if (panel === "review" || panel === "recipe") open("list");
    }
    if (d < 0) {
      pick(days[0][0]);
      open("visit");
    }
  }, [d, choice, table, days, panel]);
  useEffect(() => {
    const modal = dialog.current!;
    if (panel) {
      modal.showModal();
      modal.scrollTop = 0;
      modal
        .querySelector(".dates [aria-pressed=true]")
        ?.scrollIntoView({ block: "nearest", inline: "center" });
    } else modal.close();
  }, [panel]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panel) return;
      if (e.key === "Escape") exit();
      if (
        table &&
        !draft &&
        available.length > 1 &&
        ["ArrowLeft", "ArrowRight"].includes(e.key)
      )
        browse(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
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
    else open(null);
  };
  useButtons(exit, table && panel === "review" && !loading ? book : undefined);
  const title = table
    ? "Вид из-за стола №" + table.id
    : zone < 0
      ? "Выберите зону"
      : rooms[zone];
  const schedule = (
    <button
      className="visit-trigger"
      onClick={() => open("visit")}
      aria-label="Дата, время и гости"
    >
      <CalendarDays size={17} />
      {day(time)} · {hour(time)}
      <i />
      <UsersRound size={16} />
      {count}
      <SlidersHorizontal size={16} />
    </button>
  );
  const list = (
    <button
      className="circle"
      aria-label="Список столов"
      onClick={() => open("list")}
    >
      <List size={21} />
    </button>
  );
  return (
    <section
      className={"booking-tour" + (table || walk != null ? " seated" : "")}
    >
      <Suspense fallback={<div className="plan-error">Открываем 3D-зал…</div>}>
        <Hall
          geometry={geometry}
          walk={walk}
          mix={draft ?? attach}
          preview={!!draft && !!table}
          zone={zone}
          table={table?.id ?? 0}
          disabled={disabled}
          choose={choose}
          reset={reset}
          count={count}
        />
      </Suspense>
      <div className="tour-top">
        <button className="circle" aria-label="Назад" onClick={exit}>
          <ArrowLeft size={21} />
        </button>
        <div className="tour-title" aria-live="polite">
          <small>
            MAGMA <i />{" "}
            {walk != null
              ? "3D-ТУР"
              : zone < 0
                ? "01 / 03"
                : table
                  ? "03 / 03"
                  : "02 / 03"}
          </small>
          <h1>
            {walk != null
              ? viewpoints[walk].label
              : draft
                ? "Кальян · стол №" + choice
                : title}
          </h1>
        </div>
        <div className="row">
          {!draft && list}
          <button
            className="circle"
            aria-label="Вернуть ракурс"
            onClick={() => recenter((r) => r + 1)}
          >
            <RotateCcw size={18} />
          </button>
        </div>
      </div>
      {walk != null ? (
        <div className="tour-bottom walk-nav">
          <div className="tour-hint">
            <Panorama size={17} /> Проведите по экрану, чтобы осмотреться
          </div>
          <div className="tour-dock">
            {viewpoints.map(({ label }, index) => (
              <button
                key={label}
                aria-pressed={index === walk}
                onClick={() => look(index)}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="primary" onClick={() => look(undefined)}>
            К выбору стола <ArrowRight size={18} />
          </button>
        </div>
      ) : draft && table ? (
        <div className="kit-overlay">
          <div className="kit-head split">
            <button onClick={() => open("recipe")}>
              <SlidersHorizontal size={16} />
              Вкусы и крепость
            </button>
            <button
              onClick={() => {
                setMix(undefined);
                edit(undefined);
              }}
            >
              Без кальяна
            </button>
          </div>
          <Kit mix={draft} change={edit} compact />
          <button
            className="primary"
            onClick={() => {
              setMix(draft);
              edit(undefined);
            }}
          >
            <Check size={19} />
            На стол · {price(draft)} ₽
          </button>
        </div>
      ) : (
        <div className="tour-bottom">
          <button
            className="view-mode"
            onClick={() => (table ? showModel((v) => !v) : look(0))}
          >
            <Panorama size={18} />
            {table ? (geometry ? "Фоторакурс" : "Вид в 3D") : "3D-тур по залу"}
          </button>
          <div className="tour-hint">
            {table ? (
              <>
                <Panorama size={17} />
                Проведите по экрану, чтобы осмотреться
              </>
            ) : (
              <>
                <Move3d size={18} />
                Вращайте зал пальцем или мышью
              </>
            )}
          </div>
          {table && (
            <button
              className="customize"
              onClick={() =>
                edit(
                  attach ??
                    data.me.mixes[0] ??
                    (live ? initial : { ...initial, bowl: "Апельсин" }),
                )
              }
            >
              <SlidersHorizontal size={17} />
              {attach
                ? "Изменить кальян · " + price(attach) + " ₽"
                : "Собрать кальян"}
            </button>
          )}
          <div className="tour-dock">
            {table && (
              <div className="switcher">
                <button
                  className="circle"
                  aria-label="Предыдущий стол"
                  disabled={available.length < 2}
                  onClick={() => browse(-1)}
                >
                  <ChevronLeft />
                </button>
                <div>
                  <strong>
                    {rooms[zone]} · №{choice}
                  </strong>
                  <small>До {table.capacity} гостей</small>
                </div>
                <button
                  className="circle"
                  aria-label="Следующий стол"
                  disabled={available.length < 2}
                  onClick={() => browse(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
            {schedule}
            {table ? (
              <button className="primary" onClick={() => open("review")}>
                Продолжить
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => open(group.length ? "list" : "visit")}
              >
                {group.length ? (
                  <>
                    Все столы
                    <ArrowRight size={18} />
                  </>
                ) : (
                  "Сменить время"
                )}
              </button>
            )}
          </div>
          {!table && !group.length && (
            <div role="status" className="no-seat">
              Нет подходящих столов{zone >= 0 ? " в этой зоне" : ""}
            </div>
          )}
        </div>
      )}
      <dialog
        ref={dialog}
        className="tour-dialog"
        onCancel={(e) => {
          e.preventDefault();
          exit();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) exit();
        }}
      >
        <div className="stack">
          <div className="split">
            <h2>
              {panel === "recipe"
                ? "Рецепт"
                : panel === "visit"
                  ? "Параметры визита"
                  : panel === "review"
                    ? "Подтверждение"
                    : "Все столы"}
            </h2>
            <button
              className="circle"
              aria-label="Закрыть"
              onClick={exit}
              disabled={loading}
            >
              <X size={19} />
            </button>
          </div>
          {panel === "recipe" && draft && (
            <>
              <RecipeControls mix={draft} change={edit} />
              <button className="primary" onClick={() => open(null)}>
                К кальяну · {price(draft)} ₽
              </button>
            </>
          )}
          {panel === "visit" && (
            <div className="stack">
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
                  {(days[d] ?? []).map((t) => (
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
              {options.length > 0 && (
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
                    {options.map((m) => (
                      <option key={JSON.stringify(m)} value={JSON.stringify(m)}>
                        {m.flavors.join(" + ")} · {details(m)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
          {panel === "visit" && (
            <button
              className="primary"
              onClick={() => {
                if (!group.length) setZone(-1);
                open(null);
              }}
            >
              Показать зал · свободно {available.length}
            </button>
          )}
          {panel === "list" && (
            <>
              {schedule}
              {rooms.map((name, i) => (
                <div key={name}>
                  <h3>{name}</h3>
                  <div className="tables">
                    {tables
                      .filter((t) => t.room === i)
                      .map((t) => (
                        <button
                          key={t.id}
                          aria-label={"Стол №" + t.id}
                          disabled={disabled.includes(t.id)}
                          aria-pressed={t === table}
                          onClick={() => choose(i, t.id)}
                        >
                          №{t.id}
                          <small>
                            {t.capacity < count
                              ? "Мало мест"
                              : disabled.includes(t.id)
                                ? "Занят"
                                : "до " + t.capacity + " чел."}
                          </small>
                        </button>
                      ))}
                  </div>
                </div>
              ))}
              <small>Нажмите на номер, чтобы посмотреть вид из-за стола.</small>
            </>
          )}
          {panel === "review" && table && (
            <>
              <div className="selected">
                <SeatImage id={table.id} />
                <h3>
                  {rooms[table.room]} · Стол №{table.id}
                </h3>
                <small>
                  {when(time)} · Гостей — {count}
                </small>
              </div>
              {attach && <MixInfo mix={attach} />}
              <p>
                Стол на 2 часа. Отменить бронь можно в профиле до начала визита.
              </p>
              {!live && (
                <p className="hint">
                  Тестовая бронь сохранится только на этом устройстве. Заведение
                  её не получит.
                </p>
              )}
              <button disabled={loading} className="primary" onClick={book}>
                <Check />
                {loading ? "Бронируем…" : "Подтвердить бронь"}
              </button>
              <button
                className="soft"
                onClick={() => open("visit")}
                disabled={loading}
              >
                Изменить параметры
              </button>
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}
