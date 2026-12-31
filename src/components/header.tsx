"use client";

import {
  CalendarDays, ChartNoAxesColumn, ChevronDown, Compass, LayoutGrid, ListChecks, LogOut, Settings, Sprout, UserRound, Users, type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatDayFull } from "@/domain/dates";
import { tasksOf } from "@/domain/today";
import { nameOf, signOut, useDemo } from "@/state/store";
import { Avatar } from "./avatar";
import { Logo } from "./logo";
import { Roll } from "./roll";

/** 메뉴와, 그 메뉴에 속하는 화면 주소 */
const NAV: { href: string; label: string; icon: LucideIcon; also?: string[] }[] = [
  { href: "/board", label: "배치판", icon: LayoutGrid, also: ["/roster", "/postings"] },
  { href: "/today", label: "오늘 할 일", icon: ListChecks, also: ["/messages", "/call"] },
  { href: "/calendar", label: "캘린더", icon: CalendarDays, also: ["/interview"] },
  { href: "/people", label: "지원자", icon: Users, also: ["/match", "/review", "/compare", "/results"] },
  { href: "/joining", label: "입사와 30일", icon: Sprout },
  { href: "/report", label: "주간 보고", icon: ChartNoAxesColumn },
];

export function Header() {
  const demo = useDemo();
  const path = usePathname();
  const w = demo.workplace;
  const todo = tasksOf(w, demo.role).length;
  const inside = (base: string) => path === base || path.startsWith(`${base}/`);
  // 좁은 화면에서는 지금 있는 메뉴가 보이도록 메뉴 줄만 옆으로 옮긴다.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (on) nav.current!.scrollTo({ left: on.offsetLeft - (nav.current!.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [path]);
  return (
    <header className="border-b border-line">
      {/* 윗줄: 어디의 누구인지. 아랫줄: 갈 수 있는 화면. */}
      <div className="flex min-h-16 items-center gap-4 px-4 sm:px-8">
        <Link href={demo.accounts[demo.role].home} aria-label="Welcru 첫 화면" className="press flex min-h-11 items-center"><Logo /></Link>
        <p className="hidden items-baseline gap-2.5 border-l border-control pl-4 text-label whitespace-nowrap md:flex">
          <span className="font-semibold">{w.name}</span><span className="text-sub">{formatDayFull(w.today)}</span>
        </p>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Link href="/tour" className="press flex min-h-11 items-center gap-1.5 rounded-pill border border-control px-4 text-note font-semibold whitespace-nowrap hover:bg-fill">
            <Compass aria-hidden className="size-[17px]" />체험 안내
          </Link>
          <AccountMenu />
        </div>
      </div>
      <nav ref={nav} aria-label="주 메뉴" className="no-bar relative flex gap-1 overflow-x-auto overscroll-x-contain px-1 sm:px-5">
        {NAV.map(({ href, label, icon: Icon, also }) => {
          const on = [href, ...(also ?? [])].some(inside);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`relative flex min-h-[52px] shrink-0 items-center px-3 pb-1.5 text-body font-semibold transition-colors ${on ? "text-ink" : "text-sub hover:text-ink"}`}>
              <span className="press flex items-center gap-2">
                <Icon aria-hidden className="size-[19px]" strokeWidth={on ? 2.4 : 2} />
                {label}
                {href === "/today" && todo > 0 && (
                  <span className="min-w-5 rounded-pill bg-signal px-1.5 text-center text-[12px] leading-5 font-semibold text-white"><Roll value={todo} /></span>
                )}
              </span>
              {on && <motion.span layoutId="nav" className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-pill bg-ink" />}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

function AccountMenu() {
  const demo = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const row = "press flex min-h-11 w-full items-center gap-2.5 rounded-input px-3 text-left font-medium hover:bg-fill";
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-label={`${nameOf(demo)} 계정 메뉴`} onClick={() => setOpen(!open)} className="press flex min-h-11 items-center gap-2 rounded-pill pr-2 pl-1 hover:bg-fill">
        <Avatar name={demo.accounts[demo.role].name} />
        <span className="hidden text-note font-medium whitespace-nowrap sm:inline">{nameOf(demo)}</span>
        <ChevronDown aria-hidden className={`size-4 text-sub transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="absolute top-full right-0 z-30 mt-1.5 w-60 origin-top-right rounded-panel border border-line bg-white p-2"
          >
            <Link href="/settings/profile" onClick={() => setOpen(false)} className={row}><UserRound aria-hidden className="size-[18px]" />내 정보</Link>
            <Link href="/settings" onClick={() => setOpen(false)} className={row}><Settings aria-hidden className="size-[18px]" />사업장 설정</Link>
            <hr className="mx-3 my-1.5 border-line" />
            <button type="button" onClick={() => { signOut(); router.push("/"); }} className={row}><LogOut aria-hidden className="size-[18px]" />로그아웃</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
