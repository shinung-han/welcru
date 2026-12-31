"use client";

import { useState } from "react";
import { ChoiceGroup } from "@/components/choice-group";
import { DataTable } from "@/components/data-table";
import type { Seat } from "@/domain/seats";

const VIEWS = ["지금", "두 사람을 배치하면"] as const;

export function PlanPreview({ now, after }: { now: Seat[]; after: Seat[] }) {
  const [view, setView] = useState<(typeof VIEWS)[number]>("지금");
  return (
    <div className="flex flex-col gap-6">
      <ChoiceGroup label="배치 보기" options={VIEWS} value={[view]} onPick={setView} />
      <DataTable
        caption={`시간대별 빈자리, ${view}`}
        rows={view === "지금" ? now : after}
        rowKey={(s) => s.shift.id}
        columns={[
          { head: "시간대", cell: (s) => s.shift.id },
          { head: "근무 시간", cell: (s) => `${s.shift.start}~${s.shift.end}` },
          { head: "채워짐", cell: (s) => `${s.filled}명` },
          { head: "평일 정원", cell: (s) => `${s.shift.weekdayNeed}명` },
          {
            head: "빈자리",
            cell: (s) => <span className={s.gap ? "font-semibold text-signal" : "text-sub"}>{s.gap ? `${s.gap}명` : "없음"}</span>,
          },
        ]}
      />
    </div>
  );
}
