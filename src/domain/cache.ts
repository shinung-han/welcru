import type { Workplace } from "./types";

/**
 * 같은 기록으로 이미 계산한 값은 다시 계산하지 않는다.
 * 기록을 바꾸면 언제나 새 Workplace가 만들어지므로(state/actions.ts), 바뀐 뒤에는 저절로 새로 계산한다.
 */
export function once<T>(compute: (w: Workplace) => T): (w: Workplace) => T {
  const known = new WeakMap<Workplace, T>();
  return (w) => {
    if (!known.has(w)) known.set(w, compute(w));
    return known.get(w)!;
  };
}

/** 지원자처럼 기록 안의 한 사람마다 따로 기억한다. */
export function onceEach<K extends object, T>(compute: (x: K, w: Workplace) => T): (x: K, w: Workplace) => T {
  const table = once(() => new WeakMap<K, T>());
  return (x, w) => {
    const known = table(w);
    if (!known.has(x)) known.set(x, compute(x, w));
    return known.get(x)!;
  };
}
