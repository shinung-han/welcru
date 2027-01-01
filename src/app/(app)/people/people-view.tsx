"use client";

import { CalendarClock, Clock, FileSpreadsheet, GitCompareArrows, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActButton } from "@/components/act-button";
import { ActDialog } from "@/components/act-dialog";
import { Button, ButtonLink } from "@/components/button";
import { CheckBox } from "@/components/check-box";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { unclearItems } from "@/domain/matching";
import { nextStep, type Mode } from "@/domain/next-step";
import { shiftNames, shiftsWithHours } from "@/domain/shift-name";
import { statusOf } from "@/domain/today";
import type { Applicant } from "@/domain/types";
import { isConfirmed } from "@/domain/report";
import { downloadSheet } from "@/state/download";
import { useWorkplace } from "@/state/store";
import { FILTERS, type Filter } from "./filters";
import { iconOf } from "@/components/label-icons";

/** 지원 부서를 정하지 않은 사람만 보는 값 */
const NO_DEPT = "none";
type Row = { a: Applicant; status: ReturnType<typeof statusOf> };
/** 아직 결과를 정하지 않은 사람만 고를 수 있다. */
const selectable = (a: Applicant) => !a.outcome && !a.erased;
const passes = ({ a, status }: Row, f: Filter) =>
  f === "전체" || f === status ||
  (f === "다시 온 지원자" && a.pastId !== undefined) ||
  (f === "확인할 답 있음" && unclearItems(a).length > 0);

export function PeopleView({ start, startPosting }: { start: Filter; startPosting: string }) {
  const w = useWorkplace();
  const [filter, setFilter] = useState(start);
  const [posting, setPosting] = useState(startPosting);
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState("");
  const [dept, setDept] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [acting, setActing] = useState<{ ids: string[]; mode: Mode } | null>(null);

  const rows = w.applicants
    .filter((a) => !posting || a.postingId === posting)
    .map((a) => ({ a, status: statusOf(a, w) }));
  const count = (f: Filter) => rows.filter((r) => passes(r, f)).length;
  const shown = rows.filter(
    (r) => passes(r, filter) && r.a.name.includes(query.trim()) && (!shift || r.a.answers?.shifts.includes(shift)) && (!dept || (dept === NO_DEPT ? !r.a.dept && !r.a.erased : r.a.dept === dept)),
  );
  const waiting = rows.filter((r) => !isConfirmed(r.a)).length;
  const labels = new Map(FILTERS.filter((f) => f === "전체" || f === filter || count(f) > 0).map((f) => [`${f} ${count(f)}`, f]));
  const able = shown.filter((r) => selectable(r.a)).map((r) => r.a.id);
  // 찾기로 가려진 사람은 고른 사람에서 뺀다.
  const going = picked.filter((x) => able.includes(x));
  const askable = w.postings.filter((p) => !p.result);

  const download = () => downloadSheet(`지원자-${w.today}`, ["이름", "연락처", "지원 부서", "상태", "가능한 시간대", "주말", "시작 가능일", "다음 할 일"], shown.map(({ a, status }) => [
    a.name, a.phone, a.erased ? "" : deptName(w.departments, a.dept), status, a.answers ? shiftNames(w.shifts, a.answers.shifts) : "", a.answers?.weekend ?? "", a.answers?.canStartOn ?? "", nextStep(a, w).text,
  ]));

  return (
    <>
      <PageTitle
        title={rows.length ? `지원자 ${rows.length}명 중 ${rows.length - waiting}명의 조건을 확인했습니다` : "아직 지원자가 없습니다"}
        actions={<><ButtonLink tone="secondary" icon={GitCompareArrows} href="/compare">비교</ButtonLink><Button tone="secondary" icon={FileSpreadsheet} onClick={download}>엑셀</Button><ButtonLink icon={UserPlus} href="/people/add">지원자 추가</ButtonLink></>}
      >
        {rows.length > 0 && `${waiting ? `나머지 ${waiting}명은 아직 조건을 모릅니다. ` : ""}${count("다시 온 지원자")}명은 전에도 지원했습니다. 여러 명을 골라 한꺼번에 처리할 수 있습니다.`}
      </PageTitle>
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap gap-2.5">
          <input type="search" aria-label="지원자 이름으로 찾기" placeholder="이름으로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputLook} flex-[1_1_240px]`} />
          <select aria-label="지원 부서" value={dept} onChange={(e) => setDept(e.target.value)} className={inputLook}>
            <option value="">모든 부서</option>
            {w.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            <option value={NO_DEPT}>부서 미정</option>
          </select>
          <select aria-label="가능한 시간대" value={shift} onChange={(e) => setShift(e.target.value)} className={inputLook}>
            <option value="">모든 시간대</option>
            {w.shifts.map((s) => <option key={s.id} value={s.id}>{shiftsWithHours(w.shifts, [s.id])}</option>)}
          </select>
          {askable.length > 1 && (
            <select aria-label="공고" value={posting} onChange={(e) => setPosting(e.target.value)} className={inputLook}>
              <option value="">모든 공고</option>
              {askable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
        <ChoiceGroup
          label="지원자 나누어 보기"
          options={[...labels.keys()]}
          value={[`${filter} ${count(filter)}`]}
          onPick={(l) => setFilter(labels.get(l)!)}
        />
      </div>
      <div>
        <div className="flex min-h-11 items-center gap-4 border-b border-line pb-1 text-note text-sub">
          <CheckBox checked={able.length > 0 && going.length === able.length} some={going.length > 0} disabled={!able.length} onChange={(on) => setPicked(on ? able : [])}>{able.length ? `전체 선택 (${able.length}명)` : "선택할 수 있는 사람이 없습니다"}</CheckBox>
        </div>
        <ul>
          {shown.map(({ a, status }) => {
            const next = nextStep(a, w);
            const can = selectable(a);
            const on = picked.includes(a.id);
            const small = "min-h-11 px-4 text-label";
            const act = (mode: Mode) => setActing({ ids: [a.id], mode });
            const proposing = next.action && "mode" in next.action && next.action.mode === "면접";
            const facts = a.erased ? [] : !a.answers ? [deptName(w.departments, a.dept), a.note || "적은 내용 없음"] : [
              deptName(w.departments, a.dept),
              shiftNames(w.shifts, a.answers.shifts),
              a.answers.weekend ? `주말 ${a.answers.weekend}` : "주말 확인 필요",
              a.answers.canStartOn ? (a.answers.canStartOn <= w.today ? "바로 시작" : `${formatDay(a.answers.canStartOn)}부터`) : "시작일 확인 필요",
            ];
            return (
              <li key={a.id} className={`grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-line py-3 row-hover lg:grid-cols-[28px_minmax(0,1fr)_auto] xl:grid-cols-[28px_76px_116px_minmax(0,1.1fr)_minmax(0,1fr)_356px] xl:gap-x-4 xl:py-2 ${on ? "before:opacity-100" : ""}`}>
                {can ? <input type="checkbox" aria-label={`${a.name} 님 선택`} checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== a.id) : [...picked, a.id])} /> : <span />}
                <Link href={`/people/${a.id}`} className="flex min-h-11 items-center gap-2 font-semibold hover:underline">{a.name}<span className="text-label font-normal text-sub xl:hidden">{status}</span></Link>
                <span className="hidden text-label xl:block">{status}{a.pastId && <span className="block text-note text-sub">전에도 지원함</span>}</span>
                <span className="col-start-2 text-label text-sub xl:col-start-auto">{facts.join(", ")}</span>
                <span className={`col-start-2 text-label xl:col-start-auto ${next.signal ? "text-signal" : ""}`}>{next.text}</span>
                <span className="col-start-2 flex flex-wrap gap-1.5 lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:justify-end xl:col-start-auto xl:row-span-1 xl:row-start-auto">
                  {next.action && <ActButton action={next.action} tone={on ? "inverse" : "secondary"} onMode={act} className={small} />}
                  {can && !a.interview && !a.later && !a.request && !proposing && <Button tone={on ? "inverse" : "secondary"} icon={CalendarClock} className={small} onClick={() => act("면접")}>면접 제안</Button>}
                  {can && !a.request && (["보류", "불합격"] as const).map((m) => (
                    <button key={m} type="button" aria-label={`${a.name} 님 ${m}`} onClick={() => act(m)} className="press flex min-h-11 items-center gap-1 rounded-pill border border-line bg-white px-3 text-label font-medium hover:border-ink">{m === "보류" ? <Clock aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}{m}</button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {going.length > 0 && (
        <div role="region" aria-label="고른 지원자 처리" className="slide-in sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-panel bg-ink px-5 py-4 text-white sm:px-6">
          <strong className="pr-2 font-semibold">{going.length}명 선택</strong>
          {([["질문", "질문 문자"], ["면접", "면접 제안"], ["보류", "보류"], ["불합격", "불합격"]] as const).map(([mode, label]) => (
            <Button key={mode} tone="inverse" icon={iconOf(label)} className="min-h-11 px-4 text-label" onClick={() => setActing({ ids: going, mode })}>{label}</Button>
          ))}
          <button type="button" onClick={() => setPicked([])} className="min-h-11 px-3 text-label text-on-ink-sub underline">선택 취소</button>
        </div>
      )}
      {acting && <ActDialog ids={acting.ids} mode={acting.mode} onClose={() => setActing(null)} onDone={() => setPicked([])} />}
      <p aria-live="polite" className="text-sub">
        {shown.length ? `${shown.length}명을 보고 있습니다.` : "조건에 맞는 지원자가 없습니다."}
      </p>
    </>
  );
}
