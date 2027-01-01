"use client";

import { ArrowRight, Clock, MessageSquare, Monitor, NotebookText, Phone, Users, CalendarClock, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ButtonLink, smallLook } from "@/components/button";
import { tie } from "@/components/tie";
import { PageTitle } from "@/components/page-title";
import { SectionTitle } from "@/components/section-title";
import { forPhone, type Task } from "@/domain/today";
import { ICONS } from "./task-icons";

/** 이름 옆 버튼에 들어갈 짧은 말. 나머지는 할 일에 적힌 말을 그대로 쓴다. */
const SHORT: Record<string, [string, LucideIcon]> = { "전화할 사람": ["통화", Phone], "내 휴대폰으로 보낼 문자": ["문자", MessageSquare], "결과 안내": ["문자", MessageSquare], "새 지원자": ["목록", Users] };
const act = (t: Task): [string, LucideIcon] => SHORT[t.group] ?? [t.action, ArrowRight];
const titleOf = (group: string) => (group === "내 휴대폰으로 보낼 문자" ? "보낼 문자" : group);
/** 설명과 같은 말을 되풀이하는 꼬리표는 적지 않는다. */
const tagOf = (t: Task) => (SHORT[t.group] ? "" : t.tag);

/** 휴대폰의 오늘 할 일. 전화와 문자처럼 이동 중에 끝낼 일이 앞에, 표를 보며 할 일이 뒤에 온다. */
export function TodayPhone({ tasks, deputy }: { tasks: Task[]; deputy: boolean }) {
  const { now, onPc } = forPhone(tasks);
  const [first, ...rest] = now;
  const groups = [...Map.groupBy(rest, (t) => t.group)];
  return (
    <>
      <PageTitle title={`오늘 할 일은 ${tasks.length}가지입니다`} />
      {first && <First key={first.id} t={first} />}
      {groups.map(([group, list]) => <Group key={group} icon={ICONS[group] ?? Clock} title={titleOf(group)} list={list} />)}
      {onPc.length > 0 && <Group icon={Monitor} title="PC에서 하면 편한 일" list={onPc} />}
      <div className="grid grid-cols-2 gap-2 *:only:col-span-2">
        <Link href="/day-before" className={smallLook}><CalendarClock aria-hidden className="size-[18px]" />다음 면접</Link>
        {deputy && <Link href="/report/daily" className={smallLook}><NotebookText aria-hidden className="size-[18px]" />업무일지</Link>}
      </div>
    </>
  );
}

function First({ t }: { t: Task }) {
  const [label, Icon] = act(t);
  const Mark = ICONS[t.group] ?? Clock;
  return (
    <section aria-label="먼저 할 일" className="-mt-3 flex flex-col gap-4 rounded-panel bg-fill p-5">
      <div>
        <p className="flex items-center gap-1.5 text-label font-semibold text-sub"><Mark aria-hidden className="size-[17px]" />먼저 {titleOf(t.group)}</p>
        <p className="pt-1.5"><strong className="pr-2 text-title font-bold">{t.name}</strong>{t.dept && <span className="inline-block text-label text-sub">{t.dept}</span>}</p>
        <p>{t.text}</p>
        {tagOf(t) && <p className="text-label text-signal">{tagOf(t)}</p>}
      </div>
      <ButtonLink href={t.href} icon={Icon}>{label}</ButtonLink>
    </section>
  );
}

function Group({ icon, title, list }: { icon: LucideIcon; title: string; list: Task[] }) {
  return (
    <section>
      <SectionTitle icon={icon} className="pb-1">{title} {list.length}</SectionTitle>
      <ul>
        <AnimatePresence initial={false}>
          {list.map((t) => {
            const [label, Icon] = act(t);
            return (
              <motion.li key={t.id} layout="position" exit={{ opacity: 0, x: 40 }}>
                <Link href={t.href} className="flex min-h-[72px] items-center gap-3 border-b border-line py-3 row-hover">
                  <span className="min-w-0 flex-1 leading-[1.5]">
                    <strong className="pr-1.5 font-semibold">{t.name}</strong>{t.dept && <span className="inline-block text-note text-sub">{t.dept}</span>}
                    <span className="block text-label text-sub">{tie(t.text)}</span>
                    {tagOf(t) && <span className="block text-note text-signal">{tagOf(t)}</span>}
                  </span>
                  <span className={`${smallLook} shrink-0 bg-white`}><Icon aria-hidden className="size-[17px]" strokeWidth={2.2} />{label}</span>
                </Link>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
