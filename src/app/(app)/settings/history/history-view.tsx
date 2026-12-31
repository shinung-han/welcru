"use client";

import { ArrowLeftRight, ClipboardCheck, MessageSquare, RotateCcw, Sprout, Undo2, Users, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { formatStamp } from "@/domain/dates";
import { canToggle, toggleEntry } from "@/domain/history";
import type { LogKind } from "@/domain/types";
import { updateWorkplace, useWorkplace } from "@/state/store";

const TABS = ["전체", "결정", "배치", "지원자", "문자", "입사"] as const;
const ICONS: Record<LogKind, LucideIcon> = { 결정: ClipboardCheck, 배치: ArrowLeftRight, 지원자: Users, 문자: MessageSquare, 입사: Sprout };

export function HistoryView() {
  const w = useWorkplace();
  const [tab, setTab] = useState<(typeof TABS)[number]>("전체");
  const list = w.log.filter((e) => tab === "전체" || e.kind === tab);
  return (
    <>
      <PageTitle back={{ href: "/settings", label: "설정" }} title="누가 언제 무엇을 바꿨는지 남습니다">잘못 바꿨다면 여기서 되돌립니다. 되돌린 일은 줄을 그어 남겨 둡니다.</PageTitle>
      <ChoiceGroup label="종류" options={TABS} value={[tab]} onPick={setTab} />
      <ul key={tab} className="rise">
        {list.map((e) => {
          const Icon = ICONS[e.kind];
          return (
            <li key={e.id} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-line py-3">
              <span className="flex size-9 items-center justify-center rounded-pill bg-fill"><Icon aria-hidden className="size-[17px]" /></span>
              <span>
                <span className={`relative inline ${e.undone ? "text-sub line-through" : ""}`}>{e.text}</span>
                <span className="block text-note text-sub">{formatStamp(e.at, w.today)}, {e.who}{e.undone && ", 되돌림"}</span>
              </span>
              {canToggle(w, e) && (
                <motion.button type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => updateWorkplace((x) => toggleEntry(x, e.id))} className="press flex min-h-11 items-center gap-1.5 rounded-pill bg-fill px-4 text-label font-semibold hover:bg-line">
                  {e.undone ? <RotateCcw aria-hidden className="size-4" /> : <Undo2 aria-hidden className="size-4" />}{e.undone ? "다시 적용" : "되돌리기"}
                </motion.button>
              )}
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="text-sub">아직 기록이 없습니다.</p>}
      <p className="text-note text-sub">이미 보낸 문자, 본인이 답한 내용, 지운 개인정보는 되돌릴 수 없습니다. 뒤에 같은 내용이 또 바뀐 기록도 되돌리기가 나오지 않습니다.</p>
    </>
  );
}
