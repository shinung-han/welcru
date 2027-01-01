"use client";

import { deptName } from "@/domain/department";
import { CheckCheck, MessageSquare, PenLine, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActDialog } from "@/components/act-dialog";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { showOnPhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { SendBox } from "@/components/send-box";
import { formatStamp } from "@/domain/dates";
import { messageLabel, waitingMessages } from "@/domain/messages";
import type { Message, Workplace } from "@/domain/types";
import { dropMessage, editMessage, markSent, sendMessages } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { Slide } from "@/components/slide";

const TABS = ["보낼 문자", "보낸 문자"] as const;

export function MessagesView({ start }: { start?: string }) {
  const w = useWorkplace();
  /** 지원 부서. 정보를 지운 사람은 비워 둔다. */
  const deptOf = (m: Message) => { const a = w.applicants.find((x) => x.id === m.applicantId); return a && !a.erased ? deptName(w.departments, a.dept) : ""; };
  const [tab, setTab] = useState<(typeof TABS)[number]>("보낼 문자");
  const [openId, setOpenId] = useState(start);
  const [asking, setAsking] = useState(false);
  const waiting = waitingMessages(w);
  const sent = w.messages.filter((m) => m.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const list = tab === "보낼 문자" ? waiting : sent;
  const at = Math.max(0, list.findIndex((m) => m.id === openId));
  const open = list[at];
  const person = w.applicants.find((a) => a.id === open?.applicantId);
  // 보냈다고 표시하면 다음 사람이 바로 열린다.
  const next = () => setOpenId((list[at + 1] ?? list[at - 1])?.id);

  return (
    <>
      <PageTitle
        back={{ href: "/today", label: "오늘 할 일" }}
        title={waiting.length ? `내 휴대폰으로 보낼 문자가 ${waiting.length}건 있습니다` : "보낼 문자를 모두 보냈습니다"}
        actions={<ChoiceGroup label="문자 나누어 보기" options={TABS} value={[tab]} onPick={(t) => { setTab(t); setOpenId(undefined); setAsking(false); }} />}
      >
        {waiting.length ? "보냈다고 표시하면 다음 사람이 열립니다." : "답장이 오면 보낸 문자에서 바로 적을 수 있습니다."}
      </PageTitle>
      {open && (
        <div id="open-message" className="grid scroll-mt-20 grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section className="flex flex-col gap-4 max-lg:order-2">
            <ul className="flex flex-col gap-1">
              {list.map((m) => (
                <li key={m.id}>
                  <button type="button" aria-pressed={m.id === open.id} onClick={() => { setOpenId(m.id); showOnPhone("open-message"); }} className={`relative isolate w-full rounded-item px-4 py-3 text-left transition-colors ${m.id === open.id ? "" : "hover:bg-hover"}`}>
                    {m.id === open.id && <Slide id="message" className="-z-10 rounded-item bg-fill" />}
                    <span className="flex justify-between gap-3">
                      <span><strong className="font-semibold">{m.name}</strong><span className="pl-1.5 text-note text-sub">{deptOf(m)}</span></span>
                      <span className="text-note whitespace-nowrap text-sub">{messageLabel(m.kind)}{m.sentAt && `, ${formatStamp(m.sentAt, w.today)}`}</span>
                    </span>
                    <span className="block truncate text-label text-sub">{m.text}</span>
                  </button>
                </li>
              ))}
            </ul>
            {tab === "보낼 문자" && waiting.length > 1 && (asking ? (
              <div className="flex flex-wrap items-center gap-2 px-4">
                <span className="w-full text-label">{waiting.length}건을 이미 모두 보내셨나요?</span>
                <Button tone="secondary" icon={X} onClick={() => setAsking(false)}>취소</Button>
                <Button icon={CheckCheck} onClick={() => { updateWorkplace(sendMessages(waiting.map((m) => m.id), stampNow()), { kind: "문자", text: `문자 ${waiting.length}건을 보냈다고 표시함` }); setAsking(false); }}>모두 보냈음</Button>
              </div>
            ) : <button type="button" onClick={() => setAsking(true)} className="min-h-11 self-start px-4 text-label text-sub underline">{waiting.length}건 모두 보냈음으로 표시</button>)}
          </section>
          {open.sentAt ? <Sent m={open} w={w} /> : (
            <section>
              <SendBox key={open.id} name={open.name} phone={person?.phone} text={open.text} about={person && { a: person, kind: open.kind }}
                onText={(t) => updateWorkplace(editMessage(open.id, t))}
                onSent={(t) => { updateWorkplace(markSent(open.id, t, stampNow()), { kind: "문자", text: `${open.name} 님에게 ${messageLabel(open.kind)} 문자를 보냈다고 표시함` }); next(); }}>
                <Button tone="onFill" icon={Trash2} onClick={() => { updateWorkplace(dropMessage(open.id), { kind: "문자", text: `${open.name} 님에게 보낼 문자를 지움` }); next(); }}>삭제</Button>
              </SendBox>
            </section>
          )}
        </div>
      )}
    </>
  );
}

function Sent({ m, w }: { m: Message; w: Workplace }) {
  const a = w.applicants.find((x) => x.id === m.applicantId);
  const talk = a && !a.outcome;
  const interview = m.kind.startsWith("면접");
  const [replying, setReplying] = useState(false);
  // 지금 잡힌 면접에 온 답만 적는다. 이미 본 면접이나 미룬 일정은 지원자 화면에서 본다.
  const canReply = talk && a.interview && a.interview.attended === undefined && a.interview.reply !== "보내기 전";
  return (
    <section className="flex flex-col gap-4">
      <p className="flex flex-wrap items-center justify-between gap-x-3"><SectionTitle as="strong" icon={MessageSquare}>{m.name} 님에게 보낸 문자</SectionTitle><span className="text-label text-sub">{formatStamp(m.sentAt!, w.today)}</span></p>
      <p className="rounded-panel bg-fill px-6 py-5 max-sm:px-5 whitespace-pre-line">{m.text}</p>
      <div className="flex flex-wrap items-center gap-3">
        {interview && canReply && <Button icon={PenLine} onClick={() => setReplying(true)}>답 기록</Button>}
        {talk && !interview && m.kind !== "결과 안내" && <ButtonLink icon={PenLine} href={m.kind === "통화 부탁" ? `/call/${a.id}` : `/reply/${a.id}`}>답 기록</ButtonLink>}
        {a && !a.erased && <Link href={`/people/${a.id}`} className="flex min-h-11 items-center underline">지원자 정보 보기</Link>}
      </div>
      {replying && a && <ActDialog ids={[a.id]} mode="답" onClose={() => setReplying(false)} />}
    </section>
  );
}
