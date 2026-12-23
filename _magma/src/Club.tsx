import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  WalletCards,
  Gift,
  Check,
  Ticket,
  Star,
  GlassWater,
  CakeSlice,
  Coffee,
  CupSoda,
  Cookie,
  IceCreamBowl,
  Bean,
  Donut,
  History,
  RotateCw,
} from "lucide-react";
import { day, hour, type View } from "./domain";
import { membership, prizes, milestone, target, type Reward } from "./loyalty";
import type { Common } from "./Guest";
import type { Page } from "./main";
import { live, tg } from "./telegram";
type Link = { go: (p: Page) => void };
const icons = [
  GlassWater,
  CakeSlice,
  Coffee,
  CupSoda,
  Donut,
  Bean,
  IceCreamBowl,
  Cookie,
];
const colors = [
  "#e63385",
  "#56234e",
  "#803db0",
  "#321e4c",
  "#cc3568",
  "#52234b",
  "#9b49ad",
  "#331a43",
];
const format = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? "вращение"
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? "вращения"
      : "вращений";
function Disc({
  angle = 0,
  small = false,
}: {
  angle?: number;
  small?: boolean;
}) {
  return (
    <div className={"fortune" + (small ? " mini" : "")} aria-hidden>
      <svg
        viewBox="0 0 360 360"
        style={{ transform: "rotate(" + angle + "deg)" }}
      >
        <circle
          cx="180"
          cy="180"
          r="176"
          fill="#321a34"
          stroke="#f0bd88"
          strokeWidth={2}
        />
        {prizes.map((title, i) => {
          const Icon = icons[i];
          return (
            <g key={title} transform={"rotate(" + i * 45 + " 180 180)"}>
              <path
                d="M180 180 L118.77 32.18 A160 160 0 0 1 241.23 32.18 Z"
                fill={colors[i]}
                stroke="#ffe1b761"
                strokeWidth="1.4"
              />
              <circle cx="180" cy="12" r={3} fill="#fff2b5" />
              <circle cx="213" cy="15.2" r={2} fill="#f7ab93" />
              <circle cx="147" cy="15.2" r={2} fill="#f7ab93" />
              {!small && (
                <>
                  <Icon
                    x={165}
                    y={43}
                    size={30}
                    color="#ffedcf"
                    strokeWidth={1.6}
                  />
                  <text
                    x={180}
                    y={95}
                    fontSize="13"
                    textAnchor="middle"
                    fontWeight="800"
                    fill="white"
                  >
                    {title}
                  </text>
                  <path d="M180 112 l3 6 -3 6 -3 -6z" fill="#ffd394" />
                </>
              )}
            </g>
          );
        })}
        <circle
          cx={180}
          cy={180}
          r={160}
          fill="none"
          stroke="#f5b884"
          strokeWidth={2}
        />
      </svg>
      <div className="hub">
        <img alt="" src="./m.svg" />
      </div>
      <div className="needle" />
    </div>
  );
}
export function ClubLinks({ data, go }: { data: View } & Link) {
  const { available, progress, open } = membership(data.me, data.bookings);
  return (
    <div className="club-links">
      <button className="membership" onClick={() => go("club")}>
        <div>
          <b>Карта лояльности</b>
          <small>
            {open.length
              ? "Призы · " + open.length
              : "Визиты · " + progress + " из " + target}
          </small>
        </div>
        <div className="little-card">
          <img src="./m.svg" alt="" />
          <i />
          <i />
          <i />
        </div>
      </button>
      <button onClick={() => go("wheel")}>
        <div>
          <b>Колесо фортуны</b>
          <small>
            {available ? available + " " + format(available) : "После визита"}
          </small>
        </div>
        <Disc small />
      </button>
    </div>
  );
}
function Voucher({ reward: r }: { reward: Reward }) {
  return (
    <div className="club-prize">
      <Ticket size={23} />
      <div>
        <b>{r.title}</b>
        <small>
          {r.title === milestone ? "За 5 визитов" : "Колесо фортуны"} ·{" "}
          {day(r.issued)}
        </small>
      </div>
      {r.redeemed ? (
        <small>Выдано · {day(r.redeemed)}</small>
      ) : (
        <strong>{r.code}</strong>
      )}
    </div>
  );
}
function Loyalty({ data, go }: { data: View } & Link) {
  const { me, bookings } = data;
  const { visits, progress, open, rewards, available } = membership(
    me,
    bookings,
  );
  const [tab, select] = useState<"Призы" | "Визиты">("Призы");
  const used = rewards.filter((r) => r.redeemed);
  return (
    <div className="club-grid">
      <section className="stack">
        <div className="loyalty-card">
          <div className="split">
            <span className="wordmark">
              <img src="./m.svg" alt="" />
              MAGMA CLUB
            </span>
            <WalletCards />
          </div>
          <div>
            <strong>{me.name}</strong>
            <small>№ {me.card}</small>
          </div>
          <div className="stamps">
            {Array.from({ length: target }, (_, i) => (
              <span key={i} className={i < progress ? "punched" : ""}>
                {i < progress ? <Check /> : i === target - 1 ? <Gift /> : i + 1}
              </span>
            ))}
          </div>
          <div className="split">
            <b>Десерт на двоих</b>
            <b>
              {progress} / {target}
            </b>
          </div>
        </div>
        <button className="wheel-link split" onClick={() => go("wheel")}>
          <Disc small />
          <div>
            Колесо фортуны
            <small>
              {available
                ? "Доступно · " + available + " " + format(available)
                : "Новое вращение после визита"}
            </small>
          </div>
          <ChevronRight />
        </button>
        <p className="club-rule">
          Каждый завершённый визит даёт отметку и вращение. За каждые пять
          отметок дарим десерт на двоих. Отменённые брони не учитываются.
        </p>
        <button className="link" onClick={() => go("gift")}>
          Подарок за первый визит <ArrowUpRight size={16} />
        </button>
      </section>
      <section className="panel stack">
        <div className="club-tabs">
          {(["Призы", "Визиты"] as const).map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
              {t} · {t === "Призы" ? open.length : visits.length}
            </button>
          ))}
        </div>
        {tab === "Призы" ? (
          <>
            {open.length ? (
              <>
                <p>Покажите код приза администратору в зале.</p>
                {open.map((r) => (
                  <Voucher key={r.code} reward={r} />
                ))}
              </>
            ) : (
              <div className="club-empty">
                <Gift />
                <h3>Пока нет активных призов</h3>
                <p>
                  {available
                    ? "Испытайте удачу на колесе фортуны. Каждый сектор приносит подарок."
                    : "Следующее вращение откроется после визита."}
                </p>
                <button
                  className="primary"
                  onClick={() => go(available ? "wheel" : "reserve")}
                >
                  {available ? "К колесу" : "Забронировать стол"}
                </button>
              </div>
            )}
            {!!used.length && (
              <details>
                <summary>Получено · {used.length}</summary>
                {used.map((r) => (
                  <Voucher key={r.code} reward={r} />
                ))}
              </details>
            )}
          </>
        ) : visits.length ? (
          visits.map((b, i) => (
            <div className="club-prize" key={b.id}>
              <Star />
              <div>
                <b>
                  Визит №{visits.length - i} · Стол №{b.table}
                </b>
                <small>
                  {day(b.time, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  · {hour(b.time)}
                </small>
              </div>
              <span>+1</span>
            </div>
          ))
        ) : (
          <div className="club-empty">
            <History />
            <h3>История визитов</h3>
            <p>
              Первая отметка появится, когда администратор завершит визит в CRM.
            </p>
            <button className="primary" onClick={() => go("reserve")}>
              Забронировать стол
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
function Wheel({ data, send, loading, go }: Common & Link) {
  const { available, turns, rewards } = membership(data.me, data.bookings);
  const [pending, spin] = useState<number | null>(null);
  const [result, reveal] = useState<Reward>();
  const [angle, rotate] = useState(0);
  const angleRef = useRef(0);
  const shown =
    pending !== null
      ? rewards.filter((r) => r.title !== milestone).at(-pending - 1)
      : undefined;
  useEffect(() => {
    if (!shown || pending === null) return;
    const slice = prizes.findIndex((name) => name === shown.title);
    const stop = 360 * (Math.ceil(angleRef.current / 360) + 6) - slice * 45;
    rotate(stop);
    const timer = setTimeout(
      () => {
        angleRef.current = stop;
        spin(null);
        reveal(shown);
        if (tg?.isVersionAtLeast("6.1")) tg.HapticFeedback.selectionChanged();
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 3550,
    );
    return () => clearTimeout(timer);
  }, [pending, shown?.code]);
  async function play() {
    if (pending !== null || loading || !available) return;
    spin(turns);
    reveal(undefined);
    if (!(await send({ type: "spin", turn: turns }))) spin(null);
  }
  return (
    <section className="wheel-page">
      <div className="stage-wheel">
        <Disc angle={angle} />
      </div>
      <div className="wheel-meta stack">
        <div aria-live="polite">
          {result ? (
            <>
              <span className="eyebrow">ВАШ ПРИЗ</span>
              <h2>{result.title}</h2>
              <strong className="reward-code">{result.code}</strong>
              <p>Приз уже на карте. Покажите код администратору.</p>
            </>
          ) : (
            <>
              <span className="eyebrow">MAGMA CLUB</span>
              <h2>
                {pending !== null
                  ? "Колесо крутится…"
                  : available
                    ? "Каждый сектор с призом"
                    : "До следующего визита"}
              </h2>
              <p>
                {pending !== null
                  ? "Сохраняем подарок на карте."
                  : "Первое вращение бесплатно. За каждый завершённый визит вы получаете ещё одно."}
              </p>
            </>
          )}
        </div>
        {(available > 0 || pending !== null) && (
          <button
            className="primary"
            disabled={pending !== null || loading}
            onClick={play}
          >
            <RotateCw size={18} />
            {pending !== null
              ? "Выбираем приз…"
              : result
                ? "Крутить ещё · " + available
                : "Крутить · " + available + " " + format(available)}
          </button>
        )}
        <button
          className={result || !available ? "primary" : "soft"}
          onClick={() => go("club")}
        >
          <WalletCards size={19} />
          Моя карта и призы
        </button>
        {!available && pending === null && (
          <button className="link" onClick={() => go("reserve")}>
            Забронировать стол <ChevronRight size={16} />
          </button>
        )}
        <details>
          <summary>Что можно выиграть?</summary>
          <p>
            {prizes.join(" · ")}. У каждого приза одинаковый шанс. Один код
            можно использовать один раз.
          </p>
        </details>
      </div>
    </section>
  );
}
export function Club(props: Common & Link & { wheel: boolean }) {
  return (
    <div className="club">
      {props.wheel ? <Wheel {...props} /> : <Loyalty {...props} />}
      {!live && (
        <small className="demo-club">
          Демо · визиты и призы доступны только в этом браузере
        </small>
      )}
    </div>
  );
}
