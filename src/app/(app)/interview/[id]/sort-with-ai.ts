import { acceptAiSort, removeSentence, findUnfair, sortMemo, type Sentence } from "@/domain/memo";
import { askAi } from "@/state/ask-ai";

/** AI에 나누기를 맡기고, 쓸 수 없으면 정해 둔 낱말로 나눈다. 일과 관계없는 문장은 보내지 않는다. */
export async function sortWithAi(memo: string): Promise<{ list: Sentence[]; by: "AI" | "낱말"; usedUp: string }> {
  const { data, usedUp } = await askAi("/api/sort-memo", { memo: findUnfair(memo).reduce(removeSentence, memo) });
  return Array.isArray(data?.sentences)
    ? { list: acceptAiSort(memo, data.sentences), by: "AI", usedUp }
    : { list: sortMemo(memo), by: "낱말", usedUp };
}
