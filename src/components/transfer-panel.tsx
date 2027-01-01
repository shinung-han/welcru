"use client";

import { ArrowRightLeft, EyeOff, Pencil, RotateCcw, Save, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { formatDay, formatYearDay } from "@/domain/dates";
import { placeName, shiftsOf } from "@/domain/department";
import { countSeats } from "@/domain/seats";
import { moveDateProblem, pastMoves, plannedMove, samePlace, wishPlace } from "@/domain/transfer";
import { TRANSFER_WHYS, type Place, type Staff, type Transfer, type Workplace } from "@/domain/types";
import { cancelTransfer, clearTransferNote, setTransfer } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { Button } from "./button";
import { ChoiceGroup } from "./choice-group";
import { DateInput } from "./date-input";
import { inputLook } from "./text-field";
import { SectionTitle } from "./section-title";
import { FormActions } from "./form-actions";
import { changed } from "@/domain/changed";
import { DeptOptions, ShiftOptions } from "./options";
import { Guide } from "./guide";


/** 부서나 시간대 이동 등록과 이력. 재직 중인 사람만 새로 등록할 수 있다. */
export function TransferPanel({ p, canMove }: { p: Staff; canMove: boolean }) {
  const [editing, setEditing] = useState(false);
  const next = plannedMove(p);
  const past = pastMoves(p);
  if (!canMove && !next && !past.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle icon={ArrowRightLeft}>부서와 시간대 이동</SectionTitle>
      {editing ? <TransferForm p={p} start={next} onClose={() => setEditing(false)} /> : next ? (
        <div className="flex flex-col items-start gap-4 rounded-panel bg-fill p-6">
          <div>
            <p className="font-semibold">{formatYearDay(next.on)}에 {next.toName}로 옮깁니다</p>
            <p className="text-label text-sub">{next.why}. 전날까지는 {next.fromName}에서 일합니다.</p>
            {next.note && <p className="text-label text-sub">{next.note}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {canMove && <Button tone="onFill" icon={Pencil} onClick={() => setEditing(true)}>수정</Button>}
            <Button tone="onFill" icon={RotateCcw} onClick={() => updateWorkplace(cancelTransfer(p.id), { kind: "배치", text: `${p.name} 님의 이동을 취소함` })}>이동 취소</Button>
          </div>
        </div>
      ) : canMove && <div><Button tone="secondary" icon={ArrowRightLeft} onClick={() => setEditing(true)}>이동 등록</Button></div>}
      {past.length > 0 && (
        <ul aria-label="이동 이력">
          {past.map((t) => (
            <li key={t.id} className="border-b border-line py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{t.fromName}에서 {t.toName}로</span>
                <span className="text-label text-sub">{formatYearDay(t.on)}, {t.why}</span>
              </div>
              {t.note && (
                <p className="flex flex-wrap items-center justify-between gap-x-3 text-label text-sub">{t.note}
                  <button type="button" onClick={() => updateWorkplace(clearTransferNote(p.id, t.id), { kind: "배치", text: `${p.name} 님의 이동 메모를 지움` })} className="min-h-11 underline">메모 지우기</button>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TransferForm({ p, start, onClose }: { p: Staff; start?: Transfer; onClose: () => void }) {
  const w = useWorkplace();
  const wish = wishPlace(p);
  const hoped = wish && !samePlace(wish, p) ? wish : null;
  const [why, setWhy] = useState<Transfer["why"] | "">(start?.why ?? (hoped ? "본인 요청" : ""));
  const [on, setOn] = useState(start?.on ?? "");
  const [dept, setDept] = useState(start?.to.dept ?? hoped?.dept ?? p.dept);
  const [shift, setShift] = useState(start?.to.shift ?? hoped?.shift ?? p.shift);
  const [note, setNote] = useState(start?.note ?? "");
  /** 새 부서에 없는 시간대였으면 그 부서의 첫 시간대로 바꾼다. */
  const pickDept = (id: string) => { const list = shiftsOf(w, id); setDept(id); if (!list.some((s) => s.id === shift)) setShift(list[0].id); };
  const problem = moveDateProblem(p, on);
  const same = samePlace({ dept, shift }, p);
  const ready = why && on && !same && !problem;
  const edited = !start || changed({ why: start.why, on: start.on, to: start.to, note: start.note }, { why, on, to: { dept, shift }, note });
  const save = ready ? setTransfer(p.id, { on, to: { dept, shift }, why, note: note.trim() }) : null;
  const label = "flex min-w-0 flex-col gap-1.5 text-label text-sub";
  return (
    <div className="slide-in flex flex-col gap-4 rounded-panel border border-line p-6">
      <div className="flex flex-col gap-1.5 text-label text-sub">누가 정했나요?<ChoiceGroup form label="이동 사유" options={TRANSFER_WHYS} value={why ? [why] : []} onPick={setWhy} /></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>옮길 부서
          <select value={dept} onChange={(e) => pickDept(e.target.value)} className={inputLook}><DeptOptions of={w.departments} /></select>
        </label>
        <label className={label}>옮긴 뒤 시간대
          <select value={shift} onChange={(e) => setShift(e.target.value)} className={inputLook}><ShiftOptions of={shiftsOf(w, dept)} /></select>
        </label>
        <label className={label}>새 자리에서 일하는 첫날<DateInput value={on} onDate={setOn} className={inputLook} /></label>
      </div>
      <label className={label}>메모 (적지 않아도 됩니다)<input value={note} maxLength={100} placeholder="사실만 짧게" onChange={(e) => setNote(e.target.value)} className={inputLook} /></label>
      <Guide items={[
        { icon: TriangleAlert, text: "민원 때문이라도 민원인이나 환자의 이름, 병명, 자세한 내용은 적지 마세요." },
        { icon: EyeOff, text: "사유와 메모는 이 화면에만 보입니다." },
      ]} />
      {same && <p className="text-label text-sub">지금은 {placeName(w, p.dept, p.shift)}입니다. 부서나 시간대 중 하나를 바꿔 주세요.</p>}
      {problem && <p role="alert" className="text-label text-signal">{problem}</p>}
      {save && <Effect before={w} after={save(w)} places={[{ dept: p.dept, shift: p.shift }, { dept, shift }]} future={on > w.today} />}
      <FormActions>
        <Button tone="secondary" icon={X} onClick={onClose}>취소</Button>
        <Button icon={Save} disabled={!save || !edited} onClick={() => { if (!save) return; updateWorkplace(save, { kind: "배치", text: `${p.name} 님의 이동을 등록함: ${formatDay(on)}부터 ${placeName(w, dept, shift)}` }); onClose(); }}>저장</Button>
      </FormActions>
    </div>
  );
}

/** 등록하면 두 부서의 빈자리가 어떻게 되는지 */
function Effect({ before, after, places, future }: { before: Workplace; after: Workplace; places: Place[]; future: boolean }) {
  const gap = (w: Workplace, x: Place) => countSeats(w, {}, x.dept).find((s) => s.shift.id === x.shift)?.gap ?? 0;
  return (
    <div className="rounded-item bg-fill px-5 py-3.5 text-label" aria-live="polite">
      {places.map((x) => {
        const [a, b] = [gap(before, x), gap(after, x)];
        return <p key={`${x.dept} ${x.shift}`}>{placeName(before, x.dept, x.shift)} 빈자리: {a === b ? `${a}명 그대로` : `${a}명에서 ${b}명으로`}</p>;
      })}
      <p className="text-sub">{future ? "배치판에는 예정으로 바로 나옵니다. 근무표는 그날부터 바뀝니다." : "지난 날짜나 오늘이면 바로 옮깁니다."}</p>
    </div>
  );
}
