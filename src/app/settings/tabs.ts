export const TABS = ["시간대와 정원", "근무자"] as const;
export type Tab = (typeof TABS)[number];
