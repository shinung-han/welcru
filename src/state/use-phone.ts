"use client";

import { useSyncExternalStore } from "react";

/** 휴대폰 너비. Tailwind의 sm(40rem)보다 좁을 때다. */
const PHONE = "(width < 40rem)";
const subscribe = (l: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", l); return () => m.removeEventListener("change", l); };

/** 휴대폰에서 일의 차례나 구성이 달라지는 화면에만 쓴다. 간격과 크기는 max-sm: 으로 맞춘다. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches, () => false);
