type Props<T extends string> = {
  label: string;
  options: readonly T[];
  /** 고른 값들. 하나만 고르는 곳에서도 배열로 넘긴다. */
  value: readonly T[];
  onPick: (option: T) => void;
};

/** 둥근 선택 버튼 묶음. 고른 것은 검정으로 바뀐다. */
export function ChoiceGroup<T extends string>({ label, options, value, onPick }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(option)}
            className={`press min-h-11 rounded-pill px-[18px] text-label font-semibold ${on ? "bg-ink text-white" : "bg-fill text-ink hover:bg-line"}`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
