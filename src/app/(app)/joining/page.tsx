"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { JoiningView } from "./joining-view";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  return <JoiningView start={query.get("who") ?? undefined} />;
}
