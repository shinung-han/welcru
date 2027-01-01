"use client";

import { ChevronDown, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatDateShort } from "@/domain/dates";
import { tasksOf } from "@/domain/today";
import { nameOf, signOut, useDemo } from "@/state/store";
import { FindPeople } from "./find-people";
import { Avatar } from "./avatar";
import { Logo, LogoMark } from "./logo";
import { ACCOUNT, isAt, NAV, TOUR, type NavLink } from "./nav-links";
import { hidesPhoneNav } from "./phone-nav";
import { Roll } from "./roll";

/**
 * 개발용 실행(npm run dev)은 화면을 처음 열 때 그 화면을 만드느라 늦다. 메뉴의 화면을 미리 하나씩 만들어 둔다.
 * 완성본(npm run preview)에는 들어가지 않는다.
 */
async function warmUp() {
  for (const { href } of NAV) await fetch(href).catch(() => {});
}

export function Header() {
  const demo = useDemo();
  const path = usePathname();
  // 누른 메뉴에 바로 표시를 옮긴다. 화면이 바뀌면 주소를 따른다.
  const [going, setGoing] = useState<{ from: string; to: string } | null>(null);
  if (going && going.from !== path) setGoing(null);
  const at = going?.to ?? path;
  const w = demo.workplace;
  const todo = tasksOf(w, demo.role).length;
  useEffect(() => { if (process.env.NODE_ENV === "development") void warmUp(); }, []);
  // 좁은 화면에서는 지금 있는 메뉴가 보이도록 메뉴 줄만 옆으로 옮긴다.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (on) nav.current!.scrollTo({ left: on.offsetLeft - (nav.current!.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [at]);
  return (
    <header className={`border-line sm:border-b ${hidesPhoneNav(path) ? "max-sm:hidden" : ""}`}>
      {/* 휴대폰에서는 로고, 날짜, 검색만 둔다. 메뉴는 아래에 있다 (phone-nav.tsx). */}
      {/* 한 줄에 왼쪽은 갈 수 있는 화면, 오른쪽은 어디의 누구인지. 아이패드 세로에서는 아이콘 아래에 작은 글을 두어 한 줄에 담는다. */}
      <div className="flex items-center gap-x-3 px-5 max-sm:pr-3 sm:min-h-[72px] sm:px-6 lg:px-8 min-[1440px]:gap-x-7">
        <Link href={demo.accounts[demo.role].home} aria-label="Welcru 첫 화면" className="press flex min-h-14 shrink-0 items-center"><Logo className="max-lg:hidden" /><LogoMark className="size-7 lg:hidden" /></Link>
        <p className="text-note text-sub sm:hidden">{formatDateShort(w.today)}</p>
        <nav ref={nav} aria-label="주 메뉴" className="no-bar relative max-sm:hidden flex min-w-0 flex-1 gap-0.5 overflow-x-auto overscroll-x-contain sm:max-lg:justify-around">
          {NAV.map((n) => {
            const { href, label, icon: Icon } = n;
            const on = isAt(at, n);
            return (
              <Link key={href} href={href} onNavigate={() => { if (href !== path) setGoing({ from: path, to: href }); }} aria-current={on ? "page" : undefined} className={`press relative flex min-h-11 shrink-0 items-center rounded-pill px-3.5 text-body font-semibold whitespace-nowrap sm:max-lg:min-h-14 sm:max-lg:rounded-item sm:max-lg:px-2.5 lg:max-[1439px]:px-2.5 lg:max-xl:px-2 lg:max-xl:text-label ${on ? "text-ink" : "text-sub hover:text-ink"}`}>
                {on && <motion.span layoutId="nav" className="absolute inset-0 rounded-pill bg-fill" />}
                <span className="relative flex items-center gap-1.5 sm:max-lg:flex-col sm:max-lg:gap-1 sm:max-lg:text-[13px] sm:max-lg:leading-none">
                  <Icon aria-hidden className="size-[17px] shrink-0" strokeWidth={2.1} />{label}
                  {href === "/today" && todo > 0 && (
                    <span className="min-w-5 rounded-pill bg-signal px-1.5 text-center text-[12px] leading-5 font-semibold text-white sm:max-lg:absolute sm:max-lg:-top-1.5 sm:max-lg:left-[calc(50%+6px)] sm:max-lg:min-w-4 sm:max-lg:px-1 sm:max-lg:text-[11px] sm:max-lg:leading-4"><Roll value={todo} /></span>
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
  const link = ({ href, label, icon: Icon }: NavLink) => <Link key={href} href={href} onClick={() => setOpen(false)} className={row}><Icon aria-hidden className="size-[18px]" />{label}</Link>;
  return (
    <div ref={box} className="relative max-sm:hidden">
      <button type="button" aria-expanded={open} aria-label={`${nameOf(demo)} 계정 메뉴`} onClick={() => setOpen(!open)} className="press flex min-h-11 items-center gap-2 rounded-pill pr-2 pl-1 hover:bg-fill">
        <Avatar name={demo.accounts[demo.role].name} />
        <span className="hidden max-w-36 truncate text-note font-medium xl:inline">{nameOf(demo)}</span>
        <ChevronDown aria-hidden className={`size-4 text-sub transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="absolute top-full right-0 z-30 mt-1.5 w-60 origin-top-right rounded-panel border border-line bg-white p-2"
          >
            {ACCOUNT.map(link)}
            <hr className="mx-3 my-1.5 border-line" />
            {link(TOUR)}
            <button type="button" onClick={() => { signOut(); router.push("/"); }} className={row}><LogOut aria-hidden className="size-[18px]" />로그아웃</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
