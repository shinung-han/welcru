"use client";

import { FileSpreadsheet, GitCompareArrows, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { formatDay } from "@/domain/dates";
import { matchApplicant, unclearItems, type Match } from "@/domain/matching";
import { nextStep } from "@/domain/next-step";
import { shiftNames, shiftsWithHours } from "@/domain/shift-name";
import type { Applicant } from "@/domain/types";
import { isConfirmed } from "@/domain/report";
import { downloadSheet } from "@/state/download";
import { useWorkplace } from "@/state/store";
import { FILTERS, type Filter } from "./filters";

type Row = { a: Applicant; status: Match["status"] };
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

  const rows = w.applicants
    .filter((a) => !posting || a.postingId === posting)
    .map((a) => ({ a, status: matchApplicant(a, w).status }));
  const count = (f: Filter) => rows.filter((r) => passes(r, f)).length;
  const shown = rows.filter(
    (r) => passes(r, filter) && r.a.name.includes(query.trim()) && (!shift || r.a.answers?.shifts.includes(shift)),
  );
  const waiting = rows.filter((r) => !isConfirmed(r.a)).length;
  const labels = new Map(FILTERS.filter((f) => f === "전체" || f === filter || count(f) > 0).map((f) => [`${f} ${count(f)}`, f]));
  const columns = "grid grid-cols-[88px_140px_minmax(100px,0.8fr)_minmax(90px,0.7fr)_minmax(100px,0.8fr)_minmax(180px,1.5fr)] items-center gap-3.5";
  const askable = w.postings.filter((p) => !p.result);

  const download = () => downloadSheet(`지원자-${w.today}`, ["이름", "연락처", "상태", "가능한 시간대", "주말", "시작 가능일", "다음 할 일"], shown.map(({ a, status }) => [
    a.name, a.phone, status, a.answers ? shiftNames(w.shifts, a.answers.shifts) : "", a.answers?.weekend ?? "", a.answers?.canStartOn ?? "", nextStep(a, w).text,
  ]));

  return (
    <>
      <PageTitle
        title={rows.length ? `지원자 ${rows.length}명 중 ${rows.length - waiting}명의 조건을 확인했습니다` : "아직 지원자가 없습니다"}
        actions={<><ButtonLink tone="secondary" icon={GitCompareArrows} href="/compare">비교</ButtonLink><Button tone="secondary" icon={FileSpreadsheet} onClick={download}>엑셀로 받기</Button><ButtonLink icon={UserPlus} href="/people/add">지원자 추가</ButtonLink></>}
      >
        {rows.length > 0 && `${waiting ? `나머지 ${waiting}명은 답을 기다리고 있습니다. ` : ""}${count("다시 온 지원자")}명은 전에도 지원했습니다.`}
      </PageTitle>
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap gap-2.5">
          <input type="search" aria-label="지원자 이름으로 찾기" placeholder="이름으로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputLook} flex-[1_1_240px]`} />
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
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[820px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>이름</span><span>상태</span><span>가능한 시간대</span><span>주말</span><span>시작 가능일</span><span>다음 할 일</span>
          </div>
          <ul>
            {shown.map(({ a, status }) => {
              const next = nextStep(a, w);
              const cell = (value: string | null | undefined) =>
                !a.answers ? <span className="text-sub">{a.erased ? "" : "미확인"}</span> : value ?? <span className="text-signal">확인 필요</span>;
              return (
                <li key={a.id} className="border-b border-line">
                  <Link href={status === "자리 조정 필요" && !a.interview ? `/match/${a.id}` : `/people/${a.id}`} className={`${columns} min-h-[60px] py-1 transition-colors hover:bg-hover`}>
                    <strong className="font-semibold">{a.name}</strong>
                    <span>
                      {status}
                      {a.pastId && <span className="block text-note text-sub">전에도 지원함</span>}
                    </span>
                    <span>{cell(a.answers && shiftNames(w.shifts, a.answers.shifts))}</span>
                    <span>{cell(a.answers?.weekend)}</span>
                    <span>{cell(a.answers?.canStartOn && (a.answers.canStartOn <= w.today ? "바로 가능" : formatDay(a.answers.canStartOn)))}</span>
                    <span className={next.signal ? "text-signal" : ""}>{next.text}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p aria-live="polite" className="text-sub">
        {shown.length ? `${shown.length}명을 보고 있습니다.` : "조건에 맞는 지원자가 없습니다."}
      </p>
    </>
  );
}
