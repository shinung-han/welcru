import { acceptAiRows, sortWorkMemo, type MemoRow } from "@/domain/worklog";

/** 메모를 업무일지 줄로 정리한다. AI를 쓸 수 없으면 문장을 그대로 항목에 나눈다. */
export async function writeWithAi(memo: string, people: string[]): Promise<{ rows: MemoRow[]; by: "AI" | "낱말" }> {
  try {
    const res = await fetch("/api/write-worklog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memo }) });
    if (res.ok) {
      const { rows } = await res.json();
      if (Array.isArray(rows)) return { rows: acceptAiRows(memo, rows, people), by: "AI" };
    }
  } catch {
    // 연결이 끊겨도 메모를 그대로 나눈 결과를 보여 준다.
  }
  return { rows: sortWorkMemo(memo), by: "낱말" };
}
