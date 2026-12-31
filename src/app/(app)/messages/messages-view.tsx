"use client";

import { Pencil, Send, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { formatStamp } from "@/domain/dates";
import { linkOf, waitingMessages } from "@/domain/messages";
import type { Message } from "@/domain/types";
import { dropMessage, editMessage, sendMessages } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

const TABS = ["보내기 전", "보낸 문자"] as const;

export function MessagesView({ start }: { start?: string }) {
  const w = useWorkplace();
  const [tab, setTab] = useState<(typeof TABS)[number]>("보내기 전");
  const [openId, setOpenId] = useState(start);
  const [off, setOff] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [justSent, setJustSent] = useState<string[]>([]);
  const waiting = waitingMessages(w);
  const sent = w.messages.filter((m) => m.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  // 방금 보낸 문자는 결과를 볼 수 있게 이 목록에 남겨 둔다.
  const list = tab === "보내기 전" ? w.messages.filter((m) => !m.sentAt || justSent.includes(m.id)) : sent;
  const open = list.find((m) => m.id === openId) ?? list[0];
  const going = waiting.filter((m) => !off.includes(m.id));

  function send() {
    const ids = going.map((m) => m.id);
    updateWorkplace(sendMessages(ids, stampNow()), { kind: "문자", text: `${going.length === 1 ? `${going[0].name} 님에게 ${going[0].kind}` : `문자 ${going.length}건`}을 보냄`, final: true });
    setJustSent([...justSent, ...ids]);
    setEditing(false);
    if (!open || !ids.includes(open.id)) setOpenId(ids[0]);
  }

  return (
    <>
      <PageTitle
        back={{ href: "/today", label: "오늘 할 일" }}
        title={waiting.length ? `보내기 전 확인할 문자가 ${waiting.length}건 있습니다` : justSent.length ? `${justSent.length}건을 보냈습니다` : "보내기 전 문자가 없습니다"}
        actions={<ChoiceGroup label="문자 나누어 보기" options={TABS} value={[tab]} onPick={(t) => { setTab(t); setOpenId(undefined); setEditing(false); }} />}
      >
        {justSent.length > 0 && !waiting.length ? "답이 오면 지원자 화면에 기록됩니다." : "이름을 누르면 지원자가 받을 모습을 볼 수 있습니다."}
      </PageTitle>
      {open && (
        <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="flex flex-col gap-5">
            <ul className="flex flex-col gap-1.5">
              {list.map((m) => (
                <li key={m.id} className={`grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 rounded-item px-4 py-3.5 transition-colors ${m.id === open.id ? "bg-fill" : "hover:bg-hover"}`}>
                  {m.sentAt ? <Send aria-hidden className="mt-1 size-[18px] text-sub" /> : (
                    <input type="checkbox" aria-label={`${m.name} 님 문자 고르기`} checked={!off.includes(m.id)} onChange={() => setOff(off.includes(m.id) ? off.filter((x) => x !== m.id) : [...off, m.id])} className="mt-0.5 size-5 accent-ink" />
                  )}
                  <button type="button" aria-pressed={m.id === open.id} onClick={() => { setOpenId(m.id); setEditing(false); }} className="text-left">
                    <span className="flex justify-between gap-3">
                      <strong className="font-semibold">{m.name}</strong>
                      <span className="text-note text-sub">{m.sentAt ? `보냄 ${formatStamp(m.sentAt, w.today)}` : m.kind}</span>
                    </span>
                    {!(editing && m.id === open.id) && <span className="block text-label text-sub">{m.text}</span>}
                  </button>
                  {editing && m.id === open.id && <Editor key={m.id} m={m} onDone={() => setEditing(false)} />}
                </li>
              ))}
            </ul>
            {tab === "보내기 전" && (
              <div className="flex flex-wrap gap-2">
                <Button icon={Send} disabled={!going.length} onClick={send}>{going.length ? `${going.length}건 승인하고 보내기` : waiting.length ? "보낼 문자를 골라 주세요" : "모두 보냈습니다"}</Button>
                {!open.sentAt && !editing && <Button tone="secondary" icon={Pencil} onClick={() => setEditing(true)}>{open.name} 님 문자 고치기</Button>}
                {!open.sentAt && !editing && <Button tone="secondary" icon={Trash2} onClick={() => updateWorkplace(dropMessage(open.id), { kind: "문자", text: `${open.name} 님에게 보낼 문자를 지움` })}>보내지 않기</Button>}
              </div>
            )}
            <p className="text-note text-sub">체험판에서는 실제 문자가 나가지 않고 휴대폰 그림에만 도착합니다.</p>
          </section>
          <Phone m={open} today={w.today} place={w.name} />
        </div>
      )}
    </>
  );
}

function Editor({ m, onDone }: { m: Message; onDone: () => void }) {
  const [text, setText] = useState(m.text);
  return (
    <div className="col-start-2 flex flex-col gap-2 pt-2">
      <textarea aria-label={`${m.name} 님에게 보낼 문자`} value={text} rows={5} maxLength={500} onChange={(e) => setText(e.target.value)} className="w-full rounded-input border border-control bg-white p-4 text-label" />
      <div className="flex gap-2">
        <Button disabled={!text.trim()} onClick={() => { updateWorkplace(editMessage(m.id, text.trim()), { kind: "문자", text: `${m.name} 님에게 보낼 문자를 고침` }); onDone(); }}>고친 내용 저장</Button>
        <Button tone="inverse" onClick={onDone}>취소</Button>
      </div>
    </div>
  );
}

function Phone({ m, today, place }: { m: Message; today: string; place: string }) {
  const link = linkOf(m);
  return (
    <section aria-label={`${m.name} 님의 휴대폰`} className="flex flex-col gap-2.5">
      <h2 className="text-center text-label text-sub">{m.name} 님의 휴대폰</h2>
      <div className="flex min-h-[520px] flex-col gap-4 rounded-[40px] bg-fill p-6">
        <strong className="pt-2 text-center text-label font-semibold">{place}</strong>
        <AnimatePresence mode="wait" initial={false}>
          {m.sentAt ? (
            <motion.div key={`${m.id}-sent`} initial={{ opacity: 0, y: 40, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="flex origin-bottom-left flex-col gap-3">
              <span className="text-center text-note text-sub">{formatStamp(m.sentAt, today)}</span>
              <p className="rounded-[20px] rounded-bl-[6px] bg-white px-4 py-3.5 text-label">{m.text}</p>
              {link && <ButtonLink href={link}>답하러 가기</ButtonLink>}
            </motion.div>
          ) : (
            <motion.div key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-3">
              <span className="text-center text-note text-sub">승인하면 이렇게 도착합니다</span>
              <p className="rounded-[20px] rounded-bl-[6px] border border-dashed border-control px-4 py-3.5 text-label text-sub">{m.text}</p>
            </motion.div>
          )}
        </AnimatePresence>
        {m.sentAt && <Link href={`/people/${m.applicantId}`} className="mt-auto flex min-h-11 items-center justify-center text-label text-sub underline">지원자 정보 보기</Link>}
      </div>
    </section>
  );
}
