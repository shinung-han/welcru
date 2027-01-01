import { CalendarDays, ChartColumn, Compass, History, IdCard, LayoutGrid, ListTodo, Settings, ShieldCheck, SpellCheck, Sprout, UserRound, Users, type LucideIcon } from "lucide-react";

export type NavLink = { href: string; label: string; icon: LucideIcon; /** 이 메뉴에 속하는 다른 화면 주소 */ also?: string[] };

/** 위쪽 메뉴. 휴대폰에서는 아래 메뉴와 더보기로 나뉜다 (phone-nav.tsx). */
export const NAV: NavLink[] = [
  { href: "/board", label: "배치판", icon: LayoutGrid, also: ["/roster", "/postings"] },
  { href: "/today", label: "오늘 할 일", icon: ListTodo, also: ["/messages", "/call"] },
  { href: "/calendar", label: "캘린더", icon: CalendarDays, also: ["/interview"] },
  { href: "/people", label: "지원자", icon: Users, also: ["/match", "/review", "/compare", "/results"] },
  { href: "/joining", label: "입사와 30일", icon: Sprout },
  { href: "/staff", label: "직원", icon: IdCard },
  { href: "/report", label: "보고", icon: ChartColumn },
];

export const ACCOUNT: NavLink[] = [
  { href: "/settings/profile", label: "내 정보", icon: UserRound },
  { href: "/settings", label: "사업장 설정", icon: Settings },
  { href: "/settings/history", label: "변경 기록", icon: History },
  { href: "/settings/ai-record", label: "AI가 틀린 기록", icon: SpellCheck },
  { href: "/settings/privacy", label: "지원자 정보 보관", icon: ShieldCheck },
];
export const TOUR: NavLink = { href: "/tour", label: "체험 안내", icon: Compass };

export const isAt = (path: string, { href, also }: NavLink) => [href, ...(also ?? [])].some((base) => path === base || path.startsWith(`${base}/`));
