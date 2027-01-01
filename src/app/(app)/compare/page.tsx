"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { CompareView } from "./compare-view";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  return <CompareView start={query.get("shift") ?? undefined} />;
}
