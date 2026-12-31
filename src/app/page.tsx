"use client";

import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { CheckBox } from "@/components/check-box";
import { Logo, LogoMark } from "@/components/logo";
import { checkPassword, LOGIN_IDS } from "@/state/password";
import { editAccount, signIn, useDemoOrNull, type Demo, type Role } from "@/state/store";

/** 저장해 둔 아이디. 비밀번호는 여기 두지 않고 브라우저의 비밀번호 저장 기능에 맡긴다. */
const ID_KEY = "welcru-login-id";
const savedId = () => { try { return localStorage.getItem(ID_KEY) ?? ""; } catch { return ""; } };
const saveId = (id: string | null) => { try { if (id) localStorage.setItem(ID_KEY, id); else localStorage.removeItem(ID_KEY); } catch {} };

export default function LoginPage() {
  const demo = useDemoOrNull();
  const router = useRouter();
  const home = demo?.signedIn ? demo.accounts[demo.role].home : null;
  useEffect(() => { if (home) router.replace(home); }, [home, router]);
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <Welcome />
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">{demo && !home && <LoginForm demo={demo} />}</div>
      </div>
    </main>
  );
}

const field = "h-14 w-full min-w-0 rounded-input border border-transparent bg-fill px-4 text-body font-medium text-ink transition-colors focus:border-ink focus:bg-white focus:outline-none";

function LoginForm({ demo }: { demo: Demo }) {
  const [id, setId] = useState(savedId);
  const [password, setPassword] = useState("");
  const [keepId, setKeepId] = useState(() => savedId() !== "");
  const [keep, setKeep] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<{ n: number; role?: Role } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = id.trim().toLowerCase();
    const role = LOGIN_IDS[name];
    if (!role || !(await checkPassword(demo.accounts[role], password))) {
      setError({ n: Date.now(), role: role && demo.accounts[role].passwordHash ? role : undefined });
      return;
    }
    saveId(keepId ? name : null);
    signIn(role, keep); // 로그인되면 위의 LoginPage가 첫 화면으로 옮긴다.
  }

  return (
    <form onSubmit={submit} className="rise flex flex-col gap-6">
      <div>
        <Logo className="mb-10 lg:hidden" />
        <h1 className="text-page font-bold">로그인</h1>
      </div>
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-label font-medium">
          아이디
          <input name="username" value={id} onChange={(e) => { setId(e.target.value); setError(null); }} autoComplete="username" autoCapitalize="none" spellCheck={false} required className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-medium">
          비밀번호
          <span className="relative">
            <input name="password" type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} autoComplete="current-password" required className={`${field} pr-14`} />
            <button type="button" aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShow(!show)} className="press absolute inset-y-0 right-1.5 flex w-11 items-center justify-center text-sub hover:text-ink">
              {show ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
            </button>
          </span>
        </label>
        <div className="flex flex-wrap gap-x-6">
          <CheckBox checked={keepId} onChange={setKeepId}>아이디 저장</CheckBox>
          <CheckBox checked={keep} onChange={setKeep}>자동 로그인</CheckBox>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <AnimatePresence mode="wait">
          {error && (
            <motion.div key={error.n} role="alert" initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: [0, -7, 6, -3, 0] }} transition={{ duration: 0.35 }} className="text-label text-signal">
              아이디나 비밀번호가 맞지 않습니다.{" "}
              {error.role && (
                <button type="button" className="min-h-11 text-ink underline" onClick={() => { editAccount(error.role!, { passwordHash: undefined }); setPassword(""); setError(null); }}>
                  처음 비밀번호로 되돌리기
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <Button type="submit" className="min-h-14 w-full text-[17px]">로그인</Button>
      </div>
    </form>
  );
}

/** 빈자리에 사람이 한 명씩 들어오는 모습 */
const SEATS = [..."fofffffffoffoffffffffffo"];
function Welcome() {
  return (
    <div aria-hidden className="hidden p-4 lg:flex">
      <section className="flex w-full flex-col justify-between gap-10 rounded-panel bg-ink p-12 text-white">
        <span className="flex items-center gap-2.5 text-[20px] font-bold"><LogoMark animated className="size-9" />Welcru</span>
        <div className="grid w-full max-w-[520px] grid-cols-6 gap-4 self-center">
          {SEATS.map((s, i) => {
            const order = s === "o" ? SEATS.slice(0, i).filter((x) => x === "o").length : 0;
            return (
              <span key={i} className="relative aspect-square rounded-pill border-[1.5px] border-dashed border-white/30">
                <motion.span
                  className={`absolute -inset-px rounded-pill ${s === "o" ? "bg-signal-dot" : "bg-white/90"}`}
                  initial={{ scale: 0, opacity: 0, y: s === "o" ? -26 : 0 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 190, damping: 17, delay: s === "o" ? 1.3 + order * 0.35 : 0.15 + i * 0.03 }}
                />
              </span>
            );
          })}
        </div>
        <p className="text-page font-bold">빈자리가 생긴 날부터<br />새 동료가 자리 잡는 날까지</p>
      </section>
    </div>
  );
}
