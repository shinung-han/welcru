export const TABS = ["시간대와 정원", "근무자", "면접 시간"] as const;
export type Tab = (typeof TABS)[number];
