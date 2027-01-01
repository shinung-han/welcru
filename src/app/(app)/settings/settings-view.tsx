"use client";

import { DeptLabel, deptPicture } from "@/components/dept-icon";
import { Building2, ChevronRight, Clock, LayoutGrid, RotateCcw, Save, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { LeaveGuard } from "@/components/leave-guard";
import { PageTitle } from "@/components/page-title";
import { ResetButton } from "@/components/reset-button";
import { RollText } from "@/components/roll";
import { SectionTitle } from "@/components/section-title";
import { TextField } from "@/components/text-field";
import { changed } from "@/domain/changed";
import { addDays, mondayOf } from "@/domain/dates";
import { countDay, countSeats, sumSeats, totalGap, totalOver } from "@/domain/seats";
import { draftOf, draftProblem, type SettingsDraft } from "@/domain/settings-draft";
import { workingStaff } from "@/domain/staff";
import type { Workplace } from "@/domain/types";
import { applySettings } from "@/state/actions";
import { settingsApplied } from "@/state/apply-settings";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { Departments } from "./departments";
import { FillBar, FillFigure, ShiftTiles } from "./fill";
import { InterviewTimes } from "./interview-times";
import { Count, ShiftsEditor, type Edit } from "./shifts-editor";
import { TABS, type Tab } from "./tabs";

const ALL = "전체 보기";

export function SettingsView({ start }: { start: Tab }) {
  const w = useWorkplace();
  const [tab, setTab] = useState<Tab>(start);
  const [deptId, setDept] = useState("");
  /** 고치는 중인 값. 저장하기 전까지 다른 화면에는 반영하지 않는다. */
  const [edits, setEdits] = useState<SettingsDraft | null>(null);
  const saved = draftOf(w);
  const draft = edits ?? saved;
  const edited = edits !== null && changed(saved, edits);
  const edit: Edit = (change) => setEdits((now) => change(now ?? draftOf(w)));
  // 저장하면 될 모습을 저장할 때와 같은 계산으로 미리 센다.
  const next = edited ? settingsApplied(draft, w) : w;
  const problem = draftProblem(draft);
  const dept = draft.depts.find((d) => d.id === deptId);

  const now = countSeats(w);
  const need = sumSeats(now).need;
  const short = totalGap(now);
  const slots = w.interviewTimes.times.length * 7 - w.interviewTimes.closed.length;
  const [title, guide] = {
    "시간대와 정원": [short ? `평일 정원 ${need}명 중 ${short}명이 부족합니다` : `평일 정원 ${need}명이 모두 채워집니다`, "부서마다 시간대의 이름과 시각, 필요한 인원을 따로 정합니다. 부서를 고르면 고칠 수 있습니다."],
    부서: [`부서 ${w.departments.length}곳에서 함께 일합니다`, "이름, 아이콘, 순서를 바꾸고 저장을 누르면 모든 화면에 반영됩니다."],
    "면접과 급여일": [`한 주에 ${slots}명까지 면접할 수 있습니다`, "바꾸면 바로 저장됩니다. 잘못 눌렀다면 아래 알림에서 되돌릴 수 있습니다."],
  }[tab];
  function save() {
    updateWorkplace(applySettings(draft), { kind: "배치", text: draft.name.trim() !== w.name ? `사업장 이름과 설정을 저장함: ${draft.name.trim()}` : "부서, 시간대, 정원 설정을 저장함" });
    setEdits(null);
  }

  return (
    <>
      <PageTitle title={title}>{guide}</PageTitle>
      <ChoiceGroup label="설정 나누어 보기" options={TABS} value={[tab]} onPick={setTab} />
      {tab === "면접과 급여일" ? <section className="flex flex-col gap-4"><InterviewTimes /></section> : (
        <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
          <section className="flex min-w-0 flex-[1_1_640px] flex-col gap-5">
            {tab === "부서" ? <Departments draft={draft} next={next} edit={edit} /> : (
              <>
                <ChoiceGroup label="부서" picture={(l) => { const d = draft.depts.find((x) => (x.name || "이름 없음") === l); return d ? deptPicture(d) : LayoutGrid; }} options={[ALL, ...draft.depts.map((d) => d.name || "이름 없음")]} value={[dept ? dept.name || "이름 없음" : ALL]} onPick={(l) => setDept(draft.depts.find((d) => (d.name || "이름 없음") === l)?.id ?? "")} />
                {dept ? (
                  <section className="flex flex-col gap-4">
                    <SectionTitle icon={Clock}>{dept.name}의 시간대와 정원</SectionTitle>
                    <ShiftsEditor key={dept.id} dept={dept} draft={draft} seats={countSeats(next, {}, dept.id)} edit={edit} />
                    <p className="text-label text-sub">시각은 숫자만 적으면 됩니다. 0930은 09:30이 됩니다. 다른 부서의 시간대는 바뀌지 않습니다. 저장하면 시작이 이른 순서로 놓입니다.</p>
                  </section>
                ) : <Overview draft={draft} next={next} edit={edit} onDept={setDept} />}
              </>
            )}
          </section>
          <SaveCard next={next} rest={draft.capacity - sumSeats(countSeats(next)).need} onFit={(capacity) => edit((d) => ({ ...d, capacity }))} edited={edited} problem={problem?.text ?? null} onSave={save} onCancel={() => setEdits(null)} />
        </div>
      )}
      {edited && (
        <div data-bar className={`slide-in sticky bottom-4 z-30 max-sm:bottom-[calc(80px+env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-2 rounded-panel bg-ink px-5 py-3 text-white ${tab === "면접과 급여일" ? "" : "lg:hidden"}`}>
          <span className="text-label font-semibold">{problem?.text ?? "저장하지 않은 설정이 있습니다"}</span>
          <span className="flex items-center gap-2"><button type="button" onClick={() => setEdits(null)} className="press min-h-11 rounded-pill border border-on-ink-sub px-4 text-label font-semibold hover:bg-white/15 focus-visible:outline-white">되돌리기</button><Button tone="inverse" icon={Save} disabled={problem !== null} onClick={save}>저장</Button></span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
        <p className="text-label text-sub">바꾼 내용을 모두 지우고 처음부터 다시 볼 수 있습니다.</p>
        <ResetButton onReset={() => setEdits(null)} />
      </div>
      {edited && <LeaveGuard problem={problem?.text ?? null} onSave={save} />}
    </>
  );
}

/** 모든 부서가 시간대마다 얼마나 채워지는지 한눈에 본다. 부서를 누르면 고치는 화면이 열린다. */
function Overview({ draft, next, edit, onDept }: { draft: SettingsDraft; next: Workplace; edit: Edit; onDept: (id: string) => void }) {
  const names = next.shifts.map((s) => s.name);
  const all = sumSeats(countSeats(next));
  const rest = draft.capacity - all.need;
  return (
    <>
      <section className="flex flex-col gap-4">
        <SectionTitle icon={Users}>부서별로 채워지는 인원</SectionTitle>
        <ul className="border-t border-line">
          {next.departments.map((d) => {
            const seats = countSeats(next, {}, d.id);
            return (
              <li key={d.id} className="flex flex-col gap-3 border-b border-line py-5">
                <button type="button" onClick={() => onDept(d.id)} className="group press -mx-3 flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1.5 rounded-item px-3 py-1.5 text-left hover:bg-hover">
                  <strong className="text-section font-bold max-sm:min-w-24 sm:w-32"><DeptLabel d={{ ...d, name: d.name || "이름 없음" }} className="gap-2" /></strong>
                  <span className="flex min-w-[150px] flex-1 flex-col gap-1.5"><FillFigure {...sumSeats(seats)} /><FillBar {...sumSeats(seats)} /></span>
                  <span className="flex items-center gap-1 text-label font-semibold"><span className="max-sm:hidden">고치기</span><ChevronRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
                </button>
                <ShiftTiles seats={seats} names={names} />
              </li>
            );
          })}
        </ul>
        <p className="text-label text-sub">평일에 채워지는 인원과 정원입니다. 예정된 퇴사와 입사, 이동까지 반영했습니다.</p>
      </section>
      <section className="flex flex-col gap-4 pt-5">
        <SectionTitle icon={Building2}>사업장</SectionTitle>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
          <TextField label="사업장 이름" value={draft.name} maxLength={24} onChange={(e) => edit((d) => ({ ...d, name: e.target.value }))} className="w-full max-w-[320px]" />
          <label className="flex flex-col gap-1.5 text-label text-sub">총원 (평일)<Count label="총원" value={draft.capacity} onChange={(capacity) => edit((d) => ({ ...d, capacity }))} /></label>
        </div>
        <div aria-live="polite" className="flex min-h-11 flex-wrap items-center gap-x-4 text-label">
          <span className={rest ? "font-semibold text-signal" : "text-sub"}>
            {rest > 0 ? `총원에서 ${rest}명을 아직 부서와 시간대에 나누지 않았습니다.` : rest < 0 ? `부서별 평일 정원을 더하면 총원보다 ${-rest}명 많습니다.` : `총원 ${all.need}명을 부서와 시간대에 모두 나눴습니다.`}
          </span>
          {rest !== 0 && <button type="button" onClick={() => edit((d) => ({ ...d, capacity: all.need }))} className="min-h-11 underline">총원을 {all.need}명으로 맞추기</button>}
        </div>
      </section>
    </>
  );
}

function SaveCard({ next, rest, edited, problem, onFit, onSave, onCancel }: { next: Workplace; /** 총원에서 부서별 정원의 합을 뺀 수 */ rest: number; onFit: (total: number) => void; edited: boolean; problem: string | null; onSave: () => void; onCancel: () => void }) {
  const w = useWorkplace();
  const seats = countSeats(next);
  const [total, over] = [totalGap(seats), totalOver(seats)];
  const leaving = w.staff.filter((p) => p.lastDay && p.lastDay >= w.today).length;
  const saturday = addDays(mondayOf(w.today), 5);
  const weekend = [0, 1].flatMap((d) => next.shifts.flatMap((s) => {
    const { gap } = countDay(next, s, addDays(saturday, d));
    return gap ? [`${d ? "일" : "토"}요일 ${s.name || "이름 없음"} ${gap}명`] : [];
  }));
  return (
    <aside className="flex w-full flex-col gap-4 rounded-panel bg-ink p-7 max-sm:p-5 text-white lg:sticky lg:top-24 lg:max-w-[340px] lg:flex-[1_1_300px]">
      <div aria-live="polite" className="flex flex-col gap-2">
        <h2 className="text-title font-bold"><RollText>{edited ? (total ? `저장하면 빈자리는 ${total}명입니다` : "저장하면 빈자리가 없습니다") : total ? `빈자리는 ${total}명입니다` : "빈자리가 없습니다"}</RollText></h2>
        <p className="text-label text-on-ink-sub">
          지금 {workingStaff(w).length}명에서 퇴사 예정 {leaving}명을 빼고 입사 예정 {w.hires.filter((h) => !h.staffId && !h.left).length}명을 더했습니다.{over > 0 && ` 정원보다 많은 ${over}명은 빈자리에서 빼지 않습니다.`}
        </p>
        <p className="text-label text-on-ink-sub">{weekend.length ? `이번 주말에는 ${weekend.join(", ")}이 부족합니다.` : "이번 주말 정원은 모두 채워집니다."}</p>
      </div>
      {rest !== 0 && (
        <p className="text-label">부서별 정원의 합이 총원보다 {Math.abs(rest)}명 {rest > 0 ? "적습니다" : "많습니다"}. <button type="button" onClick={() => onFit(sumSeats(seats).need)} className="underline focus-visible:outline-white">총원을 {sumSeats(seats).need}명으로 맞추기</button></p>
      )}
      <p role={problem ? "alert" : undefined} className="min-h-[1.5em] text-label font-semibold">{problem ?? (edited ? "저장하지 않은 내용이 있습니다." : "")}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!edited} onClick={onCancel} className="press flex min-h-12 items-center justify-center gap-2 rounded-pill border border-on-ink-sub font-semibold focus-visible:outline-white enabled:hover:bg-white/15 disabled:opacity-40"><RotateCcw aria-hidden className="size-[18px]" />되돌리기</button>
        <Button tone="inverse" icon={Save} disabled={!edited || problem !== null} onClick={onSave}>저장</Button>
      </div>
    </aside>
  );
}
