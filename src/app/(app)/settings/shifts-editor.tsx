"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { inputLook } from "@/components/text-field";
import { TimeInput } from "@/components/time-input";
import type { Seat } from "@/domain/seats";
import { addSlot, editSlot, peopleAt, removeSlot, type DraftDept, type DraftSlot, type SettingsDraft } from "@/domain/settings-draft";
import { isTime } from "@/domain/shift-time";
import { useWorkplace } from "@/state/store";
import { FillBar, FillFigure } from "./fill";

export type Edit = (change: (d: SettingsDraft) => SettingsDraft) => void;

/** 한 부서의 시간대를 한 줄씩 고친다. 이름, 시각, 평일과 주말 정원이 모두 이 부서에만 적용된다. */
export function ShiftsEditor({ dept, draft, seats, edit }: { dept: DraftDept; draft: SettingsDraft; seats: Seat[]; edit: Edit }) {
  const w = useWorkplace();
  const [removing, setRemoving] = useState("");
  const elsewhere = (name: string) => draft.depts.filter((d) => d.id !== dept.id && d.slots.some((s) => s.name.trim() === name.trim()));
  function remove(s: DraftSlot) {
    if (s.weekday || s.weekend || peopleAt(w, s.sources, !elsewhere(s.name).length).any) setRemoving(removing === s.key ? "" : s.key);
    else edit(removeSlot(dept.id, s.key));
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="border-t border-line">
        {dept.slots.map((s) => {
          const label = `${dept.name} ${s.name || "새 시간대"}`;
          const seat = seats.find((x) => x.shift.name === s.name.trim());
          const set = (patch: Partial<DraftSlot>) => edit(editSlot(dept.id, s.key, patch));
          return (
            <li key={s.key} className="border-b border-line py-4">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-3 sm:gap-x-4">
                <Field text="이름"><input aria-label={`${label} 이름`} autoFocus={!s.name && !s.start} value={s.name} maxLength={12} placeholder="A1" onChange={(e) => set({ name: e.target.value })} className={`${inputLook} w-22 px-3 font-semibold`} /></Field>
                <Field text={isTime(s.start) && isTime(s.end) && s.end <= s.start ? "시작과 끝 (다음 날)" : "시작과 끝"}>
                  <span className="flex items-center gap-1.5 text-body text-ink"><TimeInput label={`${label} 시작 시각`} value={s.start} onChange={(start) => set({ start })} />~<TimeInput label={`${label} 끝나는 시각`} value={s.end} onChange={(end) => set({ end })} /></span>
                </Field>
                <Field text="평일 정원"><Count label={`${label} 평일 정원`} value={s.weekday} onChange={(weekday) => set({ weekday })} /></Field>
                <Field text="주말 정원"><Count label={`${label} 주말 정원`} value={s.weekend} onChange={(weekend) => set({ weekend })} /></Field>
                <span className="flex min-h-12 min-w-[96px] flex-1 flex-col justify-center gap-1.5">{seat && <><FillFigure {...seat} /><FillBar {...seat} /></>}</span>
                {dept.slots.length > 1 && <button type="button" aria-label={`${label} 삭제`} title="삭제" aria-expanded={removing === s.key} onClick={() => remove(s)} className="press flex h-12 w-11 items-center justify-center rounded-pill hover:bg-fill"><Trash2 aria-hidden className="size-[18px]" /></button>}
              </div>
              {removing === s.key && <RemoveSlot dept={dept} slot={s} last={!elsewhere(s.name).length} onClose={() => setRemoving("")} onRemove={(to) => { edit(removeSlot(dept.id, s.key, to)); setRemoving(""); }} />}
            </li>
          );
        })}
      </ul>
      <div><Button tone="secondary" icon={Plus} onClick={() => edit(addSlot(dept.id))}>시간대 추가</Button></div>
    </div>
  );
}

const Field = ({ text, children }: { text: string; children: React.ReactNode }) => <span className="flex flex-col gap-1 text-note text-sub">{text}{children}</span>;

export function Count({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return <input aria-label={label} inputMode="numeric" value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 3)))} className={`${inputLook} w-16 px-2 text-center font-semibold`} />;
}

/** 사람이나 정원이 있는 시간대는 합칠 곳을 고른 뒤에만 지운다. */
function RemoveSlot({ dept, slot, last, onRemove, onClose }: { dept: DraftDept; slot: DraftSlot; last: boolean; onRemove: (to: string) => void; onClose: () => void }) {
  const w = useWorkplace();
  const [to, setTo] = useState("");
  const people = peopleAt(w, slot.sources, last);
  return (
    <div className="slide-in mt-3 flex flex-col gap-3 rounded-panel bg-fill p-6">
      <p>{dept.name} {slot.name}에 직원 {people.staff}명, 지원자와 입사, 이동 예정이나 희망 {people.others}명, 평일 정원 {slot.weekday}명이 있습니다. 어느 시간대로 합칠까요?</p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="합칠 시간대" value={to} onChange={(e) => setTo(e.target.value)} className={inputLook}>
          <option value="">합칠 시간대</option>
          {dept.slots.filter((s) => s.key !== slot.key && s.name.trim()).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
        </select>
        <Button icon={Trash2} disabled={!to} onClick={() => onRemove(to)}>합치고 삭제</Button>
        <Button tone="inverse" icon={X} onClick={onClose}>취소</Button>
      </div>
    </div>
  );
}
