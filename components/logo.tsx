import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-section font-extrabold tracking-tight">
      <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand">
        <span className="flex h-3 gap-0.5"><i className="w-1 rounded-full bg-ink" /><i className="w-1 rounded-full bg-ink/60" /><i className="w-1 rounded-full bg-white" /></span>
      </span>
      Bench Board
    </Link>
  );
}
