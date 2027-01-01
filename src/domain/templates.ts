import type { Message, Workplace } from "./types";

/** 이름을 붙여 저장한 문자 문구. 사람마다 다른 부분은 "[이름]"처럼 적어 두고 보낼 때 채운다. */
export type Template = { id: string; use: string; name: string; text: string; /** 기본 문구 대신 먼저 쓴다. */ first?: boolean };
/** 받는 사람에 맞게 채울 값. 이름과 값의 짝 */
export type Values = [name: string, value: string][];

const NAMES = ["이름", "사업장", "면접 일시", "근무", "질문 목록", "파기일", "교육 기간", "발령일", "급여일"];
const HOLE = new RegExp(`\\[(${NAMES.join("|")})\\]`, "g");

export const fill = (text: string, values: Values) => text.replace(HOLE, (all, name) => values.find(([n]) => n === name)?.[1] || all);
/** 이 사람에게는 채울 값이 없어 그대로 남은 자리 */
export const holesIn = (text: string) => [...new Set(text.match(HOLE) ?? [])];

/** 한 사람에게 쓴 문구에서 그 사람의 값을 빈자리로 바꾼다. 긴 값부터 바꿔야 짧은 값이 그 안을 끊지 않는다. */
export function blank(text: string, values: Values): string {
  return values
    .filter(([name, value]) => value && (value.length > 2 || name === "이름" || name === "사업장"))
    .sort((a, b) => b[1].length - a[1].length)
    .reduce((t, [name, value]) => t.replaceAll(value, `[${name}]`), text);
}

export const templatesFor = (w: Workplace, use: string) => (w.templates ?? []).filter((t) => t.use === use);
export type Kind = Message["kind"];
