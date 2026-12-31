import type { ReadApplicant } from "@/domain/import-applicants";

/** 글자가 읽히는 선에서 줄여 비용과 전송량을 아낀다. */
const MAX_SIDE = 1600;

async function toJpeg(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext("2d")!;
  // 투명한 배경이 검게 바뀌지 않게 흰 바탕을 깐다.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

export async function readWithAi(input: File | string): Promise<ReadApplicant[]> {
  let body;
  try {
    body = typeof input === "string" ? { text: input } : { image: await toJpeg(input) };
  } catch {
    throw new Error("이미지를 열지 못했습니다. PNG나 JPG 캡처인지 확인해 주세요.");
  }
  const res = await fetch("/api/read-applicants", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error ?? "읽는 중에 연결이 끊겼습니다. 다시 시도해 주세요.");
  return data.applicants;
}
