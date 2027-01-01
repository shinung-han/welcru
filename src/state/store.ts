"use client";

import { useSyncExternalStore } from "react";
import { saesol } from "@/data/saesol";
import { upgrade } from "@/data/upgrade";
import { record } from "@/domain/history";
import { repair } from "@/domain/repair";
import { sortShifts } from "@/domain/shift-time";
import type { LogKind, Workplace } from "@/domain/types";
import type { Stamp } from "./actions";

/** 할 수 있는 일을 가르는 이름. 화면에 부르는 이름은 roleName이다. */
export type Role = "부소장" | "소장";
export type Account = {
  name: string;
  /** 화면과 기록에 쓰는 직급. 없으면 역할 이름을 그대로 쓴다. 할 수 있는 일은 바뀌지 않는다. */
  title?: string;
  phone: string;
  /** 로그인한 뒤 처음 여는 화면 */
  home: "/board" | "/today";
  /** 비밀번호를 바꾼 경우에만 있다. 바꾼 값은 이 브라우저에서만 쓴다. */
  passwordHash?: string;
};
export type Demo = {
  signedIn: boolean;
  /** 자동 로그인. 꺼져 있으면 브라우저를 닫을 때 로그인도 끝난다. */
  keep?: boolean;
  role: Role;
  accounts: Record<Role, Account>;
  /** 화면의 움직임을 줄일지 */
  calm: boolean;
  workplace: Workplace;
};

/** 데이터 모양이 바뀌면 숫자를 올린다. 예전 저장은 버리고 처음 상태로 시작한다. */
const KEY = "welcru-demo-2";
/** 나중에 생긴 값. 없는 저장도 버리지 않고 upgrade가 채운다. */
const ADDED_LATER = ["departments", "payday", "worklogs", "aiReads"];
/** 브라우저를 닫으면 사라지는 표시. 자동 로그인을 켜지 않은 로그인이 어디까지 이어질지 정한다. */
const SESSION = "welcru-session";
const inSession = () => document.cookie.split("; ").includes(`${SESSION}=1`);
const markSession = (on: boolean) => { document.cookie = `${SESSION}=1; path=/; samesite=lax${on ? "" : "; max-age=0"}`; };
const START: Demo = {
  signedIn: false,
  role: "부소장",
  accounts: {
    부소장: { name: "권이안", phone: "010-0000-0001", home: "/board" },
    소장: { name: "도하진", phone: "010-0000-0002", home: "/board" },
  },
  calm: false,
  workplace: saesol,
};

let current: Demo | null = null;
const listeners = new Set<() => void>();

function read(): Demo {
  try {
    const saved = localStorage.getItem(KEY);
    const demo = saved ? (JSON.parse(saved) as Partial<Demo> | null) : null;
    // 빠진 부분이 있는 저장은 쓰지 않는다. 화면이 멈추는 것보다 처음부터 보이는 편이 낫다.
    if (demo?.accounts && demo.role && demo.workplace && Object.keys(saesol).every((k) => k in demo.workplace! || ADDED_LATER.includes(k))) {
      return { ...(demo as Demo), signedIn: Boolean(demo.signedIn && (demo.keep || inSession())), workplace: repair(upgrade({ ...demo.workplace, shifts: sortShifts(demo.workplace.shifts) })) };
    }
  } catch {
    // 저장소를 쓸 수 없는 브라우저에서는 새로고침 전까지만 유지된다.
  }
  return START;
}

function set(next: Demo) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  // 다른 탭(휴대폰 화면)에서 답하면 이 탭에도 바로 보인다.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    current = read();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const snapshot = () => (current ??= read());

/** 브라우저의 저장 내용을 읽기 전에는 null이다. */
export const useDemoOrNull = () => useSyncExternalStore(subscribe, snapshot, () => null);

/** DemoGate 안에서만 쓴다. */
export function useDemo(): Demo {
  const demo = useDemoOrNull();
  if (!demo) throw new Error("DemoGate 안에서 써야 합니다.");
  return demo;
}
export const useWorkplace = () => useDemo().workplace;
/** 그 사업장에서 부르는 직급. 실장, 팀장처럼 내 정보에서 바꾼다. */
export const roleName = (d: Pick<Demo, "accounts">, role: Role) => d.accounts[role].title || role;
export const nameOf = (d: Demo, role: Role = d.role) => `${d.accounts[role].name} ${roleName(d, role)}`;

/** 변경 기록에 남길 때. final이면 되돌릴 수 없는 일이다. */
export type Note = { kind: LogKind; text: string; final?: boolean; who?: string };

/** 가상 날짜에 지금 시각을 붙인다. */
export function stampNow(who?: string): Stamp {
  const d = snapshot();
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return { at: `${d.workplace.today} ${two(now.getHours())}:${two(now.getMinutes())}`, who: who ?? nameOf(d) };
}

export function updateWorkplace(change: (w: Workplace) => Workplace, note?: Note) {
  const now = snapshot();
  const next = change(now.workplace);
  if (next === now.workplace) return;
  const { at, who } = stampNow(note?.who);
  set({ ...now, workplace: note ? record(now.workplace, next, { at, who, kind: note.kind, text: note.text }, note.final ?? false) : next });
}

export function signIn(role: Role, keep = snapshot().keep) {
  markSession(true);
  set({ ...snapshot(), role, keep, signedIn: true });
}
/** 로그아웃하면 자동 로그인도 풀린다. */
export function signOut() {
  markSession(false);
  set({ ...snapshot(), keep: false, signedIn: false });
}
export const setCalm = (calm: boolean) => set({ ...snapshot(), calm });
export const editAccount = (role: Role, patch: Partial<Account>) => {
  const d = snapshot();
  set({ ...d, accounts: { ...d.accounts, [role]: { ...d.accounts[role], ...patch } } });
};
/** 사업장 기록만 되돌린다. 로그인과 내 정보는 그대로 둔다. */
export const resetDemo = () => set({ ...snapshot(), workplace: saesol });
