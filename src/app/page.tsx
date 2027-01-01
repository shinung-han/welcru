"use client";

import { withRo } from "@/domain/josa";
import { ArrowRight, Eye, EyeOff, LogIn } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { CheckBox } from "@/components/check-box";
import { Logo, LogoMark } from "@/components/logo";
import { Roll } from "@/components/roll";
import { inputLook } from "@/components/text-field";
import { checkPassword, LOGIN_IDS } from "@/state/password";
import { editAccount, signIn, useDemoOrNull, type Demo, type Role, roleName } from "@/state/store";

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
        <div className="w-full max-w-[400px]">{demo && !home && <Enter demo={demo} />}</div>
      </div>
    </main>
  );
}

/** 처음 온 사람은 바로 체험하기로, 계정이 있는 사람은 아이디로 들어간다. */
function Enter({ demo }: { demo: Demo }) {
  const router = useRouter();
  return (
    <div className="rise flex flex-col gap-7">
      <div>
        <Logo className="mb-9 lg:hidden" />
        <h1 className="text-[30px] leading-[1.35] font-bold tracking-[-0.035em] text-pretty">현장 인력의 채용과 배치를 한곳에서 관리합니다</h1>
        <p className="pt-3">병원 현장에서 사람을 뽑고 배치한 경험으로 만들었습니다.</p>
        <p className="pt-1 text-sub">가입 없이 둘러볼 수 있는 체험판입니다. 사업장과 사람, 숫자는 모두 가상입니다.</p>
      </div>
      <div className="flex flex-col gap-1">
        <Button icon={ArrowRight} className="min-h-14 w-full text-[17px]" onClick={() => router.push("/demo")}>바로 체험하기</Button>
        <p className="text-center text-note text-sub">
          채용을 맡은 {roleName(demo, "부소장")} 화면이 열립니다.{" "}
          <button type="button" onClick={() => signIn("소장", false)} className="min-h-11 text-ink underline">승인하는 {withRo(roleName(demo, "소장"))} 보기</button>
        </p>
      </div>
      <p className="flex items-center gap-4 text-note text-sub before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">계정이 있다면</p>
      <LoginForm demo={demo} />
    </div>
  );
}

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
    <form onSubmit={submit} aria-label="아이디로 로그인" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-label font-medium">
          아이디
          <input name="username" value={id} onChange={(e) => { setId(e.target.value); setError(null); }} autoComplete="username" autoCapitalize="none" spellCheck={false} required className={`${inputLook} w-full`} />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-medium">
          비밀번호
          <span className="relative">
            <input name="password" type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} autoComplete="current-password" required className={`${inputLook} w-full pr-14`} />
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
        <Button type="submit" tone="secondary" icon={LogIn} className="w-full">로그인</Button>
      </div>
    </form>
  );
}

/** 시간대마다 비어 있던 자리에 사람이 한 명씩 들어오는 배치판 */
const ROWS = [
  { name: "D", hours: "06시~15시", seats: "ffofffof", left: "0%" },
  { name: "A", hours: "09시~18시", seats: "fffffoff", left: "10%" },
  { name: "E", hours: "14시~23시", seats: "ffffffff", left: "24%" },
  { name: "N", hours: "23시~08시", seats: "fofffoff", left: "38%" },
];
const EMPTY = ROWS.reduce((n, r) => n + [...r.seats].filter((s) => s === "o").length, 0);
const FIRST = 1500, EACH = 550;

function Welcome() {
  const [left, setLeft] = useState(EMPTY);
  useEffect(() => {
    if (left === 0) return;
    const t = setTimeout(() => setLeft(left - 1), left === EMPTY ? FIRST : EACH);
    return () => clearTimeout(t);
  }, [left]);
  const done = EMPTY - left;
  return (
    <div className="hidden bg-ink lg:flex">
      <section className="flex w-full flex-col justify-between gap-10 p-12 text-white xl:p-16">
        <span className="flex items-center gap-2.5 text-[20px] font-bold"><LogoMark animated className="size-9" />Welcru</span>
        <div aria-hidden className="mx-auto w-full max-w-[600px]">
          <p className="mb-5 flex items-baseline justify-between text-label text-on-ink-sub">
            <span>오늘의 배치판</span>
            <span className="text-title font-bold text-white">{left ? <>빈자리 <Roll value={left} />명</> : "빈자리 없음"}</span>
          </p>
          {ROWS.map((r, n) => {
            const before = ROWS.slice(0, n).reduce((k, x) => k + [...x.seats].filter((s) => s === "o").length, 0);
            return (
              <div key={r.name} className="flex items-center gap-5 border-t border-white/15 py-4">
                <b className="w-5 text-title">{r.name}</b>
                <div className="flex-1"><div className="grow-x flex w-[62%] flex-col gap-2 rounded-item bg-white/10 px-4 py-3" style={{ marginLeft: r.left, animationDelay: `${n * 0.1}s` }}>
                  <span className="text-note text-on-ink-sub">{r.hours}</span>
                  <span className="grid grid-cols-8 gap-1.5">
                    {[...r.seats].map((s, i) => {
                      const order = before + [...r.seats.slice(0, i)].filter((x) => x === "o").length;
                      const on = s === "f" || order < done;
                      return (
                        <span key={i} className="relative aspect-square rounded-pill border-[1.5px] border-dashed border-white/40">
                          {on && (
                            <motion.span
                              className={`absolute -inset-px rounded-pill ${s === "o" ? "bg-signal-dot" : "bg-white/90"}`}
                              initial={{ scale: 0, opacity: 0, y: s === "o" ? -18 : 0 }}
                              animate={{ scale: 1, opacity: 1, y: 0 }}
                              transition={{ type: "spring", stiffness: 200, damping: 17, delay: s === "o" ? 0 : 0.3 + n * 0.1 + i * 0.03 }}
                            />
                          )}
                        </span>
                      );
                    })}
                  </span>
                </div></div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-page font-bold">빈자리가 생긴 날부터<br />새 동료가 자리 잡는 날까지</p>
          <p className="text-on-ink-sub">공고와 면접, 교육과 발령이 한 흐름으로 이어집니다.</p>
        </div>
      </section>
    </div>
  );
}
