"use client";

import { CheckCheck, Copy, MessageSquare, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { isMadeUp } from "@/domain/made-up-phone";
import { smsLink } from "@/domain/messages";
import { holesIn, type Kind } from "@/domain/templates";
import type { Applicant } from "@/domain/types";
import { notify } from "@/state/notice";
import { usePhone } from "@/state/use-phone";
import { Button, buttonLook } from "./button";
import { TextChoice } from "./text-choice";

type Props = {
  name: string;
  /** 없으면 받는 사람은 문자 앱에서 고른다. */
  phone?: string;
  text: string;
  /** 지원자에게 보내는 정해진 종류의 문자이면 저장한 문구를 고를 수 있다. */
  about?: { a: Applicant; kind: Kind };
  onSent: (text: string) => void;
  /** 고친 문구를 남겨 둘 때 */
  onText?: (text: string) => void;
  sentLabel?: string;
  /** "보냈음" 왼쪽에 둘 버튼 하나 */
  children?: ReactNode;
};

/** 관리자가 자기 휴대폰으로 보낼 문구. 앱은 문자를 보내지 않고, 보냈다는 표시만 남긴다. 사람이 바뀌면 key로 새로 그린다. */
export function SendBox({ name, phone, text: first, about, onSent, onText, sentLabel = "보냈음", children }: Props) {
  const [text, setText] = useState(first);
  const [used, setUsed] = useState(false);
  const phoneSize = usePhone();
  const madeUp = Boolean(phone && isMadeUp(phone));
  const holes = about ? holesIn(text) : [];
  const ready = Boolean(text.trim()) && !holes.length;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text.trim());
      notify("문구를 복사했습니다");
      setUsed(true);
    } catch {
      notify("복사하지 못했습니다. 글을 직접 골라 복사해 주세요");
    }
  }
  const where = madeUp ? "가상 번호라 받는 사람은 비워 둡니다. 문구는 채워집니다." : phone ? "문자 앱에 번호와 문구가 채워집니다." : "받는 사람은 문자 앱에서 고릅니다.";
  const copyButton = <Button tone="onFill" icon={Copy} disabled={!ready} onClick={copy}>복사</Button>;
  const openApp = ready
    ? <a href={smsLink(madeUp ? "" : phone ?? "", text.trim(), /Android/i.test(navigator.userAgent))} onClick={() => setUsed(true)} className={buttonLook(used ? "onFill" : "primary")}><MessageSquare aria-hidden className="-ml-1 size-[18px] shrink-0" />문자 앱</a>
    : <Button icon={MessageSquare} disabled>문자 앱</Button>;
  const mark = <Button tone={used ? "primary" : "onFill"} icon={CheckCheck} disabled={!ready} onClick={() => onSent(text.trim())}>{sentLabel}</Button>;
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-center gap-x-2.5 border-b border-line pb-3">
        <UserRound aria-hidden className="size-[18px] text-sub" /><span className="text-label text-sub">받는 사람</span>
        <strong className="font-semibold">{name} 님</strong><span className="text-label text-sub select-all">{phone}</span>
      </p>
      {about && <TextChoice a={about.a} kind={about.kind} text={text} onText={(t) => { setText(t); if (t.trim()) onText?.(t.trim()); }} />}
      <textarea
        aria-label={`${name} 님에게 보낼 문자`} value={text} maxLength={1000} rows={Math.min(11, Math.max(5, text.split("\n").reduce((n, l) => n + Math.ceil((l.length + 1) / 38), 0)))}
        onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && text !== first && onText?.(text.trim())}
        className="w-full rounded-item border border-control bg-white p-5 text-body"
      />
      {holes.length > 0 && <p role="alert" className="text-label text-signal">이 지원자에게는 {holes.join(", ")}에 넣을 내용이 없습니다. 직접 적거나 지워 주세요.</p>}
      {phoneSize ? (
        <>
          <p className="text-note text-sub">{where}</p>
          <div className="flex gap-2 *:flex-1 *:px-3 *:text-label">{copyButton}{children}</div>
          {/* 문구가 길어도 보내는 버튼은 늘 첫 화면에 보인다. */}
          <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-10 -mx-5 flex gap-2 border-t border-line bg-white px-5 py-3 *:flex-1 *:px-3 in-[dialog]:bottom-0">{openApp}{mark}</div>
        </>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-2">
          <Step n={1} title="내 휴대폰으로 보내기" text={where}>{copyButton}{openApp}</Step>
          <Step n={2} title="보낸 뒤 표시하기" text="표시하면 할 일에서 빠집니다.">{children}{mark}</Step>
        </ol>
      )}
    </div>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  return (
    <li className="flex flex-col justify-between gap-3 rounded-item bg-fill p-4">
      <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-2.5">
        <span aria-hidden className="mt-px flex size-6 items-center justify-center rounded-pill bg-ink text-note font-semibold text-white">{n}</span>
        <strong className="text-label font-semibold">{title}</strong>
        <span className="col-start-2 text-note text-sub">{text}</span>
      </div>
      <div className="flex flex-wrap gap-2 *:flex-1 *:px-3 *:text-label *:whitespace-nowrap">{children}</div>
    </li>
  );
}
