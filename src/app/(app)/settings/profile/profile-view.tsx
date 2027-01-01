"use client";

import { IdCard, KeyRound, LogOut, Monitor, Save, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { TextField } from "@/components/text-field";
import { formatPhone } from "@/domain/import-applicants";
import { checkPassword, hashPassword, LOGIN_IDS, MIN_PASSWORD } from "@/state/password";
import { notify } from "@/state/notice";
import { editAccount, roleName, setCalm, signOut, useDemo } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";

const HOMES = { 배치판: "/board", "오늘 할 일": "/today" } as const;

export function ProfileView() {
  const demo = useDemo();
  const router = useRouter();
  const account = demo.accounts[demo.role];
  const id = Object.keys(LOGIN_IDS).find((k) => LOGIN_IDS[k] === demo.role);
  const leave = () => { signOut(); router.push("/"); };
  return (
    <>
      <PageTitle title="내 정보">이 브라우저에서만 쓰는 가상 계정입니다. 바꿔도 다른 사람의 체험에는 영향이 없습니다.</PageTitle>
      <section className="flex items-center gap-4 rounded-panel bg-fill p-6">
        <Avatar name={account.name} className="size-16 text-[20px]" />
        <div className="min-w-0 flex-1">
          <strong className="block truncate text-title font-bold">{account.name}</strong>
          <span className="text-sub">{demo.workplace.name} {roleName(demo, demo.role)}, 아이디 {id}</span>
        </div>
      </section>
      <NameForm key={demo.role} />
      <PasswordForm />
      <Block icon={Monitor} title="화면">
        <Line label="로그인하면 처음 여는 화면">
          <ChoiceGroup label="처음 여는 화면" options={["배치판", "오늘 할 일"] as const} value={[account.home === "/board" ? "배치판" : "오늘 할 일"]} onPick={(v) => editAccount(demo.role, { home: HOMES[v] })} />
        </Line>
        <Line label="화면 움직임 줄이기" help="숫자와 화면이 움직이지 않고 바로 바뀝니다.">
          <button type="button" role="switch" aria-checked={demo.calm} aria-label="화면 움직임 줄이기" onClick={() => setCalm(!demo.calm)} className={`flex h-11 w-[72px] items-center rounded-pill px-1.5 transition-colors ${demo.calm ? "justify-end bg-ink" : "justify-start bg-line"}`}>
            <motion.span layout className="size-8 rounded-pill bg-white" />
          </button>
        </Line>
      </Block>
      <Block icon={LogOut} title="로그아웃">
        <Line label="이 브라우저에서 로그아웃합니다" help="바꾼 기록은 지워지지 않고, 다시 로그인하면 이어서 볼 수 있습니다.">
          <Button tone="secondary" icon={LogOut} onClick={leave}>로그아웃</Button>
        </Line>
      </Block>
    </>
  );
}

function Block({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <section className="flex flex-col gap-4 border-t border-line pt-7"><SectionTitle icon={icon}>{title}</SectionTitle>{children}</section>;
}
function Line({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <span>{label}{help && <span className="block text-note text-sub">{help}</span>}</span>
      {children}
    </div>
  );
}
function NameForm() {
  const demo = useDemo();
  const account = demo.accounts[demo.role];
  const [name, setName] = useState(account.name);
  const [title, setTitle] = useState(roleName(demo, demo.role));
  const [phone, setPhone] = useState(account.phone);
  const same = name.trim() === account.name && title.trim() === roleName(demo, demo.role) && phone === account.phone;
  const other = demo.role === "소장" ? "부소장" : "소장";
  // 둘이 같은 직급이면 누가 승인하는지 글만 보고 알 수 없다.
  const taken = title.trim() === roleName(demo, other);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    editAccount(demo.role, { name: name.trim(), title: title.trim(), phone: formatPhone(phone) });
    setPhone(formatPhone(phone));
    notify("내 정보를 저장했습니다");
  };
  return (
    <Block icon={IdCard} title="이름, 직급, 연락처">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField label="이름" value={name} maxLength={10} required onChange={(e) => setName(e.target.value)} />
          <TextField label="직급" value={title} maxLength={8} required onChange={(e) => setTitle(e.target.value)} />
          <TextField label="연락처" value={phone} inputMode="tel" maxLength={13} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <p className="text-note text-sub">이름과 직급은 앞으로 남는 기록에 쓰이고, 이미 남은 기록은 그대로입니다. 직급을 바꿔도 할 수 있는 일은 같습니다. 실제 연락처는 넣지 마세요.</p>
        {taken && <p role="alert" className="text-label text-signal">{demo.accounts[other].name} 님과 같은 직급입니다. 서로 다르게 적어 주세요.</p>}
        <FormActions><Button type="submit" icon={Save} disabled={same || taken || !name.trim() || !title.trim()}>저장</Button></FormActions>
      </form>
    </Block>
  );
}

function PasswordForm() {
  const demo = useDemo();
  const account = demo.accounts[demo.role];
  const empty = { now: "", next: "", again: "" };
  const [v, setV] = useState(empty);
  const [message, setMessage] = useState("");
  const edit = (k: keyof typeof empty) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setMessage(""); };
  async function submit(e: FormEvent) {
    e.preventDefault();
    const fail = (text: string) => setMessage(text);
    if (!(await checkPassword(account, v.now))) return fail("지금 비밀번호가 다릅니다.");
    if (v.next.length < MIN_PASSWORD) return fail(`새 비밀번호를 ${MIN_PASSWORD}자 이상 적어 주세요.`);
    if (v.next === v.now) return fail("지금 비밀번호와 다르게 적어 주세요.");
    if (v.next !== v.again) return fail("새 비밀번호가 서로 다릅니다.");
    editAccount(demo.role, { passwordHash: await hashPassword(v.next) });
    setV(empty);
    notify("비밀번호를 바꿨습니다");
  }
  return (
    <Block icon={KeyRound} title="비밀번호 변경">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="지금 비밀번호" type="password" autoComplete="current-password" value={v.now} onChange={edit("now")} className="sm:max-w-[calc(50%-8px)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label={`새 비밀번호 (${MIN_PASSWORD}자 이상)`} type="password" autoComplete="new-password" value={v.next} onChange={edit("next")} />
          <TextField label="새 비밀번호 한 번 더" type="password" autoComplete="new-password" value={v.again} onChange={edit("again")} />
        </div>
        <p className="text-note text-sub">체험용이라 이 브라우저에만 적용됩니다. 다른 곳에서 쓰는 비밀번호는 넣지 마세요.</p>
        <p role="alert" className="text-label text-signal empty:hidden">{message}</p>
        <FormActions><Button type="submit" icon={KeyRound} disabled={!v.now || !v.next || !v.again}>변경</Button></FormActions>
      </form>
    </Block>
  );
}
