"use client";
// Connects the Chrome helper to this signed-in student by itself. The helper only runs this on the Bench Board site.
import { useEffect, useState } from "react";
import { createExtensionCode } from "@/app/actions";

type Msg = { source?: string; type?: string; needsCode?: boolean };

/** Runs once on every signed-in page (in the layout). Shows nothing. */
export function HelperLink() {
  useEffect(() => {
    let busy = false;
    const onMessage = async (e: MessageEvent<Msg>) => {
      if (e.source !== window || e.origin !== location.origin || e.data?.source !== "bench-board-helper") return;
      if (e.data.type === "connected") { document.documentElement.dataset.helper = "connected"; dispatchEvent(new Event("bench-board-helper")); }
      if (e.data.type !== "hello") return;
      document.documentElement.dataset.helper = "connected";
      dispatchEvent(new Event("bench-board-helper"));
      if (!e.data.needsCode || busy) return;
      busy = true;
      const code = await createExtensionCode().catch(() => null);
      if (code) window.postMessage({ source: "bench-board-app", type: "code", code }, location.origin);
      busy = false;
    };
    addEventListener("message", onMessage);
    // The helper may have loaded before this page did; ask it to say hello again.
    window.postMessage({ source: "bench-board-app", type: "ping" }, location.origin);
    return () => removeEventListener("message", onMessage);
  }, []);
  return null;
}

/** For Settings: says whether the helper is installed and connected. */
export function HelperState() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => setOn(document.documentElement.dataset.helper === "connected");
    check();
    addEventListener("bench-board-helper", check);
    return () => removeEventListener("bench-board-helper", check);
  }, []);
  return on
    ? <p className="font-semibold text-signal">The Chrome helper is installed and connected to your account.</p>
    : <p className="text-slate">The Chrome helper is not installed in this browser yet.</p>;
}
