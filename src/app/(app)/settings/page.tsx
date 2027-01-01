"use client";

import { useSearchParams } from "next/navigation";
import { Shell } from "@/components/shell";
import { SettingsView } from "./settings-view";
import { tabFrom } from "./tabs";

export default function Page() {
  return <Shell width="wide"><FromAddress /></Shell>;
}

function FromAddress() {
  const query = useSearchParams();
  return <SettingsView start={tabFrom(query.get("tab"))} />;
}
