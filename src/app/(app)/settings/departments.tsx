"use client";

import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowUp, Building2, LayoutGrid, Plus, Trash2, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { inputLook } from "@/components/text-field";
import { needOf, usesOf } from "@/domain/department";
import { withRo } from "@/domain/josa";
import type { Department } from "@/domain/types";
import { addDepartment, moveDepartment, removeDepartment, renameDepartment } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { Guide } from "@/components/guide";
import { SectionTitle } from "@/components/section-title";
import { DeptOptions } from "@/components/options";

const note = (text: string) => ({ kind: "배치" as const, text });

/** 부서를 더하고, 이름과 순서를 바꾸고, 지운다. 바꾸는 즉시 저장한다. */
export function Departments({ locked, onGo }: { locked: boolean; onGo: () => void }) {
  const w = useWorkplace();
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const taken = (text: string, id?: string) => w.departments.some((d) => d.id !== id && d.name === text.trim());
  if (locked) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-panel bg-fill p-7">
        <p>정원을 고치는 중입니다. 저장한 뒤에 부서를 바꿀 수 있습니다.</p>
        <Button tone="inverse" icon={ArrowLeft} onClick={onGo}>정원으로</Button>
      </div>
    );
  }
  return (
    <>
      <SectionTitle icon={Building2}>부서 이름과 순서</SectionTitle>
      <ul>
        {w.departments.map((d, i) => {
          const uses = usesOf(w, d.id);
          return (
            <motion.li layout="position" key={d.id} className="border-b border-line bg-white py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <NameInput key={d.name} d={d} taken={(text) => taken(text, d.id)} />
                <span className="min-w-0 flex-[1_1_170px] text-label text-sub">직원 {uses.staff}명, 평일 정원 {uses.need}명<span className="block text-note">{w.shifts.map((s) => `${s.name} ${needOf(s, d.id).weekday}`).join(", ")}</span></span>
                <span className="flex items-center gap-1">
                  <button type="button" aria-label={`${d.name} 위로`} disabled={i === 0} onClick={() => updateWorkplace(moveDepartment(d.id, -1), note(`${d.name} 부서의 순서를 바꿈`))} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30"><ArrowUp aria-hidden className="size-[18px]" /></button>
                  <button type="button" aria-label={`${d.name} 아래로`} disabled={i === w.departments.length - 1} onClick={() => updateWorkplace(moveDepartment(d.id, 1), note(`${d.name} 부서의 순서를 바꿈`))} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30"><ArrowDown aria-hidden className="size-[18px]" /></button>
                  {w.departments.length > 1 && <button type="button" aria-label={`${d.name} 지우기`} aria-expanded={removing === d.id} onClick={() => setRemoving(removing === d.id ? null : d.id)} className="min-h-11 px-3 text-label underline">삭제</button>}
                </span>
              </div>
              {removing === d.id && <Remove d={d} onClose={() => setRemoving(null)} />}
            </motion.li>
          );
        })}
      </ul>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || taken(name)) return; updateWorkplace(addDepartment(name), note(`${name.trim()} 부서를 추가함`)); setName(""); }}>
        <input aria-label="새 부서 이름" placeholder="새 부서 이름" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} className={`${inputLook} flex-[0_1_220px]`} />
        <Button type="submit" tone="secondary" icon={Plus} disabled={!name.trim() || taken(name)}>부서 추가</Button>
        {taken(name) && name.trim() && <span role="alert" className="text-label text-signal">같은 이름의 부서가 있습니다.</span>}
      </form>
      <Guide items={[
        { icon: LayoutGrid, text: "직원, 지원자, 공고, 배치판에서 모두 이 이름과 순서를 씁니다." },
        { icon: Users, text: "새 부서의 정원은 0명입니다. 위쪽 정원 탭에서 정해 주세요." },
        { icon: ArrowLeftRight, text: "직원의 부서는 직원 메뉴에서 한 사람씩 옮깁니다." },
      ]} />
    </>
  );
}

function NameInput({ d, taken }: { d: Department; taken: (text: string) => boolean }) {
  const [text, setText] = useState(d.name);
  const bad = !text.trim() || taken(text);
  const save = () => {
    if (bad) return setText(d.name);
    if (text.trim() !== d.name) updateWorkplace(renameDepartment(d.id, text), note(`${d.name} 부서의 이름을 ${withRo(text.trim())} 바꿈`));
  };
  return (
    <span className="flex flex-col">
      <input aria-label={`${d.name} 부서 이름`} aria-invalid={bad} value={text} maxLength={12} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={`${inputLook} w-44 font-semibold`} />
      {bad && <span role="alert" className="pt-1 text-note text-signal">{text.trim() ? "같은 이름의 부서가 있습니다." : "이름을 적어 주세요."}</span>}
    </span>
  );
}

/** 사람이나 정원이 있는 부서는 옮길 곳을 고른 뒤에만 지운다. */
function Remove({ d, onClose }: { d: Department; onClose: () => void }) {
  const w = useWorkplace();
  const uses = usesOf(w, d.id);
  const others = w.departments.filter((x) => x.id !== d.id);
  const [to, setTo] = useState(uses.any ? "" : others[0].id);
  const target = others.find((x) => x.id === to);
  return (
    <div className="slide-in mt-3 flex flex-col gap-3 rounded-panel bg-fill p-6">
      <p>{uses.any ? `${d.name}에 직원 ${uses.staff}명, 지원자와 입사, 이동 예정이나 희망 ${uses.others}명, 평일 정원 ${uses.need}명이 있습니다. 지우기 전에 옮길 부서를 골라 주세요. 정원도 함께 옮깁니다.` : `${d.name}에는 사람과 정원이 없어 바로 지울 수 있습니다.`}</p>
      <div className="flex flex-wrap gap-2">
        {uses.any && (
          <select aria-label="옮길 부서" value={to} onChange={(e) => setTo(e.target.value)} className={inputLook}>
            <option value="">옮길 부서</option>
            <DeptOptions of={others} />
          </select>
        )}
        <Button icon={Trash2} disabled={!target} onClick={() => { updateWorkplace(removeDepartment(d.id, to), note(uses.any ? `${d.name} 부서를 지우고 ${withRo(target!.name)} 옮김` : `${d.name} 부서를 지움`)); onClose(); }}>{uses.any ? "옮기고 삭제" : "삭제"}</Button>
        <Button tone="inverse" icon={X} onClick={onClose}>취소</Button>
      </div>
    </div>
  );
}
