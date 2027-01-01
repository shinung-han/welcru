import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { takeAiTurn } from "../daily-limit";
import { askReply } from "./ask";

export const maxDuration = 60;

const Body = z.object({
  text: z.string().trim().min(1).max(1_000),
  today: z.iso.date(),
  shifts: z.array(z.object({ id: z.string().max(40), name: z.string().max(40), start: z.string().max(5), end: z.string().max(5) })).min(1).max(12),
});

const fail = (status: number) => Response.json({ error: "AI로 나누지 못했습니다." }, { status });

/** 실패하면 화면이 정해 둔 낱말로 읽은 결과를 대신 쓴다. */
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400);
  if (!process.env.ANTHROPIC_API_KEY) return fail(503);
  if (!takeAiTurn()) return fail(429);
  const { text, today, shifts } = body.data;
  try {
    const reply = await askReply(new Anthropic({ timeout: 30_000, maxRetries: 0 }), { text, today, shifts });
    if (reply.stop_reason !== "end_turn" || !reply.parsed_output) return fail(502);
    return Response.json(reply.parsed_output);
  } catch (e) {
    console.error("read-reply", e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e instanceof Error ? e.name : "unknown");
    return fail(502);
  }
}
