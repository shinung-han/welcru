/** 서버의 AI 길에 묻는다. 쓸 수 없으면 data가 null이고, 오늘 횟수를 다 썼을 때만 usedUp에 안내가 있다. */
export async function askAi(path: string, body: unknown): Promise<{ data: Record<string, unknown> | null; usedUp: string }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    return res.ok ? { data, usedUp: "" } : { data: null, usedUp: typeof data.usedUp === "string" ? data.usedUp : "" };
  } catch {
    return { data: null, usedUp: "" }; // 연결이 끊겨도 AI 없이 이어 간다.
  }
}
