"use client";
// The opening moment: the logo "speaks", a seam opens and the page is revealed. Once per visit; a click skips it.
import { useEffect, useState } from "react";

export function VoiceMark({ size = 56, moving = true }: { size?: number; moving?: boolean }) {
  const bars = ["bg-brand", "bg-glow", "bg-white"];
  return (
    <span aria-hidden className="flex items-center gap-[12%]" style={{ height: size, width: size * 0.62 }}>
      {bars.map((c, i) => (
        <i key={c} className={`block h-full flex-1 rounded-full ${c} ${moving ? "talk" : ""}`} style={{ animationDelay: `${i * 0.17}s` }} />
      ))}
    </span>
  );
}

export function Curtain() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("bb-curtain") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setShow(true);
    // Mark it seen only when it ends, so a re-run of this effect still gets its timer.
    const t = setTimeout(() => {
      sessionStorage.setItem("bb-curtain", "1");
      setShow(false);
    }, 2800);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  const half = "absolute inset-y-0 w-1/2 bg-forest";
  const skip = () => {
    sessionStorage.setItem("bb-curtain", "1");
    setShow(false);
  };
  return (
    <div className="fixed inset-0 z-[100] overflow-hidden" onClick={skip} role="presentation">
      <div className={`${half} curtain-left left-0`} />
      <div className={`${half} curtain-right right-0`} />
      <div className="curtain-seam absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-glow" />
      <div className="curtain-mark absolute inset-0 grid place-items-center">
        <div className="flex flex-col items-center gap-5 text-white">
          <VoiceMark size={72} />
          <p className="text-[clamp(32px,5vw,56px)] font-extrabold tracking-tight">Bench Board</p>
        </div>
      </div>
    </div>
  );
}
