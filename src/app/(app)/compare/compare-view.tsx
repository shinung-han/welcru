"use client";

import { ClipboardCheck, Clock, PenLine, Users, X } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { ActDialog } from "@/components/act-dialog";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { Roll } from "@/components/roll";
import { inputLook } from "@/components/text-field";
import { formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { missingItems, totalScore } from "@/domain/interview";
import type { Mode } from "@/domain/next-step";
import { countSeats } from "@/domain/seats";
import { shiftNames, shiftsWithHours } from "@/domain/shift-name";
import { REVIEW_ITEMS, type ReviewItem } from "@/domain/types";
import { useWorkplace } from "@/state/store";
import { Guide } from "@/components/guide";

const SORTS = ["면접 본 순서", "합계 높은 순"] as const;

export function CompareView({ start }: { start?: string }) {
  const w = useWorkplace();
  const [dept, setDept] = useState("");
  const all = w.applicants.filter((a) => a.review && !a.erased && (!a.outcome || a.outcome.result === "보류"));
  const depts = w.departments.filter((d) => all.some((a) => a.dept === d.id));
  const deptId = depts.some((d) => d.id === dept) ? dept : "";
  // 부서를 정하지 않은 사람은 어느 부서에서든 함께 본다.
  const people = all.filter((a) => !deptId || !a.dept || a.dept === deptId);
  const shifts = w.shifts.filter((s) => people.some((a) => a.answers?.shifts.includes(s.id)));
  const [shiftId, setShift] = useState(start);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("면접 본 순서");
  const [cell, setCell] = useState<{ id: string; k: ReviewItem } | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const shift = shifts.find((s) => s.id === shiftId) ?? shifts[0];
  const back = { href: "/people", label: "지원자" };
  if (!shift) return <PageTitle back={back} title="아직 비교할 지원자가 없습니다">면접 메모와 점수를 적은 지원자가 여기에 나옵니다.</PageTitle>;

  const list = people
    .filter((a) => a.answers?.shifts.includes(shift.id))
    .sort((a, b) => sort === "합계 높은 순" ? totalScore(b.review!) - totalScore(a.review!) : `${a.interview?.on}${a.interview?.at}`.localeCompare(`${b.interview?.on}${b.interview?.at}`));
  const cur = list.find((a) => a.id === cell?.id) ?? list[0];
  const k = cell?.k ?? REVIEW_ITEMS[0];
  const gap = countSeats(w, {}, deptId || undefined).find((s) => s.shift.id === shift.id)!.gap;
  const now = cur.review!.scores;
  const columns = "grid min-w-[620px] grid-cols-[minmax(132px,1.6fr)_repeat(5,minmax(74px,1fr))_64px] items-center gap-1";
  const pick = (id: string, item = k) => setCell({ id, k: item });
  return (
    <>
      <PageTitle back={back} title={`${deptId ? `${deptName(w.departments, deptId)} ` : ""}${shiftsWithHours(w.shifts, [shift.id])}에 지원한 ${list.length}명을 나란히 봅니다`}
        actions={shifts.length > 1 && <ChoiceGroup label="시간대" options={shifts.map((s) => s.name)} value={[shift.name]} onPick={(n) => { setShift(shifts.find((s) => s.name === n)!.id); setCell(null); }} />}>
        {gap ? `빈자리는 ${gap}명입니다.` : "지금은 빈자리가 없습니다."} 사람이나 점수를 누르면 그렇게 준 이유를 함께 보고 결정할 수 있습니다.
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_372px]">
        <section className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="부서" value={deptId} onChange={(e) => { setDept(e.target.value); setCell(null); }} className={inputLook}>
              <option value="">모든 부서</option>
              {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <ChoiceGroup label="순서" options={SORTS} value={[sort]} onPick={setSort} />
          </div>
          <div className="relative overflow-x-auto overflow-y-hidden overscroll-x-contain">
            <div className={`${columns} border-b border-line pb-2.5 text-center text-note text-sub`}><span className="pl-3 text-left">이름</span>{REVIEW_ITEMS.map((x) => <span key={x}>{x}</span>)}<span>합계</span></div>
            <ul>
              {list.map((a) => {
                const miss = missingItems(a.review).length;
                const mine = cur.id === a.id;
                return (
                  <motion.li key={a.id} layout="position" className={`${columns} min-h-[72px] border-b border-line transition-colors ${mine ? "bg-fill" : "bg-white"}`}>
                    <button type="button" aria-pressed={mine} onClick={() => pick(a.id)} className="group min-h-[60px] pl-3 text-left -outline-offset-2">
                      <strong className="block font-semibold group-hover:underline">{a.name}</strong>
                      <span className="block text-note text-sub">{deptName(w.departments, a.dept)}, {shiftNames(w.shifts, a.answers!.shifts)}, 주말 {a.answers!.weekend ?? "미확인"}{a.outcome && `, ${a.outcome.result}`}</span>
                    </button>
                    {REVIEW_ITEMS.map((x) => {
                      const { score } = a.review!.scores[x];
                      const on = mine && x === k;
                      return (
                        <button key={x} type="button" aria-pressed={on} aria-label={`${a.name} ${x} ${score ? `${score}점` : "묻지 않음"}`} onClick={() => pick(a.id, x)}
                          className={`press min-h-12 rounded-item -outline-offset-2 ${on ? "bg-ink text-white outline-white" : mine ? "hover:bg-line" : "hover:bg-hover"} ${score ? "text-figure font-semibold" : `text-note ${on ? "" : "text-signal"}`}`}>{score ?? "안 물음"}</button>
                      );
                    })}
                    <span className="text-center"><strong className="text-figure font-bold"><Roll value={totalScore(a.review!)} /></strong>{miss > 0 && <span className="block text-note text-signal">{miss}개 빠짐</span>}</span>
                  </motion.li>
                );
              })}
            </ul>
          </div>
          <Guide fold="점수는 이렇게 씁니다" items={[
            { icon: PenLine, text: "점수는 면접관이 직접 적습니다. AI는 점수를 매기거나 누구를 뽑으라고 권하지 않습니다." },
            { icon: Users, text: "합계가 높다고 저절로 합격하지 않습니다. 결정은 사람이 합니다." },
          ]} />
        </section>
        {/* 상자는 그대로 두고 글만 바꾼다. 상자까지 바꾸면 화면이 열리는 움직임과 겹쳐 튄다. */}
        <section aria-live="polite" className="flex flex-col gap-4 rounded-panel border border-line px-6 pt-4 pb-5 lg:sticky lg:top-24">
          <motion.div key={cur.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className="flex flex-col gap-3">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-title font-bold">{cur.name} 님</h2>
                <Link href={`/people/${cur.id}`} className="flex min-h-11 items-center text-label underline">자세히 보기</Link>
              </div>
              <p className="text-label text-sub">{[deptName(w.departments, cur.dept), shiftNames(w.shifts, cur.answers!.shifts), `주말 ${cur.answers!.weekend ?? "미확인"}`, cur.answers!.canStartOn && (cur.answers!.canStartOn <= w.today ? "바로 시작" : `${formatDay(cur.answers!.canStartOn)}부터`)].filter(Boolean).join(", ")}</p>
            </div>
            <dl className="-mx-3 flex flex-col">
              {REVIEW_ITEMS.map((x) => (
                <div key={x} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-item px-3 py-2 transition-colors ${x === k ? "bg-fill" : ""}`}>
                  <dt className="text-label font-semibold">{x}</dt>
                  <dd className={`text-label font-semibold ${now[x].score ? "" : "text-signal"}`}>{now[x].score ? `${now[x].score}점` : "안 물음"}</dd>
                  <dd className="col-span-2 text-label text-sub">{now[x].score ? now[x].why || "이유를 적지 않았습니다." : "통화로 물어본 뒤 적을 수 있습니다."}</dd>
                </div>
              ))}
            </dl>
          </motion.div>
          <div className="flex flex-col gap-2">
            <ButtonLink icon={ClipboardCheck} href={`/review/${cur.id}`} className="w-full">{cur.request ? "의견 보기" : "결정"}</ButtonLink>
            {!cur.outcome && !cur.request && (
              <div className="grid grid-cols-2 gap-2">
                <Button tone="secondary" icon={Clock} onClick={() => setMode("보류")}>보류</Button>
                <Button tone="secondary" icon={X} onClick={() => setMode("불합격")}>불합격</Button>
              </div>
            )}
          </div>
        </section>
      </div>
      {mode && <ActDialog ids={[cur.id]} mode={mode} onClose={() => setMode(null)} />}
    </>
  );
}
