"use client";

import { useSyncExternalStore } from "react";

/** 휴대폰 너비. Tailwind의 sm(40rem)보다 좁을 때다. */
const PHONE = "(width < 40rem)";
const subscribe = (l: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", l); return () => m.removeEventListener("change", l); };

/** 휴대폰에서 일의 차례나 구성이 달라지는 화면에만 쓴다. 간격과 크기는 max-sm: 으로 맞춘다. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches, () => false);

/** 휴대폰에서는 고른 내용이 목록의 위나 아래에 있어 보이지 않는다. 그 자리로 옮겨 준다. */
export const showOnPhone = (id: string) => { if (matchMedia(PHONE).matches) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })); };
