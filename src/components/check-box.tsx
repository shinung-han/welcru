import type { ReactNode } from "react";

/** 글이 붙은 체크박스. 모양은 globals.css에서 한 번만 정한다. some은 일부만 고른 상태다. */
export function CheckBox({ checked, some = false, disabled, onChange, children }: { checked: boolean; some?: boolean; disabled?: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-label font-medium">
      <input type="checkbox" checked={checked} disabled={disabled} ref={(el) => { if (el) el.indeterminate = some && !checked; }} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}
