"use client";

import { usePhone } from "@/state/use-phone";
import { Appear } from "@/components/appear";
import { NoResult } from "@/components/no-result";
import { CELLS, ColumnHead } from "@/components/column-head";
import { ChevronLeft, ChevronRight, Download, Ellipsis, PenLine, Sprout, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { MoreMenu } from "@/components/more-menu";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { plannedMove } from "@/domain/transfer";
import { shiftName } from "@/domain/shift-name";
import { listStaff, pageOf, STAFF_PAGE, STAFF_SORTS, STAFF_STATES, staffState, wishText, workingStaff, type StaffQuery, type StaffSort } from "@/domain/staff";
import { downloadSheet } from "@/state/download";
import { useWorkplace } from "@/state/store";
import { Slide } from "@/components/slide";
import { DeptOptions, ShiftOptions } from "@/components/options";
import { Guide } from "@/components/guide";

const EMPTY: StaffQuery = { state: "모두", text: "", dept: "", shift: "", sort: "이름순" };
/** 직원 화면에 들어갔다 나와도 보던 자리로 돌아오도록 마지막 조건을 기억한다. */
const last = { query: EMPTY, page: 1 };
const remember = (patch: Partial<typeof last>) => { Object.assign(last, patch); };
const yearDay = (d?: string) => (d ? `${d.slice(0, 4)}. ${Number(d.slice(5, 7))}. ${Number(d.slice(8))}.` : "");

export function StaffView() {
  const w = useWorkplace();
  const phone = usePhone();
  const [q, setQ] = useState(last.query);
  const [at, setAt] = useState(last.page);
  const go = (page: number) => { remember({ page }); setAt(page); };
  const change = (patch: Partial<StaffQuery>) => { const next = { ...q, ...patch }; remember({ query: next }); setQ(next); go(1); };
  // 설정에서 지운 부서를 고른 채로 돌아오면 전체를 보여 준다.
  const query = { ...q, dept: w.departments.some((d) => d.id === q.dept) ? q.dept : "", shift: w.shifts.some((s) => s.id === q.shift) ? q.shift : "" };
  const list = listStaff(w, query);
  const { items, page, pages } = pageOf(list, at);
  /** 다른 조건은 그대로 두고 이 조건만 바꾸면 몇 명인지 */
  const by = (patch: Partial<StaffQuery>) => listStaff(w, { ...query, ...patch }).length;
  const count = (state: StaffQuery["state"]) => by({ state });
  const tabs = new Map(["모두" as const, ...STAFF_STATES].map((s) => [`${s} ${count(s)}`, s]));
  const working = workingStaff(w).length;
  const leaving = w.staff.filter((p) => staffState(p, w.today) === "퇴사 예정").length;
  const filtered = query.text.trim() || query.dept || query.shift;
  const columns = "lg:grid-cols-[88px_minmax(96px,1fr)_72px_72px_140px_120px_minmax(170px,1.4fr)_20px]";

  const download = () => downloadSheet(`직원-${w.today}`, ["이름", "상태", "부서", "시간대", "주말", "연락처", "입사일", "희망 자리", "마지막 근무일", "퇴사 이유"], list.map((p) => [
    p.name, staffState(p, w.today), deptName(w.departments, p.dept), shiftName(w.shifts, p.shift), p.weekend, p.phone ?? "", p.joinedOn ?? "", p.wish ? wishText(w, p) : "", p.lastDay ?? "", p.leftReason ?? "",
  ]));
  return (
    <>
      <PageTitle
        title={`지금 ${working}명이 일하고 있습니다`}
        actions={<><ButtonLink icon={UserPlus} href="/staff/new">직원 추가</ButtonLink><Appear show={list.length > 0}><MoreMenu label="더 보기" icon={Ellipsis} items={[{ icon: Download, text: "엑셀로 내려받기", run: download }]} /></Appear></>}
      >
        {leaving ? `재직 ${working - leaving}명과 퇴사 예정 ${leaving}명입니다. ` : ""}{working < w.staff.length && `퇴사한 ${w.staff.length - working}명의 기록도 함께 둡니다.`}
      </PageTitle>
      <Guide fold="직원 메뉴에서 할 수 있는 일" items={[
        { icon: PenLine, text: "이름을 누르면 정보를 고치거나 이동과 퇴사를 등록할 수 있습니다." },
        { icon: Sprout, text: "합격해서 발령된 지원자는 저절로 여기에 들어옵니다." },
      ]} />
      <div className="flex flex-col gap-3.5">
        <ChoiceGroup label="직원 나누어 보기" options={[...tabs.keys()]} value={[`${query.state} ${count(query.state)}`]} onPick={(l) => change({ state: tabs.get(l)! })} />
        <div className="flex flex-wrap gap-2.5 sm:max-lg:[&>select]:flex-1 max-sm:[&>select]:px-3.5 max-sm:[&>select]:pr-9 max-sm:[&>select]:bg-[position:right_12px_center]">
          <input type="search" aria-label="직원 이름이나 연락처로 찾기" placeholder="이름이나 연락처로 찾기" value={q.text} onChange={(e) => change({ text: e.target.value })} className={`${inputLook} flex-[1_1_240px] max-lg:basis-full`} />
          <select aria-label="부서" value={query.dept} onChange={(e) => change({ dept: e.target.value })} className={`${inputLook} max-sm:w-[calc(50%-5px)]`}>
            <option value="">모든 부서{phone ? "" : ` ${by({ dept: "" })}명`}</option>
            <DeptOptions of={w.departments} count={(dept) => by({ dept })} />
          </select>
          <select aria-label="시간대" value={query.shift} onChange={(e) => change({ shift: e.target.value })} className={`${inputLook} max-sm:w-[calc(50%-5px)]`}>
            <option value="">모든 시간대{phone ? "" : ` ${by({ shift: "" })}명`}</option>
            <ShiftOptions of={w.shifts} count={(shift) => by({ shift })} />
          </select>
          <select aria-label="정렬" value={query.sort} onChange={(e) => change({ sort: e.target.value as StaffSort })} className={`${inputLook} max-sm:w-full`}>
            {STAFF_SORTS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <section aria-label="직원 목록">
        {list.length > 0 && <div className={`hidden gap-x-4 border-b border-line pb-2.5 text-note text-sub lg:grid ${columns}`}>
          <ColumnHead>이름</ColumnHead><ColumnHead>부서</ColumnHead><ColumnHead>시간대</ColumnHead><ColumnHead>주말</ColumnHead><ColumnHead>연락처</ColumnHead><ColumnHead>입사일</ColumnHead><ColumnHead>알아 둘 것</ColumnHead><span />
        </div>}
        <ul>
          {items.map((p) => {
            const state = staffState(p, w.today);
            const note = state !== "재직" ? `${formatDay(p.lastDay!)}${state === "퇴사" ? ` 퇴사${p.leftReason ? `, ${p.leftReason}` : ""}` : "까지 근무"}` : plannedMove(p) ? `${formatDay(plannedMove(p)!.on)} ${plannedMove(p)!.toName}로 이동` : p.wish ? `${wishText(w, p)} 희망` : "";
            return (
              <li key={p.id}>
                <Link href={`/staff/${p.id}`} className={`grid min-h-16 grid-cols-[minmax(0,1fr)_20px] sm:max-lg:grid-cols-[104px_minmax(0,1fr)_minmax(0,1fr)_20px] items-center gap-x-4 border-b border-line py-2.5 row-hover ${CELLS.lg} ${columns} ${state === "퇴사" ? "text-sub" : ""}`}>
                  <strong className="font-semibold">{p.name}</strong>
                  <span className="col-start-1 text-label sm:max-lg:col-start-2 sm:max-lg:row-start-1 lg:col-start-auto lg:text-body">{deptName(w.departments, p.dept)}<span className="lg:hidden"> {shiftName(w.shifts, p.shift)}, {p.phone ?? "연락처 없음"}</span></span>
                  <span className="hidden lg:block">{shiftName(w.shifts, p.shift)}</span>
                  <span className="hidden text-label lg:block">{p.weekend}</span>
                  <span className="hidden text-label lg:block">{p.phone ?? "없음"}</span>
                  <span className="hidden text-label lg:block">{yearDay(p.joinedOn) || "모름"}</span>
                  <span className={`col-start-1 text-label sm:max-lg:col-start-3 sm:max-lg:row-start-1 lg:col-start-auto ${state === "퇴사 예정" ? "text-signal" : "text-sub"} ${note ? "" : "hidden lg:block"}`}>{note}</span>
                  <ChevronRight aria-hidden className="col-start-2 row-span-3 row-start-1 size-4 text-control sm:max-lg:col-start-4 sm:max-lg:row-span-1 lg:col-start-auto lg:row-span-1 lg:row-start-auto" />
                </Link>
              </li>
            );
          })}
        </ul>
        {!list.length && (
          <NoResult
            title={query.text.trim() ? `"${query.text.trim()}"에 맞는 직원이 없습니다` : "조건에 맞는 직원이 없습니다"}
            text={filtered || query.state !== "모두" ? "이름을 다시 확인하거나 상태와 부서, 시간대 조건을 지워 보세요." : "직원 추가를 눌러 첫 직원을 넣어 주세요."}
            onReset={filtered || query.state !== "모두" ? () => change({ state: "모두", text: "", dept: "", shift: "" }) : undefined}
          />
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p aria-live="polite" className="text-label text-sub">{list.length > 0 && (pages < 2 ? `${list.length}명을 모두 보고 있습니다.` : `${list.length}명 중 ${(page - 1) * STAFF_PAGE + 1}번째부터 ${(page - 1) * STAFF_PAGE + items.length}번째까지 보고 있습니다.`)}</p>
        {pages > 1 && (
          <nav aria-label="쪽 넘기기" className="flex flex-wrap items-center gap-1">
            <button type="button" aria-label="앞쪽" disabled={page === 1} onClick={() => go(page - 1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30"><ChevronLeft aria-hidden className="size-5" /></button>
            {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1).map((n) => (
              <button key={n} type="button" aria-label={`${n}쪽`} aria-current={n === page ? "page" : undefined} onClick={() => go(n)} className={`press relative size-11 rounded-pill text-label font-semibold ${n === page ? "z-10 text-white" : "hover:bg-fill"}`}>{n === page && <Slide id="staff-page" />}<span className="relative">{n}</span></button>
            ))}
            <button type="button" aria-label="다음 쪽" disabled={page === pages} onClick={() => go(page + 1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30"><ChevronRight aria-hidden className="size-5" /></button>
          </nav>
        )}
      </div>
    </>
  );
}
