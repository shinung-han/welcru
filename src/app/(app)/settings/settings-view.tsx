"use client";

import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FocusEvent } from "react";
import { RollText } from "@/components/roll";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { ResetButton } from "@/components/reset-button";
import { inputLook, TextField } from "@/components/text-field";
import { saesol } from "@/data/saesol";
import { addDays, formatDay, mondayOf } from "@/domain/dates";
import { capacityOf, countDay, countSeats, totalGap } from "@/domain/seats";
import { shiftName } from "@/domain/shift-name";
import { finishTime, isTime, sortShifts, typeTime } from "@/domain/shift-time";
import type { Shift, Staff } from "@/domain/types";
import { applySettings } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { InterviewTimes } from "./interview-times";
import { TABS, type Tab } from "./tabs";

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
  const [draft, setDraft] = useState({ name: w.name, capacity: capacityOf(w).total, shifts: w.shifts, staff: w.staff });
  const [state, setState] = useState<"same" | "changed">("same");
  const edit = (next: Partial<typeof draft>) => { setDraft({ ...draft, ...next }); setState("changed"); };

  const next = { ...w, ...draft };
  const seats = countSeats(next);
  const total = totalGap(seats);
  const leaving = draft.staff.filter((p) => p.lastDay).length;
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
    updateWorkplace(applySettings(done), { kind: "배치", text: renamed ? `사업장 이름과 설정을 저장함: ${done.name}` : "총원, 시간대, 근무자 설정을 저장함" });
    setDraft(done);
    setState("same");
  }
  const { split, rest } = capacityOf(draft);
  const problem = problemOf(draft.name, draft.shifts);

  return (
    <>
      <PageTitle
        title="정원과 근무자를 바꾸면 빈자리가 다시 계산됩니다"
        actions={<ChoiceGroup label="설정 나누어 보기" options={TABS} value={[tab]} onPick={setTab} />}
      >
        결과를 보고 저장하면 배치판에 반영됩니다.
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
                  {rest > 0 ? `총원에서 ${rest}명을 아직 시간대에 나누지 않았습니다.`
                    : rest < 0 ? `시간대별 평일 정원이 총원보다 ${-rest}명 많습니다.`
                    : `총원 ${split}명을 시간대에 모두 나눴습니다.`}
                </span>
                {rest !== 0 && <button type="button" onClick={() => edit({ capacity: split })} className="min-h-11 underline">총원을 {split}명으로 맞추기</button>}
              </div>
              <ShiftTable shifts={draft.shifts} staff={draft.staff} hired={w.hires.map((h) => h.shift)} onChange={(shifts) => edit({ shifts })} />
            </>
            : tab === "면접 시간" ? <InterviewTimes />
            : <StaffTable shifts={draft.shifts} staff={draft.staff} today={w.today} onChange={(staff) => edit({ staff })} />}
        </section>
        <aside className="flex w-full flex-col gap-4 rounded-panel bg-ink p-7 text-white lg:max-w-[360px] lg:flex-[1_1_300px]">
          <div aria-live="polite" className="flex flex-col gap-1">
            <h2 className="text-title font-bold"><RollText>{total ? `빈자리는 ${total}명입니다` : "빈자리가 없습니다"}</RollText></h2>
            <p className="text-label text-on-ink-sub">
              지금 {draft.staff.length}명에서 퇴사 예정 {leaving}명을 빼고 입사 예정 {w.hires.filter((h) => !h.staffId).length}명을 더했습니다.
            </p>
          </div>
          <dl>
            {seats.map((s) => (
              <motion.div layout="position" key={s.shift.id} className="flex justify-between gap-3 border-t border-white/20 py-2.5">
                <dt className="font-semibold">{s.shift.name || "이름 없음"}</dt>
                <dd>{s.filled} / {s.shift.weekdayNeed}{s.gap > 0 && `, ${s.gap}명 부족`}</dd>
              </motion.div>
            ))}
          </dl>
          <p className="text-label text-on-ink-sub">
            {weekend.length ? `이번 주말에는 ${weekend.join(", ")}이 부족합니다.` : "이번 주말 정원은 모두 채워집니다."}
          </p>
          {problem && <p role="alert" className="text-label font-semibold">{problem}</p>}
          <Button
            tone="inverse"
            disabled={state !== "changed" || problem !== null}
            onClick={save}
          >
            저장하기
          </Button>
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
        <p className="text-label text-sub">바꾼 내용을 모두 지우고 처음부터 다시 볼 수 있습니다.</p>
        <ResetButton onReset={() => { setDraft({ name: saesol.name, capacity: capacityOf(saesol).total, shifts: saesol.shifts, staff: saesol.staff }); setState("same"); }} />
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

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  return (
    <input
      aria-label={label} inputMode="numeric" placeholder="0930" value={value}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(typeTime(e.target.value))}
      onBlur={() => { const done = finishTime(value); if (done !== value) onChange(done); }}
      className={`${inputLook} w-20 px-3`}
    />
  );
}

function ShiftTable({ shifts, staff, hired, onChange }: { shifts: Shift[]; staff: Staff[]; hired: string[]; onChange: (s: Shift[]) => void }) {
  const edit = (id: string, patch: Partial<Shift>) => onChange(shifts.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => {
    let n = 1;
    while (shifts.some((s) => s.id === `shift-${n}` || s.name === `새 시간대 ${n}`)) n += 1;
    setAdded(`shift-${n}`);
    onChange(sortShifts([...shifts, { id: `shift-${n}`, name: `새 시간대 ${n}`, start: "10:00", end: "19:00", weekdayNeed: 0, weekendNeed: 0 }]));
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
  const columns = "grid grid-cols-[104px_minmax(238px,1fr)_142px_142px] items-center gap-3.5";
  return (
    <>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[700px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>시간대 이름</span><span>시작과 끝</span><span>평일 정원</span><span>주말 정원</span>
          </div>
          <AnimatePresence initial={false}>
          {shifts.map((s) => {
            // 새로 만든 빈 시간대만 지울 수 있다. 쓰던 시간대를 지우면 근무자와 지원자의 답이 갈 곳을 잃는다.
            const removable = s.id.startsWith("shift-") && !staff.some((p) => p.shift === s.id || p.wish?.shift === s.id) && !hired.includes(s.id);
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
                <Stepper label={`${s.name} 평일 정원`} value={s.weekdayNeed} onChange={(weekdayNeed) => edit(s.id, { weekdayNeed })} />
                <Stepper label={`${s.name} 주말 정원`} value={s.weekendNeed} onChange={(weekendNeed) => edit(s.id, { weekendNeed })} />
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      </div>
      <p className="text-note text-sub">시각은 숫자만 적으면 됩니다. 0930은 09:30이 되고, 시작이 이른 순서로 놓입니다.</p>
      <div><Button tone="secondary" icon={Plus} onClick={add}>시간대 추가</Button></div>
    </>
  );
}

function StaffTable({ shifts, staff, today, onChange }: { shifts: Shift[]; staff: Staff[]; today: string; onChange: (s: Staff[]) => void }) {
  const [query, setQuery] = useState("");
  // 고치는 동안 줄이 사라지지 않게, 처음에 보이던 사람을 기억한다.
  const [first] = useState(() => new Set(staff.filter((p) => p.wish || p.lastDay).map((p) => p.id)));
  const word = query.trim();
  const shown = staff.filter((p) => (word ? p.name.includes(word) : first.has(p.id) || p.wish || p.lastDay));
  const edit = (id: string, patch: Partial<Staff>) => onChange(staff.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const nameOf = (id: string) => shiftName(shifts, id);
  const columns = "grid grid-cols-[80px_72px_56px_minmax(120px,1fr)_minmax(230px,1.4fr)] items-center gap-3.5";
  return (
    <>
      <input type="search" aria-label="근무자 이름으로 찾기" placeholder="이름으로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} className={inputLook} />
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[640px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>이름</span><span>시간대</span><span>주말</span><span>옮기고 싶은 시간대</span><span>마지막 근무일</span>
          </div>
          {shown.map((p) => (
            <div key={p.id} className={`${columns} min-h-[68px] border-b border-line`}>
              <strong className="font-semibold">{p.name}</strong>
              <span className="truncate">{nameOf(p.shift)}</span>
              <span>{p.weekend}</span>
              <select
                aria-label={`${p.name} 님이 옮기고 싶은 시간대`}
                value={p.wish?.shift ?? ""}
                onChange={(e) => edit(p.id, { wish: e.target.value ? { shift: e.target.value, saidOn: today } : undefined })}
                className={`${inputLook} w-full px-3`}
              >
                <option value="">없음</option>
                {shifts.filter((s) => s.id !== p.shift).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <span className="flex items-center gap-2">
                <DateInput
                  aria-label={`${p.name} 님의 마지막 근무일`}
                  min={today}
                  value={p.lastDay ?? ""}
                  onDate={(d) => edit(p.id, { lastDay: d || undefined })}
                  className={`${inputLook} min-w-0 flex-1 px-3`}
                />
                {p.lastDay && (
                  <button type="button" aria-label={`${p.name} 님의 ${formatDay(p.lastDay)} 퇴사 예정 철회`} onClick={() => edit(p.id, { lastDay: undefined })} className="min-h-11 rounded-pill bg-fill px-4 text-label font-semibold">
                    철회
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-note text-sub">
        {word
          ? shown.length ? `${shown.length}명을 찾았습니다.` : "찾는 이름이 없습니다."
          : `근무자 ${staff.length}명 중 희망이나 퇴사 예정이 있는 사람만 보입니다. 다른 사람은 이름으로 찾아 주세요.`}{" "}
        희망 시간대는 본인이 말한 경우에만 적습니다.
      </p>
    </>
  );
}
