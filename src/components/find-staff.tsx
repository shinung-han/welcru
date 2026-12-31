"use client";

import { Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { formatDay, weekdayOf } from "@/domain/dates";
import { findStaff, weekOf } from "@/domain/find-staff";
import { shiftName } from "@/domain/shift-name";
import { placeName } from "@/domain/department";
import { wishText, workingStaff } from "@/domain/staff";
import { plannedMove } from "@/domain/transfer";
import type { Staff, Workplace } from "@/domain/types";
import { useWorkplace } from "@/state/store";
import { inputLook } from "./text-field";

/** 어느 화면에서든 근무자를 이름으로 찾는 창. 누르는 버튼의 모양은 쓰는 곳에서 정한다. */
export function FindStaff({ className, children }: { className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" className={className} onClick={() => setOpen(true)}>{children}</button>
      {/* 문장 안에서도 쓸 수 있게 창은 문서 맨 바깥에 그린다. */}
      {open && createPortal(<dialog
        ref={(el) => { if (el && !el.open) el.showModal(); }}
        aria-label="근무자 찾기"
        onClose={close}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="pop m-auto mt-[9vh] w-[min(620px,calc(100vw-32px))] rounded-panel bg-white p-0 text-left text-ink backdrop:bg-ink/40"
      >
        <Finder onClose={close} />
      </dialog>, document.body)}
    </>
  );
}

function Finder({ onClose }: { onClose: () => void }) {
  const w = useWorkplace();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const found = useMemo(() => findStaff(workingStaff(w), query), [w, query]);
  // 한 명만 남으면 누르지 않아도 펼친다.
  const openId = found.length === 1 ? found[0].id : picked;
  return (
    <div className="flex h-[min(620px,78vh)] flex-col gap-3 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">근무자 이름</span>
          <Search aria-hidden className="absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-sub" />
          <input autoFocus type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="근무자 이름을 적어 주세요" className={`${inputLook} w-full pl-11`} />
        </label>
        <button type="button" aria-label="닫기" onClick={onClose} className="press flex size-11 shrink-0 items-center justify-center rounded-pill hover:bg-fill"><X aria-hidden className="size-5" /></button>
      </div>
      <p role="status" className="text-note text-sub">{!found.length ? "찾는 이름이 없습니다." : query.trim() ? `${found.length}명을 찾았습니다.` : `근무자 ${found.length}명입니다. 이름을 누르면 이번 주 근무가 나옵니다.`}</p>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain -mx-3.5 px-3.5 [scrollbar-gutter:stable] [scrollbar-width:thin]">
        {found.map((p) => (
          <li key={p.id} className="border-b border-line">
            <button type="button" aria-expanded={openId === p.id} onClick={() => setPicked(picked === p.id ? null : p.id)} className="flex min-h-14 w-full items-center justify-between gap-3 text-left row-hover">
              <strong className="font-semibold">{p.name}</strong>
              <span className="text-label text-sub">{placeName(w, p.dept, p.shift)}</span>
            </button>
            <AnimatePresence initial={false}>
              {openId === p.id && (
                <motion.div key="week" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
                  <PersonWeek w={w} person={p} onGo={onClose} />
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PersonWeek({ w, person, onGo }: { w: Workplace; person: Staff; onGo: () => void }) {
  const facts = [
    person.weekend === "없음" ? "주말에는 일하지 않습니다." : `주말 근무는 ${person.weekend}입니다.`,
    person.wish && !plannedMove(person) && `${wishText(w, person)}로 옮기고 싶어 합니다.`,
    plannedMove(person) && `${formatDay(plannedMove(person)!.on)}에 ${plannedMove(person)!.toName}로 옮깁니다.`,
    person.lastDay && `${formatDay(person.lastDay)}까지 일하고 퇴사합니다.`,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-3 pt-2 pb-5">
      <p className="text-label text-sub">{facts.join(" ")}</p>
      <WeekStrip w={w} person={person} onGo={onGo} />
      <Link href={`/staff/${person.id}`} onClick={onGo} className="flex min-h-11 w-fit items-center text-label underline">직원 정보 보기</Link>
    </div>
  );
}

/** 이번 주 근무 일곱 칸. 누르면 근무표의 그날로 간다. */
export function WeekStrip({ w, person, onGo }: { w: Workplace; person: Staff; onGo?: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label={`${person.name} 님의 이번 주 근무`} className="grid grid-cols-7 gap-1">
        {weekOf(w, person).map((d) => {
          const today = d.date === w.today;
          const text = d.shift ? shiftName(w.shifts, d.shift) : d.kind === "확인 필요" ? "확인" : d.kind === "쉼" ? "쉼" : "–";
          const look = `flex min-h-[68px] flex-col items-center justify-center rounded-input text-center leading-[1.4] ${today ? "bg-ink text-white" : "bg-fill"}`;
          const inner = (
            <>
              <span className={`text-note ${today ? "" : "text-sub"}`}>{Number(d.date.slice(8))} {weekdayOf(d.date)}</span>
              <span className={`max-w-full truncate px-0.5 ${d.shift ? "font-bold" : "font-medium"} ${d.kind === "확인 필요" && !today ? "text-signal" : ""}`}>{text}</span>
            </>
          );
          return (
            <li key={d.date} aria-current={today ? "date" : undefined} className="min-w-0">
              {d.kind === "기록 없음" ? <span className={look}>{inner}</span> : (
                <Link href={`/roster?date=${d.date}&staff=${person.id}`} onClick={onGo} className={`press ${look} ${today ? "hover:bg-ink-hover" : "hover:bg-line"}`}>{inner}</Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-note text-sub">날짜를 누르면 근무표에서 그날 근무를 고칠 수 있습니다.</p>
    </div>
  );
}
