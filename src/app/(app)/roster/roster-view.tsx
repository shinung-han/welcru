"use client";

import { ColumnHead } from "@/components/column-head";
import { Ban, CalendarDays, Check, ChevronLeft, ChevronRight, Search, UserX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonLook } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { FindStaff } from "@/components/find-staff";
import { FileButton } from "@/components/file-button";
import { showOnPhone, usePhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { Roll, RollText } from "@/components/roll";
import { inputLook } from "@/components/text-field";
import { addDays, formatDay, formatDayFull, mondayOf, weekdayOf } from "@/domain/dates";
import { parseRosterRows, unreadCells, type ReadRoster } from "@/domain/import-roster";
import { shiftName } from "@/domain/shift-name";
import { deptName, shiftsOf } from "@/domain/department";
import type { Department } from "@/domain/types";
import { workingStaff } from "@/domain/staff";
import { placeOn } from "@/domain/transfer";
import { countDay, staffOn } from "@/domain/seats";
import { applyRoster, setRosterCell } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { DeptOptions } from "@/components/options";
import { readSheet } from "@/state/read-sheet";
import { Guide } from "@/components/guide";

const OFF = "쉼";

export function RosterView({ loadExample, date, staffId }: { loadExample: boolean; date?: string; staffId?: string }) {
  const w = useWorkplace();
  const phone = usePhone();
  // 근무자 찾기에서 넘어오면 그 사람의 그날 근무를 펼친 채로 시작한다.
  const person = w.staff.find((p) => p.id === staffId);
  const first = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date.startsWith(w.roster.month) ? date : w.today;
  const cell = person && w.roster.cells[person.id]?.[Number(first.slice(8)) - 1];
  const [week, setWeek] = useState(() => mondayOf(first));
  const [picked, setPicked] = useState({ date: first, shift: cell && "shift" in cell ? cell.shift : person?.shift ?? w.shifts[0].id, find: person?.name ?? "" });
  const [deptPick, setDept] = useState("");
  const dept = w.departments.some((d) => d.id === deptPick) ? deptPick : undefined;
  const [read, setRead] = useState<ReadRoster | null>(null);
  const [error, setError] = useState("");

  async function open(file: Blob) {
    setRead(null);
    setError("");
    try {
      const result = parseRosterRows(await readSheet(file), w);
      if ("error" in result) setError(result.error);
      else setRead(result);
    } catch {
      setError("파일을 열지 못했습니다. 엑셀(.xlsx)로 저장한 파일인지 확인해 주세요.");
    }
  }
  async function openExample() {
    try {
      const res = await fetch("/samples/roster-2027-01.xlsx");
      if (!res.ok) throw new Error();
      await open(await res.blob());
    } catch {
      setError("예시 파일을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
    }
  }
  const started = useRef(false);
  useEffect(() => {
    if (!loadExample || started.current) return;
    started.current = true;
    void openExample();
  });

  const inMonth = (d: string) => d.startsWith(w.roster.month);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const rows = shiftsOf(w, dept);
  const shift = rows.find((s) => s.id === picked.shift) ?? rows[0];
  const unread = unreadCells(w)[0];
  /** 주를 옮긴다. 휴대폰은 하루씩 보므로 그 주의 첫날도 함께 고른다. */
  const goWeek = (n: number) => {
    const to = addDays(week, n);
    setWeek(to);
    if (phone) setPicked({ date: Array.from({ length: 7 }, (_, i) => addDays(to, i)).find(inMonth)!, shift: shift.id, find: "" });
  };
  const monthName = `${Number(w.roster.month.slice(5))}월`;

  return (
    <>
      <PageTitle
        back={{ href: "/board", label: "배치판" }}
        title={`${monthName} 근무표에서 ${workingStaff(w).length}명의 근무를 읽었습니다`}
        actions={
          <>
            <FindStaff className={buttonLook("secondary")}><Search aria-hidden className="-ml-1 size-[18px]" />근무자 찾기</FindStaff>
            <FileButton label="엑셀 올리기" accept=".xlsx" onFile={open} />
          </>
        }
      >
        날짜마다 몇 명이 부족한지 봅니다. 칸을 누르면 고칠 수 있습니다.{" "}
        <button type="button" onClick={openExample} className="min-h-11 text-ink underline">예시 근무표 넣기</button>
      </PageTitle>

      <div role="status">
        {error && <p className="rounded-panel border border-signal px-6 py-5 max-sm:px-5 text-signal">{error}</p>}
        {read && (
          <ReadSummary
            read={read}
            departments={w.departments}
            onApply={(leave) => { updateWorkplace(applyRoster(read, leave), { kind: "배치", text: `근무표에서 ${read.staff.length}명의 근무를 반영함${leave.length ? `, ${leave.length}명을 퇴사로 옮김` : ""}` }); setRead(null); }}
            onCancel={() => setRead(null)}
          />
        )}
      </div>

      {unread && !read && (
        <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-panel border border-signal px-6 py-5 max-sm:px-5">
          <div className="flex-[1_1_360px]">
            <strong className="font-semibold">읽지 못한 칸이 {unreadCells(w).length}개 있습니다</strong>
            <p className="text-label text-sub">
              {unread.staff.name} 님의 {formatDay(`${w.roster.month}-${String(unread.day + 1).padStart(2, "0")}`)} 칸에 &ldquo;{unread.raw}&rdquo;라고 적혀 있습니다. 어느 쪽인가요?
            </p>
          </div>
          <ChoiceGroup form
            label={`${unread.staff.name} 님의 근무`}
            options={[...shiftsOf(w, unread.staff.dept).map((s) => s.name), OFF]}
            value={[]}
            onPick={(name) => {
              const s = w.shifts.find((x) => x.name === name);
              updateWorkplace(setRosterCell(unread.staff.id, unread.day, s ? { shift: s.id } : { off: true }), { kind: "배치", text: `${unread.staff.name} 님의 읽지 못한 칸을 ${name}로 정함` });
            }}
          />
        </section>
      )}

      <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
        <section aria-label="날짜별 인원" className="min-w-0 flex-[1_1_640px]">
          <div className="mb-4 flex flex-wrap gap-2 max-sm:[&>button]:flex-1">
            <select aria-label="부서" value={dept ?? ""} onChange={(e) => setDept(e.target.value)} className={`${inputLook} max-sm:w-full`}>
              <option value="">모든 부서</option>
              <DeptOptions of={w.departments} />
            </select>
            <Button tone="secondary" icon={ChevronLeft} disabled={!inMonth(addDays(week, -1))} onClick={() => goWeek(-7)}>지난주</Button>
            <Button tone="secondary" icon={ChevronRight} disabled={!inMonth(addDays(week, 7))} onClick={() => goWeek(7)}>다음 주</Button>
          </div>
          {phone ? <DayByShift days={days} inMonth={inMonth} dept={dept} picked={{ date: picked.date, shift: shift.id }} onPick={(date, shift) => setPicked({ date, shift, find: "" })} /> : <div className="relative overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[620px] table-fixed text-center">
              <caption className="sr-only">{formatDay(week)}부터 일주일의 시간대별 인원</caption>
              <thead>
                <tr className="border-b border-line text-note text-sub">
                  <th scope="col" className="w-16 pb-2.5 font-normal"><ColumnHead>시간대</ColumnHead></th>
                  {days.map((d) => <th key={d} scope="col" className="pb-2.5 font-normal">{Number(d.slice(8))} {weekdayOf(d)}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className="border-b border-line">
                    <th scope="row" className="truncate text-figure font-bold">{s.name}</th>
                    {days.map((d) => {
                      if (!inMonth(d)) return <td key={d} className="text-sub">–</td>;
                      const { have, gap } = countDay(w, s, d, dept);
                      const on = picked.date === d && shift.id === s.id;
                      return (
                        <td key={d} className="px-0.5 py-1">
                          <button
                            type="button"
                            aria-pressed={on}
                            aria-label={`${formatDay(d)} ${s.name} ${have}명, ${gap ? `${gap}명 부족` : "채워짐"}`}
                            onClick={() => { setPicked({ date: d, shift: s.id, find: "" }); showOnPhone("day"); }}
                            className={`press h-[76px] w-full rounded-item leading-[1.4] ${on ? "bg-ink text-white" : "hover:bg-hover"}`}
                          >
                            <span className="block text-section font-semibold"><Roll value={have} /></span>
                            <span className={`block text-note ${on ? "" : gap ? "text-signal" : "text-sub"}`}>{gap ? `${gap}명 부족` : "채워짐"}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
        </section>
        <DayPanel key={`${picked.date} ${shift.id}`} dept={dept} date={picked.date} shiftId={shift.id} find={picked.find} />
      </div>
      <Guide items={[
        { icon: CalendarDays, text: "빈자리를 찾는 데 필요한 인원만 읽습니다." },
        { icon: Ban, text: "근무표를 대신 짜거나 출퇴근, 연차, 급여를 계산하지 않습니다." },
      ]} />
    </>
  );
}

/** 휴대폰에서 보는 근무표. 위에서 날짜를 고르면 그날의 시간대별 인원이 나온다. */
function DayByShift({ days, inMonth, dept, picked, onPick }: { days: string[]; inMonth: (d: string) => boolean; dept?: string; picked: { date: string; shift: string }; onPick: (date: string, shift: string) => void }) {
  const w = useWorkplace();
  const rows = shiftsOf(w, dept);
  const shownDay = days.includes(picked.date) ? picked.date : days.find(inMonth)!;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="날짜" className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const on = d === shownDay;
          const short = inMonth(d) && rows.some((s) => countDay(w, s, d, dept).gap);
          return (
            <button key={d} type="button" aria-pressed={on} disabled={!inMonth(d)} aria-label={`${formatDay(d)}${short ? ", 부족한 시간대 있음" : ""}`} onClick={() => onPick(d, picked.shift)} className={`press flex h-16 flex-col items-center justify-center rounded-item disabled:opacity-35 ${on ? "bg-ink text-white" : ""}`}>
              <span className={`text-note leading-tight ${on ? "" : "text-sub"}`}>{weekdayOf(d)}</span>
              <span className="leading-tight font-semibold">{Number(d.slice(8))}</span>
              <span aria-hidden className={`mt-1 size-1.5 rounded-pill ${short ? "bg-signal-dot" : ""}`} />
            </button>
          );
        })}
      </div>
      <ul className="border-t border-line">
        {rows.map((s) => {
          const { have, need, gap } = countDay(w, s, shownDay, dept);
          const on = picked.date === shownDay && picked.shift === s.id;
          return (
            <li key={s.id} className="border-b border-line">
              <button type="button" aria-pressed={on} onClick={() => onPick(shownDay, s.id)} className={`flex min-h-14 w-full items-center gap-3 rounded-item px-3 text-left ${on ? "bg-fill" : ""}`}>
                <strong className="min-w-0 flex-1 truncate text-section font-bold">{s.name}</strong>
                <span className="text-label whitespace-nowrap text-sub">{have} / {need}명</span>
                <span className={`min-w-[72px] text-right text-label whitespace-nowrap ${gap ? "font-semibold text-signal" : "text-sub"}`}>{gap ? `${gap}명 부족` : "채워짐"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReadSummary({ read, departments, onApply, onCancel }: { read: ReadRoster; departments: Department[]; onApply: (leave: string[]) => void; onCancel: () => void }) {
  // 이름 오타나 휴직일 수 있어, 고르지 않으면 재직으로 둔다.
  const [leave, setLeave] = useState<string[]>([]);
  const unread = Object.values(read.cells).flat().filter((c) => "unread" in c).length;
  const some = (names: string[]) => names.slice(0, 5).join(", ") + (names.length > 5 ? ` 외 ${names.length - 5}명` : "");
  return (
    <div className="flex flex-col gap-4">
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-panel bg-ink p-7 max-sm:p-5 text-white">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-title font-bold"><RollText>파일에서 {read.staff.length}명을 읽었습니다</RollText></h2>
        <ul className="text-label text-on-ink-sub">
          <li>{read.added.length ? `새로 생긴 이름: ${some(read.added)}. 부서 열이 없으면 첫 부서에 두니 직원 메뉴에서 고쳐 주세요.` : "새로 생긴 이름은 없습니다."}</li>
          <li>{read.missing.length ? `파일에 없는 직원이 ${read.missing.length}명 있습니다. ${leave.length ? `${leave.length}명은 퇴사로 옮기고 나머지는 재직으로 둡니다.` : "아래에서 퇴사로 고르지 않으면 모두 재직으로 둡니다."}` : "파일에서 빠진 직원도 없습니다."}</li>
          <li>{unread ? `읽지 못한 칸 ${unread}개는 반영한 뒤 하나씩 여쭤봅니다.` : "모든 칸을 읽었습니다."}</li>
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button tone="inverse" icon={Check} onClick={() => onApply(leave)}>반영</Button>
        <button type="button" onClick={onCancel} className="flex min-h-12 items-center gap-2 px-4 font-semibold focus-visible:outline-white"><X aria-hidden className="size-[18px]" />취소</button>
      </div>
    </section>
    {read.missing.length > 0 && (
      <section className="rounded-panel border border-line px-7 py-6 max-sm:p-5">
        <SectionTitle icon={UserX}>근무표에 없는 {read.missing.length}명</SectionTitle>
        <p className="text-label text-sub">이름이 잘못 적혔다면 취소하고 파일을 고쳐 다시 올려 주세요. 퇴사로 고르면 마지막 근무일은 어제로 적힙니다. 직원 메뉴에서 고칠 수 있습니다.</p>
        <ul className="mt-3 max-h-[360px] overflow-y-auto overscroll-y-contain">
          {read.missing.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5">
              <span><strong className="mr-2.5 font-semibold">{p.name}</strong><span className="text-label text-sub">{deptName(departments, p.dept)}</span></span>
              <ChoiceGroup form label={`${p.name} 님`} options={["재직 유지", "퇴사"]} value={[leave.includes(p.id) ? "퇴사" : "재직 유지"]} onPick={(x) => setLeave([...leave.filter((id) => id !== p.id), ...(x === "퇴사" ? [p.id] : [])])} />
            </li>
          ))}
        </ul>
      </section>
    )}
    </div>
  );
}

function DayPanel({ date, shiftId, find, dept }: { date: string; shiftId: string; find: string; dept?: string }) {
  const w = useWorkplace();
  const [query, setQuery] = useState(find);
  const shift = w.shifts.find((s) => s.id === shiftId)!;
  const day = Number(date.slice(8)) - 1;
  const { have, need, gap } = countDay(w, shift, date, dept);
  const word = query.trim();
  // 이름을 찾을 때는 다른 시간대나 쉬는 사람도 나와야 이 시간대로 부를 수 있다.
  const people = word ? w.staff.filter((p) => p.name.includes(word) && !(p.lastDay && date > p.lastDay)) : staffOn(w, shiftId, date, dept);
  const cellOf = (id: string) => w.roster.cells[id]?.[day];

  return (
    <section id="day" className="flex w-full scroll-mt-4 flex-col gap-3 lg:max-w-[340px] lg:flex-[1_1_280px]">
      <h2 className="text-title font-bold">{formatDayFull(date)}, {dept && `${deptName(w.departments, dept)} `}{shift.name}</h2>
      <p className="text-sub">
        {have}명이 일하고 정원은 {need}명입니다.{gap > 0 && ` ${gap}명이 부족합니다.`}
      </p>
      <input type="search" aria-label="근무자 이름으로 찾기" placeholder="이름으로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} className={inputLook} />
      <ul className="max-h-[420px] overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]">
        {people.map((p) => {
          const cell = cellOf(p.id);
          if (!cell) return null;
          const value = "shift" in cell ? cell.shift : "off" in cell ? OFF : "";
          return (
            <li key={p.id} className="flex min-h-[60px] items-center justify-between gap-3 border-b border-line">
              <span><strong className="font-semibold">{p.name}</strong><span className="block text-note text-sub">{deptName(w.departments, placeOn(p, date).dept)}</span></span>
              <select
                aria-label={`${p.name} 님의 이날 근무`}
                value={value}
                onChange={(e) => {
                  const to = e.target.value;
                  updateWorkplace(setRosterCell(p.id, day, to === OFF ? { off: true } : { shift: to }), { kind: "배치", text: `${p.name} 님의 ${formatDay(date)} 근무를 ${w.shifts.find((s) => s.id === to)?.name ?? OFF}로 고침` });
                }}
                className="h-11 w-[118px] shrink-0 rounded-input border border-control bg-white px-3 text-body"
              >
                {value === "" && "unread" in cell && <option value="">{cell.unread}</option>}
                {shiftsOf(w, placeOn(p, date).dept).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {value && value !== OFF && !shiftsOf(w, placeOn(p, date).dept).some((s) => s.id === value) && <option value={value}>{shiftName(w.shifts, value)}</option>}
                <option value={OFF}>{OFF}</option>
              </select>
            </li>
          );
        })}
      </ul>
      {people.length === 0 && <p className="text-sub">{word ? "찾는 이름이 없습니다." : "일하는 사람이 없습니다."}</p>}
      <p className="text-note text-sub">
        바꾸면 이날 인원에만 반영됩니다.<br />고정 시간대, 부서, 퇴사는 직원 메뉴에서 바꿉니다.
      </p>
    </section>
  );
}
