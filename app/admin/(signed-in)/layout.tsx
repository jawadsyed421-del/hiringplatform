import { signOut } from "@/app/auth-actions";
import { TopNav } from "@/components/top-nav";
import { requireViewer } from "@/lib/auth";

const items: [string, string][] = [["Overview", "/admin"], ["Candidates", "/admin/candidates"], ["Applications", "/admin/applications"], ["Jobs", "/admin/jobs"]];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer("admin");
  return (
    <>
      <TopNav items={items} home="/admin" who={`Admin: ${v.email.replace(/@admin.staff.local$/, "")}`} signOut={signOut.bind(null, "admin")} />
      <main className="glow mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
