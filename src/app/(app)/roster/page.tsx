"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { RosterView } from "./roster-view";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  const [date, staff] = [query.get("date") ?? undefined, query.get("staff") ?? undefined];
  return <RosterView key={`${date} ${staff}`} loadExample={query.get("example") === "1"} date={date} staffId={staff} />;
}
