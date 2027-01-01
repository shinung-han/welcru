export const TABS = ["정원", "시간대", "부서", "면접과 급여일"] as const;
export type Tab = (typeof TABS)[number];
/** 전에 쓰던 주소로 들어와도 맞는 칸을 연다. */
export const tabFrom = (text: unknown): Tab => (text === "면접 시간" ? "면접과 급여일" : TABS.find((t) => t === text) ?? TABS[0]);
