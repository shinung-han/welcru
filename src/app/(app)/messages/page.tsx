"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { MessagesView } from "./messages-view";

export default function Page() {
  return <Shell><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  return <MessagesView start={query.get("open") ?? undefined} />;
}
