"use client";

import { ArrowRight, Eye, ListTodo, Undo2, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { FindStaff } from "@/components/find-staff";
import { PageTitle } from "@/components/page-title";
import { CountRow } from "@/components/rows";
import { ChoiceGroup } from "@/components/choice-group";
import { formatHours } from "@/domain/dates";
import { deptName, placeName } from "@/domain/department";
import { staffState } from "@/domain/staff";
import { activeSwapOf, matchApplicant } from "@/domain/matching";
import { capacityOf, countSeats, planOf, totalGap } from "@/domain/seats";
import { shiftName, shiftsWithHours } from "@/domain/shift-name";
import { buildTimeline } from "@/domain/timeline";
import type { SwapCase, Workplace } from "@/domain/types";
import { PEOPLE_STATUSES, statusOf, tasksOf } from "@/domain/today";
import { plannedMove } from "@/domain/transfer";
import { Roll } from "@/components/roll";
import { useDemo } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

/** 검정 면에 띄울 자리 조정 하나. 답이 온 것, 묻는 중, 새로 제안할 것 순서다. */
function nextSwap(w: Workplace) {
  const ORDER: SwapCase["status"][] = ["동의", "상담 원함", "묻는 중"];
  const open = w.swaps
    .filter((c) => ORDER.includes(c.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))[0];
  if (open) {
    const applicant = w.applicants.find((a) => a.id === open.applicantId);
    const staff = w.staff.find((p) => p.id === open.staffId);
    if (applicant && !applicant.outcome && staff) return { applicant, staff, from: open.from, to: open.to, toDept: open.toDept, status: open.status };
  }
  for (const applicant of w.applicants) {
    if (activeSwapOf(applicant.id, w) || applicant.waiting || applicant.outcome) continue;
    const m = matchApplicant(applicant, w);
    if (m.status === "자리 조정 필요") return { applicant, ...m.swaps[0], status: null };
  }
  return null;
}

export function BoardView() {
  const { workplace: w, role } = useDemo();
  const [after, setAfter] = useState(false);
  const [picked, setPicked] = useState("");
  const dept = w.departments.some((d) => d.id === picked) ? picked : undefined;
  const swap = nextSwap(w);
  const showAfter = after && swap !== null;
  const plan = swap ? planOf([{ staffId: swap.staff.id, from: swap.from, to: swap.to, toDept: swap.toDept }]) : {};
  const seats = countSeats(w, showAfter ? plan : {}, dept);
  const byDept = w.departments.map((d) => ({ d, seats: countSeats(w, showAfter ? plan : {}, d.id) }));
  const gap = totalGap(seats);
  const line = buildTimeline(w.shifts);
  const { total, rest } = capacityOf(w);
  const need = dept ? seats.reduce((n, s) => n + s.need, 0) : total;
  const filled = seats.reduce((n, s) => n + s.filled, 0);
  const leaving = w.staff.filter((p) => staffState(p, w.today) === "퇴사 예정" && (!dept || p.dept === dept)).length;
  const going = w.staff.filter((p) => { const t = plannedMove(p); return t && !p.lastDay && (!dept || p.dept === dept || t.to.dept === dept); }).length;
  const goal = swap ? placeName(w, swap.toDept ?? swap.staff.dept, swap.to) : "";
  const nameOf = (id: string) => shiftName(w.shifts, id);
  const matches = w.applicants.map((a) => statusOf(a, w));
  const coming = w.hires.filter((h) => !h.staffId && (!dept || h.dept === dept)).length;
  const tasks = Map.groupBy(tasksOf(w, role), (t) => t.group);

  const title = showAfter
    ? `옮기면 빈자리가 ${totalGap(countSeats(w, {}, dept))}명에서 ${gap}명으로 줄어듭니다`
    : gap ? `지금 ${dept ? `${deptName(w.departments, dept)} ` : ""}빈자리는 ${gap}명입니다` : `지금${dept ? ` ${deptName(w.departments, dept)}에` : ""}는 빈자리가 없습니다`.replace("지금는", "지금은");
  const tag = (id: string) => {
    if (!swap) return null;
    const leaves = id === swap.from && (!dept || dept === swap.staff.dept);
    const arrives = id === swap.to && (!dept || dept === (swap.toDept ?? swap.staff.dept));
    if (showAfter) return [arrives && `${swap.staff.name} 이동`, leaves && `${swap.applicant.name} 입사`].filter(Boolean).join(", ") || null;
    return leaves ? `${swap.staff.name}, ${swap.toDept ? goal : nameOf(swap.to)} 희망` : null;
  };

  return (
    <>
      <PageTitle
        title={title}
        actions={swap && (
          <Button tone="secondary" icon={showAfter ? Undo2 : Eye} onClick={() => { setAfter(!showAfter); if (dept !== swap.staff.dept || swap.toDept) setPicked(""); }}>
            {showAfter ? "미리보기 끝" : `${swap.staff.name} 님 이동 미리보기`}
          </Button>
        )}
      >
        {showAfter ? (
          <p>
            {deptName(w.departments, swap.staff.dept)} {shiftsWithHours(w.shifts, [swap.from])}에서 일하는 {swap.staff.name} 님이 {swap.toDept && `${deptName(w.departments, swap.toDept)} `}{shiftsWithHours(w.shifts, [swap.to])}로 옮기고, 비는 자리에 지원자 {swap.applicant.name} 님이 들어온 모습입니다.{" "}
            <strong className="font-semibold text-ink">미리보기일 뿐, 실제 배치는 바뀌지 않았습니다.</strong>
          </p>
        ) : <><p>
          정원 {need}명 중 {filled}명이 채워집니다. 퇴사 예정 {leaving}명, 입사 예정 {coming}명{going > 0 && `, 부서 이동 예정 ${going}명`}을 반영한 평일 기준입니다.</p><p>
          <Link href="/roster" className="mr-2 inline-block py-1 text-ink underline">근무표 보기</Link>{" "}
          <FindStaff className="mr-2 inline-block py-1 text-ink underline">근무자 찾기</FindStaff>{" "}
          <Link href="/postings" className="inline-block py-1 text-ink underline">공고 보기</Link>
        </p></>}
        {rest !== 0 && !showAfter && (
          <p className="text-signal">{rest > 0 ? `총원에서 ${rest}명은 아직 부서에 나누지 않아 빈자리에 세지 않았습니다.` : `부서별 정원의 합이 총원보다 ${-rest}명 많습니다.`} <Link href="/settings" className="text-ink underline">설정에서 맞추기</Link></p>
        )}
      </PageTitle>

      <ChoiceGroup
        label="부서 나누어 보기"
        options={[`전체 ${totalGap(countSeats(w, showAfter ? plan : {}))}`, ...byDept.map((x) => `${x.d.name} ${totalGap(x.seats)}`)]}
        value={[dept ? `${deptName(w.departments, dept)} ${gap}` : `전체 ${gap}`]}
        onPick={(l) => setPicked(byDept.find((x) => `${x.d.name} ${totalGap(x.seats)}` === l)?.d.id ?? "")}
      />
      <section aria-label={showAfter ? "옮긴 뒤 미리보기" : "시간대별 배치"} className={`-m-4 rounded-panel border-2 border-dashed p-4 transition-colors duration-300 ${showAfter ? "border-ink" : "border-transparent"}`}>
        <div aria-hidden className="hidden h-8 grid-cols-[56px_minmax(0,1fr)_132px] gap-x-5 text-note text-sub md:grid">
          <span />
          <span className="relative">
            {line.ticks.map((t, i) => (
              <span
                key={t.left}
                className={`absolute whitespace-nowrap ${i === line.ticks.length - 1 ? "-translate-x-full" : ""}`}
                style={{ left: `${t.left}%` }}
              >
                {t.label}
              </span>
            ))}
          </span>
          <span className="text-right">채워짐 / 평일 정원</span>
        </div>
        <ul>
          {seats.map(({ shift, need: quota, filled: have, gap: empty }, i) => {
            const person = tag(shift.id);
            // 전체를 볼 때는 어느 부서의 빈자리인지 글로 적고, 글이 들어갈 만큼 동그라미를 줄인다.
            const split = dept || person ? "" : byDept.flatMap((x) => { const g = x.seats[i].gap; return g ? [`${x.d.name} ${g}`] : []; }).join(", ");
            const dots = Math.min(empty, person ? 2 : dept ? 5 : 3);
            return (
              <li key={shift.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 border-t border-line py-3 md:h-20 md:grid-cols-[56px_minmax(0,1fr)_132px] md:py-0">
                <strong className="truncate text-[24px] font-bold" title={shift.name}>{shift.name}</strong>
                <div className="relative order-3 col-span-2 md:order-none md:col-span-1 md:self-stretch">
                  {line.ticks.map((t) => (
                    <span key={t.left} aria-hidden className="absolute inset-y-0 hidden w-px bg-line md:block" style={{ left: `${t.left}%` }} />
                  ))}
                  <div
                    className="grow-x flex min-h-12 items-center justify-between gap-2 rounded-item bg-fill px-4 py-2 md:absolute md:inset-y-3 md:left-(--left) md:w-(--width) md:py-0"
                    style={{ animationDelay: `${i * 0.08}s`, "--left": `${line.bars[i].left}%`, "--width": `${line.bars[i].width}%` } as React.CSSProperties}
                  >
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 overflow-hidden">
                      <span className="text-label font-medium whitespace-nowrap">{formatHours(shift)}</span>
                      {split && <span className="truncate text-note text-sub" title={split}>{split}</span>}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <AnimatePresence mode="popLayout">
                        {person && (
                          <motion.span
                            key={person} initial={{ opacity: 0, scale: 0.7, y: -16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }}
                            className="rounded-pill bg-ink px-3 py-1 text-note font-semibold whitespace-nowrap text-white"
                          >{person}</motion.span>
                        )}
                      </AnimatePresence>
                      {/* 몇 자리까지만 동그라미로 그리고, 정확한 수는 오른쪽 글로 알린다. */}
                      <AnimatePresence mode="popLayout">
                        {Array.from({ length: dots }, (_, n) => (
                          <motion.span
                            key={n} aria-hidden initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.35 + n * 0.07 }}
                            className="size-7 rounded-pill border-[1.5px] border-dashed border-signal bg-white"
                          />
                        ))}
                      </AnimatePresence>
                    </span>
                  </div>
                </div>
                <div className="text-right leading-[1.4]">
                  <span className="text-figure font-bold"><Roll value={have} /></span>
                  <span className="text-sub"> / {quota}</span>
                  <div className={`text-note font-medium whitespace-nowrap ${empty ? "text-signal" : "text-sub"}`}>
                    {empty ? <>빈자리 <Roll value={empty} />명</> : "빈자리 없음"}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-3">
        {swap ? <SwapCard swap={swap} from={placeName(w, swap.staff.dept, swap.from)} to={goal} /> : (
          <section className="rounded-panel bg-fill p-7">
            <h2 className="text-title font-bold">지금 결정할 자리 조정이 없습니다</h2>
          </section>
        )}
        <section>
          <SectionTitle icon={Users} className="pb-2">지원자 {w.applicants.length}명</SectionTitle>
          {PEOPLE_STATUSES.map((s) => {
            const count = matches.filter((m) => m === s).length;
            return count > 0 && <CountRow key={s} href={`/people?status=${encodeURIComponent(s)}`} label={s} count={count} />;
          })}
        </section>
        <section>
          <SectionTitle icon={ListTodo} className="pb-2">오늘 할 일</SectionTitle>
          {[...tasks].map(([group, list]) => <CountRow key={group} href={list.length === 1 ? list[0].href : "/today"} label={group} count={list.length} signal />)}
          {!tasks.size && <p className="text-sub">지금 챙길 일이 없습니다.</p>}
        </section>
      </div>
    </>
  );
}

function SwapCard({ swap, from, to }: { swap: NonNullable<ReturnType<typeof nextSwap>>; from: string; to: string }) {
  const { applicant, staff, status } = swap;
  const [title, text, action] =
    status === "동의"
      ? [`${staff.name} 님이 ${to}로 옮기는 데 동의했습니다`, `승인하면 ${applicant.name} 님을 ${from}에 맞출 수 있습니다.`, "승인하러 가기"]
      : status === "상담 원함"
        ? [`${staff.name} 님이 먼저 이야기하고 싶어 합니다`, "통화한 뒤 다시 물어보거나 다른 방법을 고를 수 있습니다.", "내용 보기"]
        : status === "묻는 중"
          ? [`${staff.name} 님의 답을 기다리고 있습니다`, `동의하면 ${applicant.name} 님이 ${from}에 들어갈 수 있습니다.`, "진행 상황 보기"]
          : [`${staff.name} 님이 ${to}로 옮기면 ${applicant.name} 님이 ${from}에 들어갈 수 있습니다`, `${staff.name} 님의 동의와 관리자 승인이 있어야 시작합니다.`, "내용 보기"];
  return (
    <section className="flex flex-col justify-between gap-4 rounded-panel bg-ink p-7 text-white">
      <div className="flex flex-col gap-2">
        <h2 className="text-title font-bold">{title}</h2>
        <p className="text-label text-on-ink-sub">{text}</p>
      </div>
      <div><ButtonLink tone="inverse" icon={ArrowRight} href={`/match/${applicant.id}`}>{action}</ButtonLink></div>
    </section>
  );
}
