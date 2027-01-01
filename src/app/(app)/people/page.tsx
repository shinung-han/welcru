"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { FILTERS } from "./filters";
import { PeopleView } from "./people-view";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  const filter = FILTERS.find((f) => f === query.get("status")) ?? "전체";
  const posting = query.get("posting") ?? "";
  // 같은 화면에서 주소만 바뀌어도 고른 조건을 새로 적용한다.
  return <PeopleView key={`${filter} ${posting}`} start={filter} startPosting={posting} />;
}
