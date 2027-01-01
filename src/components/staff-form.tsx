"use client";

import { Save, X } from "lucide-react";
import { useState } from "react";
import { digits, formatPhone, isPhoneComplete } from "@/domain/import-applicants";
import type { Staff } from "@/domain/types";
import { plannedMove } from "@/domain/transfer";
import { useWorkplace } from "@/state/store";
import { Button } from "./button";
import { DateInput } from "./date-input";
import { inputLook } from "./text-field";
import { FormActions } from "./form-actions";
import { changed } from "@/domain/changed";
import { shiftsOf } from "@/domain/department";
import { DeptOptions, ShiftOptions } from "./options";

export type StaffDraft = Pick<Staff, "name" | "dept" | "shift" | "weekend" | "phone" | "joinedOn" | "wish">;

/** 희망 자리를 부서와 시간대로 나누어 적는다. 빈 값은 "지금 그대로"다. 둘 다 비면 희망이 없다. */
function withWish(d: StaffDraft, dept: string, shift: string, saidOn: string): StaffDraft {
  const [to, at] = [dept === d.dept ? "" : dept, shift === d.shift ? "" : shift];
  return { ...d, wish: to || at ? { shift: at || d.shift, ...(to ? { dept: to } : {}), saidOn } : undefined };
}

/** 직원 정보를 적는 칸. 추가할 때와 고칠 때 같이 쓴다. joinedFixed면 입사일은 다른 화면에서 고친다. */
export function StaffForm({ start, joinedFixed, gone, onSave, onCancel }: {
  start: StaffDraft & Pick<Staff, "transfers">; joinedFixed?: boolean; gone?: boolean; onSave: (d: StaffDraft) => void; onCancel: () => void;
}) {
  const w = useWorkplace();
  const [d, setD] = useState(start);
  /** 그 부서가 쓰는 시간대면 그대로, 아니면 그 부서의 첫 시간대 */
  const fit = (dept: string, shift: string) => { const list = shiftsOf(w, dept); return list.some((s) => s.id === shift) ? shift : list[0].id; };
  const edit = (patch: Partial<StaffDraft>) => setD({ ...d, ...patch });
  const wished = { dept: d.wish?.dept ?? "", shift: d.wish && d.wish.shift !== d.shift ? d.wish.shift : "" };
  const stay = !wished.dept || fit(wished.dept, d.shift) === d.shift;
  // 희망을 고치면 오늘 들은 것으로, 그대로 두면 전에 들은 날로 남긴다.
  const setWish = (dept: string, at: string, base = d) => {
    // 희망한 부서에 지금 시간대가 없으면 "그대로"가 될 수 없어 그 부서의 첫 시간대를 고른다.
    const shift = dept && dept !== base.dept && !at ? (fit(dept, base.shift) === base.shift ? "" : fit(dept, "")) : at;
    const next = withWish(base, dept, shift, w.today);
    setD(next.wish && next.wish.dept === start.wish?.dept && next.wish.shift === start.wish?.shift ? { ...next, wish: start.wish } : next);
  };
  const fixed = Boolean(plannedMove({ id: "", ...start }));
  const phoneOk = !d.phone?.trim() || isPhoneComplete(d.phone);
  const problem = !d.name.trim() ? "이름을 적어 주세요." : !phoneOk ? "연락처를 끝까지 적어 주세요." : !joinedFixed && d.joinedOn && d.joinedOn > w.today ? "입사일은 오늘까지만 적을 수 있습니다. 앞으로 들어올 사람은 합격 뒤 입사와 30일에서 챙깁니다." : "";
  const tidy = { ...d, name: d.name.trim(), phone: d.phone?.trim() ? formatPhone(d.phone) : undefined };
  const edited = changed(start, tidy);
  const label = "flex min-w-0 flex-col gap-1.5 text-label text-sub";
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => { e.preventDefault(); if (!problem && edited) onSave(tidy); }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>이름<input value={d.name} maxLength={20} onChange={(e) => edit({ name: e.target.value })} className={inputLook} /></label>
        <label className={label}>연락처<input type="tel" value={d.phone ?? ""} placeholder="010-0000-0000" onChange={(e) => edit({ phone: e.target.value })} onBlur={() => d.phone && digits(d.phone).length === 11 && edit({ phone: formatPhone(d.phone) })} className={inputLook} /></label>
        <label className={label}>부서
          <select disabled={fixed} value={d.dept} onChange={(e) => { const dept = e.target.value; setWish(wished.dept, fit(wished.dept || dept, wished.shift), { ...d, dept, shift: fit(dept, d.shift) }); }} className={inputLook}><DeptOptions of={w.departments} /></select>
        </label>
        <label className={label}>평일 시간대
          <select disabled={fixed} value={d.shift} onChange={(e) => setWish(wished.dept, wished.shift, { ...d, shift: e.target.value })} className={inputLook}><ShiftOptions of={shiftsOf(w, d.dept)} /></select>
        </label>
        <label className={label}>주말 근무
          <select value={d.weekend} onChange={(e) => edit({ weekend: e.target.value as Staff["weekend"] })} className={inputLook}>{["없음", "격주", "고정"].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        {!gone && !fixed && (
          <label className={label}>옮기고 싶은 부서
            <select value={wished.dept} onChange={(e) => setWish(e.target.value, wished.shift && fit(e.target.value || d.dept, wished.shift))} className={inputLook}>
              <option value="">없음</option>
              <DeptOptions of={w.departments} without={d.dept} />
            </select>
          </label>
        )}
        {!gone && !fixed && (
          <label className={label}>옮기고 싶은 시간대
            <select value={wished.shift} onChange={(e) => setWish(wished.dept, e.target.value)} className={inputLook}>
              {stay && <option value="">{wished.dept ? "지금 시간대 그대로" : "없음"}</option>}
              <ShiftOptions of={shiftsOf(w, wished.dept || d.dept)} without={d.shift} />
            </select>
          </label>
        )}
        {!joinedFixed && <label className={label}>입사일<DateInput value={d.joinedOn ?? ""} onDate={(x) => edit({ joinedOn: x || undefined })} className={inputLook} /></label>}
      </div>
      <p className="text-note text-sub">{fixed ? "이동이 예정되어 있어 부서와 시간대는 이동을 취소한 뒤에 고칠 수 있습니다. " : gone || !start.name ? "" : "부서를 실제로 옮겼다면 여기서 고치지 말고 부서 이동으로 등록해 주세요. "}희망은 본인이 말한 경우에만 적습니다. 주민등록번호, 계좌, 급여는 적지 않습니다.</p>
      {problem && <p role="alert" className="text-label text-signal">{problem}</p>}
      <FormActions><Button tone="secondary" icon={X} onClick={onCancel}>취소</Button><Button type="submit" icon={Save} disabled={Boolean(problem) || !edited}>저장</Button></FormActions>
    </form>
  );
}
