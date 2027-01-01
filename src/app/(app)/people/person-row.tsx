"use client";

import { CELLS } from "@/components/column-head";
import { CalendarClock, Clock, Ellipsis, Trash2, X } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { ActButton } from "@/components/act-button";
import { Button } from "@/components/button";
import { tie } from "@/components/tie";
import { MoreMenu } from "@/components/more-menu";
import { formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { nextStep, type Mode } from "@/domain/next-step";
import { shiftNames } from "@/domain/shift-name";
import { usePhone } from "@/state/use-phone";
import type { statusOf } from "@/domain/today";
import type { Applicant, Workplace } from "@/domain/types";

type Props = {
  a: Applicant; status: ReturnType<typeof statusOf>; w: Workplace;
  on: boolean; can: boolean; removable: boolean; onPick: (id: string) => void; onAct: (id: string, mode: Mode) => void;
};

/** 표 머리글과 한 줄이 함께 쓰는 칸 너비 */
export const PERSON_COLUMNS = "xl:grid-cols-[28px_72px_116px_84px_64px_64px_92px_minmax(0,1fr)_288px]";

/** 지원자 목록의 한 줄. 넘겨받은 값이 그대로면 다시 그리지 않는다. */
export const PersonRow = memo(function PersonRow({ a, status, w, on, can, removable, onPick, onAct }: Props) {
  const phone = usePhone();
  const next = nextStep(a, w);
  const small = "min-h-11 px-4 text-label whitespace-nowrap";
  const act = (mode: Mode) => onAct(a.id, mode);
  const proposing = next.action && "mode" in next.action && next.action.mode === "면접";
  const undecided = can && !a.outcome && !a.request;
  const dept = a.erased ? "" : deptName(w.departments, a.dept);
  const facts = a.answers && {
    shifts: shiftNames(w.shifts, a.answers.shifts),
    weekend: a.answers.weekend ?? "확인 필요",
    start: !a.answers.canStartOn ? "확인 필요" : a.answers.canStartOn <= w.today ? "바로" : formatDay(a.answers.canStartOn),
  };
  const cell = "hidden text-label xl:block";
  return (
    <li className={`grid grid-cols-[28px_minmax(0,1fr)] items-center max-sm:grid-cols-[28px_minmax(0,1fr)_auto] max-sm:gap-y-0.5 max-sm:py-2 gap-x-3 gap-y-1 border-b border-line py-3 row-hover ${CELLS.xl} lg:grid-cols-[28px_minmax(0,1fr)_auto] xl:gap-x-3.5 xl:py-2 ${PERSON_COLUMNS} ${on ? "before:opacity-100" : ""}`}>
      {can ? <input type="checkbox" aria-label={`${a.name} 님 선택`} checked={on} onChange={() => onPick(a.id)} /> : <span />}
      <Link href={`/people/${a.id}`} className="flex min-h-11 items-center gap-2 font-semibold hover:underline xl:justify-center">{a.name}<span className="text-label font-normal text-sub xl:hidden whitespace-nowrap">{status}</span></Link>
      <span className={cell}>{status}{a.pastId && <span className="block text-note text-sub">전에도 지원함</span>}</span>
      <span className={cell}>{dept}</span>
      {facts
        ? <><span className={cell}>{facts.shifts}</span><span className={cell}>{facts.weekend}</span><span className={cell}>{facts.start}</span></>
        : <span className={`${cell} col-span-3 truncate text-sub`} title={a.note}>{a.erased ? "" : a.note || "아직 답이 없습니다"}</span>}
      {!a.erased && <span className="col-start-2 text-label text-sub max-sm:col-[2/4] xl:hidden">{[dept, ...(facts ? [facts.shifts, `주말 ${facts.weekend}`, facts.start === "확인 필요" ? "시작일 확인 필요" : facts.start === "바로" ? "바로 시작" : `${facts.start}부터`] : [a.note || "적은 내용 없음"])].map((x, i, all) => <span key={i} className={facts ? "inline-block pr-1" : ""}>{x}{i < all.length - 1 && ", "}</span>)}</span>}
      <span className={`col-start-2 text-label max-sm:self-center xl:col-start-auto ${next.signal ? "text-signal" : ""}`}>{tie(next.text)}</span>
      <span className="col-start-2 flex flex-wrap items-center gap-1.5 pt-1 max-sm:contents lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:flex-nowrap lg:justify-end lg:pt-0 xl:col-start-auto xl:row-span-1 xl:row-start-auto">
        {next.action && <ActButton action={next.action} tone={on ? "onFill" : "secondary"} onMode={act} className={`${small} max-sm:col-start-3 max-sm:row-start-3`} />}
        {undecided && !a.interview && !a.later && !proposing && <Button tone={on ? "onFill" : "secondary"} icon={CalendarClock} className={`${small} max-sm:hidden`} onClick={() => act("면접")}>면접 제안</Button>}
        {(undecided || removable) && (
          <span className="max-sm:col-start-3 max-sm:row-start-1 max-sm:-mr-3 max-sm:justify-self-end"><MoreMenu label={`${a.name} 님 더 보기`} icon={Ellipsis} items={[
            ...(phone && undecided && !a.interview && !a.later && !proposing ? [{ icon: CalendarClock, text: "면접 제안", run: () => act("면접") }] : []),
            ...(undecided ? [{ icon: Clock, text: "보류", run: () => act("보류") }, { icon: X, text: "불합격", run: () => act("불합격") }] : []),
            ...(removable ? [{ icon: Trash2, text: "삭제", apart: undecided, run: () => act("삭제") }] : []),
          ]} /></span>
        )}
      </span>
    </li>
  );
});
