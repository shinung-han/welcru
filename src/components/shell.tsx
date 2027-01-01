"use client";

import { Suspense, type ReactNode } from "react";
import { useDemoOrNull } from "@/state/store";

const WIDTH = { page: "max-w-page", wide: "max-w-[1200px]", reading: "max-w-[720px]", list: "max-w-[880px]" };

/** 저장 내용을 읽은 뒤에만 안쪽을 그린다. 처음 상태가 잠깐 보이는 일을 막는다. */
export function DemoGate({ children }: { children: ReactNode }) {
  return useDemoOrNull() ? children : null;
}

/** 화면 본문. 위쪽 메뉴는 (app)/layout.tsx에 있어 화면을 옮겨도 그대로 남는다. */
export function Shell({ width = "page", children }: { width?: keyof typeof WIDTH; children: ReactNode }) {
  return (
    <main className={`rise mx-auto flex w-full flex-1 flex-col gap-9 px-6 pt-8 pb-16 max-sm:gap-7 max-sm:px-5 max-sm:pt-2 max-sm:pb-[calc(96px+env(safe-area-inset-bottom))] ${WIDTH[width]}`}>
      {/* 주소의 ? 뒤는 브라우저에서 읽는다. 서버를 기다리지 않아 메뉴를 누르면 바로 열린다. */}
      <DemoGate><Suspense>{children}</Suspense></DemoGate>
    </main>
  );
}
