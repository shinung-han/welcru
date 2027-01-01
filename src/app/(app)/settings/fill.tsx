import { Roll } from "@/components/roll";
import type { Seat } from "@/domain/seats";

type Count = Pick<Seat, "filled" | "need" | "gap" | "over">;

/** 정원 중 몇 명이 채워지는지 보여 주는 가는 막대 */
export function FillBar({ filled, need, over }: Count) {
  const full = need ? Math.min(100, ((filled - over) / need) * 100) : filled ? 100 : 0;
  return <span aria-hidden className="block h-1.5 overflow-hidden rounded-pill bg-line"><span className="block h-full rounded-pill bg-ink transition-[width] duration-300" style={{ width: `${full}%` }} /></span>;
}

export const fillNote = ({ gap, over }: Pick<Count, "gap" | "over">) => [gap && `${gap}명 부족`, over && `${over}명 초과`].filter(Boolean).join(", ");

/** "52 / 56명" */
export function FillFigure({ filled, need, gap, over }: Count) {
  const note = fillNote({ gap, over });
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
      <span><strong className="text-figure font-bold"><Roll value={filled} /></strong><span className="text-sub"> / {need}명</span></span>
      {note && <span className="text-label font-semibold text-signal">{note}</span>}
    </span>
  );
}

/** 한 부서의 시간대를 나란히 놓은 칸. names를 주면 다른 부서와 같은 시간대가 위아래로 맞는다. */
export function ShiftTiles({ seats, names }: { seats: Seat[]; names: string[] }) {
  const line = names.length <= 7;
  return (
    <ul className={`grid grid-cols-3 gap-2 max-[420px]:grid-cols-2 ${line ? "sm:grid-cols-(--cols)" : "sm:grid-cols-5"}`} style={{ "--cols": `repeat(${names.length}, minmax(0, 1fr))` } as React.CSSProperties}>
      {(line ? names : seats.map((s) => s.shift.name)).map((name) => {
        const seat = seats.find((s) => s.shift.name === name);
        if (!seat) return <li key={name} aria-hidden className="max-sm:hidden" />;
        return (
          <li key={name} className="flex min-w-0 flex-col gap-1.5 rounded-item border border-line px-3 pt-2 pb-2.5">
            <span className="flex items-baseline justify-between gap-1">
              <strong className="truncate text-section font-bold" title={name}>{name || "이름 없음"}</strong>
              <span className="text-label whitespace-nowrap"><strong className="font-semibold"><Roll value={seat.filled} /></strong><span className="text-sub">/{seat.need}</span></span>
            </span>
            <FillBar {...seat} />
            <span className="truncate text-note text-sub">{seat.shift.start}~{seat.shift.end}</span>
            <span className="min-h-[1.5em] text-note leading-normal font-semibold text-signal">{fillNote(seat)}</span>
          </li>
        );
      })}
    </ul>
  );
}
