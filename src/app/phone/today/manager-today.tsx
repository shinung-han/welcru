"use client";

import { ChevronRight, ClipboardCheck, MessageSquare, Phone, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PhoneTitle } from "@/components/phone-frame";
import { tasksOf, type Task } from "@/domain/today";
import { nameOf, useDemo } from "@/state/store";

/** 이동 중에 할 수 있는 일은 휴대폰 화면으로, 나머지는 원래 화면으로 보낸다. */
function mobileOf(t: Task): { href: string; icon: LucideIcon } {
  const id = t.href.split("/").pop()!;
  if (t.id.startsWith("call-")) return { href: `/phone/call/${id}`, icon: Phone };
  if (t.id.startsWith("late-")) return { href: `/phone/memo/${id}`, icon: ClipboardCheck };
  return { href: t.href, icon: t.id.startsWith("message-") ? MessageSquare : UserRound };
}

export function ManagerToday() {
  const demo = useDemo();
  const tasks = tasksOf(demo.workplace, demo.role);
  return (
    <div className="flex flex-1 flex-col gap-5">
      <span className="text-label text-sub">{nameOf(demo)}</span>
      <div className="-mt-4"><PhoneTitle title={tasks.length ? `오늘 할 일은 ${tasks.length}가지입니다` : "모두 마쳤습니다"} help={tasks.length ? "누르면 바로 처리할 수 있습니다." : "새 일이 생기면 여기에 나옵니다."} /></div>
      <ul className="rise">
        {tasks.map((t) => {
          const { href, icon: Icon } = mobileOf(t);
          return (
            <li key={t.id}>
              <Link href={href} className="press flex min-h-[68px] items-center gap-3 border-b border-line py-2">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-fill"><Icon aria-hidden className="size-[18px]" /></span>
                <span className="min-w-0 flex-1"><strong className="block font-semibold">{t.name}{t.dept && <span className="ml-1.5 text-note font-normal text-sub">{t.dept}</span>}</strong><span className="block truncate text-note text-sub">{t.text}</span></span>
                <ChevronRight aria-hidden className="size-4 text-control" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
