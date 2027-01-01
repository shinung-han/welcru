"use client";

import { ArrowRight, CalendarRange, CalendarX, DoorOpen, IdCard, ListChecks, Megaphone, Pencil, RotateCcw, Save, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { DateInput } from "@/components/date-input";
import { WeekStrip } from "@/components/find-staff";
import { RollText } from "@/components/roll";
import { CallLink } from "@/components/call-link";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { StaffForm } from "@/components/staff-form";
import { inputLook } from "@/components/text-field";
import { TransferPanel } from "@/components/transfer-panel";
import { daysBetween, formatDay, formatYearDay } from "@/domain/dates";
import { deptName, hoursOf, placeName } from "@/domain/department";
import { stepsOf, TALK_STEPS } from "@/domain/onboarding";
import { openPlaces } from "@/domain/seats";
import { staffState, wishText } from "@/domain/staff";
import type { Staff } from "@/domain/types";
import { cancelLeaving, editStaff, setLeaving } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { changed } from "@/domain/changed";


export function StaffPersonView({ id }: { id: string }) {
  const w = useWorkplace();
  const [mode, setMode] = useState<"보기" | "고치기" | "퇴사">("보기");
  const p = w.staff.find((x) => x.id === id);
  const back = { href: "/staff", label: "직원" };
  if (!p) return <PageTitle back={back} title="직원을 찾을 수 없습니다">처음 상태로 되돌렸거나 발령을 미룬 사람입니다.</PageTitle>;
  const state = staffState(p, w.today);
  const hire = w.hires.find((h) => h.staffId === p.id);
  const days = p.joinedOn ? daysBetween(p.joinedOn, state === "퇴사" ? p.lastDay! : w.today) + 1 : null;
  const place = placeName(w, p.dept, p.shift);
  const title = state === "퇴사" ? `${p.name} 님은 ${formatDay(p.lastDay!)}에 퇴사했습니다`
    : state === "퇴사 예정" ? `${p.name} 님은 ${formatDay(p.lastDay!)}까지 일합니다` : `${p.name} 님은 ${place} 근무자입니다`;
  return (
    <>
      <PageTitle back={back} title={title} actions={mode === "보기" && <Button tone="secondary" icon={Pencil} onClick={() => setMode("고치기")}>수정</Button>}>
        {days === null ? "입사일이 적혀 있지 않습니다." : state === "퇴사" ? `${days.toLocaleString()}일 동안 일했습니다.` : `입사한 지 ${days.toLocaleString()}일째입니다.`}
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionTitle icon={IdCard}>직원 정보</SectionTitle>
          {mode === "고치기" ? (
            <StaffForm
              start={p} joinedFixed={Boolean(hire)} gone={state !== "재직"} onCancel={() => setMode("보기")}
              onSave={(d) => { updateWorkplace(editStaff(p.id, { name: d.name, dept: d.dept, shift: d.shift, weekend: d.weekend, phone: d.phone, joinedOn: d.joinedOn, wish: d.wish }), { kind: "배치", text: `${d.name} 님의 직원 정보를 고침` }); setMode("보기"); }}
            />
          ) : (
            <Facts items={[
              { label: "부서", value: deptName(w.departments, p.dept) },
              { label: "시간대", value: hoursOf(w, p.dept, [p.shift]) },
              { label: "주말 근무", value: p.weekend },
              { label: "연락처", value: p.phone ? <CallLink phone={p.phone} className="underline">{p.phone}</CallLink> : "없음" },
              { label: "입사일", value: p.joinedOn ? formatYearDay(p.joinedOn) : "모름" },
              ...(state === "재직" ? [{ label: "희망 자리", value: p.wish ? `${wishText(w, p)}, ${formatDay(p.wish.saidOn)}에 말함` : "없음" }] : []),
            ]} />
          )}
          {mode === "고치기" && hire && <p className="text-note text-sub">입사일은 <Link href={`/joining?who=${hire.id}`} className="text-ink underline">입사와 30일</Link>의 발령일에서 고칩니다.</p>}
        </section>
        <div className="flex flex-col gap-9">
          {state !== "퇴사" && (
            <section className="flex flex-col gap-3">
              <SectionTitle icon={CalendarRange}>이번 주 근무</SectionTitle>
              <WeekStrip w={w} person={p} />
            </section>
          )}
          <TransferPanel p={p} canMove={state === "재직"} />
          {hire && (
            <section>
              <div className="flex items-center justify-between gap-3">
                <SectionTitle icon={ListChecks}>30일 점검</SectionTitle>
                <Link href={`/joining?who=${hire.id}`} className="flex min-h-11 items-center text-label underline">{state === "재직" && !hire.done["30일째"] ? "기록" : "모두 보기"}</Link>
              </div>
              <ul>
                {stepsOf(hire, w.today).filter((s) => TALK_STEPS.includes(s.step)).map((s) => {
                  const talk = hire.talks.find((t) => t.step === s.step);
                  return (
                    <li key={s.step} className="grid grid-cols-[64px_minmax(0,1fr)_auto] gap-3 border-b border-line py-2.5 text-label">
                      <span className="font-semibold">{s.step}</span>
                      <span className="text-sub">{talk ? `${talk.plan}. ${talk.note}` : s.done ? "마침" : "아직 이야기하지 않음"}</span>
                      <span className={s.late ? "text-signal" : "text-sub"}>{s.done ? formatDay(s.done) : s.due && !hire.left ? `${formatDay(s.due)} 예정` : ""}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {mode === "퇴사" ? <LeaveForm p={p} onClose={() => setMode("보기")} />
            : state === "재직" ? <div><Button tone="secondary" icon={DoorOpen} onClick={() => setMode("퇴사")}>퇴사 등록</Button></div>
              : <Left p={p} onEdit={() => setMode("퇴사")} refill={hire?.left ? `/joining/${hire.id}/refill` : undefined} />}
        </div>
      </div>
    </>
  );
}

function LeaveForm({ p, onClose }: { p: Staff; onClose: () => void }) {
  const w = useWorkplace();
  const [day, setDay] = useState(p.lastDay ?? "");
  const [reason, setReason] = useState(p.leftReason ?? "");
  const early = Boolean(day && p.joinedOn && day < p.joinedOn);
  return (
    <section className="slide-in flex flex-col gap-4 rounded-panel border border-line p-6">
      <SectionTitle icon={CalendarX}>마지막 근무일과 이유</SectionTitle>
      <label className="flex flex-col gap-1.5 text-label text-sub">마지막 근무일<DateInput value={day} onDate={setDay} className={inputLook} /></label>
      <label className="flex flex-col gap-1.5 text-label text-sub">이유 (본인이 말한 경우에만)<input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={inputLook} /></label>
      <p className={`text-note ${early ? "text-signal" : "text-sub"}`}>{early ? "입사일보다 앞선 날짜입니다." : `기록하면 ${placeName(w, p.dept, p.shift)} 빈자리에 바로 반영됩니다. 지난 날짜를 적으면 퇴사한 직원으로 옮겨집니다.`}</p>
      <FormActions>
        <Button tone="secondary" icon={X} onClick={onClose}>취소</Button>
        <Button icon={Save} disabled={!day || early || !changed([p.lastDay, p.leftReason], [day, reason])} onClick={() => { updateWorkplace(setLeaving(p.id, day, reason.trim()), { kind: "배치", text: `${p.name} 님의 마지막 근무일을 ${formatDay(day)}로 기록함` }); onClose(); }}>저장</Button>
      </FormActions>
    </section>
  );
}

function Left({ p, onEdit, refill }: { p: Staff; onEdit: () => void; refill?: string }) {
  const w = useWorkplace();
  const gap = openPlaces(w).find((x) => x.dept.id === p.dept && x.shift.id === p.shift)?.gap ?? 0;
  return (
    <section className="flex flex-col items-start gap-4 rounded-panel bg-ink p-7 max-sm:p-5 text-white">
      <div>
        <h2 className="text-title font-bold"><RollText>{gap ? `${placeName(w, p.dept, p.shift)}에 빈자리가 ${gap}명 있습니다` : `${placeName(w, p.dept, p.shift)}의 빈자리는 채워졌습니다`}</RollText></h2>
        <p className="text-on-ink-sub">마지막 근무일은 {formatYearDay(p.lastDay!)}입니다. {p.leftReason ? `본인이 말한 이유: ${p.leftReason}` : "이유는 적혀 있지 않습니다."}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {gap > 0 && <ButtonLink tone="inverse" icon={refill ? ArrowRight : Megaphone} href={refill ?? "/postings/new"}>{refill ? "빈자리 채우기" : "새 공고"}</ButtonLink>}
        <Button tone="inverse" icon={Pencil} onClick={onEdit}>수정</Button>
        <Button tone="inverse" icon={RotateCcw} onClick={() => updateWorkplace(cancelLeaving(p.id), { kind: "배치", text: `${p.name} 님의 퇴사를 취소함` })}>퇴사 취소</Button>
      </div>
    </section>
  );
}
