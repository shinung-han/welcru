"use client";

import { CheckCheck, Copy, MessageSquare } from "lucide-react";
import { useState, type ReactNode } from "react";
import { smsLink } from "@/domain/messages";
import { notify } from "@/state/notice";
import { Button, buttonLook } from "./button";
import { SectionTitle } from "./section-title";

type Props = {
  name: string;
  /** 없으면 받는 사람은 문자 앱에서 고른다. */
  phone?: string;
  text: string;
  onSent: (text: string) => void;
  /** 고친 문구를 남겨 둘 때 */
  onText?: (text: string) => void;
  sentLabel?: string;
  children?: ReactNode;
};

/** 관리자가 자기 휴대폰으로 보낼 문구. 앱은 문자를 보내지 않고, 보냈다는 표시만 남긴다. 사람이 바뀌면 key로 새로 그린다. */
export function SendBox({ name, phone, text: first, onSent, onText, sentLabel = "보냈음", children }: Props) {
  const [text, setText] = useState(first);
  const [used, setUsed] = useState(false);
  const ready = Boolean(text.trim());
  async function copy() {
    try {
      await navigator.clipboard.writeText(text.trim());
      notify("문구를 복사했습니다");
      setUsed(true);
    } catch {
      notify("복사하지 못했습니다. 글을 직접 골라 복사해 주세요");
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center justify-between gap-x-3">
        <SectionTitle as="strong" icon={MessageSquare}>{name} 님에게 보낼 문자</SectionTitle>
        <span className="text-label text-sub select-all">{phone}</span>
      </p>
      <textarea
        aria-label={`${name} 님에게 보낼 문자`} value={text} maxLength={1000} rows={Math.min(13, Math.max(5, text.split("\n").reduce((n, l) => n + Math.ceil((l.length + 1) / 34), 0)))}
        onChange={(e) => setText(e.target.value)} onBlur={() => ready && text !== first && onText?.(text.trim())}
        className="w-full rounded-panel border border-control bg-white p-5 text-body"
      />
      <div className="flex flex-wrap gap-2">
        {ready && <a href={smsLink(phone ?? "", text.trim(), /Android/i.test(navigator.userAgent))} onClick={() => setUsed(true)} className={buttonLook(used ? "secondary" : "primary")}><MessageSquare aria-hidden className="-ml-1 size-[18px]" />문자 앱</a>}
        <Button tone="secondary" icon={Copy} disabled={!ready} onClick={copy}>복사</Button>
        <Button tone={used ? "primary" : "secondary"} icon={CheckCheck} disabled={!ready} onClick={() => onSent(text.trim())}>{sentLabel}</Button>
        {children}
      </div>
      <p className="text-note text-sub">내 휴대폰으로 직접 보낸 뒤 보냈음을 누릅니다. {phone ? "문자 앱에는 번호와 문구가 채워집니다." : "받는 사람은 문자 앱에서 고릅니다."}</p>
    </div>
  );
}
