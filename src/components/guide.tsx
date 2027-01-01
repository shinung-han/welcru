import { ChevronDown, Info, type LucideIcon } from "lucide-react";
import { tie } from "./tie";

type Item = { icon: LucideIcon; text: string };

/** 알아 둘 것. 한 줄에 한 가지씩 아이콘과 함께 회색 면에 둔다. 늘 볼 필요가 없는 것은 fold에 제목을 주어 접어 둔다. */
export function Guide({ items, fold }: { items: Item[]; fold?: string }) {
  const list = (
    <ul className="flex flex-col gap-2.5">
      {items.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-start gap-3 text-label">
          <Icon aria-hidden className="mt-[3px] size-[18px] shrink-0 text-sub" /><span className="min-w-0">{tie(text)}</span>
        </li>
      ))}
    </ul>
  );
  if (!fold) return <div className="rounded-item bg-fill px-5 py-4 max-sm:px-4">{list}</div>;
  return (
    <details className="group rounded-item bg-fill">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-item px-5 text-label font-semibold hover:bg-line [&::-webkit-details-marker]:hidden">
        <Info aria-hidden className="size-[18px] shrink-0 text-sub" /><span className="min-w-0 flex-1">{fold}</span>
        <ChevronDown aria-hidden className="size-[18px] shrink-0 text-sub transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="[animation:rise_0.3s_ease-out] px-5 pt-3 pb-4">{list}</div>
    </details>
  );
}
