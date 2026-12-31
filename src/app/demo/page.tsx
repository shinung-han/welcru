"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { signIn } from "@/state/store";

/** 포트폴리오에서 연결하는 주소. 로그인 없이 부소장으로 들어가 체험 안내부터 보여 준다. */
export default function DemoPage() {
  const router = useRouter();
  useEffect(() => {
    signIn("부소장");
    router.replace("/tour");
  }, [router]);
  return <main className="flex min-h-dvh items-center justify-center text-sub">체험 화면을 여는 중입니다.</main>;
}
