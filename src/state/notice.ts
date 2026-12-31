"use client";

import { useSyncExternalStore } from "react";

/** 잠깐 보이고 사라지는 알림. 변경 기록에 남지 않는 일(복사, 되돌리기, 내 정보 저장)에 쓴다. */
export type Notice = { id: number; text: string };

let current: Notice | null = null;
const listeners = new Set<() => void>();
const set = (next: Notice | null) => { current = next; listeners.forEach((l) => l()); };

export const notify = (text: string) => set({ id: (current?.id ?? 0) + 1 + Date.now(), text });
/** 그사이 새 알림이 떴으면 그대로 둔다. */
export const dismiss = (id: number) => { if (current?.id === id) set(null); };

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useNotice = () => useSyncExternalStore(subscribe, () => current, () => null);
