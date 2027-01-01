import { acceptAiRows, sortWorkMemo, type MemoRow } from "@/domain/worklog";
import { askAi } from "@/state/ask-ai";

/** 메모를 업무일지 줄로 정리한다. AI를 쓸 수 없으면 문장을 그대로 항목에 나눈다. */
export async function writeWithAi(memo: string, people: string[]): Promise<{ rows: MemoRow[]; by: "AI" | "낱말"; usedUp: string }> {
  const { data, usedUp } = await askAi("/api/write-worklog", { memo });
  return Array.isArray(data?.rows)
    ? { rows: acceptAiRows(memo, data.rows, people), by: "AI", usedUp }
    : { rows: sortWorkMemo(memo), by: "낱말", usedUp };
}
