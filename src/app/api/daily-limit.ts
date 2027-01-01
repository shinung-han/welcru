/**
 * 방문자 모두가 나눠 쓰는 하루 AI 횟수. 한국 시간으로 밤 12시에 새로 센다.
 * 공개 서버는 여러 대로 나뉘거나 다시 켜지므로 서버 밖의 저장소(Upstash Redis)에 센다.
 * 공개 서버에 저장소가 없거나 답하지 않으면 정확히 셀 수 없으므로 AI를 쓰지 않는다.
 * 내 컴퓨터에서는 저장소 없이 메모리에 센다. 비용의 마지막 한도는 Claude Console에서 막는다. (docs/foundation.md)
 */
const memory = new Map<string, number>();

const limitOf = () => {
  const n = Number(process.env.AI_DAILY_LIMIT?.trim() || 30);
  return Number.isInteger(n) && n >= 0 ? n : 30;
};

async function countUp(key: string): Promise<number> {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
  if (!url || !token) {
    if (process.env.VERCEL) throw new Error("no store");
    const used = (memory.get(key) ?? 0) + 1;
    memory.clear();
    memory.set(key, used);
    return used;
  }
  // 더하기와 읽기가 한 번에 끝나 여러 명이 동시에 눌러도 겹쳐 세지 않는다. 이틀 뒤에는 저절로 지워진다.
  const res = await fetch(`${url}/multi-exec`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(3_000),
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify([["INCR", key], ["EXPIRE", key, 172_800]]),
  });
  const used = res.ok ? (await res.json())?.[0]?.result : null;
  if (typeof used !== "number") throw new Error(`store ${res.status}`);
  return used;
}

/** AI를 한 번 쓴다. 쓸 수 있으면 null, 없으면 화면에 돌려줄 응답이다. usedUp이 있으면 화면이 그 글을 그대로 보인다. */
export async function takeAiTurn(now = new Date()): Promise<Response | null> {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "이 체험판에는 아직 AI가 연결되지 않았습니다. AI 없이 계속 체험할 수 있습니다." }, { status: 503 });
  const limit = limitOf();
  try {
    if (limit === 0) throw new Error("turned off");
    if ((await countUp(`welcru:ai:${now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })}`)) <= limit) return null;
  } catch (e) {
    console.error("daily-limit", e instanceof Error ? e.message : "unknown");
    return Response.json({ error: "지금은 AI를 쓸 수 없습니다. AI 없이 계속 체험할 수 있습니다." }, { status: 503 });
  }
  const usedUp = `오늘 방문자가 함께 쓰는 AI ${limit}번을 모두 썼습니다. 한국 시간으로 밤 12시에 다시 쓸 수 있습니다.`;
  return Response.json({ error: `${usedUp} AI 없이도 나머지는 그대로 체험할 수 있습니다.`, usedUp }, { status: 429 });
}
