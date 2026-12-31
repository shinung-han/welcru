"use client";

import { Upload } from "lucide-react";
import { useRef } from "react";
import { Button } from "./button";

type Props = { label: string; accept: string; tone?: "primary" | "secondary"; disabled?: boolean; onFile: (file: File) => void };

export function FileButton({ label, accept, tone, disabled, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button icon={Upload} tone={tone} disabled={disabled} onClick={() => input.current?.click()}>{label}</Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // 같은 파일을 고쳐서 다시 골라도 읽도록 비운다.
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}
