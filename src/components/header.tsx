"use client";

import { CalendarDays, ChartColumn, ChevronDown, Compass, History, IdCard, LayoutGrid, ListTodo, LogOut, Search, Settings, ShieldCheck, SpellCheck, Sprout, UserRound, Users, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatDateShort } from "@/domain/dates";
import { tasksOf } from "@/domain/today";
import { nameOf, signOut, useDemo } from "@/state/store";
import { FindPeople } from "./find-people";
import { Avatar } from "./avatar";
import { Logo } from "./logo";
import { Roll } from "./roll";

/**
 * 개발용 실행(npm run dev)은 화면을 처음 열 때 그 화면을 만드느라 늦다. 메뉴의 화면을 미리 하나씩 만들어 둔다.
 * 완성본(npm run preview)에는 들어가지 않는다.
 */
async function warmUp() {
  for (const { href } of NAV) await fetch(href).catch(() => {});
}

/** 메뉴와, 그 메뉴에 속하는 화면 주소 */
const NAV: { href: string; label: string; icon: LucideIcon; also?: string[] }[] = [
  { href: "/board", label: "배치판", icon: LayoutGrid, also: ["/roster", "/postings"] },
  { href: "/today", label: "오늘 할 일", icon: ListTodo, also: ["/messages", "/call"] },
  { href: "/calendar", label: "캘린더", icon: CalendarDays, also: ["/interview"] },
  { href: "/people", label: "지원자", icon: Users, also: ["/match", "/review", "/compare", "/results"] },
  { href: "/joining", label: "입사와 30일", icon: Sprout },
  { href: "/staff", label: "직원", icon: IdCard },
  { href: "/report", label: "보고", icon: ChartColumn },
];

export function Header() {
  const demo = useDemo();
  const path = usePathname();
  // 누른 메뉴에 바로 표시를 옮긴다. 화면이 바뀌면 주소를 따른다.
  const [going, setGoing] = useState<{ from: string; to: string } | null>(null);
  if (going && going.from !== path) setGoing(null);
  const at = going?.to ?? path;
  const w = demo.workplace;
  const todo = tasksOf(w, demo.role).length;
  const inside = (base: string) => at === base || at.startsWith(`${base}/`);
  useEffect(() => { if (process.env.NODE_ENV === "development") void warmUp(); }, []);
  // 좁은 화면에서는 지금 있는 메뉴가 보이도록 메뉴 줄만 옆으로 옮긴다.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (on) nav.current!.scrollTo({ left: on.offsetLeft - (nav.current!.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [at]);
  return (
    <header className="border-b border-line">
      {/* 한 줄에 왼쪽은 갈 수 있는 화면, 오른쪽은 어디의 누구인지. 좁은 화면에서는 메뉴만 아랫줄로 내려간다. */}
      <div className="flex flex-wrap items-center gap-x-3 px-4 sm:px-8 lg:min-h-[72px] lg:flex-nowrap min-[1440px]:gap-x-7">
        <Link href={demo.accounts[demo.role].home} aria-label="Welcru 첫 화면" className="press flex min-h-14 shrink-0 items-center"><Logo /></Link>
        <nav ref={nav} aria-label="주 메뉴" className="no-bar relative order-last -mx-4 flex w-[calc(100%+32px)] min-w-0 gap-0.5 overflow-x-auto overscroll-x-contain px-2 pb-2 lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:p-0">
          {NAV.map(({ href, label, icon: Icon, also }) => {
            const on = [href, ...(also ?? [])].some(inside);
            return (
              <Link key={href} href={href} onNavigate={() => { if (href !== path) setGoing({ from: path, to: href }); }} aria-current={on ? "page" : undefined} className={`press relative flex min-h-11 shrink-0 items-center rounded-pill px-3.5 text-body font-semibold whitespace-nowrap lg:max-[1439px]:px-2.5 lg:max-xl:px-2 lg:max-xl:text-label ${on ? "text-ink" : "text-sub hover:text-ink"}`}>
                {on && <motion.span layoutId="nav" className="absolute inset-0 rounded-pill bg-fill" />}
                <span className="relative flex items-center gap-1.5">
                  <Icon aria-hidden className="size-[17px] shrink-0" strokeWidth={2.1} />{label}
                  {href === "/today" && todo > 0 && (
                    <span className="min-w-5 rounded-pill bg-signal px-1.5 text-center text-[12px] leading-5 font-semibold text-white"><Roll value={todo} /></span>
                  )}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <p className="hidden max-w-[190px] text-right text-note leading-[1.4] min-[1360px]:block">
            <span className="block truncate font-semibold">{w.name}</span><span className="block text-sub">{formatDateShort(w.today)}</span>
          </p>
          <FindPeople className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><Search aria-hidden className="size-5" /><span className="sr-only">직원과 지원자 찾기</span></FindPeople>
          <AccountMenu />
        </div>
      </div>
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
        <span className="hidden max-w-36 truncate text-note font-medium sm:inline lg:hidden xl:inline">{nameOf(demo)}</span>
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
            <Link href="/settings/history" onClick={() => setOpen(false)} className={row}><History aria-hidden className="size-[18px]" />변경 기록</Link>
            <Link href="/settings/ai-record" onClick={() => setOpen(false)} className={row}><SpellCheck aria-hidden className="size-[18px]" />AI가 틀린 기록</Link>
            <Link href="/settings/privacy" onClick={() => setOpen(false)} className={row}><ShieldCheck aria-hidden className="size-[18px]" />지원자 정보 보관</Link>
            <hr className="mx-3 my-1.5 border-line" />
            <Link href="/tour" onClick={() => setOpen(false)} className={row}><Compass aria-hidden className="size-[18px]" />체험 안내</Link>
            <button type="button" onClick={() => { signOut(); router.push("/"); }} className={row}><LogOut aria-hidden className="size-[18px]" />로그아웃</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
