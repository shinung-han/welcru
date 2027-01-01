"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { CompareView } from "./compare-view";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  // 같은 화면에서 주소만 바뀌어도 고른 자리와 사람을 새로 적용한다.
  return <CompareView key={query.toString()} dept={query.get("dept") ?? undefined} shift={query.get("shift") ?? undefined} ids={query.get("ids")?.split(",")} />;
}
