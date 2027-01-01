"use client";

import { Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import { basicMessage, usageOf, valuesOf } from "@/domain/messages";
import { blank, fill, templatesFor, type Kind } from "@/domain/templates";
import type { Applicant } from "@/domain/types";
import { removeTemplate, saveTemplate, setFirstTemplate } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { Button } from "./button";
import { CheckBox } from "./check-box";
import { FormActions } from "./form-actions";
import { inputLook } from "./text-field";

const WRITTEN = "written";

/** 기본 문구와 저장한 문구 가운데 고르고, 고친 문구에 이름을 붙여 저장한다. */
export function TextChoice({ a, kind, text, onText }: { a: Applicant; kind: Kind; text: string; onText: (text: string) => void }) {
  const w = useWorkplace();
  const use = usageOf(kind, a);
  const values = valuesOf(a, w);
  const saved = templatesFor(w, use);
  const options = [{ id: "", name: "기본 문구", text: basicMessage(kind, a, w) }, ...saved.map((t) => ({ ...t, text: fill(t.text, values) }))];
  const now = options.find((o) => o.text.trim() === text.trim());
  const mine = saved.find((t) => t.id === now?.id);
  /** 다른 문구를 골랐다가 고치던 글로 돌아올 수 있게 둔다. */
  const [written, setWritten] = useState("");
  const [lastName, setLastName] = useState(mine?.name ?? "");
  const [name, setName] = useState<string | null>(null);
  const draft = now ? written : text;
  const label = name?.trim() ?? "";
  const same = saved.some((t) => t.name === label);
  function pick(id: string) {
    if (!now) setWritten(text);
    setName(null);
    const to = options.find((o) => o.id === id);
    if (to) setLastName(to.id ? to.name : "");
    onText(to?.text ?? draft);
  }
  function save() {
    updateWorkplace(saveTemplate(use, label, blank(text.trim(), values)), { kind: "문자", text: `${use} 문구 "${label}"을 저장함` });
    setLastName(label);
    setWritten("");
    setName(null);
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <select aria-label="문구 고르기" value={now ? now.id : WRITTEN} onChange={(e) => pick(e.target.value)} className={`${inputLook} flex-1`}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}{"first" in o && o.first ? " (먼저 씀)" : ""}</option>)}
          {draft && <option value={WRITTEN}>지금 고친 문구</option>}
        </select>
        {mine
          ? <Button tone="secondary" icon={Trash2} className="px-4" aria-label={`저장한 문구 ${mine.name} 삭제`} onClick={() => { setWritten(text); updateWorkplace(removeTemplate(mine.id), { kind: "문자", text: `${use} 문구 "${mine.name}"을 지움` }); }}>문구 삭제</Button>
          : <Button tone="secondary" icon={Save} className="px-4" disabled={Boolean(now) || !text.trim() || name !== null} onClick={() => setName(lastName)}>문구 저장</Button>}
      </div>
      {mine && <CheckBox checked={Boolean(mine.first)} onChange={(on) => updateWorkplace(setFirstTemplate(mine.id, on), { kind: "문자", text: on ? `${use} 문자에 "${mine.name}"을 먼저 쓰기로 함` : `${use} 문자에 기본 문구를 먼저 쓰기로 함` })}>다음부터 이 문구를 먼저 쓰기</CheckBox>}
      {name !== null && !now && (
        <form className="[animation:rise_0.3s_ease-out] flex flex-col gap-3 rounded-item bg-fill p-4" onSubmit={(e) => { e.preventDefault(); if (label) save(); }}>
          <label className="flex flex-col gap-1.5 text-label text-sub">문구 이름
            <input autoFocus value={name} maxLength={20} placeholder="예: 짧은 질문" onChange={(e) => setName(e.target.value)} className={inputLook} />
          </label>
          <p className="text-note text-sub">{same ? "같은 이름의 문구를 지금 글로 바꿉니다." : "이름, 사업장, 면접 시간처럼 사람마다 다른 말은 받는 사람에 맞게 저절로 바뀝니다."}</p>
          <FormActions><Button tone="inverse" icon={X} onClick={() => setName(null)}>취소</Button><Button type="submit" icon={Save} disabled={!label}>{same ? "덮어쓰기" : "저장"}</Button></FormActions>
        </form>
      )}
    </div>
  );
}
