"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { formatDayFull } from "@/domain/dates";
import { PEOPLE, useDemoOrNull } from "@/state/store";

const NAV = [
  { href: "/board", label: "배치판" },
  { href: "/people", label: "지원자" },
] as const;
const SIDE = [
  { href: "/tour", label: "체험 안내" },
  { href: "/settings", label: "설정" },
] as const;
export type Section = (typeof NAV | typeof SIDE)[number]["href"];

const WIDTH = { page: "max-w-page", wide: "max-w-[1200px]", reading: "max-w-[720px]", list: "max-w-[880px]" };

/** 저장 내용을 읽은 뒤에만 안쪽을 그린다. 처음 상태가 잠깐 보이는 일을 막는다. */
export function DemoGate({ children }: { children: ReactNode }) {
  return useDemoOrNull() ? children : null;
}

export function Shell({ active, width = "page", children }: { active: Section; width?: keyof typeof WIDTH; children: ReactNode }) {
  const demo = useDemoOrNull();
  const link = (href: Section, label: string) => (
    <Link
      key={href}
      href={href}
      aria-current={href === active ? "page" : undefined}
      className={`flex min-h-11 items-center px-2.5 sm:px-3.5 ${href === active ? "font-semibold text-ink" : "text-sub"}`}
    >
      {/* 굵은 글자의 폭을 미리 잡아, 고른 메뉴가 바뀌어도 옆 메뉴가 밀리지 않게 한다. */}
      <span className="grid">
        <span className="col-start-1 row-start-1">{label}</span>
        <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">{label}</span>
      </span>
    </Link>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-1 px-4 py-4 text-label sm:px-10">
        <Link href="/board" className="flex min-h-11 items-center px-2 font-bold sm:px-0">Welcru</Link>
        <nav aria-label="주 메뉴" className="flex flex-wrap">{NAV.map((n) => link(n.href, n.label))}</nav>
        <div className="flex flex-wrap items-center text-note text-sub sm:ml-auto">
          {demo && (
            <span className="hidden pr-2.5 lg:inline">
              {demo.workplace.name}, {formatDayFull(demo.workplace.today)}
            </span>
          )}
          {SIDE.map((n) => link(n.href, n.label))}
          {demo && (
            <Link href="/" className="flex min-h-11 items-center px-2.5">
              {PEOPLE[demo.role]} {demo.role}
            </Link>
          )}
        </div>
      </header>
      <main className={`mx-auto flex w-full flex-1 flex-col gap-9 px-6 pt-9 pb-14 ${WIDTH[width]}`}>
        <DemoGate>{children}</DemoGate>
      </main>
    </div>
  );
}
