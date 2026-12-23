import { useCallback, useState, lazy, Suspense } from "react";
import { type Mix } from "./domain";
import Seat from "./Seat";
const Geometric = lazy(() => import("./Geometric"));
type Props = {
  zone: number;
  walk?: number;
  geometry?: boolean;
  table: number;
  preview?: boolean;
  studio?: boolean;
  disabled: number[];
  choose: (zone: number, table: number) => void;
  reset: number;
  count: number;
  mix?: Mix;
};
export default function Hall(props: Props) {
  const [fallback, setFallback] = useState(false);
  const fail = useCallback(() => setFallback(true), []);
  if (fallback || !props.table || (props.geometry && !props.preview))
    return (
      <Suspense fallback={<div className="plan-error">Загрузка 3D…</div>}>
        <Geometric {...props} />
      </Suspense>
    );
  return (
    <div className={"tour real" + (props.table ? " at-seat" : "")}>
      {!!props.table && <Seat key={props.table} {...props} fail={fail} />}
    </div>
  );
}
