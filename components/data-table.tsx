"use client";
import { useState } from "react";

export type Column = { label: string; numeric?: boolean };
export type Row = { key: string; cells: { sort: string | number; view: React.ReactNode }[] };

export function DataTable({ columns, rows, empty }: { columns: Column[]; rows: Row[]; empty: string }) {
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const x = a.cells[sort.i]!.sort, y = b.cells[sort.i]!.sort;
        return sort.dir * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)));
      })
    : rows;
  if (rows.length === 0) return <p className="rounded-panel border border-rule bg-surface p-6 shadow-card">{empty}</p>;
  return (
    <div className="max-h-[calc(100vh-180px)] overflow-auto rounded-panel border border-rule bg-surface shadow-card">
      <table>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={c.label} aria-sort={sort?.i === i ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={c.numeric ? "!text-right" : ""}>
                <button type="button" className="font-semibold" onClick={() => setSort({ i, dir: sort?.i === i && sort.dir === 1 ? -1 : 1 })}>
                  {c.label}{sort?.i === i ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.key}>
              {r.cells.map((cell, i) => <td key={i} className={columns[i]!.numeric ? "num text-right" : ""}>{cell.view}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
