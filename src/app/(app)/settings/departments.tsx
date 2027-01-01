"use client";

import { ArrowDown, ArrowLeftRight, ArrowUp, Building2, LayoutGrid, Plus, Trash2, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { Guide } from "@/components/guide";
import { SectionTitle } from "@/components/section-title";
import { inputLook } from "@/components/text-field";
import { countSeats, sumSeats } from "@/domain/seats";
import { addDept, moveDept, peopleIn, removeDept, renameDept, setDeptIcon, type DraftDept, type SettingsDraft } from "@/domain/settings-draft";
import type { Workplace } from "@/domain/types";
import { useWorkplace } from "@/state/store";
import { FillBar, FillFigure, ShiftTiles } from "./fill";
import { IconPicker } from "./icon-picker";
import type { Edit } from "./shifts-editor";

/** 부서를 더하고, 이름과 순서를 바꾸고, 지운다. 저장을 눌러야 반영된다. */
export function Departments({ draft, next, edit }: { draft: SettingsDraft; next: Workplace; edit: Edit }) {
  const w = useWorkplace();
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const taken = (text: string, id?: string) => draft.depts.some((d) => d.id !== id && d.name.trim() === text.trim());
  const names = next.shifts.map((s) => s.name);
  function add() {
    if (!name.trim() || taken(name)) return;
    edit((d) => addDept(name.trim())(d, w));
    setName("");
  }
  return (
    <>
      <SectionTitle icon={Building2}>부서 이름, 아이콘, 순서</SectionTitle>
      <ul className="border-t border-line">
        {draft.depts.map((d, i) => {
          const seats = countSeats(next, {}, d.id);
          const bad = !d.name.trim() || taken(d.name, d.id);
          const needs = peopleIn(w, d.sources).any || d.slots.some((s) => s.weekday || s.weekend);
          return (
            <motion.li layout="position" key={d.id} className="flex flex-col gap-3 border-b border-line bg-white py-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <IconPicker d={d} onPick={(icon) => edit(setDeptIcon(d.id, icon))} />
                <input aria-label={`${i + 1}번째 부서 이름`} aria-invalid={bad} value={d.name} maxLength={12} onChange={(e) => edit(renameDept(d.id, e.target.value))} className={`${inputLook} w-40 font-semibold`} />
                <span className="flex min-w-[150px] flex-1 flex-col gap-1.5"><FillFigure {...sumSeats(seats)} /><FillBar {...sumSeats(seats)} /></span>
                <span className="flex items-center">
                  <IconButton label={`${d.name} 위로`} disabled={i === 0} onClick={() => edit(moveDept(d.id, -1))}><ArrowUp aria-hidden className="size-[18px]" /></IconButton>
                  <IconButton label={`${d.name} 아래로`} disabled={i === draft.depts.length - 1} onClick={() => edit(moveDept(d.id, 1))}><ArrowDown aria-hidden className="size-[18px]" /></IconButton>
                  {draft.depts.length > 1 && <IconButton label={`${d.name} 삭제`} onClick={() => (needs ? setRemoving(removing === d.id ? null : d.id) : edit(removeDept(d.id, draft.depts.find((x) => x.id !== d.id)!.id)))}><Trash2 aria-hidden className="size-[18px]" /></IconButton>}
                </span>
              </div>
              {bad && <span role="alert" className="text-note text-signal">{d.name.trim() ? "같은 이름의 부서가 있습니다." : "이름을 적어 주세요."}</span>}
              <ShiftTiles seats={seats} names={names} />
              {removing === d.id && <Remove d={d} others={draft.depts.filter((x) => x.id !== d.id)} onClose={() => setRemoving(null)} onRemove={(to) => { edit(removeDept(d.id, to)); setRemoving(null); }} />}
            </motion.li>
          );
        })}
      </ul>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input aria-label="새 부서 이름" placeholder="새 부서 이름" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} className={`${inputLook} flex-[0_1_220px]`} />
        <Button type="submit" tone="secondary" icon={Plus} disabled={!name.trim() || taken(name)}>부서 추가</Button>
        {taken(name) && name.trim() && <span role="alert" className="text-label text-signal">같은 이름의 부서가 있습니다.</span>}
      </form>
      <Guide items={[
        { icon: LayoutGrid, text: "직원, 지원자, 공고, 배치판에서 모두 이 이름과 순서를 씁니다. 아이콘은 배치판과 비교의 부서 고르기, 부서별 인원처럼 부서를 대표하는 곳에 나옵니다." },
        { icon: Users, text: "새 부서는 첫 부서와 같은 시간대로 시작하고 정원은 0명입니다. 시간대와 정원에서 고쳐 주세요." },
        { icon: ArrowLeftRight, text: "직원의 부서는 직원 메뉴에서 한 사람씩 옮깁니다." },
      ]} />
    </>
  );
}

function IconButton({ label, ...props }: { label: string } & React.ComponentProps<"button">) {
  return <button type="button" aria-label={label} title={label} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30" {...props} />;
}

/** 사람이나 정원이 있는 부서는 옮길 곳을 고른 뒤에만 지운다. */
function Remove({ d, others, onRemove, onClose }: { d: DraftDept; others: DraftDept[]; onRemove: (to: string) => void; onClose: () => void }) {
  const w = useWorkplace();
  const people = peopleIn(w, d.sources);
  const [to, setTo] = useState("");
  return (
    <div className="slide-in flex flex-col gap-3 rounded-panel bg-fill p-6">
      <p>{d.name}에 직원 {people.staff}명, 지원자와 입사, 이동 예정이나 희망 {people.others}명, 평일 정원 {d.slots.reduce((n, s) => n + s.weekday, 0)}명이 있습니다. 어느 부서로 옮길까요? 정원도 함께 옮깁니다. 그 부서에 없는 시간대는 새로 생깁니다.</p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="옮길 부서" value={to} onChange={(e) => setTo(e.target.value)} className={inputLook}>
          <option value="">옮길 부서</option>
          {others.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <Button icon={Trash2} disabled={!to} onClick={() => onRemove(to)}>옮기고 삭제</Button>
        <Button tone="inverse" icon={X} onClick={onClose}>취소</Button>
      </div>
    </div>
  );
}
