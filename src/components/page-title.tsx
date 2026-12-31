import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
  actions?: ReactNode;
};

export function PageTitle({ title, back, children, actions }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        {back && (
          <Link href={back.href} className="-my-2 flex min-h-11 items-center self-start text-label text-sub underline">
            {back.label}
          </Link>
        )}
        <h1 className="text-[28px] leading-[1.35] font-bold tracking-[-0.035em] text-pretty sm:text-page">{title}</h1>
        {children && <div className="text-sub">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
