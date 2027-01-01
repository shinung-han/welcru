"use client";

import { ChartColumn, NotebookText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Slide } from "@/components/slide";

const TABS = [{ href: "/report/daily", label: "업무일지", icon: NotebookText }, { href: "/report", label: "주간 보고", icon: ChartColumn }];

/** 보고 메뉴의 두 화면. 업무일지는 하루, 주간 보고는 한 주의 일이다. */
export function ReportTabs() {
  const path = usePathname();
  return (
    <nav aria-label="보고 나누어 보기" className="flex flex-wrap gap-1 print:hidden">
      {TABS.map(({ href, label, icon: Icon }) => {
        const on = path === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`press relative flex min-h-11 items-center rounded-pill px-[18px] text-label font-semibold ${on ? "z-10 text-white" : "text-sub hover:bg-fill hover:text-ink"}`}>
            {on && <Slide id="report-tab" />}
            <span className="relative flex items-center gap-1.5"><Icon aria-hidden className="-ml-0.5 size-4" strokeWidth={2.2} />{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
