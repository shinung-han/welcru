"use client";

import { ArrowRight, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { Modal } from "@/components/modal";

/** 저장하지 않은 내용이 있을 때 다른 화면으로 가는 링크를 누르면 먼저 물어본다. 브라우저의 뒤로 가기는 막지 못한다. */
export function LeaveGuard({ title = "저장하지 않은 설정이 있습니다", problem, onSave }: { title?: string; problem: string | null; onSave: () => void }) {
  const router = useRouter();
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") as HTMLAnchorElement | null : null;
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.origin !== location.origin || a.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setTo(a.pathname + a.search + a.hash);
    };
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("click", click, true);
    addEventListener("beforeunload", unload);
    return () => { removeEventListener("click", click, true); removeEventListener("beforeunload", unload); };
  }, []);
  if (to === null) return null;
  return (
    <Modal title={title} onClose={() => setTo(null)}>
      <p>{problem ? `${problem} 고치기 전에는 저장할 수 없습니다.` : "이대로 나가면 고친 내용이 사라집니다."}</p>
      <div className="flex flex-wrap gap-2">
        <Button icon={Save} disabled={problem !== null} onClick={() => { onSave(); router.push(to); }}>저장하고 이동</Button>
        <Button tone="secondary" icon={ArrowRight} onClick={() => router.push(to)}>저장하지 않고 이동</Button>
      </div>
    </Modal>
  );
}
