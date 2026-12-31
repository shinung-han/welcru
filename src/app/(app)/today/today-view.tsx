"use client";

import { CalendarClock, ArrowLeftRight, ArrowRight, Check, ClipboardCheck, Clock, MessageSquare, Phone, RotateCcw, Send, Sprout, Table2, Users, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { tasksOf } from "@/domain/today";
import { useDemo } from "@/state/store";

const ICONS: Record<string, LucideIcon> = {
  "소장이 다시 확인해 달라고 한 일": RotateCcw, "자리 조정": ArrowLeftRight, "새 지원자": Users, "면접 일정 다시 잡기": CalendarClock, "다시 볼 지원자": RotateCcw, "내 휴대폰으로 보낼 문자": MessageSquare, "전화할 사람": Phone,
  "결정이 늦어진 지원자": Clock, "결과 안내": Send, "입사와 30일": Sprout, "확인할 합격 의견": ClipboardCheck, "근무표에서 읽지 못한 칸": Table2,
};

export function TodayView() {
  const { workplace: w, role } = useDemo();
  const tasks = tasksOf(w, role);
  const groups = [...Map.groupBy(tasks, (t) => t.group)];
  return (
    <>
      <PageTitle
        title={tasks.length ? `오늘 할 일은 ${tasks.length}가지입니다` : "오늘 할 일을 모두 마쳤습니다"}
        actions={tasks.length > 0 && <ButtonLink href={tasks[0].href} icon={ArrowRight}>첫 번째부터 처리하기</ButtonLink>}
      >
        {tasks.length ? "일을 끝내면 목록에서 저절로 사라집니다." : role === "소장" ? "부소장이 합격 의견을 올리면 여기에 나옵니다." : "새 답이나 일정이 생기면 여기에 나옵니다."}{" "}
        <Link href="/day-before" className="inline-block py-1 text-ink underline">다음 면접 확인</Link>
      </PageTitle>
      {tasks.length === 0 && (
        <div className="self-center"><motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex size-24 items-center justify-center rounded-pill bg-fill">
          <Check aria-hidden className="size-10" />
        </motion.div></div>
      )}
      <div className="rise flex flex-col gap-9">
        {groups.map(([group, list]) => {
          const Icon = ICONS[group] ?? Clock;
          return (
            <section key={group}>
              <h2 className="flex items-center gap-2 pb-2 text-section font-bold"><Icon aria-hidden className="size-[19px]" />{group}</h2>
              <ul>
                <AnimatePresence initial={false}>
                  {list.map((t) => (
                    <motion.li key={t.id} layout="position" exit={{ opacity: 0, x: 40 }}>
                      <Link href={t.href} className="group grid min-h-[68px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-line py-2.5 row-hover sm:grid-cols-[84px_minmax(0,1fr)_auto_116px]">
                        <strong className="font-semibold">{t.name}</strong>
                        <span className="col-span-2 row-start-2 text-sub sm:col-span-1 sm:row-start-auto">{t.text}</span>
                        <span className="text-note text-signal">{t.tag}</span>
                        <span className="hidden items-center justify-end gap-1 text-label font-semibold sm:flex">{t.action}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></span>
                      </Link>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
