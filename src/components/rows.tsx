import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Roll } from "./roll";
import { Tie } from "./tie";

/** 누르면 이동하는 "이름 … 숫자" 한 줄 */
export function CountRow({ href, label, count, signal }: { href: string; label: string; count: number; signal?: boolean }) {
  return (
    <Link href={href} className="group flex min-h-[46px] items-center justify-between border-b border-line row-hover last:border-b-0">
      <span>{label}</span>
      <span className={`flex items-center gap-1 font-semibold ${signal && count ? "text-signal" : ""}`}>
        <Roll value={count} /><ChevronRight aria-hidden className="size-4 text-control transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/** "항목 / 내용" 목록 */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl>
      {items.map((i) => (
        <div key={i.label} className="grid min-h-10 grid-cols-[112px_minmax(0,1fr)] items-center gap-3 py-1 max-sm:grid-cols-[88px_minmax(0,1fr)]">
          <dt className="text-sub max-sm:text-label">{i.label}</dt>
          <dd className="min-w-0"><Tie>{i.value}</Tie></dd>
        </div>
      ))}
    </dl>
  );
}
