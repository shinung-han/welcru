import type { ComponentProps } from "react";

export const inputLook = "h-12 min-w-0 rounded-input border border-control bg-white px-4 text-body text-ink";

export function TextField({ label, className = "", ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-label text-sub ${className}`}>
      {label}
      <input className={inputLook} {...props} />
    </label>
  );
}
