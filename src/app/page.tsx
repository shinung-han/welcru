"use client";

import Link from "next/link";
import { enterAs, PEOPLE, type Role } from "@/state/store";

const ROLES: { role: Role; does: string; look: string; sub: string }[] = [
  { role: "부소장", does: "지원자 확인과 배치를 맡습니다.", look: "bg-ink text-white", sub: "text-on-ink-sub" },
  { role: "소장", does: "빈자리와 지원자를 함께 봅니다. 합격을 결정하는 화면은 준비 중입니다.", look: "bg-fill text-ink", sub: "text-sub" },
];

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-10">
      <div className="flex w-full max-w-[440px] flex-col gap-8">
        <strong className="text-section font-bold">Welcru</strong>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-page font-bold">누구로 들어갈까요?</h1>
          <p className="text-sub">가입하지 않아도 가상 사업장 새솔타워의 하루를 그대로 써 볼 수 있습니다.</p>
        </div>
        <div className="flex flex-col gap-2.5">
          {ROLES.map(({ role, does, look, sub }) => (
            <Link key={role} href="/board" onClick={() => enterAs(role)} className={`flex flex-col gap-0.5 rounded-panel px-6 py-5 ${look}`}>
              <strong className="text-figure font-bold tracking-[-0.03em]">{role}으로 체험</strong>
              <span className={`text-label ${sub}`}>{PEOPLE[role]}. {does}</span>
            </Link>
          ))}
        </div>
        <p className="text-note text-sub">
          이름과 숫자는 모두 가상입니다. 바꾼 내용은 이 브라우저에만 저장되고, 설정에서 언제든 처음 상태로 되돌릴 수 있습니다.
        </p>
      </div>
    </main>
  );
}
