"use client";

import { deptName, hoursOf, shiftsOf } from "@/domain/department";
import { CircleHelp, ClipboardPaste, ListChecks, MessageSquare, PenLine, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DeptOptions } from "@/components/options";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { EXAMPLE_REPLY } from "@/data/example-reply";
import { fixesOf } from "@/domain/ai-record";
import { messageLabel } from "@/domain/messages";
import { acceptReply, EMPTY_REPLY, keepShifts, readReply, type ReplyDraft } from "@/domain/read-reply";
import { formatDay, formatHours, formatStamp } from "@/domain/dates";
import { shiftNames } from "@/domain/shift-name";
import type { Applicant, Workplace } from "@/domain/types";
import { addAiRead, saveReply, setApplicantDept } from "@/state/actions";
import { askAi } from "@/state/ask-ai";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { changed } from "@/domain/changed";
import { Guide } from "@/components/guide";
import { usePhone } from "@/state/use-phone";
import { ReplyPhone, type ReplyItem } from "./reply-phone";

const ALL_FINE = "모두 올 수 있음";
const KEEP = ["괜찮음", "원하지 않음"] as const;

export function ReplyView({ id }: { id: string }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  if (!a || a.erased || a.outcome) return <PageTitle back={a && !a.erased ? { href: `/people/${id}`, label: `${a.name} 님` } : { href: "/people", label: "지원자" }} title="답을 적을 수 없는 지원자입니다">{a?.outcome ? "이미 결과를 정했습니다. 다시 검토를 누른 뒤 적어 주세요." : "처음 상태로 되돌렸거나 지운 지원자입니다."}</PageTitle>;
  return <Form a={a} w={w} />;
}

function Form({ a, w }: { a: Applicant; w: Workplace }) {
  const router = useRouter();
  const phone = usePhone();
  const [text, setText] = useState("");
  /** 부서를 바꾸면 그 부서의 시간대와 시각으로 고른다. 저장할 때 함께 적는다. 미정이어도 저장할 수 있다. */
  const [dept, setDept] = useState(a.dept);
  const [all, setD] = useState<ReplyDraft>(a.answers ? { ...a.answers, keepConsent: a.keepConsent ?? null } : EMPTY_REPLY);
  const [read, setRead] = useState<"" | "AI" | "규칙">("");
  const [usedUp, setUsedUp] = useState("");
  /** AI가 채운 그대로의 값과 그때의 글. 저장할 때 무엇을 고쳤는지 견준다. */
  const [byAi, setByAi] = useState<{ draft: ReplyDraft; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const shifts = shiftsOf(w, dept);
  /** 부서에 없는 시간대는 화면과 저장에서만 뺀다. 고른 것은 남아 있어 부서를 되돌리면 다시 나온다. */
  const d = keepShifts(all, shifts);
  const lost = all.shifts.filter((id) => !d.shifts.includes(id));
  const set = (patch: Partial<ReplyDraft>) => setD({ ...all, ...patch });
  const asked = w.messages.filter((m) => m.applicantId === a.id && m.sentAt).at(-1);

  async function split() {
    setBusy(true);
    const ai = await askAi("/api/read-reply", { text: text.trim(), today: w.today, shifts: shifts.map(({ id, name, start, end }) => ({ id, name, start, end })) });
    const next = ai.data && acceptReply(ai.data as ReplyDraft, shifts, w.today);
    setUsedUp(ai.usedUp);
    setRead(next ? "AI" : "규칙");
    setByAi(next && { draft: next, text });
    setD(next ?? readReply(text, shifts, w.today));
    setBusy(false);
  }
  const hard = new Map(d.shifts.map((id) => [`${shiftNames(shifts, [id])}는 어려움`, id]));
  const byName = new Map(shifts.map((x) => [x.name, x]));
  const hoursNote = (n: string) => { const x = byName.get(n)!; return Object.keys(x.hours ?? {}).length && !dept ? "부서마다 다름" : formatHours(x); };
  const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const before = a.answers && { ...a.answers, shifts: a.answers.shifts.toSorted(), keepConsent: a.keepConsent ?? null };
  const edited = !before || dept !== a.dept || Boolean(text.trim()) || changed(before, { ...d, shifts: d.shifts.toSorted() });
  const ready = d.shifts.length > 0 && d.cannotReach !== null;

  function save() {
    const keep = saveReply(a.id, {
      shifts: shifts.filter((s) => d.shifts.includes(s.id)).map((s) => s.id), cannotReach: d.cannotReach!, weekend: d.weekend, canStartOn: d.canStartOn, experience: d.experience,
    }, d.keepConsent ?? undefined, text, stampNow());
    const note = byAi && addAiRead(a.id, fixesOf(keepShifts(byAi.draft, shifts), d, byAi.text, shifts, a.name));
    const place = setApplicantDept(a.id, dept);
    updateWorkplace((x) => { const next = keep(dept === a.dept ? x : place(x)); return note ? note(next) : next; }, { kind: "지원자", text: `${a.name} 님의 근무 조건을 적음` });
    router.push(`/people/${a.id}`);
  }
  const blank = [!d.shifts.length, d.shifts.length > 0 && d.cannotReach === null, !d.weekend, !d.canStartOn, !d.experience, d.keepConsent === null].filter(Boolean).length;
  const check = Boolean(read);
  /** 질문마다 답을 고르는 칸(form)과 고른 답(value). PC는 모두 펼쳐 보이고 휴대폰은 확인할 것부터 보인다. */
  const items: ReplyItem[] = [
    {
      key: "dept", title: "지원 부서", missing: false, value: dept ? deptName(w.departments, dept) : "부서 미정",
      form: (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <select aria-label="지원 부서" value={dept ?? ""} onChange={(e) => setDept(e.target.value || undefined)} className={inputLook}>
            <option value="">부서 미정</option>
            <DeptOptions of={w.departments} />
          </select>
          <p role="status" className={`min-w-0 flex-[1_1_200px] text-label ${lost.length ? "text-signal" : "text-sub"}`}>
            {lost.length ? `${deptName(w.departments, dept)}에는 ${shiftNames(w.shifts, lost)} 근무가 없습니다. 저장하면 빠집니다.` : dept ? "" : "나중에 정해도 됩니다."}
          </p>
        </div>
      ),
    },
    {
      key: "shifts", title: "일할 수 있는 시간", missing: !d.shifts.length, value: !d.shifts.length ? "" : d.shifts.length === 1 ? hoursOf(w, dept, d.shifts) : shiftNames(shifts, d.shifts),
      form: (
        <ChoiceGroup form many label="일할 수 있는 시간" note={hoursNote} options={[...byName.keys()]} value={d.shifts.map((id) => shiftNames(shifts, [id]))}
          onPick={(n) => { const picked = toggle(d.shifts, byName.get(n)!.id); set({ shifts: picked, cannotReach: d.cannotReach && d.cannotReach.filter((x) => picked.includes(x)) }); }} />
      ),
    },
    {
      key: "reach", title: "시간에 맞춰 출근", missing: d.shifts.length > 0 && d.cannotReach === null, value: d.cannotReach === null || !d.shifts.length ? "" : d.cannotReach.length ? `${shiftNames(shifts, d.cannotReach)}는 어려움` : ALL_FINE,
      form: d.shifts.length ? (
        <ChoiceGroup form many label="시간에 맞춰 출근" options={[ALL_FINE, ...hard.keys()]} value={d.cannotReach === null ? [] : d.cannotReach.length ? [...hard].filter(([, id]) => d.cannotReach!.includes(id)).map(([l]) => l) : [ALL_FINE]}
          onPick={(l) => set({ cannotReach: l === ALL_FINE ? [] : toggle(d.cannotReach ?? [], hard.get(l)!) })} />
      ) : <p className="flex min-h-11 items-center text-label text-sub">일할 수 있는 시간을 먼저 골라 주세요.</p>,
    },
    {
      key: "weekend", title: "주말 근무", missing: !d.weekend, value: d.weekend ?? "",
      form: (
        <ChoiceGroup form label="주말 근무" options={["매주", "격주", "평일만"] as const} value={d.weekend ? [d.weekend] : []} onPick={(v) => set({ weekend: d.weekend === v ? null : v })} />
      ),
    },
    {
      key: "start", title: "시작할 수 있는 날", missing: !d.canStartOn, value: d.canStartOn ? (d.canStartOn <= w.today ? "바로" : formatDay(d.canStartOn)) : "",
      form: (
        <div className="flex flex-wrap items-center gap-2">
          <ChoiceGroup form label="시작할 수 있는 날" options={["바로"]} value={d.canStartOn && d.canStartOn <= w.today ? ["바로"] : []} onPick={() => set({ canStartOn: w.today })} />
          <DateInput aria-label="시작할 수 있는 날짜" min={w.today} value={d.canStartOn ?? ""} onDate={(v) => set({ canStartOn: v || null })} className={inputLook} />
        </div>
      ),
    },
    {
      key: "experience", title: "비슷한 일을 한 기간", missing: !d.experience, value: d.experience ?? "",
      form: (
        <ChoiceGroup form label="비슷한 일을 한 기간" options={["1년 이상", "1년 미만", "처음"] as const} value={d.experience ? [d.experience] : []} onPick={(v) => set({ experience: d.experience === v ? null : v })} />
      ),
    },
    {
      key: "keep", title: "6개월 안에 다시 연락", missing: d.keepConsent === null, value: d.keepConsent === null ? "" : KEEP[d.keepConsent ? 0 : 1],
      form: (
        <ChoiceGroup form label="6개월 동안 연락처를 두고 다시 연락해도 되는지" options={KEEP} value={d.keepConsent === null ? [] : [KEEP[d.keepConsent ? 0 : 1]]} onPick={(v) => set({ keepConsent: v === KEEP[0] })} />
      ),
    },
  ];
  const back = { href: `/people/${a.id}`, label: `${a.name} 님` };
  const warn = "나누기를 누르면 이 글이 외부 AI(Anthropic)로 전송됩니다. 실제 사람의 정보는 넣지 마세요.";
  if (phone) return (
    <ReplyPhone name={a.name} back={back} text={text} onText={setText} busy={busy} onSplit={split} warn={warn} items={items} read={read} usedUp={usedUp} started={Boolean(a.answers)}
      problem={lost.length ? `${deptName(w.departments, dept)}에는 ${shiftNames(w.shifts, lost)} 근무가 없습니다. 저장하면 빠집니다.` : ""} canSave={ready && edited} ready={ready} onSave={save} />
  );
  return (
    <>
      <PageTitle back={back} title={`${a.name} 님에게 받은 답을 적습니다`}>받은 문자를 붙여 넣으면 AI가 항목별로 나눠 채웁니다.</PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="flex flex-col gap-4">
          <SectionTitle icon={MessageSquare}>받은 문자</SectionTitle>
          <textarea aria-label="받은 문자" rows={9} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="휴대폰에서 복사한 답장을 붙여 넣으세요." className="w-full rounded-panel border border-control p-5" />
          <div className="flex flex-wrap gap-2">
            <Button icon={ListChecks} disabled={busy || !text.trim()} onClick={split}>{busy ? "나누는 중" : "항목 나누기"}</Button>
            <Button tone="secondary" icon={ClipboardPaste} disabled={busy} onClick={() => setText(EXAMPLE_REPLY)}>예시 답장</Button>
          </div>
          <p className="text-note text-sub">{warn}</p>
          <p role="status" className="min-h-[3em] text-label font-medium">{read === "AI" ? `AI가 나눴습니다. ${blank ? `확인이 필요한 항목이 ${blank}개 있습니다.` : "문자와 같은지 확인해 주세요."}` : read === "규칙" ? `${usedUp || "AI를 쓰지 못했습니다."} 대신 정해 둔 낱말로 나눴습니다. 맞는지 보고 빈 항목은 직접 골라 주세요.` : ""}</p>
          <Guide fold="AI가 하는 일" items={[
            { icon: ListChecks, text: "적힌 답만 옮기고 지원자를 평가하지 않습니다." },
            { icon: CircleHelp, text: "없거나 애매한 답은 짐작하지 않고 비워 둡니다." },
            { icon: PenLine, text: "AI가 채운 값을 고쳐 저장하면 AI가 틀린 기록에 남습니다." },
          ]} />
          {asked && <p className="text-note text-sub">{formatStamp(asked.sentAt!, w.today)}에 {messageLabel(asked.kind)} 문자를 보냈습니다.</p>}
        </section>
        <section className="flex flex-col">
          <SectionTitle icon={ListChecks} className="pb-3">확인하고 저장할 답</SectionTitle>
          {items.map((x) => <Item key={x.key} title={x.title} missing={check && x.missing}>{x.form}</Item>)}
          <div className="flex flex-col gap-4 pt-5">
            <p className="text-label text-sub">{ready ? "모르는 항목은 비워 두어도 됩니다. 주말이나 시작일이 비면 전화로 확인할 사람에 올라갑니다." : d.shifts.length ? "출근할 수 있는지 고르면 저장할 수 있습니다." : "일할 수 있는 시간을 고르면 저장할 수 있습니다."}</p>
            <FormActions><Button icon={Save} disabled={!ready || !edited} onClick={save}>저장</Button></FormActions>
          </div>
        </section>
      </div>
    </>
  );
}

/** 왼쪽에 질문, 오른쪽에 답. "확인 필요"는 질문 아래에 나와 답의 자리가 밀리지 않는다. */
const Item = ({ title, missing = false, children }: { title: string; missing?: boolean; children: ReactNode }) => (
  <div className="grid gap-x-5 gap-y-2.5 border-t border-line py-4 sm:min-h-[84px] sm:grid-cols-[136px_minmax(0,1fr)]">
    <h3 className="flex flex-wrap items-center gap-x-3 gap-y-0.5 self-start text-label font-semibold sm:flex-col sm:items-start sm:pt-2.5">{title}{missing && <span className="flex items-center gap-1 font-semibold text-signal"><CircleHelp aria-hidden className="size-4" />확인 필요</span>}</h3>
    <div className="min-w-0">{children}</div>
  </div>
);
