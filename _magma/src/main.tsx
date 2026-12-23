import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  House,
  CalendarDays,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Gift,
  LayoutDashboard,
} from "lucide-react";
import { type View, type Action, type Mix, initial } from "./domain";
import { tg, useButtons, live } from "./telegram";
import { request, message, demoKey } from "./api";
import { Title } from "./ui";
import { Home } from "./Home";
import { CRM } from "./CRM";
import { Builder, Profile, Present } from "./Guest";
import Reserve from "./Reserve";
import "./style.css";
import { Club } from "./Club";
import "./club.css";
const Sommelier = lazy(() => import("./Sommelier"));
const names = {
  home: "Главная",
  reserve: "Бронирование",
  mix: "Конструктор",
  ai: "AI-сомелье",
  profile: "Мой профиль",
  gift: "Подарок",
  club: "Карта лояльности",
  wheel: "Колесо фортуны",
  crm: "CRM · Гости",
};
export type Page = keyof typeof names;
const nav = [
  ["home", House, "Главная"],
  ["reserve", CalendarDays, "Бронь"],
  ["mix", SlidersHorizontal, "Кальян"],
  ["ai", Sparkles, "Сомелье"],
  ["profile", UserRound, "Профиль"],
] as const;
function App() {
  const [page, set] = useState<Page>(
      new URLSearchParams(location.search).has("wheel")
        ? "wheel"
        : new URLSearchParams(location.search).has("club")
          ? "club"
          : new URLSearchParams(location.search).has("sommelier")
            ? "ai"
            : new URLSearchParams(location.search).has("booking")
              ? "reserve"
              : new URLSearchParams(location.search).has("builder")
                ? "mix"
                : "home",
    ),
    [data, show] = useState<View>(),
    [loading, busy] = useState(false),
    [toast, notify] = useState(""),
    [error, fail] = useState("");
  const [room, zone] = useState<number>(),
    [mix, change] = useState<Mix>(
      live ? initial : { ...initial, bowl: "Апельсин" },
    ),
    [attached, attach] = useState<Mix>();
  const initialized = useRef(false),
    lock = useRef(false),
    version = useRef(0);
  async function send(a: Action) {
    if (lock.current) return false;
    const n = ++version.current;
    if (a.type !== "view") {
      lock.current = true;
      busy(true);
    }
    try {
      const next = await request(a);
      if (n !== version.current) return false;
      if (!initialized.current && next.me.mixes.length)
        change(next.me.mixes[0]);
      initialized.current = true;
      show(next);
      fail("");
      if (a.type !== "view")
        notify(
          {
            reserve: "Стол забронирован",
            note: "Заметка сохранена",
            status: "Статус обновлён",
            gift: "Подарок добавлен",
            redeem: "Чай выдан",
            spin: "",
            claim: "Приз выдан",
            mix: "Микс сохранён",
          }[a.type],
        );
      return true;
    } catch (e) {
      if (n === version.current) {
        fail(message(e));
        if (a.type === "reserve" || a.type === "claim" || a.type === "spin") {
          try {
            show(await request({ type: "view" }));
          } catch {
            /* Keep the original booking error. */
          }
        }
      }
      return false;
    } finally {
      if (a.type !== "view") {
        lock.current = false;
        busy(false);
      }
    }
  }
  useEffect(() => {
    send({ type: "view" });
    const timer = setInterval(() => {
      if (!document.hidden && live) send({ type: "view" });
    }, 30000);
    const sync = (e: StorageEvent) => {
      if (!live && e.key === demoKey) send({ type: "view" });
    };
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  function go(p: Page) {
    if (loading) return;
    if (p !== "reserve") {
      zone(undefined);
      attach(undefined);
    }
    if (tg?.isVersionAtLeast("6.1")) tg.HapticFeedback.selectionChanged();
    set(p);
    fail("");
    window.scrollTo(0, 0);
    if (
      p === "club" ||
      p === "wheel" ||
      p === "crm" ||
      p === "reserve" ||
      p === "profile"
    )
      send({ type: "view" });
  }
  const back = () => go(page === "wheel" ? "club" : "home");
  const book = (r?: number) => {
    zone(r);
    attach(undefined);
    go("reserve");
  };
  const edit = (x: Mix) => {
    change(x);
    go("mix");
  };
  useButtons(
    page !== "home" && page !== "reserve" ? back : undefined,
    undefined,
    page === "reserve",
  );
  if (!data)
    return (
      <div className="splash stack center">
        <img width="80" src="./m.svg" alt="Магма" />
        {error || "Открываем Магму…"}
        {error && (
          <button className="soft" onClick={() => send({ type: "view" })}>
            Повторить
          </button>
        )}
      </div>
    );
  const props = { data, send, loading };
  return (
    <>
      <header hidden={page === "reserve"}>
        <div className="container bar">
          <button className="brand" aria-label="Магма" onClick={back}>
            <img src="./m.svg" alt="" />
            <span>
              MAGMA<small>HOOKAH LOUNGE</small>
            </span>
          </button>
          <nav>
            {nav.map(([p, Icon, text]) => (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => go(p)}
              >
                <Icon size={19} />
                <span>{names[p]}</span>
                <small>{text}</small>
              </button>
            ))}
          </nav>
          <div className="row actions">
            <button
              className="circle gift"
              aria-label="Подарок"
              onClick={() => go("gift")}
            >
              <Gift size={20} />
              {!data.me.used &&
                !data.bookings.some(
                  (b) => b.user === data.me.id && b.status === "done",
                ) && <i />}
            </button>
            <button
              className="circle avatar"
              aria-label="Мой профиль"
              onClick={() => go("profile")}
            >
              {data.me.name
                .split(" ")
                .slice(0, 2)
                .map((s) => s[0])
                .join("")}
            </button>
          </div>
        </div>
      </header>
      <main className="container">
        {page !== "home" && page !== "reserve" && (
          <Title name={names[page]} back={back} />
        )}
        {page === "home" && <Home {...{ data, go, book }} />}
        {page === "reserve" && (
          <Reserve
            {...props}
            room={room}
            mix={attached}
            back={back}
            done={() => go("profile")}
          />
        )}
        {page === "mix" && (
          <Builder
            {...{ mix, change, loading }}
            ask={() => go("ai")}
            save={async (reserve) => {
              if (await send({ type: "mix", mix })) {
                if (reserve) {
                  attach(mix);
                  go("reserve");
                } else go("profile");
              }
            }}
          />
        )}
        {page === "ai" && (
          <Suspense fallback={<p role="status">Открываю библиотеку…</p>}>
            <Sommelier {...{ data, edit }} />
          </Suspense>
        )}
        {page === "profile" && (
          <Profile
            {...props}
            {...{ edit, book }}
            club={() => go("club")}
            gift={() => go("gift")}
            crm={() => go("crm")}
          />
        )}
        {(page === "club" || page === "wheel") && (
          <Club {...props} wheel={page === "wheel"} go={go} />
        )}
        {page === "gift" && <Present {...props} />}
        {page === "crm" && data.admin && <CRM {...props} />}
        <footer
          style={page === "reserve" ? { display: "none" } : undefined}
          className="split"
        >
          <small>
            18+ · {live ? "Магма" : "Демо · данные только на устройстве"}
          </small>
          {data.admin && (
            <button className="row" onClick={() => go("crm")}>
              <LayoutDashboard size={16} />
              CRM
            </button>
          )}
        </footer>
      </main>
      {(error || toast) && (
        <button
          role="status"
          className="toast"
          onClick={() => {
            fail("");
            notify("");
          }}
        >
          {error || toast}
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
