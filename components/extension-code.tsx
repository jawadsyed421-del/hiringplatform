"use client";
import { useState } from "react";
import { createExtensionCode } from "@/app/actions";
import { button, input } from "@/components/ui";

/** The code also carries this site's address, so the helper knows which Bench Board to talk to. */
const withServer = (code: string) => `bb1.${btoa(location.origin).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}.${code}`;

export function ExtensionCode() {
  const [code, setCode] = useState("");
  return (
    <>
      <button type="button" className={button} onClick={async () => setCode(withServer(await createExtensionCode(true)))}>Create connection code</button>
      {code && <input readOnly aria-label="Connection code" value={code} onFocus={(e) => e.target.select()} className={`${input} mt-3`} />}
    </>
  );
}
