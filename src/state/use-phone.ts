"use client";

import { useSyncExternalStore } from "react";

/** 휴대폰 너비. Tailwind의 sm(40rem)보다 좁을 때다. */
const PHONE = "(width < 40rem)";
const subscribe = (l: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", l); return () => m.removeEventListener("change", l); };

/** 휴대폰에서 일의 차례나 구성이 달라지는 화면에만 쓴다. 간격과 크기는 max-sm: 으로 맞춘다. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches, () => false);

/** 휴대폰과 아이패드 세로에서는 고른 내용이 목록의 위나 아래에 있어 보이지 않을 때가 있다. 그때만 그 자리로 옮겨 준다. */
export const showOnPhone = (id: string) => {
  if (!matchMedia("(width < 64rem)").matches) return;
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    const top = el?.getBoundingClientRect().top ?? 0;
    if (el && (top < 0 || top > innerHeight * 0.6)) el.scrollIntoView({ behavior: "smooth", block: "start" });
  });
};
