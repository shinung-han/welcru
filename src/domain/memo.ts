import { findBias } from "./posting-draft";
import { REVIEW_ITEMS, type ReviewItem } from "./types";

export type Sentence = { text: string; item: ReviewItem | null };

/** 위에서부터 먼저 맞는 항목에 넣는다. */
const WORDS: [ReviewItem, RegExp][] = [
  ["약속과 시간", /지각|늦|결근|빠진|빠질|약속|미리 (알|연락|전화)|제시간|연락 없이/],
  ["고객 응대", /손님|고객|방문객|민원|불만|응대|화난|화를|화가/],
  ["근무 조건", /주말|격주|평일|근무 (가능|시간)|근무는|근무를|시작(일| 가능|은|할)|출근|교대|[DAEN] ?근무|첫차/],
  ["비슷한 경험", /\d+\s*(년|개월|달)|경험|경력|일한 적|해 봤|해봤/],
  ["업무 이해", /업무|하는 일|설명|이해|알고 있|질문|물품|구역|안내/],
];
/** 공고에서 거르는 말에 더해, 사람을 보고 적기 쉬운 말을 막는다. */
const PERSONAL = /젊[은어]|늙|나이|어려\s*보|예쁘|잘생|못생|인상이|외모|뚱뚱|말랐|몸집|체격|키가|임신|결혼|이혼|자녀|아이가 있|종교|교회|고향|사투리|장애|지능|병이 있|아파 보|외국인/;

export const splitSentences = (memo: string) =>
  memo.split(/\n|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

/** 나이, 외모, 가족, 건강처럼 일과 관계없는 말이 든 문장 */
export const findUnfair = (memo: string) =>
  splitSentences(memo).filter((s) => PERSONAL.test(s) || findBias(s).length > 0);

/** 메모의 문장을 그대로 두고 항목만 정한다. 고를 수 없으면 사람에게 맡긴다. */
export function sortMemo(memo: string): Sentence[] {
  const unfair = new Set(findUnfair(memo));
  return splitSentences(memo)
    .filter((s) => !unfair.has(s))
    .map((text) => ({ text, item: WORDS.find(([, re]) => re.test(text))?.[0] ?? null }));
}

/** AI가 나눈 결과는 메모에 있는 문장만 받아들인다. 빠뜨린 문장은 항목 없이 돌려준다. */
export function acceptAiSort(memo: string, sorted: { text: string; item: string }[]): Sentence[] {
  const picked = new Map(sorted.map((s) => [s.text.trim(), s.item]));
  return sortMemo(memo).map(({ text }) => ({
    text,
    item: REVIEW_ITEMS.find((k) => k === picked.get(text)) ?? null,
  }));
}

export const removeSentence = (memo: string, sentence: string) =>
  memo.replace(sentence, "").replace(/[ \t]{2,}/g, " ").trim();
