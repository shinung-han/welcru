"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { notify } from "@/state/notice";
import { resetDemo } from "@/state/store";
import { Button } from "./button";

/** 바꾼 내용이 모두 사라지므로 한 번 더 묻는다. */
export function ResetButton({ tone = "secondary", onReset }: { tone?: "secondary" | "inverse"; onReset?: () => void }) {
  const [step, setStep] = useState<"idle" | "ask">("idle");
  if (step === "ask") {
    return (
      <span className="flex flex-wrap gap-2">
        <Button onClick={() => { resetDemo(); onReset?.(); setStep("idle"); notify("처음 상태로 되돌렸습니다"); }}>모두 지우고 되돌리기</Button>
        <Button tone={tone} onClick={() => setStep("idle")}>그대로 두기</Button>
      </span>
    );
  }
  return <Button icon={RotateCcw} tone={tone} onClick={() => setStep("ask")}>처음 상태로 되돌리기</Button>;
}
