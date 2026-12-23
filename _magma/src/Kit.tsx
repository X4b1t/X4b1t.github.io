import { lazy, Suspense, useRef, useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Rotate3D,
  Check,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  equipment,
  extras,
  price,
  type Part,
  type Mix,
  flavors,
  strengths,
  heats,
  bases,
} from "./domain";
import { Options } from "./ui";
import { tg } from "./telegram";

const Hall = lazy(() => import("./Hall"));
const presets: Record<string, Pick<Mix, Part>> = {
  Классика: { flask: "Конус", shaft: "Сталь", bowl: "Фанел" },
  Тропики: { flask: "Капля", shaft: "Карбон", bowl: "Ананас" },
  Оазис: { flask: "Колокол", shaft: "Орех", bowl: "Кокос" },
  Закат: { flask: "Ёлка", shaft: "Латунь", bowl: "Апельсин" },
};
type Category = Part | "set";
const names = { set: "Набор", flask: "Колба", shaft: "Шахта", bowl: "Чаша" };
const descriptions: Record<Mix[Part], string> = {
  Конус: "Прямые грани и широкое основание",
  Капля: "Округлое стекло с узким горлом",
  Колокол: "Расклешённое основание",
  Ёлка: "Три ступени из стекла",
  Сталь: "Полированная сталь",
  Карбон: "Тёмная накладка с розовыми кольцами",
  Орех: "Накладка из дерева с латунной отделкой",
  Латунь: "Гранёная шахта с тёмными вставками",
  Фанел: "Чаша с выступом в центре",
  Турка: "Глубокая чаша из красной глины",
  Рельефная: "Керамика с рельефным ободком",
  Киллер: "Широкая чаша с плоским дном",
  Апельсин: "Фруктовая чаша из апельсина",
  Ананас: "Высокая чаша из ананаса",
  Кокос: "Чаша в скорлупе кокоса",
  Яблоко: "Фруктовая чаша из красного яблока",
  Грейпфрут: "Чаша из розового грейпфрута",
};
type Controls = { mix: Mix; change: (m: Mix) => void };
export function Kit({
  mix,
  change,
  compact = false,
}: Controls & { compact?: boolean }) {
  const [part, show] = useState<Category>("bowl");
  const preset =
    Object.keys(presets).find((name) =>
      Object.entries(presets[name]).every(([key, v]) => mix[key as Part] === v),
    ) ?? "Свой";
  const selected = part === "set" ? preset : mix[part];
  const items: readonly string[] =
    part === "set" ? Object.keys(presets) : equipment[part];
  const cost =
    part === "set"
      ? extras[mix.flask] + extras[mix.shaft] + extras[mix.bowl]
      : extras[mix[part]];
  const hint =
    part === "set"
      ? [mix.flask, mix.shaft, mix.bowl].join(" · ")
      : descriptions[mix[part]];
  const index = items.indexOf(selected);
  const press = useRef<{ x: number; y: number } | undefined>(undefined);
  const strip = useRef<HTMLDivElement>(null);
  function pick(id: number) {
    const next = index < 0 && id < 0 ? items.length - 1 : id;
    const value = items[(next + items.length) % items.length];
    if (value === selected) return;
    if (tg?.isVersionAtLeast("6.1")) tg.HapticFeedback.selectionChanged();
    change(
      part === "set"
        ? { ...mix, ...presets[value] }
        : { ...mix, [part]: value },
    );
  }
  useEffect(() => {
    const box = strip.current;
    const button = box?.querySelector<HTMLButtonElement>("[aria-pressed=true]");
    if (box && button)
      box.scrollLeft =
        button.offsetLeft - (box.clientWidth - button.offsetWidth) / 2;
  }, [selected, part]);
  return (
    <div className={"kit" + (compact ? " compact" : "")}>
      <div className="kit-tabs">
        {(Object.keys(names) as Category[]).map((key) => (
          <button
            key={key}
            aria-label={names[key]}
            aria-pressed={part === key}
            onClick={() => show(key)}
          >
            {names[key]}
            <small>{key === "set" ? preset : mix[key]}</small>
          </button>
        ))}
      </div>
      <div
        className="kit-slider"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            pick(index + (e.key === "ArrowLeft" ? -1 : 1));
          }
        }}
      >
        <button
          className="circle"
          aria-label="Предыдущий вариант"
          onClick={() => pick(index - 1)}
        >
          <ChevronLeft size={20} />
        </button>
        <div
          className="kit-swipe"
          aria-live="polite"
          onPointerDown={(e) => {
            press.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            press.current = undefined;
          }}
          onPointerUp={(e) => {
            const start = press.current;
            press.current = undefined;
            if (!start) return;
            const dx = e.clientX - start.x;
            if (Math.abs(dx) > Math.max(24, Math.abs(e.clientY - start.y)))
              pick(index + (dx < 0 ? 1 : -1));
          }}
        >
          <strong key={selected}>{selected}</strong>
          <small>
            {cost ? "+" + cost + " ₽" : "Включено"}
            {index >= 0 ? " · " + (index + 1) + " из " + items.length : ""}
          </small>
          {!compact && <small>{hint}</small>}
        </div>
        <button
          className="circle"
          aria-label="Следующий вариант"
          onClick={() => pick(index + 1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
      <div ref={strip} className="kit-strip">
        {items.map((name, i) => (
          <button key={name} aria-pressed={i === index} onClick={() => pick(i)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Display({ mix }: { mix: Mix }) {
  const [reset, set] = useState(0);
  return (
    <div className="model-stage">
      <Suspense fallback={<div className="plan-error">Собираем модель…</div>}>
        <Hall
          preview
          studio
          table={4}
          mix={mix}
          zone={0}
          count={2}
          reset={reset}
          disabled={[]}
          choose={() => {}}
        />
      </Suspense>
      <span className="model-price">{price(mix)} ₽</span>
      <small className="spin-tip">
        <Rotate3D size={17} />
        Поворот свайпом
      </small>
      <button
        aria-label="Сбросить поворот"
        className="circle"
        onClick={() => set(reset + 1)}
      >
        <RotateCcw size={17} />
      </button>
    </div>
  );
}
export function RecipeControls({
  mix,
  change,
  ask,
}: Controls & { ask?: () => void }) {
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
    <>
      <div>
        <div className="split">
          <h3>Вкусы · {mix.flavors.length}/3</h3>
          {ask && (
            <button className="link" onClick={ask}>
              <Sparkles size={18} />
              Сомелье
            </button>
          )}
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
    </>
  );
}
