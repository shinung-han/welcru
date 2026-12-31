/**
 * 하루 AI 사용 횟수. 서버 메모리에 세므로 서버가 여러 대거나 다시 켜지면 새로 센다.
 * 비용의 최종 한도는 Claude Console의 사용 한도로 막아야 한다. (docs/foundation.md)
 */
const LIMIT = Number(process.env.AI_DAILY_LIMIT) || 30;
let day = "";
let used = 0;

export function takeAiTurn(now = new Date()): boolean {
  const today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  if (today !== day) {
    day = today;
    used = 0;
  }
  if (used >= LIMIT) return false;
  used += 1;
  return true;
}
