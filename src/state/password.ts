import type { Account, Role } from "./store";

/**
 * 가상 계정. 방문자마다 자기 브라우저에서만 쓰므로, 비밀번호를 바꿔도 다른 방문자에게 영향이 없다.
 * 실제 보안 장치가 아니라 로그인 흐름을 보여 주는 용도다.
 */
export const LOGIN_IDS: Record<string, Role> = { deputy: "부소장", director: "소장" };
export const FIRST_PASSWORD = "welcru2027";
export const MIN_PASSWORD = 8;

/** 바꾼 비밀번호를 글자 그대로 저장하지 않는다. */
export async function hashPassword(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`welcru:${value}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const checkPassword = async (account: Account, value: string) =>
  account.passwordHash ? (await hashPassword(value)) === account.passwordHash : value === FIRST_PASSWORD;
