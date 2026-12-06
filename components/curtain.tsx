"use client";
// The opening moment: the resume logo "speaks", a seam opens and the page is revealed. Once per visit; a click skips it.
// The curtain is part of the first HTML, so it covers the page from the very first paint (no flash of the page).
// A tiny script hides it before paint when it was already seen this visit or the visitor prefers less motion.
import { useEffect, useState } from "react";

/** The Bench Board mark: a resume page whose three bars move like a voice. */
export function VoiceMark({ size = 56, moving = true }: { size?: number; moving?: boolean }) {
  const bar = `${moving ? "talk" : ""}`;
  return (
    <svg aria-hidden viewBox="0 0 40 48" width={size * (40 / 48)} height={size} className="shrink-0">
      <path d="M6 1h22l11 11v31a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" className="fill-brand" />
      <path d="M28 1v8a3 3 0 0 0 3 3h8z" className="fill-glow" />
      <circle cx="11" cy="12" r="4" className="fill-ink" />
      <rect x="17.5" y="8.5" width="8" height="2.6" rx="1.3" className="fill-ink" />
      <rect x="17.5" y="13.4" width="5.5" height="2.2" rx="1.1" className="fill-ink/50" />
      <rect x="8" y="22" width="5.5" height="19" rx="2.75" className={`fill-ink ${bar}`} />
      <rect x="17.25" y="22" width="5.5" height="19" rx="2.75" className={`fill-ink/60 ${bar}`} style={{ animationDelay: ".17s" }} />
      <rect x="26.5" y="22" width="5.5" height="19" rx="2.75" className={`fill-white ${bar}`} style={{ animationDelay: ".34s" }} />
    </svg>
  );
}

const HIDE = `try{if(sessionStorage.getItem("bb-curtain")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("curtain-seen")}catch(e){}`;

export function Curtain() {
  const [show, setShow] = useState(true);
  const done = () => {
    try { sessionStorage.setItem("bb-curtain", "1"); } catch {}
    setShow(false);
  };
  useEffect(() => {
    if (document.documentElement.classList.contains("curtain-seen")) setShow(false);
    // Fallback in case the closing animation never reports its end (for example in a background tab).
    const t = setTimeout(done, 4000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  const half = "absolute inset-y-0 w-1/2 bg-forest";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: HIDE }} />
      <div className="curtain fixed inset-0 z-[100] overflow-hidden" onClick={done} role="presentation">
        <div className={`${half} curtain-left left-0`} />
        <div className={`${half} curtain-right right-0`} onAnimationEnd={done} />
        <div className="curtain-seam absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-glow" />
        <div className="curtain-mark absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-5 text-white">
            <VoiceMark size={88} />
            <p className="text-[clamp(32px,5vw,56px)] font-extrabold tracking-tight">Bench Board</p>
          </div>
        </div>
      </div>
    </>
  );
}
