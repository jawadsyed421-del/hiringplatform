"use client";
import { useState } from "react";
import { createExtensionCode } from "@/app/actions";
import { button, input } from "@/components/ui";

export function ExtensionCode() {
  const [code, setCode] = useState("");
  return (
    <>
      <button type="button" className={button} onClick={async () => setCode(await createExtensionCode())}>Create connection code</button>
      {code && <input readOnly aria-label="Connection code" value={code} onFocus={(e) => e.target.select()} className={`${input} mt-3`} />}
    </>
  );
}
