"use client";

import { ChevronDown, ChevronLeft, CircleHelp, ClipboardPaste, ListChecks, MessageSquare, PenLine, Save } from "lucide-react";
import { tie } from "@/components/tie";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, smallLook } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { SectionTitle } from "@/components/section-title";
import { EXAMPLE_REPLY } from "@/data/example-reply";
import { notify } from "@/state/notice";

export type ReplyItem = { key: string; title: string; missing: boolean; value: string; form: ReactNode };
type Props = {
  name: string; back: { href: string; label: string };
  text: string; onText: (t: string) => void; busy: boolean; onSplit: () => Promise<void>; warn: string;
  items: ReplyItem[]; read: "" | "AI" | "규칙"; usedUp: string;
  /** 전에 적은 답을 고치러 왔으면 확인부터 보인다. */
  started: boolean;
  problem: string; ready: boolean; canSave: boolean; onSave: () => void;
};

/** 비워 두면 전화할 사람에 올라가는 답 */
const CALLS = ["weekend", "start"];
const blankKeys = (items: ReplyItem[]) => items.filter((x) => !x.value).map((x) => x.key);

/** 휴대폰의 답장 정리. 붙여넣기와 확인을 나누고, 확인에서는 비어 있는 답부터 묻는다. */
export function ReplyPhone({ name, back, text, onText, busy, onSplit, warn, items, read, usedUp, started, problem, ready, canSave, onSave }: Props) {
  const [step, setStep] = useState<1 | 2>(started ? 2 : 1);
  /** 확인을 시작할 때 비어 있던 답. 답을 골라도 그 자리에 남아 화면이 튀지 않는다. 나눈 뒤 첫 화면에서 정한다. */
  const [asked, setAsked] = useState<string[] | null>(started ? blankKeys(items) : null);
  const [editing, setEditing] = useState<string[]>([]);
  if (step === 2 && !asked) setAsked(blankKeys(items));
  const ask = asked ?? [];
  const go = (to: 1 | 2) => { setStep(to); setEditing([]); scrollTo(0, 0); };

  async function paste() {
    try {
      const got = (await navigator.clipboard.readText()).trim();
      if (got) onText(got.slice(0, 1000)); else notify("복사한 글이 없습니다");
    } catch {
      notify("글 칸을 길게 눌러 붙여 넣어 주세요");
    }
  }
  const bar = "-ml-2 flex min-h-12 items-center gap-0.5 pr-3 font-semibold";
  const top = (
    <div className="-mb-5 flex items-center justify-between">
      {step === 1
        ? <Link href={back.href} className={`press ${bar}`}><ChevronLeft aria-hidden className="size-[22px]" />{back.label}</Link>
        : <button type="button" onClick={() => go(1)} className={`press ${bar}`}><ChevronLeft aria-hidden className="size-[22px]" />받은 답장</button>}
      <span className="text-note text-sub">{step} / 2</span>
    </div>
  );

  if (step === 1) return (
    <>
      {top}
      <PageTitle title={`${name} 님에게 받은 답장을 붙여 넣으세요`}>AI가 항목별로 나눠 채웁니다.</PageTitle>
      <section className="-mt-3 flex flex-col gap-3">
        <textarea aria-label="받은 문자" rows={9} maxLength={1000} value={text} onChange={(e) => onText(e.target.value)} placeholder="문자 앱에서 답장을 복사한 뒤 붙여넣기를 누르세요." className="w-full rounded-panel border border-control p-4" />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={paste} className={smallLook}><ClipboardPaste aria-hidden className="size-[18px]" />붙여넣기</button>
          <button type="button" disabled={busy} onClick={() => onText(EXAMPLE_REPLY)} className={smallLook}><MessageSquare aria-hidden className="size-[18px]" />예시 답장</button>
        </div>
        <p className="text-note text-sub">{tie(warn)}</p>
        <button type="button" disabled={busy} onClick={() => { setAsked(blankKeys(items)); go(2); }} className="min-h-11 self-start text-label underline">AI 없이 직접 고르기</button>
      </section>
      <Foot><Button icon={ListChecks} disabled={busy || !text.trim()} onClick={async () => { setAsked(null); await onSplit(); go(2); }}>{busy ? "나누는 중" : "항목 나누기"}</Button></Foot>
    </>
  );

  const open = items.filter((x) => ask.includes(x.key));
  const done = items.filter((x) => !ask.includes(x.key));
  const left = items.filter((x) => !x.value).length;
  return (
    <>
      {top}
      <PageTitle title={left ? `확인할 답이 ${left}개 있습니다` : "모두 확인했습니다"}>
        {read === "규칙" ? `${usedUp || "AI를 쓰지 못했습니다."} 대신 정해 둔 낱말로 나눴습니다.` : read === "AI" && !open.length ? "문자와 같은지 확인해 주세요." : null}
      </PageTitle>
      {open.length > 0 && (
        <section className="-mt-3 flex flex-col divide-y divide-line rounded-panel bg-fill px-5">
          {open.map((x) => (
            <div key={x.key} className="flex flex-col gap-3 py-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <h2 className="text-section font-bold">{x.title}</h2>
                  {!x.value && <span className="flex items-center gap-1 text-label font-semibold text-signal"><CircleHelp aria-hidden className="size-4" />확인 필요</span>}
                </div>
                {!x.value && CALLS.includes(x.key) && <p className="text-label text-sub">비워 두면 전화할 사람에 올라갑니다.</p>}
              </div>
              {x.form}
            </div>
          ))}
        </section>
      )}
      {done.length > 0 && (
        <section>
          <SectionTitle icon={ListChecks} className="pb-1">{read === "AI" ? "AI가 채운 답" : "채운 답"}</SectionTitle>
          <ul>
            {done.map((x) => {
              const on = editing.includes(x.key);
              return (
                <li key={x.key} className="border-b border-line">
                  <button type="button" aria-expanded={on} onClick={() => setEditing(on ? editing.filter((k) => k !== x.key) : [...editing, x.key])} className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2.5 py-2 text-left row-hover">
                    <span className="text-label text-sub">{x.title}</span>
                    <span className={`font-semibold ${x.value ? "" : "text-signal"}`}>{x.value || "확인 필요"}</span>
                    <span className="flex min-w-12 items-center justify-end gap-1 text-note text-sub">{on ? "닫기" : <><PenLine aria-hidden className="size-4" />수정</>}</span>
                  </button>
                  {on && <div className="[animation:rise_0.3s_ease-out] pt-1 pb-4">{x.form}</div>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {text.trim() && (
        <details className="group -mt-3">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-label font-semibold [&::-webkit-details-marker]:hidden"><MessageSquare aria-hidden className="size-[18px]" />받은 문자 보기<ChevronDown aria-hidden className="size-[18px] text-sub transition-transform group-open:rotate-180" /></summary>
          <p className="rounded-item bg-fill px-5 py-4 text-label whitespace-pre-line">{text.trim()}</p>
        </details>
      )}
      <Foot>
        {(problem || !ready) && <p role="status" className={`pb-2.5 text-note ${problem ? "text-signal" : "text-sub"}`}>{problem || "일할 수 있는 시간과 출근을 고르면 저장할 수 있습니다."}</p>}
        <Button icon={Save} disabled={!canSave} onClick={onSave}>저장</Button>
      </Foot>
    </>
  );
}

/** 늘 손이 닿는 아래쪽 버튼 자리. 이 화면에서는 아래 메뉴 대신 나온다. */
const Foot = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-20 -mx-5 mt-auto -mb-[calc(96px+env(safe-area-inset-bottom))] flex flex-col border-t border-line bg-white px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">{children}</div>
);
