"use client";

import { useId } from "react";
import { iconOf, plainLabel } from "./label-icons";
import { Slide } from "./slide";

type Props<T extends string> = {
  label: string;
  options: readonly T[];
  /** 고른 값들. 하나만 고르는 곳에서도 배열로 넘긴다. */
  value: readonly T[];
  onPick: (option: T) => void;
  /** 여러 개를 함께 고를 수 있는 곳. 고른 표시가 옮겨 다니지 않는다. */
  many?: boolean;
  /** 회색 면 위에 놓을 때 */
  onFill?: boolean;
};

/** 둥근 선택 버튼 묶음. 평소에는 바탕이 없고, 올리면 회색, 고르면 검정이다. 고른 표시(검정)가 누른 버튼으로 미끄러져 간다. 아이콘은 label-icons.ts에 모든 말이 있을 때만 나온다. */
export function ChoiceGroup<T extends string>({ label, options, value, onPick, many = false, onFill = false }: Props<T>) {
  const id = useId();
  const icons = options.every(iconOf);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => {
        const on = value.includes(option);
        const Icon = icons ? iconOf(option) : undefined;
        return (
          <button
            key={plainLabel(option)}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(option)}
            className={`press relative min-h-11 rounded-pill px-[18px] text-label font-semibold ${on ? `z-10 text-white ${many ? "bg-ink" : ""}` : `text-sub hover:text-ink ${onFill ? "hover:bg-line" : "hover:bg-fill"}`}`}
          >
            {on && !many && <Slide id={id} />}
            <span className="relative flex items-center justify-center gap-1.5">{Icon && <Icon aria-hidden className="-ml-0.5 size-4 shrink-0" strokeWidth={2.2} />}{option}</span>
          </button>
        );
      })}
    </div>
  );
}
