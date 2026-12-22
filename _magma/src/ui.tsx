import { ArrowLeft, Check } from "lucide-react";
import { type Mix, price, details } from "./domain";
export function Title({ name, back }: { name: string; back: () => void }) {
  return (
    <div className="title row">
      <button className="circle" aria-label="Назад" onClick={back}>
        <ArrowLeft />
      </button>
      <h1>{name}</h1>
    </div>
  );
}
export function Options<T extends string>({
  list,
  current,
  change,
}: {
  list: readonly T[];
  current: T;
  change: (t: T) => void;
}) {
  return (
    <div className="options">
      {list.map((x) => (
        <button key={x} aria-pressed={x === current} onClick={() => change(x)}>
          {x === current && <Check size={15} />}
          {x}
        </button>
      ))}
    </div>
  );
}
export function MixInfo({ mix }: { mix: Mix }) {
  return (
    <div className="mixinfo">
      <strong>
        {mix.flavors.join(" + ")} · {price(mix)} ₽
      </strong>
      <small>{details(mix)}</small>
    </div>
  );
}
export function Art({ n }: { n: number }) {
  return <div aria-hidden className={"art a" + n} />;
}
export function Room({ n }: { n: number }) {
  return <div aria-hidden className={"room r" + n} />;
}
