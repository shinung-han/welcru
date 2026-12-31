import { Check } from "lucide-react";
import type { ReactNode } from "react";

export function CheckBox({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-label font-medium">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="flex size-[22px] items-center justify-center rounded-[7px] border-[1.5px] border-control text-transparent transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
        <Check className="size-3.5" strokeWidth={3.2} />
      </span>
      {children}
    </label>
  );
}
