import { MATCH_STATUSES } from "@/domain/matching";

export const FILTERS = ["전체", ...MATCH_STATUSES, "확인할 답 있음", "다시 온 지원자"] as const;
export type Filter = (typeof FILTERS)[number];
