import { formatHour } from "./dates";
import type { Shift } from "./types";

export type WeekendRule = "매주" | "격주" | "협의";
const WEEKEND_TEXT: Record<WeekendRule, string> = {
  매주: "매주 토요일이나 일요일에 하루 근무합니다.",
  격주: "격주로 하루 근무합니다.",
  협의: "면접에서 상의해 정합니다.",
};

export type DraftInput = {
  place: string;
  seats: { shift: Shift; count: number }[];
  weekend: WeekendRule;
  pay: string;
};

export function writePosting({ place, seats, weekend, pay }: DraftInput): string {
  const hours = seats.map(({ shift: s, count }) => {
    const next = s.end <= s.start ? "다음 날 " : "";
    return `- ${formatHour(s.start)}~${next}${formatHour(s.end)}, ${count}명`;
  });
  return [
    `${place} 시설 안내·지원 직원을 모집합니다`,
    "",
    "방문객을 안내하고, 물품을 옮기고, 맡은 구역을 살피는 일입니다. 처음이어도 위치와 업무 교육을 5일 받고 시작하며, 교육비를 드립니다.",
    "",
    "근무 시간",
    ...hours,
    "",
    `주말: ${WEEKEND_TEXT[weekend]}`,
    `급여: ${pay.trim() || "(급여를 입력해 주세요)"}`,
    "",
    "지원하시면 근무 조건 몇 가지를 문자로 여쭤본 뒤 면접을 안내합니다.",
  ].join("\n");
}

const BIAS =
  /\d+\s*(세|살)|[2-6]0대|젊은|연령|나이|남자|여자|남성|여성|성별|용모|외모|인상 좋은|키\s*\d+|체중|몸무게|미혼|기혼|군필/;
const OPEN_TO_ALL = /무관|상관\s*없|제한\s*없|보지 않/;

/** 나이, 성별, 외모를 조건으로 적은 문장. "나이 무관"처럼 제한하지 않는 말은 뺀다. */
export function findBias(text: string): string[] {
  return text
    .split(/\n|(?<=[.!?])\s|,/)
    .map((s) => s.trim())
    .filter((s) => BIAS.test(s) && !OPEN_TO_ALL.test(s));
}
