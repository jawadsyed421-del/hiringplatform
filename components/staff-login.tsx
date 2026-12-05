import { redirect } from "next/navigation";
import { staffConfigured, staffSignIn } from "@/app/auth-actions";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { viewer } from "@/lib/auth";

export async function StaffLogin({ area }: { area: "admin" | "super" }) {
  if (await viewer(area)) redirect(area === "admin" ? "/admin" : "/super-admin");
  const name = area === "admin" ? "Admin" : "Super admin";
  const keys = area === "admin" ? "ADMIN_EMAIL and ADMIN_PASSWORD" : "SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD";
  return (
    <AuthShell title={`${name} sign in`} intro={area === "admin" ? "See candidates, applications and jobs for the portal." : "See every company, user and AI cost."}
      aside={<div className="max-w-md"><p className="text-hero font-extrabold">{name}</p><p className="mt-6 text-read text-slate">This sign-in is separate from candidate accounts. A candidate session never opens this area.</p></div>}>
      {(await staffConfigured(area)) ? (
        <AuthForm action={staffSignIn.bind(null, area)} submit="Sign in" busyText="Signing in" fields={[
          { name: "email", label: "Username or email", autoComplete: "username" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]} />
      ) : (
        <p className="rounded-control bg-marigold/10 p-4">Not set up yet. Add {keys} to the .env.local file (the first can be a username or an email), then restart the app.</p>
      )}
    </AuthShell>
  );
}
