"use client";

import { useSyncExternalStore } from "react";
import { saesol } from "@/data/saesol";
import type { Workplace } from "@/domain/types";

export type Role = "부소장" | "소장";
export const PEOPLE: Record<Role, string> = { 부소장: "권이안", 소장: "도하진" };

type Demo = { role: Role; workplace: Workplace };

/** 데이터 모양이 바뀌면 숫자를 올린다. 예전 저장은 버리고 처음 상태로 시작한다. */
const KEY = "welcru-demo-1";
const START: Demo = { role: "부소장", workplace: saesol };

let current: Demo | null = null;
const listeners = new Set<() => void>();

function read(): Demo {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as Demo;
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

export function updateWorkplace(change: (w: Workplace) => Workplace) {
  const now = snapshot();
  set({ ...now, workplace: change(now.workplace) });
}
export const enterAs = (role: Role) => set({ ...snapshot(), role });
export const resetDemo = () => set({ ...START, role: snapshot().role });
