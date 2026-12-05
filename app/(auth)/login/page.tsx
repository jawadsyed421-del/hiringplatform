import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/auth-actions";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { viewer } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function Login() {
  if (await viewer("candidate")) redirect("/home");
  return (
    <AuthShell title="Welcome back" intro="Sign in to see your matches, applications and interview practice.">
      <AuthForm action={signIn} submit="Sign in" busyText="Signing in" fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]} />
      <p className="mt-6 text-slate">New here? <Link href="/register" className="font-semibold text-ink underline">Create an account</Link></p>
    </AuthShell>
  );
}
