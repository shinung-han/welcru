"use client";

import { deptName, shiftsOf } from "@/domain/department";
import { ClipboardPaste, ListChecks, MessageSquare, PenLine, Save, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { EXAMPLE_REPLY } from "@/data/example-reply";
import { fixesOf } from "@/domain/ai-record";
import { formatStamp } from "@/domain/dates";
import { messageLabel } from "@/domain/messages";
import { acceptReply, EMPTY_REPLY, readReply, type ReplyDraft } from "@/domain/read-reply";
import { shiftsWithHours } from "@/domain/shift-name";
import type { Applicant, Workplace } from "@/domain/types";
import { addAiRead, saveReply } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { changed } from "@/domain/changed";
import { Guide } from "@/components/guide";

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
  const [text, setText] = useState("");
  const [d, setD] = useState<ReplyDraft>(a.answers ? { ...a.answers, keepConsent: a.keepConsent ?? null } : EMPTY_REPLY);
  const [read, setRead] = useState<"" | "AI" | "규칙">("");
  /** AI가 채운 그대로의 값과 그때의 글. 저장할 때 무엇을 고쳤는지 견준다. */
  const [byAi, setByAi] = useState<{ draft: ReplyDraft; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const shifts = shiftsOf(w, a.dept);
  const set = (patch: Partial<ReplyDraft>) => setD({ ...d, ...patch });
  const asked = w.messages.filter((m) => m.applicantId === a.id && m.sentAt).at(-1);

  async function split() {
    setBusy(true);
    let next: ReplyDraft | null = null;
    try {
      const res = await fetch("/api/read-reply", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text.trim(), today: w.today, shifts: shifts.map(({ id, name, start, end }) => ({ id, name, start, end })) }),
      });
      if (res.ok) next = acceptReply(await res.json(), shifts, w.today);
    } catch { /* 연결되지 않으면 낱말 규칙으로 읽는다. */ }
    setRead(next ? "AI" : "규칙");
    setByAi(next && { draft: next, text });
    setD(next ?? readReply(text, shifts, w.today));
    setBusy(false);
  }
  const name = (sid: string) => w.shifts.find((s) => s.id === sid)!.name;
  const hard = new Map(d.shifts.map((s) => [`${name(s)}는 어려움`, s]));
  const byLabel = new Map(shifts.map((s) => [shiftsWithHours(shifts, [s.id]), s.id]));
  const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const before = a.answers && { ...a.answers, shifts: a.answers.shifts.toSorted(), keepConsent: a.keepConsent ?? null };
  const edited = !before || Boolean(text.trim()) || changed(before, { ...d, shifts: d.shifts.toSorted() });
  const ready = d.shifts.length > 0 && d.cannotReach !== null;

  function save() {
    const keep = saveReply(a.id, {
      shifts: shifts.filter((s) => d.shifts.includes(s.id)).map((s) => s.id), cannotReach: d.cannotReach!, weekend: d.weekend, canStartOn: d.canStartOn, experience: d.experience,
    }, d.keepConsent ?? undefined, text, stampNow());
    const note = byAi && addAiRead(a.id, fixesOf(byAi.draft, d, byAi.text, shifts, a.name));
    updateWorkplace((x) => (note ? note(keep(x)) : keep(x)), { kind: "지원자", text: `${a.name} 님의 근무 조건을 적음` });
    router.push(`/people/${a.id}`);
  }
  return (
    <>
      <PageTitle back={{ href: `/people/${a.id}`, label: `${a.name} 님` }} title={`${a.name} 님에게 받은 답을 적습니다`}>
        {deptName(w.departments, a.dept)} 지원자입니다. 받은 문자를 붙여 넣으면 항목별로 나눠 채웁니다. 맞는지 보고 저장합니다. 전화로 들었다면 바로 골라도 됩니다.
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <SectionTitle icon={MessageSquare}>받은 문자</SectionTitle>
          <textarea aria-label="받은 문자" rows={9} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="휴대폰에서 복사한 답장을 붙여 넣으세요." className="w-full rounded-panel border border-control p-5" />
          <div className="flex flex-wrap gap-2">
            <Button icon={ListChecks} disabled={busy || !text.trim()} onClick={split}>{busy ? "나누는 중" : "항목 나누기"}</Button>
            <Button tone="secondary" icon={ClipboardPaste} disabled={busy} onClick={() => setText(EXAMPLE_REPLY)}>예시 답장</Button>
          </div>
          <p role="status" className="text-label">{read === "AI" ? "AI가 나눴습니다. 문자와 같은지 확인해 주세요." : read === "규칙" ? "AI를 쓰지 못해 정해 둔 낱말로 나눴습니다. 빈 항목은 직접 골라 주세요." : ""}</p>
          {asked && <p className="text-label text-sub">{formatStamp(asked.sentAt!, w.today)}에 {messageLabel(asked.kind)} 문자를 보냈습니다.</p>}
          <Guide items={[
            { icon: TriangleAlert, text: "나눌 때 답장 글이 외부 AI(Anthropic)로 전송됩니다. 이름과 연락처는 보내지 않습니다." },
            { icon: ListChecks, text: "AI는 적힌 답만 옮기고 평가하지 않습니다." },
            { icon: PenLine, text: "AI가 채운 값을 고쳐 저장하면 AI가 틀린 기록에 남습니다." },
          ]} />
        </section>
        <section className="flex flex-col gap-6">
          <SectionTitle icon={ListChecks}>확인하고 저장할 답</SectionTitle>
          <Item title="일할 수 있는 시간" missing={Boolean(read) && !d.shifts.length}>
            <ChoiceGroup many label="일할 수 있는 시간" options={[...byLabel.keys()]} value={[...byLabel].filter(([, s]) => d.shifts.includes(s)).map(([l]) => l)}
              onPick={(l) => { const shifts = toggle(d.shifts, byLabel.get(l)!); set({ shifts, cannotReach: d.cannotReach && d.cannotReach.filter((x) => shifts.includes(x)) }); }} />
          </Item>
          {d.shifts.length > 0 && (
            <Item title="그 시간에 맞춰 출근할 수 있는지" missing={Boolean(read) && d.cannotReach === null}>
              <ChoiceGroup many label="출근" options={[ALL_FINE, ...hard.keys()]} value={d.cannotReach === null ? [] : d.cannotReach.length ? [...hard].filter(([, s]) => d.cannotReach!.includes(s)).map(([l]) => l) : [ALL_FINE]}
                onPick={(l) => set({ cannotReach: l === ALL_FINE ? [] : toggle(d.cannotReach ?? [], hard.get(l)!) })} />
            </Item>
          )}
          <Item title="주말 근무" missing={Boolean(read) && !d.weekend}>
            <ChoiceGroup label="주말 근무" options={["매주", "격주", "평일만"] as const} value={d.weekend ? [d.weekend] : []} onPick={(v) => set({ weekend: d.weekend === v ? null : v })} />
          </Item>
          <Item title="시작할 수 있는 날" missing={Boolean(read) && !d.canStartOn}>
            <div className="flex flex-wrap gap-2">
              <ChoiceGroup label="시작할 수 있는 날" options={["바로"]} value={d.canStartOn && d.canStartOn <= w.today ? ["바로"] : []} onPick={() => set({ canStartOn: w.today })} />
              <DateInput aria-label="시작할 수 있는 날짜" min={w.today} value={d.canStartOn ?? ""} onDate={(v) => set({ canStartOn: v || null })} className={inputLook} />
            </div>
          </Item>
          <Item title="비슷한 일을 한 기간" missing={Boolean(read) && !d.experience}>
            <ChoiceGroup label="비슷한 일을 한 기간" options={["1년 이상", "1년 미만", "처음"] as const} value={d.experience ? [d.experience] : []} onPick={(v) => set({ experience: d.experience === v ? null : v })} />
          </Item>
          <Item title="6개월 동안 연락처를 두고 다시 연락해도 되는지" missing={Boolean(read) && d.keepConsent === null}>
            <ChoiceGroup label="연락처 보관" options={KEEP} value={d.keepConsent === null ? [] : [KEEP[d.keepConsent ? 0 : 1]]} onPick={(v) => set({ keepConsent: v === KEEP[0] })} />
          </Item>
          {!ready && <p className="text-label text-sub">{d.shifts.length ? "출근할 수 있는지 고르면 저장할 수 있습니다." : "일할 수 있는 시간을 고르면 저장할 수 있습니다."}</p>}
          <FormActions><Button icon={Save} disabled={!ready || !edited} onClick={save}>저장</Button></FormActions>
          <p className="text-note text-sub">모르는 항목은 비워 두세요. 주말과 시작일이 비어 있으면 전화할 사람에 올라갑니다.</p>
        </section>
      </div>
    </>
  );
}

const Item = ({ title, missing, children }: { title: string; missing: boolean; children: ReactNode }) => (
  <div className="flex flex-col gap-2.5">
    <h3 className="flex flex-wrap items-baseline gap-x-3 font-semibold">{title}{missing && <span className="text-label font-medium text-signal">답장에서 찾지 못했습니다</span>}</h3>
    {children}
  </div>
);
