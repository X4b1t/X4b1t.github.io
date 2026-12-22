import { useState } from "react";
import {
  ArrowUpRight,
  Box,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { active, hour, rooms, when, type View } from "./domain";
import { Art, Room } from "./ui";
import type { Page } from "./main";
const spaces = [
  "Мягкие диваны и живые растения",
  "Для своей компании",
  "Неон и музыка",
];
export function Home({
  data,
  go,
  book,
}: {
  data: View;
  go: (p: Page) => void;
  book: (room?: number) => void;
}) {
  const [slide, set] = useState(0);
  const h = parseInt(hour(Date.now()));
  const open = h >= 14 || h < 3;
  const next = data.bookings
    .filter(
      (b) =>
        b.user === data.me.id &&
        active(b.status) &&
        b.time + 7200000 > Date.now(),
    )
    .sort((a, b) => a.time - b.time)[0];
  const finished =
    data.me.used ||
    data.bookings.some((b) => b.user === data.me.id && b.status === "done");
  const cards = [
    ["Конструктор", "Соберите свой кальян", "mix"],
    [
      "AI-сомелье",
      data.me.mixes.length ? "С учётом ваших вкусов" : "Подберём вкус для вас",
      "ai",
    ],
    [
      finished ? "Мои визиты" : data.me.code ? "Ваш подарок" : "Чай в подарок",
      finished
        ? "Брони и любимые вкусы"
        : data.me.code
          ? "Показать код"
          : "За первый визит",
      finished ? "profile" : "gift",
    ],
  ] as const;
  return (
    <>
      <section className={"hero slide" + slide}>
        {slide > 0 && <Room n={slide - 1} />}
        <div className="herotext">
          <span className="status">
            <i className={open ? "on" : ""} />
            {open ? "Открыто до 03:00" : "Откроемся в 14:00"}
          </span>
          <h1>{slide === 0 ? "Вечер в Магме" : rooms[slide - 1]}</h1>
          <p className="row">
            {!slide && <MapPin size={18} />}
            {slide ? spaces[slide - 1] : "Москва, ул. Лесная, 20"}
          </p>
          <button
            className="primary"
            onClick={() => book(slide ? slide - 1 : undefined)}
          >
            <CalendarDays size={20} />
            Забронировать стол
          </button>
        </div>
        <div className="dots">
          {[0, 1, 2, 3].map((i) => (
            <button
              aria-label={"Слайд " + (i + 1)}
              aria-pressed={slide === i}
              key={i}
              onClick={() => set(i)}
            />
          ))}
        </div>
        <div className="slides row">
          <button
            className="circle"
            aria-label="Предыдущий слайд"
            onClick={() => set((slide + 3) % 4)}
          >
            <ChevronLeft />
          </button>
          <button
            className="circle"
            aria-label="Следующий слайд"
            onClick={() => set((slide + 1) % 4)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      {next && (
        <button className="panel upcoming row" onClick={() => go("profile")}>
          <CalendarDays />
          Стол №{next.table} · {when(next.time)}
          <ChevronRight />
        </button>
      )}
      <h2>Для вас</h2>
      <section className="cards">
        {cards.map(([name, desc, p], i) => (
          <button key={p} className={"feature f" + i} onClick={() => go(p)}>
            <Art n={i} />
            <strong>{name}</strong>
            <span>{desc}</span>
            <b className="circle">
              <ArrowUpRight size={18} />
            </b>
          </button>
        ))}
      </section>
      <div className="split">
        <h2>Наши залы</h2>
        <button className="link" onClick={() => book()}>
          <Box size={19} />
          3D-схема <ArrowRight size={17} />
        </button>
      </div>
      <section className="cards spaces">
        {rooms.map((x, i) => (
          <button key={x} onClick={() => book(i)}>
            <Room n={i} />
            <strong>{x}</strong>
            <ArrowUpRight size={19} />
          </button>
        ))}
      </section>
    </>
  );
}
