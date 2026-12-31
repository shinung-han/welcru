"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { Roll } from "@/components/roll";
import { missingItems, totalScore } from "@/domain/interview";
import { countSeats } from "@/domain/seats";
import { shiftNames, shiftsWithHours } from "@/domain/shift-name";
import { REVIEW_ITEMS, type ReviewItem } from "@/domain/types";
import { useWorkplace } from "@/state/store";

const SORTS = ["면접 본 순서", "합계 높은 순"] as const;

export function CompareView({ start }: { start?: string }) {
  const w = useWorkplace();
  const people = w.applicants.filter((a) => a.review && !a.erased && (!a.outcome || a.outcome.result === "보류"));
  const shifts = w.shifts.filter((s) => people.some((a) => a.answers?.shifts.includes(s.id)));
  const [shiftId, setShift] = useState(start);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("면접 본 순서");
  const [cell, setCell] = useState<{ id: string; k: ReviewItem } | null>(null);
  const shift = shifts.find((s) => s.id === shiftId) ?? shifts[0];
  const back = { href: "/people", label: "지원자" };
  if (!shift) return <PageTitle back={back} title="아직 비교할 지원자가 없습니다">면접 메모와 점수를 적은 지원자가 여기에 나옵니다.</PageTitle>;

  const list = people
    .filter((a) => a.answers?.shifts.includes(shift.id))
    .sort((a, b) => sort === "합계 높은 순" ? totalScore(b.review!) - totalScore(a.review!) : `${a.interview?.on}${a.interview?.at}`.localeCompare(`${b.interview?.on}${b.interview?.at}`));
  const cur = list.find((a) => a.id === cell?.id) ?? list[0];
  const k = cell?.k ?? REVIEW_ITEMS[0];
  const now = cur.review!.scores[k];
  const gap = countSeats(w).find((s) => s.shift.id === shift.id)!.gap;
  const columns = "grid min-w-[760px] grid-cols-[150px_repeat(5,minmax(84px,1fr))_84px] items-center gap-2";
  return (
    <>
      <PageTitle back={back} title={`${shiftsWithHours(w.shifts, [shift.id])}에 지원한 ${list.length}명을 나란히 봅니다`}
        actions={shifts.length > 1 && <ChoiceGroup label="시간대" options={shifts.map((s) => s.name)} value={[shift.name]} onPick={(n) => { setShift(shifts.find((s) => s.name === n)!.id); setCell(null); }} />}>
        {gap ? `빈자리는 ${gap}명입니다.` : "지금은 빈자리가 없습니다."} 점수를 누르면 그렇게 준 이유가 나옵니다.
      </PageTitle>
      <ChoiceGroup label="순서" options={SORTS} value={[sort]} onPick={setSort} />
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className={`${columns} border-b border-line pb-2.5 text-center text-note text-sub`}><span className="text-left">이름</span>{REVIEW_ITEMS.map((x) => <span key={x}>{x}</span>)}<span>합계</span></div>
        <ul>
          {list.map((a) => {
            const miss = missingItems(a.review).length;
            return (
              <motion.li key={a.id} layout="position" className={`${columns} min-h-[76px] border-b border-line bg-white`}>
                <span>
                  <Link href={`/people/${a.id}`} className="flex min-h-8 items-center font-semibold hover:underline">{a.name}</Link>
                  <span className="block text-note text-sub">{shiftNames(w.shifts, a.answers!.shifts)}, 주말 {a.answers!.weekend ?? "미확인"}{a.outcome && `, ${a.outcome.result}`}</span>
                </span>
                {REVIEW_ITEMS.map((x) => {
                  const { score } = a.review!.scores[x];
                  const on = cur.id === a.id && x === k;
                  return (
                    <button key={x} type="button" aria-pressed={on} aria-label={`${a.name} ${x} ${score ? `${score}점` : "묻지 않음"}`} onClick={() => setCell({ id: a.id, k: x })}
                      className={`press min-h-14 rounded-item ${on ? "bg-ink text-white" : "hover:bg-hover"} ${score ? "text-figure font-semibold" : `text-note ${on ? "" : "text-signal"}`}`}>{score ?? "묻지 않음"}</button>
                  );
                })}
                <span className="text-center"><strong className="text-figure font-bold"><Roll value={totalScore(a.review!)} /></strong>{miss > 0 && <span className="block text-note text-signal">{miss}개 빠짐</span>}</span>
              </motion.li>
            );
          })}
        </ul>
      </div>
      {/* 상자는 그대로 두고 글만 바꾼다. 상자까지 바꾸면 화면이 열리는 움직임과 겹쳐 튄다. */}
      <section aria-live="polite" className="flex min-h-[132px] flex-wrap items-center justify-between gap-5 rounded-panel bg-fill px-7 py-6">
        <motion.div key={`${cur.id}${k}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className="min-w-0 flex-[1_1_320px]">
          <h2 className="text-section font-bold">{cur.name} 님, {k}{now.score ? ` ${now.score}점` : ""}</h2>
          <p>{now.score ? now.why || "이유를 적지 않았습니다." : "면접에서 묻지 못했습니다."}</p>
          <p className="text-note text-sub">{now.score ? `${cur.review!.by}이 면접 메모에서 적음` : "통화로 물어본 뒤 점수를 적을 수 있습니다"}</p>
        </motion.div>
        <ButtonLink tone="inverse" href={`/review/${cur.id}`}>{cur.name} 님 결정하기</ButtonLink>
      </section>
      <p className="text-note text-sub">점수는 면접관이 직접 적습니다. AI는 점수를 매기거나 누구를 뽑으라고 권하지 않고, 합계가 높다고 자동으로 합격하지 않습니다.</p>
    </>
  );
}
