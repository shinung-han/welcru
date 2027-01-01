"use client";

import { MessageSquare, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { isMadeUp } from "@/domain/made-up-phone";
import { ButtonLink } from "./button";
import { Guide } from "./guide";
import { Modal } from "./modal";

/** 전화 앱을 여는 버튼. 가상 번호는 모르는 사람에게 걸릴 수 있어 연결하지 않고 까닭을 알린다. */
export function CallLink({ phone, className, children }: { phone: string; className: string; children: ReactNode }) {
  const [told, setTold] = useState(false);
  if (!isMadeUp(phone)) return <a href={`tel:${phone.replace(/\D/g, "")}`} className={className}>{children}</a>;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setTold(true)} className={className}>{children}</button>
      {told && (
        <Modal title="가상 번호라 전화를 걸지 않습니다" onClose={() => setTold(false)}>
          <Guide items={[
            { icon: MessageSquare, text: "문자 앱은 열립니다. 받는 사람은 비워 둡니다." },
            { icon: UserPlus, text: "내 번호로 지원자를 추가하면 실제로 전화가 걸립니다." },
          ]} />
          <div className="self-end"><ButtonLink tone="secondary" icon={UserPlus} href="/people/add">지원자 추가</ButtonLink></div>
        </Modal>
      )}
    </>
  );
}
