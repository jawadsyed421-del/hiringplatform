import { signOut } from "@/app/auth-actions";
import { HelperLink } from "@/components/helper-link";
import { TopNav } from "@/components/top-nav";
import { requireCandidate } from "@/lib/auth";

const items: [string, string][] = [
  ["Home", "/home"], ["Jobs", "/jobs"], ["Applications", "/applications"], ["Interview prep", "/prep"], ["Profile", "/profile"], ["Settings", "/settings"],
];

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const v = await requireCandidate();
  return (
    <>
      <TopNav items={items} home="/home" who={v.full_name} signOut={signOut.bind(null, "candidate")} />
      <main className="glow mx-auto max-w-6xl px-5 py-8">{children}</main>
      <HelperLink />
    </>
  );
}
