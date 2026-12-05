"use client";
import { useTransition } from "react";
import { setStatus } from "@/app/actions";
import { statuses } from "@/lib/statuses";



export function StatusSelect({ id, value }: { id: string; value: string }) {
  const [busy, start] = useTransition();
  return (
    <select aria-label="Status" disabled={busy} value={value} onChange={(e) => { const next = e.target.value; start(() => setStatus(id, next)); }}
      className="rounded-full border border-rule bg-surface px-2 py-0.5 capitalize">
      {statuses.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}
