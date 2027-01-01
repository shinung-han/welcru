"use client";

import { Mic, NotebookPen, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SectionTitle } from "./section-title";

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
  onend: () => void; onerror: () => void; start: () => void; stop: () => void;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const recognizer = () => (window as unknown as SpeechWindow).SpeechRecognition ?? (window as unknown as SpeechWindow).webkitSpeechRecognition;
const never = () => () => {};

type Props = { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string };

/** 글로 적거나 말로 남기는 메모. 말을 글로 바꾸는 일은 브라우저의 받아쓰기 기능이 한다. */
export function MemoField({ label, value, onChange, rows = 6, placeholder }: Props) {
  const can = useSyncExternalStore(never, () => Boolean(recognizer()), () => false);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState(false);
  const speech = useRef<Recognition | null>(null);
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);
  useEffect(() => () => speech.current?.stop(), []);

  function toggle() {
    if (on) { speech.current?.stop(); return; }
    const R = recognizer();
    if (!R) return;
    const r = new R();
    r.lang = "ko-KR"; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        if (!e.results[i].isFinal) continue;
        const said = e.results[i][0].transcript.trim();
        if (said) latest.current = `${latest.current}${latest.current ? " " : ""}${said}.`;
      }
      onChange(latest.current);
    };
    r.onend = () => setOn(false);
    r.onerror = () => { setProblem(true); setOn(false); };
    speech.current = r;
    setProblem(false);
    setOn(true);
    r.start();
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle icon={NotebookPen}>{label}</SectionTitle>
        {can && (
          <button type="button" aria-pressed={on} onClick={toggle} className={`press flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill border px-4 text-label font-semibold ${on ? "border-ink bg-ink text-white" : "border-control hover:bg-ink/6"}`}>
            {on ? <Square aria-hidden className="size-4 animate-pulse" /> : <Mic aria-hidden className="size-4" />}{on ? "그만 말하기" : "말로 남기기"}
          </button>
        )}
      </div>
      <textarea aria-label={label} value={value} rows={rows} maxLength={2000} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="w-full rounded-input border border-control bg-white p-4 text-body" />
      <p role="status" className="text-note text-sub">
        {on ? "듣고 있습니다. 말소리는 브라우저 회사의 받아쓰기 서비스로 보내질 수 있으니 실제 지원자 이야기는 하지 마세요." : problem ? "마이크를 쓸 수 없습니다. 브라우저의 마이크 허용을 확인하거나 글로 적어 주세요." : ""}
      </p>
    </div>
  );
}
