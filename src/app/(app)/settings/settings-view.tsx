"use client";

import { Building2, Plus, Save } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FocusEvent } from "react";
import { RollText } from "@/components/roll";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { ResetButton } from "@/components/reset-button";
import { TimeInput } from "@/components/time-input";
import { inputLook, TextField } from "@/components/text-field";
import { deptName, fitNeeds, needOf, withNeeds } from "@/domain/department";
import { addDays, mondayOf } from "@/domain/dates";
import { capacityOf, countDay, countSeats, totalGap } from "@/domain/seats";
import { finishTime, isTime, sortShifts } from "@/domain/shift-time";
import { workingStaff } from "@/domain/staff";
import type { Department, Shift, Workplace } from "@/domain/types";
import { applySettings } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { Departments } from "./departments";
import { InterviewTimes } from "./interview-times";
import { TABS, type Tab } from "./tabs";
import { SectionTitle } from "@/components/section-title";
import { changed } from "@/domain/changed";

/** 저장하면 안 되는 이유. 없으면 null */
function problemOf(name: string, shifts: Shift[]): string | null {
  if (!name.trim()) return "사업장 이름을 적어 주세요.";
  const names = shifts.map((s) => s.name.trim());
  if (names.some((n) => !n)) return "이름이 비어 있는 시간대가 있습니다.";
  if (new Set(names).size !== names.length) return "시간대 이름이 겹칩니다.";
  const bad = shifts.find((s) => !isTime(finishTime(s.start)) || !isTime(finishTime(s.end)));
  return bad ? `${bad.name}의 시각을 0600처럼 숫자로 적어 주세요.` : null;
}

export function SettingsView({ start }: { start: Tab }) {
  const w = useWorkplace();
  const [tab, setTab] = useState<Tab>(start);
  /** 고치는 중인 값. 저장하기 전까지 배치판에는 반영하지 않는다. */
  const [edits, setEdits] = useState<Partial<Pick<Workplace, "name" | "shifts">> & { capacity?: number } | null>(null);
  const draft = { name: w.name, capacity: capacityOf(w).total, shifts: w.shifts, ...edits };
  const edit = (next: NonNullable<typeof edits>) => setEdits({ ...edits, ...next });

  const edited = changed({ name: w.name, capacity: capacityOf(w).total, shifts: w.shifts }, draft);
  const next = { ...w, ...draft };
  const seats = countSeats(next);
  const total = totalGap(seats);
  const leaving = w.staff.filter((p) => p.lastDay && p.lastDay >= w.today).length;
  const saturday = addDays(mondayOf(w.today), 5);
  const weekend = [0, 1].flatMap((d) =>
    draft.shifts.flatMap((s) => {
      const { gap } = countDay(next, s, addDays(saturday, d));
      return gap ? [`${d ? "일" : "토"}요일 ${s.name} ${gap}명`] : [];
    }),
  );
  function save() {
    const done = { ...draft, name: draft.name.trim(), shifts: sortShifts(draft.shifts.map((s) => ({ ...s, start: finishTime(s.start), end: finishTime(s.end) }))) };
    const renamed = done.name !== w.name;
    updateWorkplace(applySettings(done), { kind: "배치", text: renamed ? `사업장 이름과 설정을 저장함: ${done.name}` : "총원, 시간대, 정원 설정을 저장함" });
    setEdits(null);
  }
  const { split, rest } = capacityOf(draft);
  const problem = problemOf(draft.name, draft.shifts);

  return (
    <>
      <PageTitle
        title="부서와 정원을 바꾸면 빈자리가 다시 계산됩니다"
        actions={<ChoiceGroup label="설정 나누어 보기" options={TABS} value={[tab]} onPick={setTab} />}
      >
        {tab === "시간대와 정원" ? "오른쪽에서 결과를 보고 저장하면 배치판에 반영됩니다." : "바꾸면 바로 저장되고, 아래 알림에서 되돌릴 수 있습니다."}
      </PageTitle>
      <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
        <section className="flex min-w-0 flex-[1_1_640px] flex-col gap-4">
          {tab === "시간대와 정원"
            ? <>
              <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
                <TextField label="사업장 이름" value={draft.name} maxLength={24} onChange={(e) => edit({ name: e.target.value })} className="w-full max-w-[320px]" />
                <div className="flex flex-col gap-1.5 text-label text-sub">
                  <span>총원 (평일)</span>
                  <span className="flex min-h-12 items-center text-body text-ink"><Stepper label="총원" value={draft.capacity} onChange={(capacity) => edit({ capacity })} /></span>
                </div>
              </div>
              <div aria-live="polite" className="mb-3 flex min-h-11 flex-wrap items-center gap-x-4 text-label">
                <span className={rest ? "font-semibold text-signal" : "text-sub"}>
                  {rest > 0 ? `총원에서 ${rest}명을 아직 부서와 시간대에 나누지 않았습니다.`
                    : rest < 0 ? `부서별 평일 정원을 더하면 총원보다 ${-rest}명 많습니다.`
                    : `총원 ${split}명을 부서와 시간대에 모두 나눴습니다.`}
                </span>
                {rest !== 0 && <button type="button" onClick={() => edit({ capacity: split })} className="min-h-11 underline">총원을 {split}명으로 맞추기</button>}
              </div>
              <ShiftTable shifts={draft.shifts} departments={w.departments} used={[...w.staff.flatMap((p) => [p.shift, p.wish?.shift ?? "", ...(p.transfers ?? []).filter((t) => !t.done).map((t) => t.to.shift)]), ...w.hires.map((h) => h.shift)]} onChange={(shifts) => edit({ shifts })} />
              <QuotaTable shifts={draft.shifts} departments={w.departments} onChange={(shifts) => edit({ shifts })} />
            </>
            : tab === "부서" ? <Departments locked={edited} onGo={() => setTab("시간대와 정원")} />
            : <InterviewTimes />}
        </section>
        <aside className="flex w-full flex-col gap-4 rounded-panel bg-ink p-7 text-white lg:max-w-[360px] lg:flex-[1_1_300px]">
          <div aria-live="polite" className="flex flex-col gap-1">
            <h2 className="text-title font-bold"><RollText>{total ? `빈자리는 ${total}명입니다` : "빈자리가 없습니다"}</RollText></h2>
            <p className="text-label text-on-ink-sub">
              지금 {workingStaff(w).length}명에서 퇴사 예정 {leaving}명을 빼고 입사 예정 {w.hires.filter((h) => !h.staffId).length}명을 더했습니다.
            </p>
          </div>
          <dl>
            {seats.map((s) => (
              <motion.div layout="position" key={s.shift.id} className="flex justify-between gap-3 border-t border-white/20 py-2.5">
                <dt className="font-semibold">{s.shift.name || "이름 없음"}</dt>
                <dd>{s.filled} / {s.need}{s.gap > 0 && `, ${s.gap}명 부족`}</dd>
              </motion.div>
            ))}
          </dl>
          <p className="text-label text-on-ink-sub">
            {total > 0 && `부서로는 ${w.departments.map((d) => ({ d, n: totalGap(countSeats(next, {}, d.id)) })).filter((x) => x.n).map((x) => `${deptName(w.departments, x.d.id)} ${x.n}명`).join(", ")}입니다. `}
            {weekend.length ? `이번 주말에는 ${weekend.join(", ")}이 부족합니다.` : "이번 주말 정원은 모두 채워집니다."}
          </p>
          {problem && <p role="alert" className="text-label font-semibold">{problem}</p>}
          <Button
            tone="inverse"
            icon={Save}
            disabled={!edited || problem !== null}
            onClick={save}
          >
            저장
          </Button>
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
        <p className="text-label text-sub">바꾼 내용을 모두 지우고 처음부터 다시 볼 수 있습니다.</p>
        <ResetButton onReset={() => setEdits(null)} />
      </div>
    </>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const look = "press size-11 rounded-pill bg-fill text-figure font-medium hover:bg-line";
  return (
    <span className="flex items-center gap-1">
      <button type="button" aria-label={`${label} 줄이기`} className={look} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <input
        aria-label={label} inputMode="numeric" value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 3)))}
        className="h-11 w-11 rounded-input border border-transparent bg-transparent text-center font-semibold hover:border-line"
      />
      <button type="button" aria-label={`${label} 늘리기`} className={look} onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

function ShiftTable({ shifts, departments, used, onChange }: { shifts: Shift[]; departments: Department[]; used: string[]; onChange: (s: Shift[]) => void }) {
  const edit = (id: string, patch: Partial<Shift>) => onChange(shifts.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => {
    let n = 1;
    while (shifts.some((s) => s.id === `shift-${n}` || s.name === `새 시간대 ${n}`)) n += 1;
    setAdded(`shift-${n}`);
    onChange(sortShifts([...shifts, fitNeeds({ id: `shift-${n}`, name: `새 시간대 ${n}`, start: "10:00", end: "19:00", weekdayNeed: 0, weekendNeed: 0 }, departments)]));
  };
  const [added, setAdded] = useState("");
  // 한 줄을 다 고치고 나갔을 때만 순서를 맞춘다. 적는 도중에 줄이 움직이면 놓치기 쉽다.
  const latest = useRef({ shifts, onChange });
  useEffect(() => { latest.current = { shifts, onChange }; });
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function leaveRow(e: FocusEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    clearTimeout(timer.current);
    // 다른 줄의 버튼을 누르는 중일 수 있어 잠깐 기다린다.
    timer.current = window.setTimeout(() => {
      const { shifts: now, onChange: change } = latest.current;
      const sorted = sortShifts(now);
      if (sorted.every((s, i) => s === now[i])) return;
      const focused = document.activeElement as HTMLElement | null;
      change(sorted);
      requestAnimationFrame(() => focused?.focus({ preventScroll: true }));
    }, 220);
  }
  const columns = "grid grid-cols-[104px_minmax(238px,1fr)_84px_84px] items-center gap-3.5";
  return (
    <>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[560px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>시간대 이름</span><span>시작과 끝</span><span>평일 정원</span><span>주말 정원</span>
          </div>
          <AnimatePresence initial={false}>
          {shifts.map((s) => {
            // 새로 만든 빈 시간대만 지울 수 있다. 쓰던 시간대를 지우면 근무자와 지원자의 답이 갈 곳을 잃는다.
            const removable = s.id.startsWith("shift-") && !used.includes(s.id);
            return (
              <motion.div
                layout="position" key={s.id} onBlur={leaveRow}
                initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                className={`${columns} min-h-[72px] border-b border-line bg-white`}
              >
                <input aria-label="시간대 이름" autoFocus={s.id === added} onFocus={(e) => { if (s.id === added) e.target.select(); }} value={s.name} maxLength={12} onChange={(e) => edit(s.id, { name: e.target.value })} className={`${inputLook} w-full px-3 font-semibold`} />
                <span className="flex items-center gap-2">
                  <TimeInput label={`${s.name} 시작 시각`} value={s.start} onChange={(start) => edit(s.id, { start })} />
                  ~
                  <TimeInput label={`${s.name} 끝나는 시각`} value={s.end} onChange={(end) => edit(s.id, { end })} />
                  <span className="text-note text-sub">{isTime(s.start) && isTime(s.end) && s.end <= s.start && "다음 날"}</span>
                  {removable && <button type="button" onClick={() => onChange(shifts.filter((x) => x.id !== s.id))} className="min-h-11 px-1 text-label underline">지우기</button>}
                </span>
                <span><strong className="font-semibold">{s.weekdayNeed}</strong>명</span>
                <span>{s.weekendNeed}명</span>
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      </div>
      <p className="text-note text-sub">시각은 숫자만 적으면 됩니다. 0930은 09:30이 되고, 시작이 이른 순서로 놓입니다.</p>
      <div className="pb-6"><Button tone="secondary" icon={Plus} onClick={add}>시간대 추가</Button></div>
    </>
  );
}

const DAYS = { 평일: "weekday", 주말: "weekend" } as const;
/** 부서와 시간대가 만나는 칸마다 정원을 적는다. 시간대 정원과 부서 정원은 이 칸을 더한 값이다. */
function QuotaTable({ shifts, departments, onChange }: { shifts: Shift[]; departments: Department[]; onChange: (s: Shift[]) => void }) {
  const [day, setDay] = useState<keyof typeof DAYS>("평일");
  const k = DAYS[day];
  const set = (id: string, dept: string, n: number) =>
    onChange(shifts.map((s) => (s.id === id ? withNeeds(s, { ...s.needs, [dept]: { ...needOf(s, dept), [k]: n } }) : s)));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Building2}>부서별 정원</SectionTitle>
        <ChoiceGroup label="평일과 주말" options={["평일", "주말"] as const} value={[day]} onPick={setDay} />
      </div>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full text-center" style={{ minWidth: 190 + shifts.length * 84 }}>
          <thead><tr className="border-b border-line text-note text-sub"><th scope="col" className="w-28 pb-2.5 text-left font-normal">부서</th>{shifts.map((s) => <th key={s.id} scope="col" className="pb-2.5 font-normal">{s.name || "이름 없음"}</th>)}<th scope="col" className="w-20 pb-2.5 font-normal">합계</th></tr></thead>
          <tbody>
            {departments.map((d) => (
              <tr key={d.id} className="h-16 border-b border-line">
                <th scope="row" className="text-left font-semibold">{d.name}</th>
                {shifts.map((s) => (
                  <td key={s.id} className="px-1">
                    <input aria-label={`${d.name} ${s.name} ${day} 정원`} inputMode="numeric" value={needOf(s, d.id)[k]} onFocus={(e) => e.target.select()} onChange={(e) => set(s.id, d.id, Number(e.target.value.replace(/\D/g, "").slice(0, 3)))} className="h-11 w-16 rounded-input border border-control bg-white text-center font-semibold" />
                  </td>
                ))}
                <td className="font-semibold">{sum(shifts.map((s) => needOf(s, d.id)[k]))}명</td>
              </tr>
            ))}
            <tr className="h-14">
              <th scope="row" className="text-left font-normal text-sub">합계</th>
              {shifts.map((s) => <td key={s.id} className="text-sub">{needOf(s)[k]}명</td>)}
              <td className="font-bold">{sum(shifts.map((s) => needOf(s)[k]))}명</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
