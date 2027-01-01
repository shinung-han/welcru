"use client";

import { usePhone } from "@/state/use-phone";
import { Appear } from "@/components/appear";
import { NoResult } from "@/components/no-result";
import { ColumnHead } from "@/components/column-head";
import { Download, Ellipsis, GitCompareArrows, UserPlus } from "lucide-react";
import { useCallback, useDeferredValue, useState } from "react";
import { ActDialog, fits } from "@/components/act-dialog";
import { Button, ButtonLink } from "@/components/button";
import { CheckBox } from "@/components/check-box";
import { MoreMenu } from "@/components/more-menu";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { comparable } from "@/domain/compare";
import { deptName } from "@/domain/department";
import { unclearItems } from "@/domain/matching";
import { nextStep, type Mode } from "@/domain/next-step";
import { shiftNames } from "@/domain/shift-name";
import { PEOPLE_STATUSES, statusOf } from "@/domain/today";
import type { Applicant } from "@/domain/types";
import { isConfirmed } from "@/domain/report";
import { downloadSheet } from "@/state/download";
import { useWorkplace } from "@/state/store";
import { PERSON_COLUMNS, PersonRow } from "./person-row";
import type { Filter } from "./filters";
import { iconOf } from "@/components/label-icons";
import { DeptOptions, ShiftOptions } from "@/components/options";
import { canRemove } from "@/state/actions";

/** 지원 부서를 정하지 않은 사람만 보는 값 */
const NO_DEPT = "none";
type Row = { a: Applicant; status: ReturnType<typeof statusOf> };
/** 정보를 지운 사람만 빼고 모두 고를 수 있다. 할 수 없는 일은 창에서 빼고 알린다. */
const selectable = (a: Applicant) => !a.erased;
const EXTRA_FILTERS = ["확인할 답 있음", "다시 온 지원자"] as const;
const passes = ({ a, status }: Row, f: Filter) =>
  f === "전체" || f === status ||
  (f === "다시 온 지원자" && a.pastId !== undefined) ||
  (f === "확인할 답 있음" && unclearItems(a).length > 0);

export function PeopleView({ start, startPosting }: { start: Filter; startPosting: string }) {
  const w = useWorkplace();
  const phone = usePhone();
  const [filter, setFilter] = useState(start);
  const [posting, setPosting] = useState(startPosting);
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState("");
  const [dept, setDept] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [acting, setActing] = useState<{ ids: string[]; mode: Mode } | null>(null);

  // 한 줄을 고르거나 이름을 적을 때 나머지 줄은 다시 그리지 않도록 같은 함수를 넘긴다.
  const pick = useCallback((id: string) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])), []);
  const act = useCallback((id: string, mode: Mode) => setActing({ ids: [id], mode }), []);

  const rows = w.applicants
    .filter((a) => !posting || a.postingId === posting)
    .map((a) => ({ a, status: statusOf(a, w) }));
  const count = (f: Filter) => rows.filter((r) => passes(r, f)).length;
  const now = { filter, shift, dept };
  /** 다른 조건은 그대로 두고 이 조건만 바꾸면 나오는 사람 */
  const by = (patch: Partial<typeof now>) => {
    const q = { ...now, ...patch };
    return rows.filter((r) => passes(r, q.filter) && r.a.name.includes(query.trim()) && (!q.shift || r.a.answers?.shifts.includes(q.shift)) && (!q.dept || (q.dept === NO_DEPT ? !r.a.dept && !r.a.erased : r.a.dept === q.dept)));
  };
  const shown = by({});
  // 화면에 보이는 줄부터 그리고, 아래쪽 줄은 바로 이어서 그린다.
  const drawn = useDeferredValue(shown, shown.slice(0, 12));
  const waiting = rows.filter((r) => !isConfirmed(r.a)).length;
  const filters = (list: readonly Filter[]) => list.filter((f) => f === filter || count(f) > 0).map((f) => <option key={f} value={f}>{f} {by({ filter: f }).length}명</option>);
  const able = shown.filter((r) => selectable(r.a)).map((r) => r.a.id);
  // 찾기로 가려진 사람은 고른 사람에서 뺀다.
  const going = picked.filter((x) => able.includes(x));
  const met = w.applicants.filter(comparable).length;
  const pair = w.applicants.filter((a) => going.includes(a.id) && comparable(a)).map((a) => a.id);
  const askable = w.postings.filter((p) => !p.result);

  const download = () => downloadSheet(`지원자-${w.today}`, ["이름", "연락처", "지원 부서", "상태", "가능한 시간대", "주말", "시작 가능일", "다음 할 일"], shown.map(({ a, status }) => [
    a.name, a.phone, a.erased ? "" : deptName(w.departments, a.dept), status, a.answers ? shiftNames(w.shifts, a.answers.shifts) : "", a.answers?.weekend ?? "", a.answers?.canStartOn ?? "", nextStep(a, w).text,
  ]));

  return (
    <>
      <PageTitle
        title={rows.length ? `지원자 ${rows.length}명 중 ${rows.length - waiting}명의 조건을 확인했습니다` : "아직 지원자가 없습니다"}
        actions={<>{met > 0 && <ButtonLink tone="secondary" icon={GitCompareArrows} href="/compare">면접자 비교</ButtonLink>}<ButtonLink icon={UserPlus} href="/people/add">지원자 추가</ButtonLink><Appear show={shown.length > 0}><MoreMenu label="더 보기" icon={Ellipsis} items={[{ icon: Download, text: "엑셀로 내려받기", run: download }]} /></Appear></>}
      >
        {rows.length > 0 && `${waiting ? `나머지 ${waiting}명은 아직 조건을 모릅니다. ` : ""}${count("다시 온 지원자")}명은 전에도 지원했습니다.`}
      </PageTitle>
        <div className="flex flex-wrap gap-2.5 sm:max-lg:[&>select]:flex-1 max-sm:[&>select]:px-3.5 max-sm:[&>select]:pr-9 max-sm:[&>select]:bg-[position:right_12px_center]">
          <input type="search" aria-label="지원자 이름으로 찾기" placeholder="이름으로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputLook} flex-[1_1_240px] max-lg:basis-full`} />
          <select aria-label="상태" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className={`${inputLook} max-sm:w-full`}>
            <option value="전체">모든 상태 {by({ filter: "전체" }).length}명</option>
            {filters(PEOPLE_STATUSES)}
            <optgroup label="상태와 관계없이 골라 보기">{filters(EXTRA_FILTERS)}</optgroup>
          </select>
          <select aria-label="지원 부서" value={dept} onChange={(e) => setDept(e.target.value)} className={`${inputLook} max-sm:w-[calc(50%-5px)]`}>
            <option value="">모든 부서{phone ? "" : ` ${by({ dept: "" }).length}명`}</option>
            <DeptOptions of={w.departments} count={(id) => by({ dept: id }).length} />
            <option value={NO_DEPT}>부서 미정 {by({ dept: NO_DEPT }).length}명</option>
          </select>
          <select aria-label="가능한 시간대" value={shift} onChange={(e) => setShift(e.target.value)} className={`${inputLook} max-sm:w-[calc(50%-5px)]`}>
            <option value="">모든 시간대{phone ? "" : ` ${by({ shift: "" }).length}명`}</option>
            <ShiftOptions of={w.shifts} count={(id) => by({ shift: id }).length} />
          </select>
          {askable.length > 1 && (
            <select aria-label="공고" value={posting} onChange={(e) => setPosting(e.target.value)} className={`${inputLook} max-sm:w-full`}>
              <option value="">모든 공고</option>
              {askable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
      {rows.length > 0 && !shown.length && (
        <NoResult title={query.trim() ? `"${query.trim()}"에 맞는 지원자가 없습니다` : "조건에 맞는 지원자가 없습니다"} text="이름을 다시 확인하거나 상태와 부서, 시간대 조건을 지워 보세요." onReset={() => { setQuery(""); setFilter("전체"); setDept(""); setShift(""); setPosting(""); }} />
      )}
      <div className={shown.length ? "" : "hidden"}>
        <div className="flex min-h-11 items-center gap-4 border-b border-line pb-1 text-note text-sub">
          <CheckBox checked={able.length > 0 && going.length === able.length} some={going.length > 0} disabled={!able.length} onChange={(on) => setPicked(on ? able : [])}>{able.length ? `전체 선택 (${able.length}명${able.length < shown.length ? `, 정보를 지운 ${shown.length - able.length}명 제외` : ""})` : "선택할 수 있는 사람이 없습니다"}</CheckBox>
        </div>
        <div className={`hidden min-h-11 items-center gap-x-3.5 border-b border-line text-note text-sub xl:grid ${PERSON_COLUMNS}`}>
          <span /><ColumnHead>이름</ColumnHead><ColumnHead>상태</ColumnHead><ColumnHead>부서</ColumnHead><ColumnHead>시간대</ColumnHead><ColumnHead>주말</ColumnHead><ColumnHead>시작일</ColumnHead><ColumnHead>다음 할 일</ColumnHead><span />
        </div>
        <ul>
          {drawn.map(({ a, status }) => <PersonRow key={a.id} a={a} status={status} w={w} on={picked.includes(a.id)} can={selectable(a)} removable={canRemove(a, w)} onPick={pick} onAct={act} />)}
        </ul>
      </div>
      {going.length > 0 && (
        <div data-bar role="region" aria-label="고른 지원자 처리" className="slide-in sticky bottom-4 z-30 max-sm:bottom-[calc(80px+env(safe-area-inset-bottom))] flex flex-wrap items-center gap-2 rounded-panel bg-ink px-5 py-4 text-white sm:px-6">
          <strong className="pr-2 font-semibold">{going.length}명 선택</strong>
          {([["질문", "질문 문자"], ["면접", "면접 제안"], ["보류", "보류"], ["불합격", "불합격"], ["삭제", "삭제"]] as const).map(([mode, label]) => (
            <Button key={mode} tone="inverse" disabled={!w.applicants.some((a) => going.includes(a.id) && fits(a, mode, w))} icon={iconOf(label)} className="min-h-11 px-4 text-label" onClick={() => setActing({ ids: going, mode })}>{label}</Button>
          ))}
          {pair.length > 1 && <ButtonLink tone="inverse" icon={GitCompareArrows} href={`/compare?ids=${pair.join(",")}`} className="min-h-11 px-4 text-label">{pair.length === going.length ? "비교" : `면접자 ${pair.length}명 비교`}</ButtonLink>}
          <button type="button" onClick={() => setPicked([])} className="min-h-11 px-3 text-label text-on-ink-sub underline">선택 취소</button>
        </div>
      )}
      {acting && <ActDialog ids={acting.ids} mode={acting.mode} onClose={() => setActing(null)} onDone={() => setPicked([])} />}
      <p aria-live="polite" className="text-sub">
        {shown.length > 0 && `${shown.length}명을 보고 있습니다.`}
      </p>
    </>
  );
}
