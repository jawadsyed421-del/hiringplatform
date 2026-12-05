import { signOut } from "@/app/auth-actions";
import { TopNav } from "@/components/top-nav";
import { requireViewer } from "@/lib/auth";

export default async function SuperLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer("super");
  return (
    <>
      <TopNav items={[["Overview", "/super-admin"]]} home="/super-admin" who={`Super admin: ${v.email.replace(/@super.staff.local$/, "")}`} signOut={signOut.bind(null, "super")} />
      <main className="glow mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
