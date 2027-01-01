import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import Anthropic from "@anthropic-ai/sdk";
import { askReply, EFFORT, MODEL, SYSTEM } from "@/app/api/read-reply/ask";
import { acceptReply, readReply, type ReplyDraft } from "@/domain/read-reply";
import { FINAL, PRACTICE, type Case } from "./cases";
import { gradeCase, shiftsFor, summarize, TODAY, type Graded } from "./grade";
import { dollars, reportText, type Run } from "./report";

/** 100만 토큰에 받는 달러 [보내는 글, 받는 글]. 2027-01-01에 platform.claude.com의 가격표에서 확인했다. */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20], "claude-opus-5-5": [4, 20], "claude-opus-4-8": [5, 25], "claude-sonnet-5-6": [2, 10], "claude-haiku-5-5": [0.1, 0.5],
};
const AT_ONCE = 3;
const DIR = process.env.AI_TEST_OUT ?? "eval/reply/results";

/** 글자 수로 어림한 금액의 폭. 실제 금액은 답에 적혀 오는 토큰 수로 다시 계산한다. */
export function estimate(cases: Case[], price: [number, number]) {
  const chars = cases.reduce((n, c) => n + SYSTEM.length + c.text.length + JSON.stringify(shiftsFor(c)).length, 0);
  const cost = (input: number, output: number) => (input * price[0] + output * price[1]) / 1e6;
  return { low: cost(chars * 0.7 + cases.length * 300, cases.length * 120), high: cost(chars * 1.6 + cases.length * 900, cases.length * 900) };
}

class Stop extends Error {}

/** 앱과 같은 호출로 읽는다. 잠깐 바쁜 오류만 한 번 더 해 보고, 키나 잔액 문제면 전부 멈춘다. */
async function readAi(client: Anthropic, c: Case, spend: (cost: number, seconds: number) => void): Promise<ReplyDraft | null> {
  const shifts = shiftsFor(c);
  for (let turn = 0; turn < 2; turn++) {
    const from = performance.now();
    try {
      const reply = await askReply(client, { text: c.text, today: TODAY, shifts });
      const [i, o] = PRICES[reply.model] ?? [5, 25];
      spend((reply.usage.input_tokens * i + reply.usage.output_tokens * o) / 1e6, (performance.now() - from) / 1000);
      return reply.stop_reason === "end_turn" && reply.parsed_output ? acceptReply(reply.parsed_output, shifts, TODAY) : null;
    } catch (e) {
      const status = e instanceof Anthropic.APIError ? e.status : undefined;
      if (status === 401 || status === 403) throw new Stop("API 키를 쓸 수 없다고 합니다. .env.local의 ANTHROPIC_API_KEY를 확인해 주세요.");
      if (status === 400 || status === 404) throw new Stop(`요청을 받아 주지 않았습니다. Claude Console의 잔액을 확인해 주세요. (${(e as Error).message.slice(0, 200)})`);
      if (turn === 0) await new Promise((r) => setTimeout(r, 5_000));
    }
  }
  return null;
}

const pad = (n: number) => String(n).padStart(2, "0");

export async function main(args: string[]) {
  const rules = args.includes("규칙");
  const few = Number(args.find((a) => /^\d+$/.test(a)) ?? 0);
  const friends = JSON.parse(readFileSync("eval/reply/friends.json", "utf8")) as Case[];
  const groups: [string, Case[]][] = few ? [["연습용 답장", PRACTICE.slice(0, few)]]
    : [["연습용 답장", PRACTICE], ...(args.includes("연습") ? [] : [["마지막 채점용 답장", FINAL], ...(friends.length ? [["지인이 쓴 답장", friends]] : [])] as [string, Case[]][])];
  const cases = groups.flatMap(([, list]) => list);
  const whole = !few && !args.includes("연습");

  let cost = 0;
  const seconds: number[] = [];
  const got = new Map<string, ReplyDraft | null>();
  if (rules) {
    for (const c of cases) got.set(c.id, readReply(c.text, shiftsFor(c), TODAY));
  } else {
    const price = PRICES[MODEL];
    if (!price) throw new Stop(`${MODEL}의 가격이 적혀 있지 않습니다. eval/reply/run.ts의 PRICES에 넣어 주세요.`);
    if (existsSync(".env.local")) process.loadEnvFile(".env.local");
    if (!process.env.ANTHROPIC_API_KEY) throw new Stop("API 키가 없습니다. 이 폴더의 .env.local 파일에 ANTHROPIC_API_KEY가 있어야 합니다.");
    const { low, high } = estimate(cases, price);
    console.log(`\n가상 답장 ${cases.length}개를 ${MODEL}로 읽습니다.\n예상 금액은 ${dollars(low)}에서 ${dollars(high)} 사이입니다. ${dollars(high)}를 넘으면 스스로 멈춥니다.`);
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question("진행하려면 y를 누르고 엔터를 치세요: ");
    ask.close();
    if (!/^(y|ㅛ)$/i.test(answer.trim())) return console.log("돈을 쓰지 않고 끝냈습니다.");

    const client = new Anthropic({ timeout: 30_000, maxRetries: 0 });
    const queue = [...cases];
    let done = 0;
    let stop: unknown;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let c = queue.shift(); c && !stop; c = queue.shift()) {
        try {
          if (cost > high) throw new Stop(`쓴 금액이 ${dollars(cost)}로 예상을 넘어 멈췄습니다. 결과는 저장하지 않았습니다.`);
          got.set(c.id, await readAi(client, c, (x, s) => { cost += x; seconds.push(s); }));
          process.stdout.write(`\r${++done}/${cases.length}개 읽음, ${dollars(cost)} 사용 `);
        } catch (e) { stop = e; }
      }
    }));
    console.log("");
    if (stop) throw stop;
  }

  const graded = groups.map(([name, list]) => ({ name, list: list.map((c): Graded => { const g = got.get(c.id); return { c, marks: g ? gradeCase(c, g) : null }; }) }));
  const now = new Date();
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const run: Run = {
    at: `${day} ${pad(now.getHours())}:${pad(now.getMinutes())}`, reader: rules ? "낱말 규칙(AI 없음)" : `${MODEL} (${EFFORT})`,
    prompt: rules ? "없음" : createHash("sha256").update(SYSTEM).digest("hex").slice(0, 6), whole,
    groups: graded.map((g) => summarize(g.name, g.list)), cost, calls: seconds.length,
    seconds: seconds.length ? { average: seconds.reduce((a, b) => a + b, 0) / seconds.length, slowest: Math.max(...seconds) } : null,
  };
  mkdirSync(DIR, { recursive: true });
  const past = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Run);
  const text = reportText(run, graded.filter((g) => g.name !== "마지막 채점용 답장").flatMap((g) => g.list), past);
  const file = `${DIR}/${day}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${rules ? "rules" : "ai"}`;
  writeFileSync(`${file}.json`, `${JSON.stringify(run, null, 1)}\n`);
  writeFileSync(`${file}.md`, text);
  console.log(`\n${text}\n결과를 ${file}.md에 저장했습니다.`);
}

/** 사람이 읽을 말만 보여 주고 끝낸다. */
export const start = (args: string[]) => main(args).catch((e) => {
  console.error(`\n${e instanceof Stop ? e.message : e}`);
  process.exitCode = 1;
});
