import { acceptAiSort, removeSentence, findUnfair, sortMemo, type Sentence } from "@/domain/memo";

/** AI에 나누기를 맡기고, 쓸 수 없으면 정해 둔 낱말로 나눈다. 일과 관계없는 문장은 보내지 않는다. */
export async function sortWithAi(memo: string): Promise<{ list: Sentence[]; by: "AI" | "낱말" }> {
  const text = findUnfair(memo).reduce(removeSentence, memo);
  try {
    const res = await fetch("/api/sort-memo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memo: text }) });
    if (res.ok) {
      const { sentences } = await res.json();
      if (Array.isArray(sentences)) return { list: acceptAiSort(memo, sentences), by: "AI" };
    }
  } catch {
    // 연결이 끊겨도 낱말로 나눈 결과를 보여 준다.
  }
  return { list: sortMemo(memo), by: "낱말" };
}
