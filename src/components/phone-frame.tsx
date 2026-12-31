import Link from "next/link";
import type { ReactNode } from "react";
import { RollText } from "./roll";
import { DemoGate } from "./shell";

/** 이동 중인 관리자가 보는 화면. PC에서는 휴대폰 크기로 가운데에 놓는다. */
export function PhoneFrame({ backTo, children }: { backTo: string; children: ReactNode }) {
  return (
    <div data-page="phone" className="flex min-h-dvh flex-col items-center sm:bg-fill sm:py-8">
      <header className="flex w-full items-center justify-between gap-3 bg-fill px-6 py-1 text-note text-sub sm:max-w-[390px] sm:px-2">
        <span>휴대폰에서 보는 화면</span>
        <Link href={backTo} className="flex min-h-11 items-center text-ink underline">PC 화면으로</Link>
      </header>
      <main className="flex w-full flex-1 flex-col bg-white px-6 pt-8 pb-7 sm:min-h-[780px] sm:max-w-[390px] sm:flex-none rise sm:rounded-[40px]">
        <DemoGate>{children}</DemoGate>
      </main>
    </div>
  );
}

export function PhoneTitle({ title, help }: { title: string; help: string }) {
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      <h1 className="text-phone font-bold text-pretty" data-title={title}><RollText>{title}</RollText></h1>
      <p className="text-sub">{help}</p>
    </div>
  );
}

export function PhoneFacts({ items }: { items: [string, string][] }) {
  return (
    <dl className="rounded-panel bg-fill px-5 py-2">
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-sub">{k}</dt>
          <dd className="text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PhoneButton({ kind = "dark", ...props }: React.ComponentProps<"button"> & { kind?: "dark" | "light" | "plain" }) {
  const look = { dark: "h-14 bg-ink text-white", light: "h-14 bg-fill", plain: "h-12 text-sub" }[kind];
  return <button type="button" className={`press w-full shrink-0 rounded-pill text-[17px] font-semibold disabled:bg-line disabled:text-sub ${look}`} {...props} />;
}
