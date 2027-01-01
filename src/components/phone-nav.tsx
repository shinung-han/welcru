"use client";

import { Ellipsis, LogOut, Megaphone, Table2, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { tasksOf } from "@/domain/today";
import { nameOf, signOut, useDemo } from "@/state/store";
import { Modal } from "./modal";
import { ACCOUNT, isAt, NAV, TOUR, type NavLink } from "./nav-links";
import { Roll } from "./roll";

const pick = (href: string) => NAV.find((n) => n.href === href)!;
/** 엄지가 닿는 아래에 두는 메뉴. 이동 중에 급한 일이 먼저라 오늘 할 일이 맨 앞이다. */
const MAIN = [pick("/today"), pick("/board"), pick("/people")];
const WORK: NavLink[] = [
  ...NAV.filter((n) => !MAIN.includes(n)),
  { href: "/roster", label: "근무표", icon: Table2 },
  { href: "/postings", label: "공고", icon: Megaphone },
];
/** 아래에 저장 버튼을 둔 화면에서는 메뉴를 감춘다. */
export const hidesPhoneNav = (path: string) => path.startsWith("/reply/");

export function PhoneNav() {
  const demo = useDemo();
  const path = usePathname();
  const router = useRouter();
  /** 더보기를 연 화면의 주소. 다른 화면으로 가면 저절로 닫힌다. */
  const [openAt, setOpenAt] = useState("");
  if (hidesPhoneNav(path)) return null;
  const todo = tasksOf(demo.workplace, demo.role).length;
  const here = MAIN.find((n) => isAt(path, n));
  const tab = "press relative flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[12px] leading-[1.4]";
  const close = () => setOpenAt("");
  const row = "press flex min-h-12 w-full items-center gap-3 rounded-input px-2 text-left font-medium hover:bg-fill";
  const links = (list: NavLink[]) => list.map(({ href, label, icon: Icon }) => (
    <li key={href}><Link href={href} onClick={() => { if (href === path) close(); }} className={row}><Icon aria-hidden className="size-5 shrink-0" />{label}</Link></li>
  ));
  return (
    <nav aria-label="주 메뉴" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-4 px-2">
        {MAIN.map((n) => (
          <li key={n.href}>
            <Link href={n.href} aria-current={n === here ? "page" : undefined} className={`${tab} ${n === here ? "font-bold" : "font-medium text-sub"}`}>
              <Mark icon={n.icon} on={n === here} count={n.href === "/today" ? todo : 0} />{n.label}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" aria-haspopup="dialog" onClick={() => setOpenAt(path)} className={`${tab} ${here ? "font-medium text-sub" : "font-bold"}`}><Mark icon={Ellipsis} on={!here} />더보기</button>
        </li>
      </ul>
      {openAt === path && (
        <Modal title="더보기" onClose={close}>
          <ul className="grid grid-cols-2 gap-x-2">{links(WORK)}</ul>
          <section className="border-t border-line pt-4">
            <h3 className="px-2 pb-1 text-label text-sub">{nameOf(demo)}</h3>
            <ul className="grid grid-cols-2 gap-x-2">
              {links([...ACCOUNT, TOUR])}
              <li><button type="button" onClick={() => { signOut(); router.push("/"); }} className={row}><LogOut aria-hidden className="size-5 shrink-0" />로그아웃</button></li>
            </ul>
          </section>
        </Modal>
      )}
    </nav>
  );
}

function Mark({ icon: Icon, on, count = 0 }: { icon: LucideIcon; on: boolean; count?: number }) {
  return (
    <span className="relative flex h-[30px] w-14 items-center justify-center">
      {on && <motion.span layoutId="phone-nav" className="absolute inset-0 rounded-pill bg-fill" />}
      <Icon aria-hidden className="relative size-[21px]" strokeWidth={2.1} />
      {count > 0 && <span className="absolute -top-1 left-10 min-w-5 rounded-pill bg-signal px-1.5 text-center leading-5 font-semibold text-white"><Roll value={count} /></span>}
    </span>
  );
}
