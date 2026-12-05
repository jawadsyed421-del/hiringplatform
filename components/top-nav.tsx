"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";

export function TopNav({ items, home, who, signOut }: { items: [string, string][]; home: string; who: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3">
        <Logo href={home} />
        <nav aria-label="Main" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto lg:order-none lg:mx-auto lg:w-auto lg:rounded-full lg:border lg:border-rule lg:bg-surface lg:p-1 lg:shadow-card">
          {items.map(([label, href]) => {
            const on = href === home ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-4 py-2 font-semibold ${on ? "bg-ink text-white" : "text-slate hover:bg-paper hover:text-ink"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3 lg:ml-0">
          <span className="hidden max-w-40 truncate text-slate sm:inline">{who}</span>
          <form action={signOut}><button className="rounded-full border border-rule bg-surface px-4 py-2 font-semibold hover:border-ink">Sign out</button></form>
        </div>
      </div>
    </header>
  );
}
