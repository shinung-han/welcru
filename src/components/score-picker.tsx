/** 면접관이 직접 누르는 1~5점. 같은 점수를 다시 누르면 비운다. */
export function ScorePicker({ label, value, onPick }: { label: string; value: number | null; onPick: (n: number | null) => void }) {
  return (
    <div role="group" aria-label={`${label} 점수`} className="flex gap-1.5 max-sm:gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={value === n} aria-label={`${n}점`} onClick={() => onPick(value === n ? null : n)}
          className={`press size-11 rounded-pill border font-semibold ${value !== null && n <= value ? "border-ink bg-ink text-white" : "border-control hover:bg-fill"}`}>{n}</button>
      ))}
    </div>
  );
}
