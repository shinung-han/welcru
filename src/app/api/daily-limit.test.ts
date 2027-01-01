import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeAiTurn } from "./daily-limit";

beforeEach(() => { vi.stubEnv("ANTHROPIC_API_KEY", "test"); vi.stubEnv("AI_DAILY_LIMIT", ""); vi.stubEnv("VERCEL", ""); vi.stubEnv("KV_REST_API_URL", ""); vi.stubEnv("KV_REST_API_TOKEN", ""); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** 여러 서버가 함께 보는 저장소를 흉내 낸다. */
function fakeStore() {
  const counts = new Map<string, number>();
  vi.stubEnv("VERCEL", "1"); vi.stubEnv("KV_REST_API_URL", "https://store.test"); vi.stubEnv("KV_REST_API_TOKEN", "t");
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const key = JSON.parse(String(init.body))[0][1];
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return Response.json([{ result: counts.get(key) }, { result: 1 }]);
  });
}

it("하루 30번까지 쓰고 31번째에는 안내를 돌려준다", async () => {
  fakeStore();
  const day = new Date("2027-01-10T03:00:00Z");
  const turns = await Promise.all(Array.from({ length: 31 }, () => takeAiTurn(day)));
  expect(turns.filter((x) => x === null)).toHaveLength(30);
  const over = turns.find((x) => x !== null)!;
  expect(over.status).toBe(429);
  expect((await over.json()).usedUp).toContain("30번을 모두 썼습니다");
});

it("한국 시간으로 밤 12시에 새로 세고, 서버가 다시 켜져도 이어 센다", async () => {
  fakeStore();
  vi.stubEnv("AI_DAILY_LIMIT", "1");
  expect(await takeAiTurn(new Date("2027-01-10T14:58:00Z"))).toBeNull();
  vi.resetModules();
  const again = (await import("./daily-limit")).takeAiTurn;
  expect((await again(new Date("2027-01-10T14:59:00Z")))?.status).toBe(429);
  expect(await again(new Date("2027-01-10T15:00:00Z"))).toBeNull();
});

it("공개 서버에서 횟수를 셀 수 없으면 AI를 쓰지 않는다", async () => {
  vi.stubEnv("VERCEL", "1");
  expect((await takeAiTurn())?.status).toBe(503);
  fakeStore();
  vi.stubGlobal("fetch", async () => { throw new Error("down"); });
  expect((await takeAiTurn())?.status).toBe(503);
});

it("내 컴퓨터에서는 저장소 없이 세고, 0으로 정하면 AI를 끈다", async () => {
  expect(await takeAiTurn()).toBeNull();
  vi.stubEnv("AI_DAILY_LIMIT", "0");
  expect((await takeAiTurn())?.status).toBe(503);
});
