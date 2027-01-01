"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Header } from "@/components/header";
import { PhoneNav } from "@/components/phone-nav";
import { Toast } from "@/components/toast";
import { useDemoOrNull } from "@/state/store";

/** 관리자 화면. 로그인하지 않았으면 로그인 화면으로 보낸다. */
export default function AppLayout({ children }: { children: ReactNode }) {
  const signedIn = useDemoOrNull()?.signedIn;
  const router = useRouter();
  useEffect(() => { if (signedIn === false) router.replace("/"); }, [signedIn, router]);
  return (
    <div className="isolate flex min-h-dvh flex-col">
      {signedIn && <><div className="contents print:hidden"><Header /></div>{children}<div className="contents print:hidden"><PhoneNav /><Toast /></div></>}
    </div>
  );
}
