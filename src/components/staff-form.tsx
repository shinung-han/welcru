"use client";

import { useState } from "react";
import { digits, formatPhone, isPhoneComplete } from "@/domain/import-applicants";
import { shiftsWithHours } from "@/domain/shift-name";
import type { Staff } from "@/domain/types";
import { useWorkplace } from "@/state/store";
import { Button } from "./button";
import { DateInput } from "./date-input";
import { inputLook } from "./text-field";

export type StaffDraft = Pick<Staff, "name" | "dept" | "shift" | "weekend" | "phone" | "joinedOn" | "wish">;

/** 직원 정보를 적는 칸. 추가할 때와 고칠 때 같이 쓴다. joinedFixed면 입사일은 다른 화면에서 고친다. */
export function StaffForm({ start, saveLabel, joinedFixed, gone, onSave, onCancel }: {
  start: StaffDraft; saveLabel: string; joinedFixed?: boolean; gone?: boolean; onSave: (d: StaffDraft) => void; onCancel: () => void;
}) {
  const w = useWorkplace();
  const [d, setD] = useState(start);
  const edit = (patch: Partial<StaffDraft>) => setD({ ...d, ...patch });
  const phoneOk = !d.phone?.trim() || isPhoneComplete(d.phone);
  const problem = !d.name.trim() ? "이름을 적어 주세요." : !phoneOk ? "연락처를 끝까지 적어 주세요." : !joinedFixed && d.joinedOn && d.joinedOn > w.today ? "입사일은 오늘까지만 적을 수 있습니다. 앞으로 들어올 사람은 합격 뒤 입사와 30일에서 챙깁니다." : "";
  const label = "flex min-w-0 flex-col gap-1.5 text-label text-sub";
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => { e.preventDefault(); if (!problem) onSave({ ...d, name: d.name.trim(), phone: d.phone?.trim() ? formatPhone(d.phone) : undefined }); }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>이름<input value={d.name} maxLength={20} onChange={(e) => edit({ name: e.target.value })} className={inputLook} /></label>
        <label className={label}>연락처<input type="tel" value={d.phone ?? ""} placeholder="010-0000-0000" onChange={(e) => edit({ phone: e.target.value })} onBlur={() => d.phone && digits(d.phone).length === 11 && edit({ phone: formatPhone(d.phone) })} className={inputLook} /></label>
        <label className={label}>부서
          <select value={d.dept} onChange={(e) => edit({ dept: e.target.value })} className={inputLook}>{w.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        <label className={label}>평일 시간대
          <select value={d.shift} onChange={(e) => edit({ shift: e.target.value, wish: d.wish?.shift === e.target.value ? undefined : d.wish })} className={inputLook}>{w.shifts.map((s) => <option key={s.id} value={s.id}>{shiftsWithHours(w.shifts, [s.id])}</option>)}</select>
        </label>
        <label className={label}>주말 근무
          <select value={d.weekend} onChange={(e) => edit({ weekend: e.target.value as Staff["weekend"] })} className={inputLook}>{["없음", "격주", "고정"].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        {!gone && (
          <label className={label}>옮기고 싶은 시간대
            <select value={d.wish?.shift ?? ""} onChange={(e) => edit({ wish: e.target.value ? { shift: e.target.value, saidOn: start.wish?.shift === e.target.value ? start.wish.saidOn : w.today } : undefined })} className={inputLook}>
              <option value="">없음</option>
              {w.shifts.filter((s) => s.id !== d.shift).map((s) => <option key={s.id} value={s.id}>{shiftsWithHours(w.shifts, [s.id])}</option>)}
            </select>
          </label>
        )}
        {!joinedFixed && <label className={label}>입사일<DateInput value={d.joinedOn ?? ""} onDate={(x) => edit({ joinedOn: x || undefined })} className={inputLook} /></label>}
      </div>
      <p className="text-note text-sub">희망 시간대는 본인이 말한 경우에만 적습니다. 주민등록번호, 계좌, 급여는 적지 않습니다.</p>
      {problem && <p role="alert" className="text-label text-signal">{problem}</p>}
      <div className="flex gap-2"><Button type="submit" disabled={Boolean(problem)}>{saveLabel}</Button><Button tone="secondary" onClick={onCancel}>취소</Button></div>
    </form>
  );
}
