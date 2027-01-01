import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { RollText } from "./roll";

type Props = {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
  actions?: ReactNode;
  /** 같은 화면에서 번갈아 보이는 다른 제목과 설명. 보이지 않게 자리만 잡아 두어, 바뀌어도 아래가 밀리지 않는다. */
  hold?: { title: string; children: ReactNode };
};

const LOOK = "text-[28px] leading-[1.35] font-bold tracking-[-0.035em] text-pretty sm:text-page";

export function PageTitle({ title, back, children, actions, hold }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div className={`min-w-0 ${hold ? "grid flex-[1_1_420px]" : ""}`}>
        <div className="flex min-w-0 flex-col gap-1.5 [grid-area:1/1]">
          {back && (
            <Link href={back.href} className="-my-2 flex min-h-11 press items-center gap-0.5 self-start text-label text-sub hover:text-ink">
              <ChevronLeft aria-hidden className="-ml-1 size-[18px]" />{back.label}
            </Link>
          )}
          <h1 className={LOOK} data-title={title}><RollText>{title}</RollText></h1>
          {children && <div className="text-sub">{children}</div>}
        </div>
        {hold && (
          <div aria-hidden className="invisible flex min-w-0 flex-col gap-1.5 [grid-area:1/1]">
            <p className={LOOK}>{hold.title}</p>
            <div>{hold.children}</div>
          </div>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
