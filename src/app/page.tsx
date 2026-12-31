"use client";

import { ArrowRight, Eye, EyeOff, LogIn } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Logo, LogoMark } from "@/components/logo";
import { inputLook } from "@/components/text-field";
import { checkPassword, FIRST_PASSWORD, LOGIN_IDS } from "@/state/password";
import { editAccount, signIn, useDemoOrNull, type Role } from "@/state/store";

const DOES: Record<Role, string> = { 부소장: "지원자 확인과 배치를 맡습니다", 소장: "합격 의견을 보고 결정합니다" };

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
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[30px] leading-[1.35] font-bold tracking-[-0.035em]">로그인</h1>
            <p className="text-sub">가상 사업장 새솔타워의 하루를 그대로 써 볼 수 있습니다.</p>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-label text-sub">
              아이디
              <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" required className={inputLook} />
            </label>
            <label className="flex flex-col gap-1.5 text-label text-sub">
              비밀번호
              <span className="relative">
                <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className={`${inputLook} w-full pr-12`} />
                <button type="button" aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShow(!show)} className="press absolute inset-y-0 right-0.5 flex w-11 items-center justify-center text-sub hover:text-ink">
                  {show ? <EyeOff aria-hidden className="size-[18px]" /> : <Eye aria-hidden className="size-[18px]" />}
                </button>
              </span>
            </label>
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
            <Button type="submit" icon={LogIn} className="mt-1 w-full" disabled={!demo}>로그인</Button>
          </form>
          <div className="flex flex-col gap-2.5">
            <h2 className="text-label font-semibold">로그인하지 않고 바로 체험하기</h2>
            {(["부소장", "소장"] as const).map((role) => (
              <button key={role} type="button" disabled={!demo} onClick={() => enter(role)} className="press group flex items-center gap-3.5 rounded-panel bg-fill px-5 py-3.5 text-left hover:bg-line">
                <Avatar name={demo?.accounts[role].name ?? ""} className="size-10 text-[14px]" />
                <span className="flex-1">
                  <strong className="block font-semibold">{role}으로 들어가기</strong>
                  <span className="text-note text-sub">{DOES[role]}</span>
                </span>
                <ArrowRight aria-hidden className="size-5 text-sub transition-transform group-hover:translate-x-1" />
              </button>
            ))}
          </div>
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
