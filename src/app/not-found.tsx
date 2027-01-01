import { House } from "lucide-react";
import { ButtonLink } from "@/components/button";

export default function NotFound() {
  return (
    <main className="rise mx-auto flex min-h-dvh max-w-[720px] flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-[28px] font-bold sm:text-page">찾으시는 화면이 없습니다</h1>
      <p className="text-sub">주소가 바뀌었거나 잘못 적혔습니다.</p>
      <ButtonLink icon={House} href="/">처음 화면</ButtonLink>
    </main>
  );
}
