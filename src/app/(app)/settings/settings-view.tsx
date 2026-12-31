"use client";

import { History, Plus, ShieldCheck, Table2 } from "lucide-react";
import { useState } from "react";
import { RollText } from "@/components/roll";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { ResetButton } from "@/components/reset-button";
import { inputLook } from "@/components/text-field";
import { saesol } from "@/data/saesol";
import { addDays, formatDay, mondayOf } from "@/domain/dates";
import { countDay, countSeats, totalGap } from "@/domain/seats";
import { shiftName } from "@/domain/shift-name";
import type { Shift, Staff } from "@/domain/types";
import { applySettings } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { InterviewTimes } from "./interview-times";
import { TABS, type Tab } from "./tabs";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 저장하면 안 되는 이유. 없으면 null */
function problemOf(shifts: Shift[]): string | null {
  const names = shifts.map((s) => s.name.trim());
  if (names.some((n) => !n)) return "이름이 비어 있는 시간대가 있습니다.";
  if (new Set(names).size !== names.length) return "시간대 이름이 겹칩니다.";
  const bad = shifts.find((s) => !TIME.test(s.start) || !TIME.test(s.end));
  return bad ? `${bad.name}의 시각을 06:00처럼 적어 주세요.` : null;
}

export function SettingsView({ start }: { start: Tab }) {
  const w = useWorkplace();
  const [tab, setTab] = useState<Tab>(start);
  const [draft, setDraft] = useState({ shifts: w.shifts, staff: w.staff });
  const [state, setState] = useState<"same" | "changed" | "saved">("same");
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
  const problem = problemOf(draft.shifts);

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
            ? <ShiftTable shifts={draft.shifts} staff={draft.staff} hired={w.hires.map((h) => h.shift)} onChange={(shifts) => edit({ shifts })} />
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
              <div key={s.shift.id} className="flex justify-between gap-3 border-t border-white/20 py-2.5">
                <dt className="font-semibold">{s.shift.name || "이름 없음"}</dt>
                <dd>{s.filled} / {s.shift.weekdayNeed}{s.gap > 0 && `, ${s.gap}명 부족`}</dd>
              </div>
            ))}
          </dl>
          <p className="text-label text-on-ink-sub">
            {weekend.length ? `이번 주말에는 ${weekend.join(", ")}이 부족합니다.` : "이번 주말 정원은 모두 채워집니다."}
          </p>
          {problem && <p role="alert" className="text-label font-semibold">{problem}</p>}
          <Button
            tone="inverse"
            disabled={state !== "changed" || problem !== null}
            onClick={() => { updateWorkplace(applySettings(draft), { kind: "배치", text: "시간대, 정원, 근무자 설정을 바꿈" }); setState("saved"); }}
          >
            {state === "saved" ? "저장했습니다" : "저장하기"}
          </Button>
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
        <div className="flex flex-wrap gap-2">
          <ButtonLink tone="secondary" icon={History} href="/settings/history">변경 기록</ButtonLink>
          <ButtonLink tone="secondary" icon={ShieldCheck} href="/settings/privacy">지원자 정보 보관</ButtonLink>
          <ButtonLink tone="secondary" icon={Table2} href="/roster">근무표 올리기</ButtonLink>
        </div>
        <ResetButton onReset={() => { setDraft({ shifts: saesol.shifts, staff: saesol.staff }); setState("same"); }} />
      </div>
    </>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const look = "press size-11 rounded-pill bg-fill text-figure font-medium hover:bg-line";
  return (
    <span className="flex items-center gap-1">
      <button type="button" aria-label={`${label} 줄이기`} className={look} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <strong className="min-w-[34px] text-center font-semibold">{value}</strong>
      <button type="button" aria-label={`${label} 늘리기`} className={look} onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

function ShiftTable({ shifts, staff, hired, onChange }: { shifts: Shift[]; staff: Staff[]; hired: string[]; onChange: (s: Shift[]) => void }) {
  const edit = (id: string, patch: Partial<Shift>) => onChange(shifts.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => {
    let n = 1;
    while (shifts.some((s) => s.id === `shift-${n}` || s.name === `새 시간대 ${n}`)) n += 1;
    onChange([...shifts, { id: `shift-${n}`, name: `새 시간대 ${n}`, start: "10:00", end: "19:00", weekdayNeed: 0, weekendNeed: 0 }]);
  };
  const columns = "grid grid-cols-[104px_minmax(238px,1fr)_134px_134px] items-center gap-3.5";
  return (
    <>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[680px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>시간대 이름</span><span>시작과 끝</span><span>평일 정원</span><span>주말 정원</span>
          </div>
          {shifts.map((s) => {
            // 새로 만든 빈 시간대만 지울 수 있다. 쓰던 시간대를 지우면 근무자와 지원자의 답이 갈 곳을 잃는다.
            const removable = s.id.startsWith("shift-") && !staff.some((p) => p.shift === s.id || p.wish?.shift === s.id) && !hired.includes(s.id);
            return (
              <div key={s.id} className={`${columns} min-h-[72px] border-b border-line`}>
                <input aria-label="시간대 이름" value={s.name} maxLength={12} onChange={(e) => edit(s.id, { name: e.target.value })} className={`${inputLook} w-full px-3 font-semibold`} />
                <span className="flex items-center gap-2">
                  <input aria-label={`${s.name} 시작 시각`} inputMode="numeric" value={s.start} onChange={(e) => edit(s.id, { start: e.target.value })} className={`${inputLook} w-20 px-3`} />
                  ~
                  <input aria-label={`${s.name} 끝나는 시각`} inputMode="numeric" value={s.end} onChange={(e) => edit(s.id, { end: e.target.value })} className={`${inputLook} w-20 px-3`} />
                  <span className="text-note text-sub">{s.end <= s.start && "다음 날"}</span>
                  {removable && <button type="button" onClick={() => onChange(shifts.filter((x) => x.id !== s.id))} className="min-h-11 px-1 text-label underline">지우기</button>}
                </span>
                <Stepper label={`${s.name} 평일 정원`} value={s.weekdayNeed} onChange={(weekdayNeed) => edit(s.id, { weekdayNeed })} />
                <Stepper label={`${s.name} 주말 정원`} value={s.weekendNeed} onChange={(weekendNeed) => edit(s.id, { weekendNeed })} />
              </div>
            );
          })}
        </div>
      </div>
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
                <input
                  type="date"
                  aria-label={`${p.name} 님의 마지막 근무일`}
                  min={today}
                  value={p.lastDay ?? ""}
                  onChange={(e) => edit(p.id, { lastDay: e.target.value || undefined })}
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
