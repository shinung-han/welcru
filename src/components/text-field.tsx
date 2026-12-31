import type { ComponentProps } from "react";

export function TextField({ label, className = "", ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-label text-sub ${className}`}>
      {label}
      <input className="h-12 rounded-input border border-control bg-white px-4 text-body text-ink" {...props} />
    </label>
  );
}
