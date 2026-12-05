import Link from "next/link";
import { register } from "@/app/auth-actions";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Create your account" };

export default function Register() {
  return (
    <AuthShell title="Create your account" intro="Next you will upload your resume, and we will fill in your profile from it.">
      <AuthForm action={register} submit="Create account" busyText="Creating account" fields={[
        { name: "name", label: "Full name", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 8 characters." },
      ]} />
      <p className="mt-6 text-slate">Already have an account? <Link href="/login" className="font-semibold text-ink underline">Sign in</Link></p>
    </AuthShell>
  );
}
