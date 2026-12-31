"use client";

import { ArrowRight, Eye, EyeOff, LogIn } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Logo, LogoMark } from "@/components/logo";
import { inputLook } from "@/components/text-field";
import { checkPassword, FIRST_PASSWORD, LOGIN_IDS } from "@/state/password";
import { editAccount, signIn, useDemoOrNull, type Role } from "@/state/store";

export default function LoginPage() {
  const demo = useDemoOrNull();
  const router = useRouter();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<{ text: string; n: number; role?: Role } | null>(null);

  function enter(role: Role) {
    signIn(role);
    router.push(demo?.accounts[role].home ?? "/board");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!demo) return;
    const role = LOGIN_IDS[id.trim().toLowerCase()];
    const fail = (text: string, r?: Role) => setError({ text, n: (error?.n ?? 0) + 1, role: r });
    if (!role) return fail("없는 아이디입니다. 아래에 적힌 가상 계정을 써 주세요.");
    if (!(await checkPassword(demo.accounts[role], password))) {
      const changed = Boolean(demo.accounts[role].passwordHash);
      return fail(changed ? "비밀번호가 다릅니다. 내 정보에서 바꾼 비밀번호를 넣어 주세요." : "비밀번호가 다릅니다.", changed ? role : undefined);
    }
    enter(role);
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <Welcome />
      <div className="flex items-center justify-center px-6 py-10">
        <div className="rise flex w-full max-w-[400px] flex-col gap-7">
          <Logo className="self-start lg:hidden" />
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] leading-[1.35] font-bold tracking-[-0.035em] text-pretty">교대 근무 현장의 빈자리를 채우는 관리자용 서비스입니다</h1>
            <p className="text-sub">정원 100명인 가상 사업장에서 지원자 확인부터 입사 후 30일까지 직접 해 볼 수 있습니다.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button icon={ArrowRight} className="min-h-14 w-full text-[17px]" disabled={!demo} onClick={() => enter("부소장")}>바로 체험하기</Button>
            <p className="text-center text-note text-sub">
              부소장 역할로 시작합니다.{" "}
              <button type="button" disabled={!demo} onClick={() => enter("소장")} className="min-h-11 text-ink underline">소장으로 들어가기</button>
            </p>
          </div>
          <hr className="border-line" />
          <h2 className="-mb-4 text-label font-semibold">아이디로 로그인</h2>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-w-0 flex-col gap-1.5 text-label text-sub">
                아이디
                <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" required className={inputLook} />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-label text-sub">
                비밀번호
                <span className="relative">
                  <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className={`${inputLook} w-full pr-12`} />
                  <button type="button" aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShow(!show)} className="press absolute inset-y-0 right-0.5 flex w-11 items-center justify-center text-sub hover:text-ink">
                    {show ? <EyeOff aria-hidden className="size-[18px]" /> : <Eye aria-hidden className="size-[18px]" />}
                  </button>
                </span>
              </label>
            </div>
            <AnimatePresence mode="wait">
              {error && (
                <motion.div key={error.n} role="alert" initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: [0, -7, 6, -3, 0] }} transition={{ duration: 0.35 }} className="text-label text-signal">
                  {error.text}{" "}
                  {error.role && (
                    <button type="button" className="min-h-11 text-ink underline" onClick={() => { editAccount(error.role!, { passwordHash: undefined }); setPassword(""); setError(null); }}>
                      처음 비밀번호로 되돌리기
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            <Button type="submit" tone="secondary" icon={LogIn} className="mt-1 w-full" disabled={!demo}>로그인</Button>
          </form>
          <div className="text-note text-sub">
            <p>가상 계정: 부소장 <b className="font-semibold text-ink">deputy</b>, 소장 <b className="font-semibold text-ink">director</b></p>
            <p>처음 비밀번호: <b className="font-semibold text-ink">{FIRST_PASSWORD}</b></p>
          </div>
        </div>
      </div>
    </main>
  );
}

/** 빈자리에 사람이 한 명씩 들어오는 모습 */
const SEATS = ["f", "f", "o", "f", "f", "f", "f", "f", "f", "o", "f", "f", "f", "o", "f", "f", "f", "f", "o", "f"];
function Welcome() {
  let empty = 0;
  return (
    <section aria-hidden className="relative hidden flex-col justify-between bg-ink p-14 text-white lg:flex">
      <span className="flex items-center gap-2.5 text-[20px] font-bold"><LogoMark animated className="size-9" />Welcru</span>
      <div className="grid w-full max-w-[420px] grid-cols-5 gap-4 self-center">
        {SEATS.map((s, i) => {
          const order = s === "o" ? empty++ : 0;
          return (
            <span key={i} className="relative aspect-square rounded-pill border-[1.5px] border-dashed border-white/30">
              <motion.span
                className={`absolute -inset-px rounded-pill ${s === "o" ? "bg-signal-dot" : "bg-white/90"}`}
                initial={{ scale: 0, opacity: 0, y: s === "o" ? -26 : 0 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 190, damping: 17, delay: s === "o" ? 1.3 + order * 0.35 : 0.15 + i * 0.035 }}
              />
            </span>
          );
        })}
      </div>
      <div className="rise flex flex-col gap-2">
        <p className="text-page font-bold">빈자리가 생긴 날부터<br />새 동료가 자리 잡는 날까지</p>
        <p className="text-on-ink-sub">현장 인력의 채용과 배치를 한 흐름으로 잇습니다.</p>
      </div>
    </section>
  );
}
